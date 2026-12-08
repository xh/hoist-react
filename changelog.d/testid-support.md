### 🎁 New Features

* Added `testId` support for more of the UI. `XH.getModelByTestId()` finds a `TabContainerModel`.
  `FormField` messages, grid context menus and their headings, `GroupingChooser` levels, `Panel`
  titles, error messages, toasts and the message dialog render testIds. A pointer click on the
  testId element of a `Checkbox`, `SwitchInput` or `RadioInput` option now toggles it, and an
  `active` button sets `aria-pressed`. See `docs/test-automation.md`.
