### 🐞 Bug Fixes

* Fixed `TreeMap`, `Sparkline` and rebased time series charts, which took a tiny rounding remainder
  for a real value. The result was a wrong node color, a spike in a flat line, or a huge percentage.
