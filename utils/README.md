# Utils Package

## Overview

The `/utils/` package provides general-purpose utilities used throughout hoist-react and Hoist
applications. These are organized into five sub-packages by domain:

```
/utils/
├── async/       # Async iteration, Timer
├── datetime/    # Time constants, LocalDate
├── js/          # Language helpers, decorators, logging, DOM, versioning
├── react/       # React hooks, layout props, ref composition, portals, observable refs
└── impl/        # Internal helpers (not for application use)
```

All public exports are available via their sub-package path, for example
`@xh/hoist/utils/js`.

## Async Utilities

Import from `@xh/hoist/utils/async`.

### Timer

`Timer` is a promise-aware recurring task runner designed for polling, auto-refresh, and
scheduled operations. It prevents overlapping executions and keeps running after a failed run.
A run that times out is not cancelled, so the next run can overlap it.

Timer implements `destroy()` and should typically be installed on a `@managed` model property
so it is automatically cancelled when the owning model is destroyed.

```typescript
import {managed} from '@xh/hoist/core';
import {Timer} from '@xh/hoist/utils/async';
import {SECONDS} from '@xh/hoist/utils/datetime';

// Poll for updates every 30 seconds — @managed ensures cleanup
@managed timer = Timer.create({
    runFn: () => this.refreshDataAsync(),
    interval: 30,
    intervalUnits: SECONDS,
    delay: true        // wait one interval before first run
});

// Dynamic interval from an AppConfig key - re-read on each timer heartbeat
Timer.create({
    runFn: () => this.syncAsync(),
    interval: 'syncIntervalSecs',   // looked up via XH.configService
    intervalUnits: SECONDS,
    timeout: 60,
    timeoutUnits: SECONDS
});

// Change interval at runtime, or pause with <= 0
timer.setInterval(60);

// Cancel permanently
timer.cancel();
```

| Config | Description |
|--------|-------------|
| `runFn` | Function to execute. Return a Promise for async tasks to prevent overlapping runs |
| `interval` | Interval between runs in ms. Can be a number, a `() => number` function, or a string AppConfig key for dynamic lookup. Values `<= 0` pause the timer |
| `timeout` | Timeout for each run (default 3 minutes). Same dynamic value support as `interval`. Set to `null` for no timeout |
| `intervalUnits` | Unit multiplier for `interval` (default `MILLISECONDS`) |
| `timeoutUnits` | Unit multiplier for `timeout` (default `MILLISECONDS`) |
| `delay` | Initial delay in ms. `true` uses the interval value, `false` (default) runs immediately |

### forEachAsync / whileAsync

Non-blocking loop utilities that periodically yield to the browser, preventing UI freezes
during tight synchronous loops that would otherwise hold the thread until completion:

```typescript
import {forEachAsync} from '@xh/hoist/utils/async';

// Process large array without blocking the UI — the loop body is synchronous,
// but forEachAsync yields to the browser every 50ms (default) between iterations
await forEachAsync(records, (record) => {
    processRecord(record);
}, {waitAfter: 50});
```

## DateTime Utilities

Import from `@xh/hoist/utils/datetime`.

### Time Constants

Named constants for common duration calculations. Use these with `Timer`, `olderThan()`,
and other duration-based APIs:

```typescript
import {Timer} from '@xh/hoist/utils/async';
import {MINUTES, SECONDS, olderThan} from '@xh/hoist/utils/datetime';

Timer.create({runFn: myFn, interval: 30, intervalUnits: SECONDS});

if (olderThan(lastFetch, 5 * MINUTES)) { /* ... */ }
```

| Constant | Value | Use |
|----------|-------|-----|
| `MILLISECONDS` | `1` | Multiplier for ms-based APIs |
| `SECONDS` | `1000` | Multiplier for second-based intervals |
| `MINUTES` | `60000` | Multiplier for minute-based intervals |
| `HOURS` | `3600000` | Multiplier for hour-based intervals |
| `DAYS` | `86400000` | Multiplier for day-based intervals |
| `ONE_SECOND` ... `ONE_DAY` | (as above) | Aliases for readability when used directly (e.g. `wait(ONE_MINUTE)`) |

