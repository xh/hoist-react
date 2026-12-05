### 🎁 New Features

* Added named formats, for formats defined as data - stored, sent from a server, or generated. A
  `FormatRef` names a built-in formatter such as `'millions'` or `'date'`, or an app preset, with
  plain JSON options. Use `Formats.format()` and `Formats.getFormatter()` to render one as a node,
  an HTML string or plain text. `Formats.register()` adds presets, and `Formats.validate()` and
  `Formats.getSchema()` check references.
* Added `Column.format`, which takes a `FormatRef` and resolves it to the format's text renderer, or
  to its renderer when an option needs markup. The pre-built `number` and date column specs now set
  `format` in place of `textRenderer`, so `{...number, format: 'millions'}` takes the millions
  format.
