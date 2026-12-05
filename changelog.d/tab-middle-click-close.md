### 🎁 New Features

* Added middle-click to close a tab in the desktop `TabSwitcher` when the tab shows its remove
  button. Added `TabContainerConfig.beforeRemoveTabFn` to confirm or veto a user's close request. It
  runs for every tab, including tabs with no remove button. The close button, the overflow menu and
  a middle-click call the new `TabContainerModel.requestRemoveTabAsync()`.