### olderThan

Check if a timestamp has aged past a threshold:

```typescript
import {olderThan, MINUTES} from '@xh/hoist/utils/datetime';

// Returns true if lastRefresh is more than 5 minutes ago (or null)
if (olderThan(lastRefresh, 5 * MINUTES)) {
    await this.refreshAsync();
}
```

### LocalDate

An immutable date class that explicitly excludes time and timezone information — the
client-side equivalent of Java's `LocalDate`. Useful for business-day and calendar-day data
where time zone should be explicitly ignored (e.g. trade dates, birthdays, holidays).

#### Memoization and Equality

Instances are memoized: only one object is ever created for a given calendar day. This enables
strict equality checks with `===`, making LocalDate safe to use as a Map key or in identity
comparisons:

```typescript
const a = LocalDate.get('2025-12-25');
const b = LocalDate.get('2025-12-25');
a === b;  // true — same instance

// Use as a Map key with confidence
const tradesByDate = new Map<LocalDate, Trade[]>();
tradesByDate.set(tradeDate, trades);
tradesByDate.get(LocalDate.get('2025-09-15'));  // works — same reference
```

#### Factory Methods

Always use factory methods — never `new`. The primary factory is `get()`, which accepts
`YYYY-MM-DD` or `YYYYMMDD` format strings. This is the standard way to create a LocalDate
from serialized server-side data:

```typescript
import {LocalDate} from '@xh/hoist/utils/datetime';

// get() — preferred. Accepts explicit date-only string formats
const maturity = LocalDate.get('2025-09-15');
const sameDay = LocalDate.get('20250915');       // YYYYMMDD also supported

// from() - accepts any moment-parseable input, including ISO timestamps.
// A timestamp becomes the calendar day of that instant in the browser's time zone,
// which can differ from the date written in the string. Use get() with the date part
// when you want the date as written
const fromTimestamp = LocalDate.from('2025-09-15T14:30:00Z');  // browser-local day

// Convenience factories
const today = LocalDate.today();
const appDay = LocalDate.currentAppDay();       // current day in app timezone
const serverDay = LocalDate.currentServerDay(); // current day in server timezone
```

#### Properties and Manipulation

All manipulation methods return new (memoized) LocalDate instances. Methods can be chained:

```typescript
const maturity = LocalDate.get('2025-09-15');
maturity.isoString;       // '2025-09-15'
maturity.dayOfWeek();     // 'Monday'
maturity.isWeekday;       // true

// Chain manipulation methods
maturity
    .subtract(5, 'days')   // 2025-09-10
    .nextWeekday()         // 2025-09-11
    .startOfMonth();       // 2025-09-01

// Business day navigation
maturity.nextWeekday();          // skip weekends
maturity.addWeekdays(5);         // advance 5 business days
maturity.currentOrNextWeekday(); // same day if weekday, else next Monday

// Comparison
maturity.diff(LocalDate.today(), 'days');

// Serializes as 'YYYY-MM-DD' via toJSON() — pass directly in fetch params
const startDate = LocalDate.today().startOfMonth();
XH.fetchJson({url: 'trades', params: {startDate}});
```

## JavaScript Utilities

Import from `@xh/hoist/utils/js`.

### Decorators

Hoist uses **TC39 Stage 3 modern decorators** (the `2023-11` spec revision, transpiled by SWC). TypeScript's
`experimentalDecorators` flag is **off**. This is the two-argument `(value, context)` API — any
custom decorator must use this signature. `@observable` and `@bindable` fields require the
`accessor` keyword; method/getter decorators below do not.

Class method decorators for common patterns:

| Decorator | Description |
|-----------|-------------|
| `@debounced(ms)` | Debounce method execution by the specified duration. Per-instance (not per-class) |
| `@computeOnce` | Cache the result of a zero-argument method or getter lazily. Ideal for immutable objects (used extensively by `LocalDate`) |
| `@logWithInfo` | Wrap method with `withInfo()` — times execution and logs to `console.log` |
| `@logWithDebug` | Wrap method with `withDebug()` — times execution and logs to `console.debug` |
| `@abstract` | Method throws if called directly — must be overridden by subclass |
| `@sharePendingPromise` | Concurrent calls to a Promise-returning method with the same arguments share a single pending Promise. Arguments must be JSON-serializable |

