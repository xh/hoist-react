### 🐞 Bug Fixes

* Fixed `XH.postJson()` and the other JSON fetch methods throwing on an empty 201 or 202 response.
  They now return null.
