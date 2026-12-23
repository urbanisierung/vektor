// The original kubectl for the browser: only its ways out are ours. HTTP, exec and the editor are
// calls to the host object in `globalThis.kubectlHost`, see ../src/index.ts.
package main

import (
	"os"

	"k8s.io/cli-runtime/pkg/genericclioptions"
	"k8s.io/cli-runtime/pkg/genericiooptions"
	"k8s.io/client-go/rest"
	"k8s.io/component-base/cli"
	"k8s.io/kubectl/pkg/cmd"
	"k8s.io/kubectl/pkg/cmd/util"
	"vektor/kubectl/host"
)

func main() {
	streams := genericiooptions.IOStreams{In: os.Stdin, Out: os.Stdout, ErrOut: os.Stderr}
	flags := genericclioptions.NewConfigFlags(true).
		WithDeprecatedPasswordFlag().
		WithDiscoveryBurst(300).
		WithDiscoveryQPS(50).
		WithWarningPrinter(streams).
		WithWrapConfigFn(func(c *rest.Config) *rest.Config {
			c.Wrap(host.Transport)
			c.QPS = -1
			// Not protobuf: bodies cross to JavaScript as text.
			c.ContentType, c.AcceptContentTypes = "application/json", "application/json"
			return c
		})
	command := cmd.NewDefaultKubectlCommandWithArgs(cmd.KubectlOptions{
		Arguments:   os.Args,
		ConfigFlags: flags,
		IOStreams:   streams,
	})
	if err := cli.RunNoErrOutput(command); err != nil {
		util.CheckErr(err)
	}
	host.Settle()
}
