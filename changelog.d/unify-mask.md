### 🐞 Bug Fixes

* Mobile `Mask` now covers only its parent, as on desktop, so a mobile `Panel` mask no longer
  covers the whole screen. Set `inline: false` to mask the whole screen. Desktop and mobile now
  share one mask, with the same fade-in, z-index and `aria-live` region, and `onClick` fires on a
  click anywhere on the mask. A desktop `inline: false` mask no longer locks page scroll.
