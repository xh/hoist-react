# Promise Package

## Overview

The `/promise/` package extends the global `Promise` prototype with Hoist-specific methods for
error handling, activity tracking, UI masking, and timeouts. It also provides standalone utility
functions for starting and managing promise chains.

The `track`, `linkTo`, `tap`, `wait` and `timeout` extensions are chainable and preserve the
original promise's resolved value. They add cross-cutting behavior without changing the data
flowing through the chain. `thenAction` resolves with its callback's result. The `catch` variants
pass a fulfilled value through and resolve with their handler's result when they catch an error.

```
/promise/
├── Promise.ts    # Standalone functions + prototype extensions
└── index.ts
```

## Standalone Functions

Import from `@xh/hoist/promise`.

### wait

Return a promise that resolves after a specified delay. A lightweight way to start a promise
chain or introduce a pause:

```typescript
import {wait} from '@xh/hoist/promise';

// Start a chain with an initial delay
await wait(500);
doSomething();

// Equivalent to setTimeout but promise-based
wait(1000).then(() => refreshUI());
```

### waitFor

Return a promise that resolves when a condition becomes true, polling at a configurable
interval. Rejects with a timeout exception if the condition is not met in time:

```typescript
import {waitFor} from '@xh/hoist/promise';

// Wait for a model to finish loading
await waitFor(() => model.lastLoadCompleted != null, {interval: 100, timeout: 10000});

// Defaults: interval=50ms, timeout=5000ms
await waitFor(() => !!document.querySelector('.my-element'));
```

### resolve / never

```typescript
import {resolve, never} from '@xh/hoist/promise';

resolve('value');   // Promise that resolves immediately with the given value
never();            // Promise that never resolves — e.g. to halt an async operation pending app reload
```

## Promise Prototype Extensions

These methods are available on every Promise instance. They are added to `Promise.prototype`
at import time and declared globally via TypeScript's module augmentation.

### Error Handling

#### catchDefault

Delegates to Hoist's centralized exception handler (`XH.handleException()`) for convention-driven
logging and alerting. Best suited for fire-and-forget contexts where no subsequent code depends on
the resolved value -- e.g. button click handlers or standalone save calls.

