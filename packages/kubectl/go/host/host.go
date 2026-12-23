// Package host calls the JavaScript that started this program.
package host

import (
	"errors"
	"io"
	"net/http"
	"strings"
	"syscall/js"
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
		done <- result{err: errors.New(a[0].Call("toString").String())}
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
	input := ""
	if stdin != nil && !tty {
		b, err := io.ReadAll(stdin)
		if err != nil {
			return 0, err
		}
		input = string(b)
	}
	reply, err := await(object.Call("exec", uri, input, tty))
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

// Edit opens the game's editor on a file and returns when the player closes it.
func Edit(path string) error {
	_, err := await(object.Call("edit", path))
	return err
}
