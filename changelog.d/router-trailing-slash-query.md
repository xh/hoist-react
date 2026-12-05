### 🐞 Bug Fixes

* Fixed routing for a URL with a trailing slash before its query string, such as
  `/app/grids/?asOf=1`. Router5 matched no route when the route had child routes and the query held
  a param the route did not declare, so the app opened its default route.