```typescript
class MyModel extends HoistModel {
    // Debounce search as user types
    @debounced(300)
    onSearchChange() {
        this.loadResultsAsync();
    }

    // Share a single pending request across concurrent callers
    @sharePendingPromise
    async fetchDetailAsync(id: string) {
        return XH.fetchService.fetchJson({url: `detail/${id}`});
    }
}
```

### Logging

Managed, structured logging utilities providing level-aware, formatted console output.
All `HoistBase` subclasses (models, services) get these as instance methods, automatically
prepending the class name as a source label:

```typescript
// In a HoistModel or HoistService — class name prepended automatically
this.logInfo('Loaded', positions.length, 'positions');
// → [PortfolioModel [7]] | Loaded | 2847 | positions

this.logWarn('Stale data - last refresh was', minutesAgo, 'minutes ago');
// → [PortfolioModel [7]] | Stale data - last refresh was | 12 | minutes ago

this.logDebug('Filter applied:', filter);
// → (no output at default log level — zero overhead)
```

#### Timed Execution

`withInfo()` and `withDebug()` wrap a function call with automatic timing. They work with
both sync and async functions, logging elapsed time on completion:

```typescript
// Time an async operation — returns the awaited result
const summary = await this.withInfo('Computing summary', () => this.computeSummaryAsync());
// → [PortfolioModel [7]] | Computing summary | 342ms

// withDebug for lower-priority sync timing — no logging overhead at default level
this.withDebug('Filtering records', () => {
    this.applyFilters();
});
```

For fetch calls or async work you are already composing, prefer the `Runner` chain's `logInfo()` /
`logDebug()` (e.g. `runner().logInfo('Loading positions').fetchJson({url})`) over wrapping the call
in `withInfo()` — it reads more fluently and integrates with spanning and tracking.

#### Log Levels

Levels ranked by severity: `error` > `warn` > `info` (default minimum) > `debug`.

Messages below the current minimum level are completely skipped — `logDebug()` and
`withDebug()` calls incur no formatting or output overhead at the default `info` level.
Use them freely to instrument code without worrying about production performance.

Adjust the level at runtime via the `XH` singleton:

```typescript
// Lower level to see debug output (resets on page refresh)
XH.setLogLevel('debug');

// Persist to localStorage for 30 minutes (survives refresh, max 1440 mins)
XH.setLogLevel('debug', 30);

// Convenience shortcut
XH.enableDebugLogging();        // equivalent to XH.setLogLevel('debug')
XH.enableDebugLogging(60);      // with persistence

// Check current level
XH.logLevel;                    // 'info' | 'debug' | 'warn' | 'error'
```

#### Standalone Usage

The logging functions can also be imported directly for use outside of `HoistBase` classes.
Pass a source label as the last argument:

```typescript
import {logInfo, warnIf} from '@xh/hoist/utils/js';

logInfo('Cache cleared', 'MyCacheHelper');
// → [MyCacheHelper] | Cache cleared

warnIf(!config.apiKey, 'No API key configured — requests will fail');
```

### Language Utilities

General-purpose helpers for objects, arrays, strings, and numbers:

| Function | Description |
|----------|-------------|
| `getOrCreate(obj, key, fn)` | Get cached value from object/Map/WeakMap, creating via `fn` if absent |
| `withDefault(...args)` | Return the first defined argument (useful for multi-level fallback defaults) |
| `throwIf(condition, msg)` | Throw exception if condition is truthy |
| `snapToZero(value, tolerance?)` | Return 0 for a number within a tolerance of zero (default `1e-6`), otherwise the value. Use before dividing by a computed total |
| `deepFreeze(obj)` | Recursively freeze objects, arrays, Maps, and Sets |
| `trimToDepth(obj, depth)` | Deep-copy with depth limit — nested content beyond `depth` replaced with `{...}` or `[...]` |
| `pluralize(s, count?, includeCount?)` | Pluralize a word, optionally matching a count |
| `singularize(s)` | Convert plural to singular |
| `ordinalize(n)` | Add ordinal suffix: `1` → `'1st'`, `11` → `'11th'` |
| `mergeDeep(target, ...sources)` | Deep merge objects (like lodash `merge` but arrays are replaced, not merged) |
| `executeIfFunction(v)` | Execute if function, otherwise return the value directly. Works with `Thunkable<T>` |
| `ensureUnique(arr, msg?)` | Throw if array has duplicate values |
| `createSingleton(clazz)` | Instantiate and cache a singleton on the class — used by HoistService/AppModel |

