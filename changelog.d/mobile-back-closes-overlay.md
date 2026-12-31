### 🎁 New Features

* Browser Back in a mobile app now closes the topmost open dialog, drawer, menu, popover,
  full-screen select or date picker, before it changes the route.
* Added `DialogPanel.onClose` on mobile, called on browser Back. Set it on each `dialogPanel`, as
  Back does nothing while one without it is open.