**Avoid** using `catchDefault()` with `await` when code continues after the call. On rejection,
`catchDefault()` handles the error and returns `undefined`, allowing subsequent code to run with
an unexpected `undefined` value. Use a `try/catch` block instead when further code depends on the
result. See [Error Handling: Common Pitfalls](../docs/error-handling.md#common-pitfalls) for
details.

```typescript
// Button click handler -- fire-and-forget, ideal for catchDefault
onSubmitClick() {
    this.submitOrderAsync()
        .catchDefault({alertType: 'toast'});
}

// With options — same as XH.handleException options
this.refreshCacheAsync()
    .catchDefault({showAlert: false});              // log only, no dialog
```

#### catchWhen / catchDefaultWhen

Selectively catch exceptions by name or predicate, re-throwing anything that doesn't match:

```typescript
// Catch by predicate - handler is optional, omit to silently swallow.
// The selector receives an `unknown` value, so cast it to read its properties.
fetchAsync()
    .catchWhen(e => (e as FetchException).isFetchAborted);   // swallow aborts, return undefined

// Catch by predicate with handler
fetchAsync()
    .catchWhen(
        e => (e as FetchException).httpStatus === 404,
        () => this.showNotFound()
    );

// Catch by exception name
fetchAsync()
    .catchWhen('ValidationException', e => this.showValidationErrors(e));

// Catch with default handler, only for matching exceptions
fetchAsync()
    .catchDefaultWhen(e => (e as FetchException).httpStatus === 404, {alertType: 'toast'});
```

`FetchException` is exported from `@xh/hoist/svc`.

The `selector` parameter accepts:
- A function `(e: unknown) => boolean` - filter by any exception property
- A string or array of strings — match against `e.name`

### Activity Tracking

#### track

Record a promise's execution with timing via Hoist's activity tracking system
(`XH.track()`). Captures start time, elapsed duration, and exception details if rejected:

```typescript
// Simple message
this.loadPortfolioAsync()
    .track('Loaded portfolio');

// Full TrackOptions
this.savePositionAsync(positionId)
    .track({
        category: 'Trading',
        message: 'Saved position',
        data: {positionId}
    });
```

Routine exceptions (those marked `isRoutine`) are not tracked. Elapsed time is nulled out if
an interactive re-login that took more than 2 seconds completed during the promise's execution.

### UI Masking

#### linkTo

Link a promise to a `TaskObserver` to coordinate loading masks and progress messages:

```typescript
import {TaskObserver} from '@xh/hoist/core';

// In a model
loadTask = TaskObserver.trackLast();

async fetchPositionsAsync() {
    return this.runner().linkTo(this.loadTask).fetchJson({url: 'positions'});
}

// With a message shown on the mask
fetchAsync()
    .linkTo({observer: this.loadTask, message: 'Loading positions...'});

// Conditionally skip masking
fetchAsync()
    .linkTo({observer: this.loadTask, omit: () => this.isBackgroundRefresh});
```

`linkTo()` and the other extensions are building blocks. In models, compose them with the `Runner`
chain from `HoistBase.runner()` - see [The Runner chain](../docs/telemetry.md#the-runner-chain).

The most common pattern is passing the `TaskObserver` to a Panel's `mask` prop:

```typescript
panel({
    mask: this.loadTask,
    children: [/* ... */]
})
```

### Timing

#### timeout

Reject if a promise doesn't settle within the specified interval:

```typescript
// Simple timeout in ms
fetchSlowServiceAsync()
    .timeout(30000);

// With custom error message
fetchSlowServiceAsync()
    .timeout({interval: 30000, message: 'Service timed out'});
```

Throws `Exception.timeout()` on expiration.

#### wait (instance method)

Introduce a delay after a promise settles, passing through the original value or rejection:

```typescript
// Delay before proceeding to the next step
this.saveAsync()
    .wait(500)
    .then(() => this.refreshAsync());
```

### MobX Integration

#### thenAction

Wraps the `then` callback in a MobX `action()`, required when a Promise chain modifies
MobX observables:

```typescript
fetchAsync()
    .thenAction(data => {
        this.records = data;     // modifying @observable
        this.loading = false;    // modifying @observable
    });
```

**Avoid:** Using `thenAction` when you can use `async/await` with `runInAction()` for the writes
after each `await` instead - it's more readable. See the Standard Load Pattern below.

### Pass-through

#### tap

Execute a side-effect function without changing the value flowing through the chain:

```typescript
fetchAsync()
    .tap(data => console.log('Received', data.length, 'records'))
    .then(data => processData(data));  // data is unchanged
```

## Common Patterns

### Standard Load Pattern

> See [Telemetry & Observability](../docs/telemetry.md) for the full `Runner` chain reference.

The most common load pattern in Hoist applications: load data, mask the UI, and track for monitoring.
Compose these via the fluent `Runner` chain on `HoistBase`, which wraps the promise extensions
documented above.

Catch errors in `doLoadAsync()` yourself. `LoadSupport` records an exception on `lastLoadException`
and logs it to the console, but it does not show it to the user. See
[Error Handling in doLoadAsync](../docs/error-handling.md#error-handling-in-doloadasync).

```typescript
async doLoadAsync(loadSpec) {
    try {
        const data = await this.runner({loadSpec})
            .linkTo(this.loadTask)
            .track({category: 'Portfolio', message: 'Loaded positions'})
            .fetchJson({url: 'positions'});
        if (loadSpec.isStale) return;

        runInAction(() => this.updatePositions(data));
    } catch (e) {
        if (loadSpec.isStale || loadSpec.isAutoRefresh) return;
        XH.handleException(e);
    }
}
```

### Conditional Error Handling

Handle expected errors gracefully while letting unexpected ones bubble to the default handler:

```typescript
this.submitOrderAsync()
    .catchWhen('ValidationException', e => {
        this.showValidationErrors((e as HoistException).message);
    })
    .catchDefault();  // everything else gets standard handling
```

`HoistException` is a type exported from `@xh/hoist/exception`.

## Common Pitfalls

### `catchDefault` order matters

`catchDefault()` should be the *last* handler in the chain. With the `Runner` chain, `linkTo()` and
`track()` are builder methods and `catchDefault()` goes on the promise the terminal returns:

```typescript
this.runner()
    .linkTo(this.loadTask)
    .track('Loaded positions')
    .fetchJson({url: 'positions'})
    .catchDefault();
```

Applying `catchDefault()` earlier, e.g. within a `run()` fn, handles the failure before `track()`
sees it, so tracking records a success.

### `thenAction` vs `async/await`

`@action` on an `async` method covers only the code before its first `await`. Wrap observable
writes after an `await` in `runInAction()` or call a separate `@action` method. Assigning a
`@bindable` property needs no wrapper, because its setter already runs in an action. `thenAction`
is the equivalent for a raw `.then()` chain.

### `@managed` on TaskObserver

`TaskObserver` needs no cleanup, so `@managed` is unnecessary - a plain property is sufficient.

## Related Packages

- [`/utils/async/`](../utils/README.md#async-utilities) — Timer and non-blocking loop utilities
- [`/core/`](../core/README.md) — TaskObserver, TrackOptions, ExceptionHandlerOptions,
  XH.handleException
- [`/mobx/`](../mobx/README.md) — MobX `action` used by `thenAction`