### DOM Utilities

```typescript
import {observeResize, consumeEvent, elemWithin, scrollIntoViewWithin} from '@xh/hoist/utils/js';

// Observe element resizing with debounce. In components, use the useOnResize hook instead
const observer = observeResize(
    (rect) => this.updateLayout(rect),
    myElement,
    {debounce: 100}
);

// Stop event propagation and prevent default in one call
consumeEvent(event);

// Check if click target is within a specific component
if (elemWithin(event.target, 'xh-grid-cell')) { /* ... */ }

// Scroll a list just far enough to show an item, without moving the page around it
scrollIntoViewWithin(itemEl, listEl, 'smooth');

// Stop observing when finished
observer.disconnect();
```

### Version Utilities

For checking compatibility between hoist-react and hoist-core versions:

```typescript
import {checkMinVersion, checkVersion} from '@xh/hoist/utils/js';

checkMinVersion('71.2.0', '70.0.0');  // true — 71.x meets 70.x minimum
checkVersion('71.2.0', '70.0.0', '72.0.0');  // true — within range
```

### Test Utilities

Helpers for applying `data-testid` attributes for test automation:

```typescript
import {TEST_ID, getTestId} from '@xh/hoist/utils/js';

// getTestId(propsOrString, suffix?) → 'myComponent-header'
getTestId('myComponent', 'header');
```

## React Utilities

Import from `@xh/hoist/utils/react`.

### Hooks

Custom React hooks for DOM observation and lifecycle:

| Hook | Description |
|------|-------------|
| `useOnMount(fn)` | Run once after component mounts |
| `useOnUnmount(fn)` | Run once after component unmounts |
| `useOnResize(fn, opts?)` | Run when element resizes. Returns a callback ref. Supports `debounce` option |
| `useOnVisibleChange(fn)` | Run when element visibility changes (0-size detection). Returns a callback ref |
| `useOnScroll(fn)` | Run on element scroll events. Returns a callback ref |
| `useCached(value, equalsFn)` | Return cached value if equality function returns true — provides stable references across renders |

#### useOnResize

Returns a callback ref — place it on the element to observe. The callback receives
a `DOMRectReadOnly` with the element's dimensions. A common pattern is tracking width to
switch between compact and full layouts:

```typescript
const myWidget = hoistCmp.factory<MyWidgetModel>({
    render({model}) {
        return panel({
            children: model.compactMode ? compactView() : fullView(),
            ref: useOnResize(({width}) => model.onResize(width))
        });
    }
});
```

#### useOnVisibleChange

Returns a callback ref that fires when an element's visibility changes (based on 0-size
detection). Useful for pausing expensive work (e.g. polling, rendering) when a component
is hidden in an inactive tab or collapsed panel:

```typescript
// Component — wire visibility into the model
const priceFeed = hoistCmp.factory<PriceFeedModel>({
    render({model}) {
        return panel({
            ref: useOnVisibleChange(visible => model.visible = visible),
            children: grid()
        });
    }
});

// Model — react to visibility changes
class PriceFeedModel extends HoistModel {
    @bindable accessor visible = false;

    override onLinked() {
        this.addReaction({
            track: () => this.visible,
            run: visible => {
                if (visible) {
                    this.subscribeToPrices();
                } else {
                    this.unsubscribeFromPrices();
                }
            }
        });
    }
}
```

