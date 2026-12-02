### ⚙️ Technical

* `Chart` and `TreeMap` no longer leave a Highcharts resize observer behind on each rebuild, such
  as a change to `highchartsConfig`. Each one ran on every resize for as long as the component was
  mounted.
