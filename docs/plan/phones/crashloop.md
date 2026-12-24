# crashloop: Kubernetes with two thumbs

The game is played by typing `kubectl`. On a phone that must be fun, not a punishment, and it must stay the real command line.

1. **Terminal for thumbs** (first): opens full width; the output stays readable above the phone's keyboard (`visualViewport`), at least 12 px, wraps or scrolls sideways. A bar above the keyboard:
   Tab, arrows, Ctrl, `-`, `/`, `|`, paste, Esc. No autocorrect, capitals or smart quotes (`--` must stay `--`).
2. **Commands by tapping:** a row of next words over the bar, from the real completion of `kubectl` (verbs, resources, the names in this cluster, flags), so that every incident can be solved with
   hardly a typed letter. It offers what is possible, never what is right: the puzzle stays. Names in the output can be tapped into the line. Recent commands with one tap.
3. **Editor** (`kubectl edit`, manifests): the same bar, a line moved and changed by touch, Save and Cancel as buttons.
4. **Walking:** the shared pad; one button "Use" for what is in front of you; elements of the cluster are picked up and looked at by tapping them.
5. **Everything that is read** (book, postmortem, chat, phone, board) at all sizes of the plan, upright too: reading and typing upright is natural here, so do not ask for sideways in the terminal.
6. **Memory:** texture sheets and pictures of the rooms; the `kubectl` module (Go) counts in the heap: measure it, load it when first needed.
7. A test: incidents 1 and 2 are solved on an emulated phone with fingers only.
