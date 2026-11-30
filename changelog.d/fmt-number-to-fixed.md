### ⚙️ Technical

* Number formatters and their renderers are about 40% faster per call. They build the digits with
  `toFixed` and fall back to `Intl.NumberFormat` only past 15 significant digits. This speeds up
  passes that format every record, such as autosize and export.
