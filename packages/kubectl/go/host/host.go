// Package host calls the JavaScript that started this program.
package host

import (
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"syscall/js"
	"time"
)

// Taken once: several commands run side by side in one page, each with a host of its own.
var object = js.Global().Get("kubectlHost")

func await(promise js.Value) (js.Value, error) {
	type result struct {
		value js.Value
		err   error
	}
	done := make(chan result, 1)
	ok := js.FuncOf(func(_ js.Value, a []js.Value) any { done <- result{value: a[0]}; return nil })
	bad := js.FuncOf(func(_ js.Value, a []js.Value) any {
		text := a[0].Call("toString").String()
		done <- result{err: errors.New(strings.TrimPrefix(text, "Error: "))}
		return nil
	})
	defer ok.Release()
	defer bad.Release()
	promise.Call("then", ok, bad)
	r := <-done
	return r.value, r.err
}

type transport struct{}

// Transport replaces the network. Wrappers above it, such as the one for the user's token, still work.
func Transport(http.RoundTripper) http.RoundTripper { return transport{} }

func (transport) RoundTrip(r *http.Request) (*http.Response, error) {
	body := ""
	if r.Body != nil {
		b, err := io.ReadAll(r.Body)
		r.Body.Close()
		if err != nil {
			return nil, err
		}
		body = string(b)
	}
	headers := js.Global().Get("Object").New()
	for name, values := range r.Header {
		headers.Set(strings.ToLower(name), strings.Join(values, ","))
	}
	reply, err := await(object.Call("request", r.Method, r.URL.RequestURI(), headers, body))
	if err != nil {
		return nil, err
	}
	header := http.Header{}
	header.Set("Content-Type", reply.Get("type").String())
	if more := reply.Get("headers"); more.Type() == js.TypeObject {
		names := js.Global().Get("Object").Call("keys", more)
		for i := range names.Length() {
			name := names.Index(i).String()
			header.Add(name, more.Get(name).String())
		}
	}
	status := reply.Get("status").Int()
	return &http.Response{
		StatusCode: status, Status: http.StatusText(status), Proto: "HTTP/1.1", ProtoMajor: 1, ProtoMinor: 1,
		Header: header, ContentLength: -1, Request: r,
		Body: &stream{next: reply.Get("body"), gone: r.Context().Done(), err: r.Context().Err},
	}, nil
}

// stream reads an object with `next(): Promise<string | null>` and `cancel()`.
type stream struct {
	next js.Value
	rest []byte
	gone <-chan struct{}
	err  func() error
}

func (s *stream) Read(p []byte) (int, error) {
	for len(s.rest) == 0 {
		type chunk struct {
			value js.Value
			err   error
		}
		got := make(chan chunk, 1)
		go func() {
			v, err := await(s.next.Call("next"))
			got <- chunk{v, err}
		}()
		select {
		case <-s.gone:
			return 0, s.err()
		case c := <-got:
			if c.err != nil {
				return 0, c.err
			}
			if c.value.IsNull() {
				return 0, io.EOF
			}
			s.rest = []byte(c.value.String())
		}
	}
	n := copy(p, s.rest)
	s.rest = s.rest[n:]
	return n, nil
}

func (s *stream) Close() error {
	s.next.Call("cancel")
	return nil
}

// Exec runs a command in a container. `uri` is what the API server would get. The host answers with
// what the command printed; for an interactive shell it takes over the terminal once kubectl has ended.
func Exec(uri string, stdin io.Reader, stdout, stderr io.Writer, tty bool) (int, error) {
	return talk("exec", uri, stdin, stdout, stderr, tty)
}

// Attach connects to the main program of a container. The host answers when the session is over.
func Attach(uri string, stdin io.Reader, stdout, stderr io.Writer, tty bool) error {
	if !object.Get("attach").Truthy() {
		return errors.New("kubectl attach is not available on this terminal")
	}
	code, err := talk("attach", uri, stdin, stdout, stderr, tty)
	if err == nil && code != 0 {
		return fmt.Errorf("command terminated with exit code %d", code)
	}
	return err
}

func talk(what, uri string, stdin io.Reader, stdout, stderr io.Writer, tty bool) (int, error) {
	running.Add(1)
	defer running.Done()
	input := ""
	if stdin != nil && !tty {
		b, err := io.ReadAll(stdin)
		if err != nil {
			return 0, err
		}
		input = string(b)
	}
	reply, err := await(object.Call(what, uri, input, tty))
	if err != nil {
		return 0, err
	}
	if stdout != nil {
		io.WriteString(stdout, reply.Get("stdout").String())
	}
	if stderr != nil {
		io.WriteString(stderr, reply.Get("stderr").String())
	}
	return reply.Get("code").Int(), nil
}

// PortForward prints what kubectl prints, and the host carries the connections. It returns when the
// connection to the pod is lost; Ctrl-C ends the whole program.
func PortForward(uri string, addresses, ports []string, out io.Writer) error {
	if !object.Get("portForward").Truthy() {
		return errors.New("kubectl port-forward is not available on this terminal")
	}
	lines := make(chan string, 16)
	on := js.Global().Get("Object").New()
	listening := js.FuncOf(func(_ js.Value, a []js.Value) any {
		text := ""
		for i := range a[0].Length() {
			local, remote := a[0].Index(i).Get("local").Int(), a[0].Index(i).Get("remote").Int()
			for _, address := range addresses {
				names := []string{address}
				if address == "localhost" {
					names = []string{"127.0.0.1", "::1"}
				}
				for _, name := range names {
					text += fmt.Sprintf("Forwarding from %s -> %d\n", net.JoinHostPort(name, strconv.Itoa(local)), remote)
				}
			}
		}
		lines <- text
		return nil
	})
	connection := js.FuncOf(func(_ js.Value, a []js.Value) any {
		text := fmt.Sprintf("Handling connection for %d\n", a[0].Int())
		go func() { lines <- text }()
		return nil
	})
	on.Set("listening", listening)
	on.Set("connection", connection)
	wanted := js.Global().Get("Array").New()
	for _, port := range ports {
		local, remote, two := strings.Cut(port, ":")
		if !two {
			remote = local
		}
		l, _ := strconv.Atoi(local)
		r, err := strconv.ParseUint(remote, 10, 16)
		if err != nil || r == 0 {
			return fmt.Errorf("error parsing remote port '%s'", remote)
		}
		wanted.Call("push", map[string]any{"local": l, "remote": int(r)})
	}
	done := make(chan error, 1)
	promise := object.Call("portForward", uri, wanted, on)
	go func() {
		_, err := await(promise)
		done <- err
	}()
	for {
		select {
		case text := <-lines:
			io.WriteString(out, text)
		case err := <-done:
			for len(lines) > 0 {
				io.WriteString(out, <-lines)
			}
			return err
		}
	}
}

// Diff compares two directories as `diff -u -N` does.
func Diff(from, to string) (string, bool) {
	reply := object.Call("diff", from, to)
	return reply.String(), reply.String() != ""
}

// Calls into containers that may still be running in the background, as the one of `cp` is.
var running sync.WaitGroup

// Settle waits for them: a program that ends while one of them answers takes the JavaScript side down.
func Settle() {
	done := make(chan struct{})
	go func() {
		running.Wait()
		close(done)
	}()
	select {
	case <-done:
	case <-time.After(time.Second):
	}
}

// Edit opens the game's editor on a file and returns when the player closes it.
func Edit(path string) error {
	_, err := await(object.Call("edit", path))
	return err
}
