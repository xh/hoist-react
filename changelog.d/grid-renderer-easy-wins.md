### 🐞 Bug Fixes

* Fixed number and date text renderers that returned broken output for `tooltip`, `asHtml` or
  `withSignGlyph` options built from config. These options need markup, so the renderers now throw.
* Fixed the column filter Custom tab so a field's `inputProps.options` replaces its `values` in
  the select.

### ⚙️ Typescript API Adjustments

* Widened the `cellClassRules` params on `TextRenderer` to ag-Grid's `CellClassParams`, matching
  `Column.cellClassRules`. A rule can read the record as `params.data`.
