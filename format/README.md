# Format Package

## Overview

The `/format/` package provides number, date, and miscellaneous formatting functions used
throughout Hoist applications. Given Hoist's focus on financial and enterprise applications,
number formatting is especially rich — supporting ledger-style accounting format, sign-based
color coding, automatic precision scaling, and labeled units (thousands, millions, billions).

The package exports three categories of tools for each data type:

- **Formatter functions** (e.g. `fmtNumber`) - take a value and options, return formatted output.
  Use these for ad-hoc, inline formatting in component render methods and business logic.

- **Renderer factories** (e.g. `numberRenderer`) - take options only and return a pre-configured
  function suitable for use as a grid column `renderer`. Use these for grid columns that need
  markup, and for other declarative configurations.

- **Text renderer factories** (e.g. `numberTextRenderer`) - take options only and return a function
  that always returns a string, for a grid column `textRenderer`. Prefer these for grid columns that
  show text.

For a format defined as data rather than in code, the package also offers
[named formats](#named-formats): a JSON-safe reference to one of these formatters and its options.

## Architecture

```
/format/
├── FormatNumber.ts   # Number formatting: fmtNumber, fmtPercent, fmtMillions, etc.
├── FormatDate.ts     # Date formatting: fmtDate, fmtDateTime, fmtCompactDate, etc.
├── RenderNumber.ts   # Number cell factories: numberRenderer, numberTextRenderer, etc.
├── RenderDate.ts     # Date cell factories: dateRenderer, dateTextRenderer, etc.
├── FormatMisc.ts     # Utilities: fmtSpan, fmtJson, capitalizeWords
├── FormatUtils.ts    # createRenderer() - the renderer factory utility, and TextRenderer
├── Formats.ts        # Named formats: the Formats registry and the FormatRef type
└── impl/
    ├── FormatRegistry.ts     # Registry behind Formats
    ├── FormatOptionSpecs.ts  # Option table behind validation and the JSON Schema
    └── Utils.ts              # Internal helpers (saveOriginal, ROUNDED_ZERO)
```

## Formatters vs Renderers

This is a key distinction for working with the format package.

### Formatter Functions

Formatter functions take a **value** and optional **options**, returning formatted output directly.
Use them in render methods, tooltips, and anywhere you have a value in hand:

```typescript
import {span} from '@xh/hoist/cmp/layout';
import {fmtNumber, fmtPercent, fmtDate} from '@xh/hoist/format';

// Inline formatting in a component
span(fmtNumber(totalRevenue, {precision: 0, prefix: '$'}))

// In a tooltip or label
const label = `Change: ${fmtPercent(pctChange, {precision: 0, withPlusSign: true})}`;

// Date formatting
const dateStr = fmtDate(trade.settleDate);
```

### Renderer Factories

Renderer factories take **options only** and return a pre-configured function `(value) => formattedOutput`.
This curried pattern is designed for grid column `renderer` props and other declarative configs
where the formatting options are known at definition time but the value arrives later. For a grid
column that shows only text, prefer the [text renderer factories](#text-renderer-factories) below.

```typescript
import {numberRenderer, dateRenderer, percentRenderer} from '@xh/hoist/format';

// In a grid column definition — renderer is called per-row with each cell value
const columns = [
    {field: 'tradeDate', renderer: dateRenderer()},
    {field: 'quantity',  renderer: numberRenderer({precision: 0, ledger: true})},
    {field: 'price',     renderer: numberRenderer({precision: 2})},
    {field: 'pnl',       renderer: numberRenderer({precision: 0, ledger: true, colorSpec: true})},
    {field: 'change',    renderer: percentRenderer({precision: 1, colorSpec: true, withSignGlyph: true})}
];
```

Each `fmt*` number and date formatter in this table has a renderer factory:

| Formatter | Renderer Factory |
|-----------|-----------------|
| `fmtNumber` | `numberRenderer` |
| `fmtThousands` | `thousandsRenderer` |
| `fmtMillions` | `millionsRenderer` |
| `fmtBillions` | `billionsRenderer` |
| `fmtQuantity` | `quantityRenderer` |
| `fmtPrice` | `priceRenderer` |
| `fmtPercent` | `percentRenderer` |
| `fmtDate` | `dateRenderer` |
| `fmtDateTime` | `dateTimeRenderer` |
| `fmtDateTimeSec` | `dateTimeSecRenderer` |
| `fmtTime` | `timeRenderer` |
| `fmtCompactDate` | `compactDateRenderer` |

Renderer factories are created via the `createRenderer()` utility, which simply curries the
corresponding formatter:

```typescript
// createRenderer(fmtNumber) produces:
//   (opts?) => (value) => fmtNumber(value, opts)
export const numberRenderer = createRenderer(fmtNumber);
```

### Text Renderer Factories

Text renderer factories take **options only**, as renderer factories do, but the function they
return always returns a **string**. Use it as a grid column's `textRenderer`. ag-Grid writes the
text into the cell, with no React component per cell, which makes this the cheaper path for numbers
and dates in grids. Every renderer factory above has a text renderer factory with the same prefix,
such as `numberTextRenderer` and `dateTextRenderer`. The built-in `number` and date column specs in
`@xh/hoist/cmp/grid` use them through a named `format`.

```typescript
import {numberTextRenderer, millionsTextRenderer, dateTextRenderer} from '@xh/hoist/format';

columns: [
    {field: 'pnl', textRenderer: numberTextRenderer({precision: 0, ledger: true, colorSpec: true})},
    {field: 'volume', textRenderer: millionsTextRenderer({precision: 1, label: true})},
    {field: 'tradeDate', textRenderer: dateTextRenderer('MMM D')}
]
```

A text renderer factory takes the options of its renderer counterpart, less those that need markup:

| Option | In a text renderer factory |
|--------|----------------------------|
| `colorSpec` | Class names only. Rules on the text renderer color the whole cell. Keep `numberRenderer` for inline styles |
| `ledger` | Supported. With `forceLedgerAlign` (the default), a cell class reserves the width of a `)` on values without one |
| `label` | Appended as plain text, with no `xh-units-label` span. `labelCls` is not supported |
| `nullDisplay`, `zeroDisplay` | Strings only |
| `tooltip` | Not supported. Set `Column.tooltip` instead, for example to `v => fmtNumberTooltip(v)` |
| `withSignGlyph`, `asHtml` | Not supported |

The option types enforce this table. A markup option or an element display value fails to compile,
also through a variable or a spread of shared renderer options.

The `colorSpec` and ledger rules ride on the returned function as `cellClassRules`. `Column` applies
them beneath its own `cellClassRules`, so a column rule for the same class name wins.

## Named Formats

A **format reference** (`FormatRef`) says "format this value with this Hoist formatter and these
options" as plain JSON data. Use it where a format is defined as data: stored in a document, sent
from a server, or generated. A reference is a name, or a flat object of a name plus options:

```typescript
'millions'
{name: 'millions', precision: 1}
{name: 'percent', precision: 2, withPlusSign: true, colorSpec: true}
{name: 'date', fmt: 'MMM D, YYYY'}
```

The `Formats` object formats with a reference, checks one, and registers app presets.

### Names

Each built-in name is the prefix of a renderer factory, and applies its `fmt*` function:

| Type | Names |
|------|-------|
| Number | `number`, `thousands`, `millions`, `billions`, `quantity`, `price`, `percent` |
| Date | `date`, `dateTime`, `dateTimeSec`, `time`, `compactDate` |

`Formats.names` lists every name now registered, built-ins included. `Formats.getBase(ref)`
returns the built-in format that a name or reference applies: the name itself for a built-in, the
`base` for a preset, and null for an unknown name.

### Options

The options of a reference are the options of its formatter that are plain JSON data. Function
options, React node values, `asHtml`, `originalValue` and `formatConfig` are not options of a
reference.

| Names | Options |
|-------|---------|
| Number names | `precision`, `zeroPad`, `withCommas`, `omitFourDigitComma`, `withPlusSign`, `withSignGlyph`, `ledger`, `forceLedgerAlign`, `strictZero`, `prefix`, `label`, `labelCls`, `colorSpec`, `nullDisplay`, `zeroDisplay`, `tooltip` |
| `quantity` | The number options, plus `useThousands`, `useMillions`, `useBillions`, `useTrillions`, `unscaledPrecision`, `lossless` |
| `date`, `dateTime`, `dateTimeSec`, `time` | `fmt`, `nullDisplay` |
| `compactDate` | `sameDayFmt`, `nearFmt`, `distantFmt`, `distantThreshold`, `nullDisplay` |

`nullDisplay` and `zeroDisplay` take strings only, and `tooltip` takes a boolean only. A
`colorSpec` takes a boolean, or a class name for each of `pos`, `neg` and `neutral`. It takes no
style objects. The types `NumberFormatRefOptions`, `QuantityFormatRefOptions`,
`DateFormatRefOptions` and `CompactDateFormatRefOptions` list them.

Every option also takes null, which Hoist treats as no value. `Formats` passes null to the
formatter as is, so `{name: 'number', precision: null}` formats as `fmtNumber(v, {precision: null})`,
with full precision.

A reference can add class names to a cell, so `labelCls` and the class names in a `colorSpec` take
only letters, digits, `_`, `-` and spaces.

Three options need markup, which plain text cannot draw: `withSignGlyph`, `labelCls` and
`tooltip`.

When it formats, `Formats` ignores an option that the formatter does not take. It also ignores an
option with a bad value, such as a `colorSpec` with a style object, and logs a console warning.

### Formatting and Outputs

`Formats.format(value, ref, opts?)` formats one value. `Formats.getFormatter(ref, opts?)` returns a
function of the value alone, and resolves the reference once. Both take an `output`:

| Output | Result |
|--------|--------|
| `'node'` (default) | What the `fmt*` function returns - a string or a React element |
| `'html'` | An HTML string, as with `asHtml: true` |
| `'text'` | Plain text, as from the `*TextRenderer` factories. Options that need markup are ignored |

```typescript
import {Formats} from '@xh/hoist/format';

Formats.format(-1234567, {name: 'millions', precision: 1, ledger: true}); // element: (1.2)
Formats.format(0.0456, 'percent', {output: 'text'});                      // '4.56%'

const fmtPnl = Formats.getFormatter({name: 'number', colorSpec: true}, {output: 'html'});
fmtPnl(1500); // '<span class="xh-pos-val" style="">1,500</span>'
```

The `fmt*` functions insert `prefix`, `label`, `labelCls`, `nullDisplay`, `zeroDisplay` and
`colorSpec` values into an HTML string as given, and a date `fmt` can add literal text. A
reference can come from a document that the app does not control, so the `'html'` output escapes
that text first.

An unknown name does not throw. `Formats` renders the value as plain text, and logs a warning once
per name.

### Grid Columns

A grid column takes a reference as its `format`. See [Grid](../cmp/grid/README.md#named-formats).

```typescript
columns: [
    {field: 'mktVal', format: {name: 'millions', precision: 1, ledger: true}},
    {field: 'tradeDate', format: 'date'}
]
```

### Presets

`Formats.register()` adds a preset - a name for a built-in format with options. `base` must be one
of the built-in names, and always names Hoist's stock formatter of that name, even after an app
replaces that name. A reference to the preset can add options, which apply over the preset's.

```typescript
Formats.register({name: 'pnl', base: 'number', precision: 0, ledger: true, colorSpec: true});

Formats.format(-1500, 'pnl');                       // (1,500) in red
Formats.format(-1500, {name: 'pnl', precision: 2}); // (1,500.00) in red
```

A name that already exists keeps its format, and Hoist logs a warning. Pass `{replace: true}` as
the second argument to replace it. That includes a built-in name, so an app can change what a
reference to `'millions'` renders:

```typescript
Formats.register({name: 'millions', base: 'millions', label: true}, {replace: true});
```

A preset with `base: 'millions'` still applies the stock millions formatter. A second
registration of an app preset with the same `base` updates it without a warning, as when hot
reload re-runs a module. `register()` throws for a bad `base` or a bad option.

Register presets at startup, before the app builds grid models. A grid column resolves its
`format` once, when it is created.

### Validation and the JSON Schema

`Formats.validate(ref, opts?)` returns a list of problems, empty for a valid reference. Each
problem leads with the path of the bad option. Pass `path` to nest the problems in a larger document:

```typescript
Formats.validate({name: 'millions', precision: 13, fmt: 'YYYY'}, {path: 'columns[2].format'});
// [
//   "columns[2].format.precision: must be 'auto', an integer from 0 to 12 or null",
//   "columns[2].format.fmt: not an option of 'millions' - expected precision, zeroPad, ..."
// ]
```

It reports a reference that is not a string or an object, an unknown name, an unknown option, an
option of another formatter, and a bad value.

Pass `type: 'number'` or `type: 'date'` to accept only names of that type. The number type covers
`number`, `thousands`, `millions`, `billions`, `quantity`, `price` and `percent`. The date type
covers `date`, `dateTime`, `dateTimeSec`, `time` and `compactDate`. A preset has the type of its
`base`. Use `type` where only one type of format suits the values:

```typescript
Formats.validate({name: 'date'}, {type: 'number', path: 'columns[2].format'});
// ["columns[2].format.name: 'date' is not a number format - expected one of number, thousands, ..."]
```

`Formats.getSchema(opts?)` returns a JSON Schema for a reference, with a one-line `description` of
each option. Hoist builds it on each call, so it lists the names registered at that time. It takes
the same `type` as `validate()`. The schema accepts and rejects the same references as
`validate()`, because one table of options and one list of types drive both.

## Number Formatting

Number formatting is the most heavily used part of this package. The core function `fmtNumber`
powers all number formatters, with convenience wrappers for common financial use cases.

### `fmtNumber(v, opts?)`

The primary number formatting function. All other number formatters delegate to it.

```typescript
fmtNumber(1234567)           // "1,234,567"
fmtNumber(0.0456)            // "0.0456"
fmtNumber(1234.5, {
    precision: 2,
    prefix: '$'
})                            // "$1,234.50"
```

Number formatters also accept a `bigint`, and format it as the nearest number. Digits are therefore
approximate outside the safe integer range. To show every digit, render the value as a string.

### NumberFormatOptions

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `precision` | `0-12 \| 'auto'` | `'auto'` | Decimal places. `'auto'` adjusts based on value magnitude |
| `zeroPad` | `boolean \| 0-12` | `true` when precision is fixed | Pad with trailing zeros. A number specifies minimum zeros without padding to full precision |
| `withCommas` | `boolean` | `true` | Include thousands separators |
| `omitFourDigitComma` | `boolean` | `false` | Skip comma for exactly 4-digit whole numbers (e.g. 1500 vs 1,500) |
| `ledger` | `boolean` | `false` | Wrap negative values in parentheses instead of showing minus sign |
| `forceLedgerAlign` | `boolean` | `true` | Add invisible placeholder after positive ledger values so digits align vertically in columns |
| `colorSpec` | `boolean \| ColorSpec` | `false` | Color output by sign. `true` for default red/green/grey classes |
| `withPlusSign` | `boolean` | `false` | Prepend `+` to positive values |
| `withSignGlyph` | `boolean` | `false` | Prepend ▴/▾ arrow glyphs by sign |
| `prefix` | `string` | `null` | String to prepend (e.g. `'$'`), placed between sign and digits |
| `label` | `string \| boolean` | `null` | String to append. `true` uses the formatter's default (e.g. `'m'` for `fmtMillions`) |
| `labelCls` | `string` | `'xh-units-label'` | CSS class for label `<span>` |
| `tooltip` | `boolean \| (v) => string` | `null` | `true` for auto-tooltip showing full-precision original value |
| `strictZero` | `boolean` | `true` | If false, values that round to zero at the given precision display as zero (using `zeroDisplay` if set) |
| `nullDisplay` | `ReactNode` | `''` | Display value for null/undefined input |
| `zeroDisplay` | `ReactNode` | `null` | Display value for zero input |
| `asHtml` | `boolean` | `false` | Return HTML string instead of React element |

### Auto-Precision

When `precision` is `'auto'` (the default), `fmtNumber` selects precision based on value magnitude:

| Value Range | Precision |
|-------------|-----------|
| 0 | 2 |
| < 0.01 | 6 |
| < 100 | 4 |
| < 10,000 | 2 |
| >= 10,000 | 0 |

This provides sensible defaults for display, but many application column specs set an explicit
precision based on business requirements and to ensure consistent alignment within a column.

### Ledger Format

Ledger format is standard in financial applications — negative values are wrapped in parentheses
rather than prefixed with a minus sign. This is one of the most commonly used options in Hoist apps.

```typescript
fmtNumber(-1234.56, {precision: 2, ledger: true})   // "(1,234.56)"
fmtNumber(1234.56,  {precision: 2, ledger: true})    // "1,234.56 "  (with alignment placeholder)
```

The `forceLedgerAlign` option (default `true`) adds an invisible `)` placeholder after positive
values so that digits in a column of mixed positive/negative numbers align vertically. Set it to
`false` when formatting standalone values outside of a columnar context.

Real-world example — a currency column with ledger formatting:

```typescript
import {numberTextRenderer} from '@xh/hoist/format';
import {ColumnSpec, ExcelFormat} from '@xh/hoist/cmp/grid';

const ccyValueCol: ColumnSpec = {
    align: 'right',
    excelFormat: ExcelFormat.LEDGER_2DP,
    textRenderer: numberTextRenderer({
        precision: 2,
        ledger: true,
        forceLedgerAlign: false,
        nullDisplay: '-'
    }),
    width: 120
};
```

### ColorSpec

The `colorSpec` option applies CSS classes or inline styles based on the sign of the value.
Set to `true` for Hoist's default color classes, or provide a `ColorSpec` object with custom
classes or `CSSProperties`:

```typescript
interface ColorSpec {
    pos?: string | CSSProperties;      // Applied to positive values
    neg?: string | CSSProperties;      // Applied to negative values
    neutral?: string | CSSProperties;  // Applied to zero values
}
```

Default classes (when `colorSpec: true`): `xh-pos-val`, `xh-neg-val`, `xh-neutral-val`.

```typescript
// Default color classes — green for positive, red for negative
numberRenderer({precision: 0, ledger: true, colorSpec: true})

// Custom: use intent classes for specific semantic meaning
fmtNumber(overdueAmount, {prefix: '$', colorSpec: {pos: 'xh-intent-danger'}})

// Custom: inline CSS styles instead of classes
fmtNumber(value, {colorSpec: {pos: {color: '#00aa00'}, neg: {color: '#cc0000'}}})
```

Text renderers accept class names only. To share one spec between the two kinds, type it as
a `ColorClassSpec`, which holds a class name per sign:

```typescript
const pnlColors: ColorClassSpec = {pos: 'app-gain', neg: 'app-loss'};

numberRenderer({precision: 0, colorSpec: pnlColors})
numberTextRenderer({precision: 0, colorSpec: pnlColors})
```

ColorSpec is commonly combined with `ledger`, `withPlusSign`, or `withSignGlyph` for financial
P&L columns:

```typescript
// P&L column
const pnlCol: ColumnSpec = {
    field: {name: 'pnl', type: 'number'},
    headerName: 'P&L',
    align: 'right',
    width: 130,
    absSort: true,
    tooltip: val => fmtNumberTooltip(val, {ledger: true}),
    textRenderer: numberTextRenderer({
        precision: 0,
        ledger: true,
        colorSpec: true
    })
};
```

### zeroPad

Controls trailing zero behavior. Can be `true`, `false`, or a number specifying a minimum
number of decimal places to pad to (without extending all the way to full `precision`):

```typescript
// precision: 4, zeroPad: true  → "1.2000"
// precision: 4, zeroPad: 2     → "1.20" (but "1.234" stays "1.234")
// precision: 4, zeroPad: false → "1.2"
```

When `precision` is a fixed number, `zeroPad` defaults to `true`. When `precision` is `'auto'`,
`zeroPad` defaults to `false`. A `zeroPad` of `0` is the same as `false`.

### Rounding

Digits match `Intl.NumberFormat` for `en-US`. Values round half away from
zero on their decimal digits, for both signs: `2.5` gives `3`, `-2.5` gives `-3`, and `1.005` at 2
places gives `1.01`. Near a tie, Hoist shifts the decimal point before it rounds, which absorbs most
float error from arithmetic. So `fmtPercent(0.0045, {precision: 1})` gives `"0.5%"`, although
`0.0045 * 100` is `0.44999999999999996` in floating point.

`Infinity` renders as `∞`. A string renders as JavaScript's `Number()` reads it, so `'1234.5'`
formats and `'1,234.5'` renders as `NaN`. Parse formatted text with `parseNumber()` first.

### Convenience Number Formatters

These wrap `fmtNumber` with pre-applied scaling and defaults for common financial use cases:

#### `fmtThousands(v, opts?)` / `fmtMillions(v, opts?)` / `fmtBillions(v, opts?)`

Divide value by the corresponding scale factor before formatting. When `label: true`, auto-appends
`'k'`, `'m'`, or `'b'` respectively.

```typescript
fmtMillions(2500000, {precision: 1, label: true})   // "2.5m"
fmtThousands(45000, {precision: 0, label: true})     // "45k"
fmtBillions(1200000000, {precision: 2, label: true}) // "1.20b"
```

Example of a market value column, in millions:

```typescript
import {ColumnSpec} from '@xh/hoist/cmp/grid';
import {millionsTextRenderer, fmtNumberTooltip} from '@xh/hoist/format';

const mktValCol: ColumnSpec = {
    field: {name: 'mktVal', type: 'number'},
    headerName: 'Mkt Value (m)',
    align: 'right',
    width: 130,
    absSort: true,
    tooltip: val => fmtNumberTooltip(val, {ledger: true}),
    textRenderer: millionsTextRenderer({precision: 3, ledger: true})
};
```

#### `fmtQuantity(v, opts?)`

Compacts a value into the largest unit it fills. Applied defaults include `ledger: true` and
`label: true`.

`precision` sets the decimal places of a value shown in a unit, such as `2.50m`.
`unscaledPrecision` sets those of an unscaled value, shown without a unit, such as `1,234.5`.
`lossless` shows a value in a unit only if it fits at `precision`. Otherwise the value stays
unscaled and keeps all its digits, unless `unscaledPrecision` is set.

```typescript
fmtQuantity(500000)       // "500,000"
fmtQuantity(2500000)      // "2.50m"
fmtQuantity(1200000000)   // "1.20b"
fmtQuantity(999999999)    // "1.00b"
fmtQuantity(48500, {useThousands: true})   // "48.50k"
fmtQuantity(1200000000, {label: ' USD'})   // "1.20b USD"
fmtQuantity(1243000, {precision: 3})      // "1.243m"
fmtQuantity(999999, {precision: 3})       // "999,999"
fmtQuantity(1234.5, {unscaledPrecision: 1})   // "1,234.5"
fmtQuantity(7120000, {lossless: true})    // "7.12m"
fmtQuantity(7123456, {lossless: true})    // "7,123,456"
```

| Option | Default | Description |
|--------|---------|-------------|
| `useThousands` | `false` | Compact values of 1,000 or more into thousands (k) |
| `useMillions` | `true` | Compact values of 1 million or more into millions (m) |
| `useBillions` | `true` | Compact values of 1 billion or more into billions (b) |
| `useTrillions` | `false` | Compact values of 1 trillion or more into trillions (t) |
| `precision` | 2, or all digits with `lossless` | Decimal places of a value shown in a unit |
| `unscaledPrecision` | 0, or all digits with `lossless` | Decimal places of a value shown without a unit. Set it to show decimals on fractional quantities |
| `lossless` | `false` | Show a value in a unit only if it fits at `precision` |

Each unit starts at 1 of itself. A value that would round to 1,000 of one unit takes the next
enabled unit. A string `label` follows the unit.

#### `fmtPrice(v, opts?)`

Formats a market price with intelligent precision. When `precision` is not set, it uses 2 decimal
places if the absolute value is non-zero and under 1000, and 0 otherwise.

```typescript
fmtPrice(42.5)     // "42.50"
fmtPrice(1500)     // "1,500"
```

#### `fmtPercent(v, opts?)`

Multiplies value by 100 and appends `%`. This matches Excel's percentage formatting — pass the
raw decimal ratio, not a pre-multiplied value.

```typescript
fmtPercent(0.456)                            // "45.60%"
fmtPercent(0.456, {precision: 0})            // "46%"
fmtPercent(-0.032, {
    precision: 1,
    colorSpec: true,
    withSignGlyph: true
})                                            // "▾3.2%" (in red)
```

Real-world example — a delta column with color and sign glyphs:

```typescript
import {percentRenderer} from '@xh/hoist/format';

{
    field: {name: 'deltaPeriod', type: 'number'},
    renderer: percentRenderer({
        precision: 0,
        colorSpec: true,
        withSignGlyph: true,
        nullDisplay: '-'
    })
}
```

#### `fmtNumberTooltip(v, opts?)`

Renders a minimally formatted, full-precision number for use in tooltips. Supports only the
`ledger` option. Returns an HTML string (`asHtml: true`).

```typescript
// Commonly used for grid column tooltips alongside a scaled or rounded formatter
tooltip: val => fmtNumberTooltip(val, {ledger: true}),
textRenderer: millionsTextRenderer({precision: 3, ledger: true})
```

### `parseNumber(value)`

Parses shorthand number strings with k/m/b suffixes back to numeric values. Useful for inputs
that accept shorthand entry:

```typescript
parseNumber('1.5k')    // 1500
parseNumber('2.5m')    // 2500000
parseNumber('0.5b')    // 500000000
parseNumber('1,234')   // 1234
```

## Date Formatting

Hoist defaults to the unambiguous `YYYY-MM-DD` date format (ISO 8601). XH recommends this format
for most applications — it sorts naturally, avoids confusion between month/day ordering conventions,
and is internationally understood. **Avoid** the US-centric `MM/DD/YYYY` format, which is
ambiguous and easily misread in international or multi-region contexts.

### Format Constants

| Constant | Value | Example Output |
|----------|-------|----------------|
| `DATE_FMT` | `'YYYY-MM-DD'` | 2026-02-08 |
| `DATETIME_FMT` | `'YYYY-MM-DD h:mma'` | 2026-02-08 3:45pm |
| `DATETIMESEC_FMT` | `'YYYY-MM-DD h:mm:ssa'` | 2026-02-08 3:45:30pm |
| `TIME_FMT` | `'h:mma'` | 3:45pm |
| `MONTH_DAY_FMT` | `'MMM D'` | Feb 8 |

### Core Date Formatters

| Function | Default Format | Description |
|----------|---------------|-------------|
| `fmtDate(v, opts?)` | `'YYYY-MM-DD'` | Standard date |
| `fmtDateTime(v, opts?)` | `'YYYY-MM-DD h:mma'` | Date with time |
| `fmtDateTimeSec(v, opts?)` | `'YYYY-MM-DD h:mm:ssa'` | Date with time and seconds |
| `fmtTime(v, opts?)` | `'h:mma'` | Time only |
| `fmtCompactDate(v, opts?)` | _(varies)_ | Adaptive format based on distance from today |

All accept `Date`, MomentJS, `LocalDate`, string, or numeric timestamp inputs.

### DateFormatOptions

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `fmt` | `string` | _(varies by function)_ | MomentJS format string |
| `nullDisplay` | `ReactNode` | `''` | Display value for null input |
| `tooltip` | `(v) => string` | `null` | Tooltip generator function |
| `asHtml` | `boolean` | `false` | Return HTML string instead of React element |

Options can be passed as a string shorthand for `fmt`:

```typescript
fmtDate(date, 'MM/DD/YYYY')              // shorthand
fmtDate(date, {fmt: 'MM/DD/YYYY'})       // equivalent
```

### `fmtCompactDate(v, opts?)`

Intelligently selects a format based on how far the date is from today, showing more detail for
recent dates and falling back to the full date for older ones. This is a good choice for columns
or displays where space is limited and recency matters more than a consistent format.

The formatter classifies dates into three buckets:

| Distance | Default Format | Example (if today is 2026-02-08) |
|----------|---------------|----------------------------------|
| Same day | `'h:mma'` for Date/Moment, `'MMM D'` for LocalDate | `3:45pm` |
| Within `distantThreshold` months (default 6) | `'MMM D'` | `Jan 15` |
| Beyond `distantThreshold` months | `'YYYY-MM-DD'` | `2025-03-22` |

**CompactDateFormatOptions:**

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `sameDayFmt` | `string` | `'h:mma'` / `'MMM D'` | Format for today. Defaults differ for Date vs LocalDate |
| `nearFmt` | `string` | `'MMM D'` | Format for dates within the threshold |
| `distantFmt` | `string` | `'YYYY-MM-DD'` | Format for dates beyond the threshold |
| `distantThreshold` | `number` | `6` | Number of months (before and after today) to consider "near" |

```typescript
import {fmtCompactDate, compactDateTextRenderer} from '@xh/hoist/format';
import {LocalDate} from '@xh/hoist/utils/datetime';

// Assuming today is 2026-02-08:
fmtCompactDate(new Date('2026-02-08T15:45:00'))  // "3:45pm"    (same day → time only)
fmtCompactDate(new Date('2026-01-15T10:00:00'))  // "Jan 15"    (last month → month + day)
fmtCompactDate(new Date('2025-03-22T10:00:00'))  // "2025-03-22" (11 months ago → full date)

// LocalDate same-day defaults to 'MMM D' since there is no time component
fmtCompactDate(LocalDate.today())                // "Feb 8"

// Use as a column formatter for activity/event timestamps
{field: 'lastActivity', textRenderer: compactDateTextRenderer()}

// Custom thresholds - e.g. show full date after only 2 months
{field: 'updatedDate', textRenderer: compactDateTextRenderer({distantThreshold: 2})}
```

### Timestamp Utilities

#### `withFormattedTimestamps(obj, config?)`

Creates a copy of a plain object with timestamp values replaced by formatted strings. Identifies
timestamp properties by key suffix matching (default: keys ending in `'time'`, `'date'`, or
`'timestamp'`). Used primarily by the Hoist Admin Console; useful for formatting debug data.

#### `timestampReplacer(config?)`

Returns a replacer function for `JSON.stringify()` that formats timestamps inline.

## Miscellaneous Formatting

### `fmtSpan(v, opts?)`

Wraps a value in a styled `<span>`:

```typescript
fmtSpan('Active', {className: 'status-active', style: {fontWeight: 'bold'}})
```

Options: `className`, `style`, `title`, `leadSpc`, `trailSpc`, `asHtml`.

### `fmtJson(v, opts?)`

Pretty-prints a JSON string or object with configurable indentation:

```typescript
fmtJson({a: 1, b: 2})           // Formatted with 2-space indent (default)
fmtJson(jsonString, {space: 4}) // 4-space indent
```

### `capitalizeWords(str)`

Capitalizes the first letter of each space-separated word and lower-cases the rest.

## Common Patterns

### Defining Reusable Column Specs

The most common pattern across Hoist applications is defining shared column specs in a central
module, pairing formatters with matching `ExcelFormat` values for consistent display and export:

```typescript
import {numberTextRenderer, dateTextRenderer} from '@xh/hoist/format';
import {ColumnSpec, ExcelFormat} from '@xh/hoist/cmp/grid';

// Shared column definitions
export const hoursCol: ColumnSpec = {
    field: {name: 'hours', type: 'number'},
    excelFormat: ExcelFormat.NUM_2DP,
    textRenderer: numberTextRenderer({precision: 2, nullDisplay: '-'})
};

export const dueDateCol: ColumnSpec = {
    field: {name: 'dueDate', type: 'localDate'},
    headerName: 'Due',
    textRenderer: dateTextRenderer()
};
```

### Building App-Specific Formatters

Applications often wrap `fmtNumber` in app-specific functions that add domain conventions
(currency prefixes, custom scaling thresholds, masking):

```typescript
import {span} from '@xh/hoist/cmp/layout';
import {fmtNumber, NumberFormatOptions} from '@xh/hoist/format';

// App-specific money formatter with scaling
export function fmtMoney(v: number, opts: NumberFormatOptions = {}) {
    if (v == null) v = 0;
    return v >= 1000000
        ? fmtNumber(v / 1000, {precision: 0, prefix: '$', ...opts, label: 'k'})
        : fmtNumber(v, {precision: 0, prefix: '$', ...opts});
}

// Use in components
span(fmtMoney(summary.openAmount))
```

A grid column that switches scale by an app setting needs a wrapper text renderer that picks the
current scale on each call. The column reads `cellClassRules` once, when it is created, so give the
wrapper rules that defer to the current one. Refresh the column's cells when the setting changes, for
example with `gridModel.agApi?.refreshCells({columns: ['pnl'], force: true})`.

```typescript
import {XH} from '@xh/hoist/core';
import {millionsTextRenderer, thousandsTextRenderer, type TextRenderer} from '@xh/hoist/format';
import {mapValues} from 'lodash';

const opts = {precision: 1, ledger: true, colorSpec: true, label: true} as const,
    inMillions = millionsTextRenderer(opts),
    inThousands = thousandsTextRenderer(opts),
    current = () => (XH.getPref('pnlInMillions') ? inMillions : inThousands);

export const pnlTextRenderer: TextRenderer<number> = v => current()(v);

pnlTextRenderer.cellClassRules = mapValues(
    inMillions.cellClassRules,
    (_, cls) => params => current().cellClassRules[cls](params)
);
```

### Currency with Unit Labels

Financial apps frequently display values with dynamic currency labels:

```typescript
// Currency amount with dynamic code label
import {fmtNumber} from '@xh/hoist/format';

fmtNumber(amount, {
    precision: 0,
    label: currency.code,     // e.g. 'USD', 'EUR'
    ledger: true
})
```

### Custom Date Formats in Columns

```typescript
// Day-of-week column using custom MomentJS format string
const dayOfWeekCol: ColumnSpec = {
    colId: 'trade_date_day',
    field: {name: 'trade_date', type: 'localDate'},
    displayName: 'Day of Week',
    textRenderer: dateTextRenderer({fmt: 'dddd'})
};
```

## Localization

Hoist does not yet offer built-in localization, but it is on the roadmap. Today it assumes English
and US conventions: its own UI text (buttons, menus, prompts) is English, `fmtDate()` uses MomentJS's
default `en` locale, `fmtNumber()` formats digits as `Intl.NumberFormat` does for `en-US`, and the
calendars of both desktop and mobile `DateInput` default to the `en-US` locale. An app can pass
another `locale` in `dayPickerProps`. Each of these libraries - along with ag-Grid and Highcharts -
supports other locales, so localizing a Hoist app is achievable, but it means coordinating all of
them and is not yet a turnkey setting.

## Related Packages

- [`/cmp/grid/`](../cmp/grid/README.md) - GridModel columns use formatters and renderers extensively
- [`/data/`](../data/README.md) - Field types determine appropriate formatters
- [`/core/`](../core/README.md) - HoistModel, hoistCmp for component integration