Compose both hooks with `useComposedRefs` when a component needs to track both resize and
visibility. Use `composeRefs` only where hooks are not available:

```typescript
import {useComposedRefs, useOnResize, useOnVisibleChange} from '@xh/hoist/utils/react';

const ref = useComposedRefs(
    useOnVisibleChange(v => model.visible = v),
    useOnResize(({width}) => model.width = width)
);
return panel({ref, children: body()});
```

### Layout Prop Utilities

Split Hoist layout props (margin, padding, flex, dimensions) from non-layout props.
Used internally by Hoist components but available for custom components:

```typescript
import {getLayoutProps, getNonLayoutProps} from '@xh/hoist/utils/react';

const layoutStyle = getLayoutProps(props);   // {flex: '1', padding: '10px', ...}
const restProps = getNonLayoutProps(props);   // everything else
```

Numeric margin, padding, gap and dimension values become pixel strings (for example `10` →
`'10px'`). Numeric flex values become unitless strings.
The result is a style object. Apply it as the `style` of a DOM element, or spread it onto a
component that handles layout props. Never spread it onto a DOM element factory like `div`.

See [`/cmp/layout/` — Layout Props (BoxProps)](../cmp/layout/README.md#layout-props-boxprops)
for the full list of supported props and conversion details, and
[Supporting Layout Props in a Custom Component](../cmp/layout/README.md#supporting-layout-props-in-a-custom-component)
for the full authoring checklist.

### Other React Utilities

| Function | Description |
|----------|-------------|
| `createObservableRef()` | Create a ref that works as both a React ref object and callback ref, with a MobX-observable `current` property |
| `elementFromContent(content, addProps?)` | Create a React element from a `Content` value (element, HoistComponent, or render function) |

## Internal Utilities

Import from `@xh/hoist/utils/impl`. These helpers are marked `@internal` - for use within
hoist-react only, not by applications. Check here, alongside lodash, before writing a loop or
closure that does the same job.

| Function | Description |
|----------|-------------|
| `shallowEqualArrays(a, b)` | True if both arrays have the same length and identical (`===`) items in order |
| `shallowEqualObjects(a, b)` | True if both objects have the same keys with identical (`===`) values |
| `isOmitted(obj)` | Resolve an `omit` flag or thunk on a config object |
| `isMenuSeparator(it)` | True if a menu entry is a textless separator, in any supported form |
| `filterConsecutiveMenuSeparators()` | `Array.filter()` function dropping consecutive separators in Hoist and AG Grid menus |
| `filterConsecutiveToolbarSeparators()` | `Array.filter()` function dropping consecutive toolbar separators |
| `fmtTimeZone(name, offset)` | Format a time zone name with its UTC offset |

## Common Pitfalls

### LocalDate `new` construction

Always use factory methods (`LocalDate.get()`, `LocalDate.from()`, `LocalDate.today()`). The
constructor is private and direct instantiation bypasses the memoization cache that enables
`===` equality checks.

### Timer minimum interval

`Timer` enforces a minimum interval of 500ms. Shorter intervals are automatically clamped with
a console warning.

### `@debounced` on class methods only

The `@debounced` decorator creates per-instance debounced functions. It cannot be applied to
standalone functions.

### `mergeDeep` array handling

Unlike lodash's `merge`, `mergeDeep` replaces arrays entirely rather than merging them
element-by-element. This is intentional — array merging produces unexpected results in most
Hoist config-merging scenarios.

### Logging level default

The default minimum log level is `info`, meaning `logDebug()` calls are no-ops until the level
is lowered via `XH.setLogLevel('debug')` or `XH.enableDebugLogging()`. This is a performance
feature, not a bug.

## Related Packages

- [`/promise/`](../promise/README.md) — Promise extensions (`catchDefault`, `track`, `linkTo`,
  `timeout`) that complement the async utilities here
- [`/mobx/`](../mobx/README.md) — MobX integration including `@bindable` decorator
- [`/core/`](../core/README.md) — HoistBase (provides `logInfo()`/`addAutorun()` delegates),
  decorators reference
- [`/format/`](../format/README.md) — Formatting utilities for numbers, dates, and display
