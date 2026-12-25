---
"@hex-core/components": patch
"@hex-core/cli": patch
"@hex-core/payload": patch
"@hex-core/mcp": patch
---

- `Menubar`: the left and right arrow keys move from one open menu to the next. The menu that was closing took the next one with it.
- Text fields and select triggers (`Input`, `Textarea`, `Select`, `Combobox`, `DateField`, `TagsInput` and others) have one thin border and a lighter shadow. A ring inside the border made it look doubled.
- `Autocomplete`: pressing the list's padding or scrollbar keeps the list open and the keyboard in the field.
- `Drawer`: opening moves the keyboard into the panel. It used to stay on the button behind it. A field that you focus in `onOpenAutoFocus` keeps focus, also with `autoFocus`.
- `RichText`: an invalid editor has the error border.
- `Command` and `Combobox`: the empty message is now a disabled option in the list, because a listbox may hold only options. Tests that look for it by role need `option`. Put a button such as "Create" in a `CommandItem` with `forceMount`, or outside the list. A `className` on `CommandEmpty` adds to its own classes and no longer replaces them.
- `MultiCombobox`: the list says that it takes several choices.
- `Slider`: with several thumbs the root is a named group. With one, only the thumb carries the label.
- `Meter`: has its name in server-rendered HTML.
- `Kanban`: column titles are no longer page headers.
- `Chord` and `Sankey`: the loading box has a role, so its label is read.
- `Attachment`, `Reasoning`, `Task` and `Funnel`: labels just under a round number no longer read `1024.0 KB`, `10.0s` or `10.0%`.
- `Tag` and `Attachment`: the AI hints say to move focus after a removal, and the demos do it.
- Documented examples of `Input`, `Select`, `Checkbox`, `Progress` and `Stack` have labels.
