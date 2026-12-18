/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import type {ReactNode} from 'react';
import type {ColorClassSpec, NumberFormatOptions, QuantityFormatOptions} from './FormatNumber';
import {formatRegistry} from './impl/FormatRegistry';
import type {CompactDateTextRendererOptions, DateTextRendererOptions} from './RenderDate';
import type {NumberTextRendererOptions} from './RenderNumber';

/**
 * A JSON-safe reference to a named format: a format name, or an object with a `name` and the
 * options of that format. Use it where a format is defined as data - stored, sent from a server,
 * or generated - rather than in code.
 *
 * ```typescript
 * 'millions'
 * {name: 'millions', precision: 1}
 * {name: 'percent', precision: 2, withPlusSign: true, colorSpec: true}
 * {name: 'date', fmt: 'MMM D, YYYY'}
 * ```
 *
 * See {@link Formats} for the names and how to format with a reference.
 */
export type FormatRef = FormatName | (FormatRefOptions & {name: FormatName});

/** Names of the formats that Hoist ships. */
export type BuiltInFormatName =
    | 'number'
    | 'thousands'
    | 'millions'
    | 'billions'
    | 'quantity'
    | 'price'
    | 'percent'
    | 'date'
    | 'dateTime'
    | 'dateTimeSec'
    | 'time'
    | 'compactDate';

/**
 * Name of a format: a built-in name, or the name of a preset that the app registers. Any string
 * is valid, and an editor suggests the built-in names.
 */
export type FormatName = BuiltInFormatName | (string & {});

/**
 * Options of a reference to a number format - those of {@link NumberFormatOptions} that are plain
 * JSON data.
 */
export interface NumberFormatRefOptions
    extends
        Pick<
            NumberTextRendererOptions,
            | 'precision'
            | 'zeroPad'
            | 'withCommas'
            | 'omitFourDigitComma'
            | 'withPlusSign'
            | 'ledger'
            | 'forceLedgerAlign'
            | 'strictZero'
            | 'prefix'
            | 'label'
            | 'nullDisplay'
            | 'zeroDisplay'
        >,
        Pick<NumberFormatOptions, 'withSignGlyph' | 'labelCls'> {
    /**
     * True to color values by sign with Hoist's default classes, or the CSS class for each sign.
     * Class names only - a reference cannot carry a style object.
     */
    colorSpec?: boolean | ColorClassSpec;

    /** True to show a tooltip with the minimally formatted original value. */
    tooltip?: Extract<NumberFormatOptions['tooltip'], boolean>;
}

/** Options of a reference to the `quantity` format. */
export interface QuantityFormatRefOptions
    extends
        NumberFormatRefOptions,
        Pick<
            QuantityFormatOptions,
            | 'useThousands'
            | 'useMillions'
            | 'useBillions'
            | 'useTrillions'
            | 'unscaledPrecision'
            | 'lossless'
        > {}

/** Options of a reference to the `date`, `dateTime`, `dateTimeSec` and `time` formats. */
export type DateFormatRefOptions = Pick<DateTextRendererOptions, 'fmt' | 'nullDisplay'>;

/** Options of a reference to the `compactDate` format. */
export type CompactDateFormatRefOptions = Pick<
    CompactDateTextRendererOptions,
    'sameDayFmt' | 'nearFmt' | 'distantFmt' | 'distantThreshold' | 'nullDisplay'
>;

/** All options a format reference can carry. Each name accepts those of its formatter. */
export type FormatRefOptions = QuantityFormatRefOptions &
    DateFormatRefOptions &
    CompactDateFormatRefOptions;

/**
 * Config for registering a preset with {@link Formats.register}: a `name`, the `base` format that
 * the preset applies, and options. The `base` sets which options the config takes.
 */
export type FormatRegistrationConfig =
    | FormatRegistration<
          'number' | 'thousands' | 'millions' | 'billions' | 'price' | 'percent',
          NumberFormatRefOptions
      >
    | FormatRegistration<'quantity', QuantityFormatRefOptions>
    | FormatRegistration<'date' | 'dateTime' | 'dateTimeSec' | 'time', DateFormatRefOptions>
    | FormatRegistration<'compactDate', CompactDateFormatRefOptions>;

/** A preset of one of the `Base` formats, with their options. */
type FormatRegistration<Base extends BuiltInFormatName, Options> = Options & {
    /** Name of the preset, as used in a {@link FormatRef}. */
    name: string;

    /**
     * The built-in format that the preset applies, with its own options. Always Hoist's stock
     * formatter of that name, even if the app has replaced the name.
     */
    base: Base;
};

/**
 * Named formats, for formats defined as data rather than in code. A {@link FormatRef} names one of
 * Hoist's formatters, or a preset registered by the app, and adds options.
 *
 * The built-in names are the prefixes of Hoist's renderer factories, and apply the matching `fmt*`
 * function: `number`, `thousands`, `millions`, `billions`, `quantity`, `price`, `percent`, `date`,
 * `dateTime`, `dateTimeSec`, `time` and `compactDate`.
 *
 * A grid column takes a reference as its `format`. See the format package README
 * (`format/README.md`) for options, outputs, presets and validation.
 */
export const Formats = {
    /**
     * Register a preset - a name for a built-in format with options. A reference to the preset
     * may add options of its own, which apply over the preset's.
     *
     * ```typescript
     * Formats.register({name: 'pnl', base: 'number', precision: 0, ledger: true, colorSpec: true});
     *
     * Formats.format(-1500, 'pnl');                     // (1,500) in red
     * Formats.format(-1500, {name: 'pnl', precision: 2}); // (1,500.00) in red
     * ```
     *
     * Pass `{replace: true}` to replace an existing format, including a built-in. Without it, a
     * name that already exists keeps its format and Hoist logs a console warning, so a name
     * conflict never stops an app from starting. Registering an app's preset again with the same
     * `base`, such as when hot reload re-runs an app module, updates it without a warning.
     *
     * `base` names one of Hoist's stock formatters. A preset that replaces a built-in name, such as
     * `{name: 'number', base: 'percent'}`, changes what a reference to that name renders, but a
     * preset with `base: 'number'` still applies the stock number formatter.
     *
     * Register presets at startup, before building any grid model whose columns name them - a
     * column resolves its `format` once, when it is created.
     *
     * @param config - the preset: its `name`, its `base` and the options of that base.
     * @param opts - `replace` true to replace an existing format of the same name.
     */
    register(config: FormatRegistrationConfig, opts?: {replace?: boolean}) {
        formatRegistry.register(config, opts?.replace);
    },

    /** All format names now registered, built-ins included. */
    get names(): string[] {
        return formatRegistry.names;
    },

    /**
     * The built-in format that a reference applies: the name itself for a built-in, or the `base`
     * of a preset. Use it to branch on how values are read, such as fractions for `'percent'`.
     *
     * A built-in name that an app replaced via `register()` with `{replace: true}` returns the
     * `base` of the replacement. The options of a reference do not change the result.
     *
     * @param ref - a format name or reference.
     * @returns the built-in name, or null for an unknown name. Does not log a warning.
     */
    getBase(ref: FormatRef): BuiltInFormatName {
        return formatRegistry.getBase(ref);
    },

    /**
     * Format a value with a format reference.
     *
     * An unknown name does not throw. It renders the value as plain text and logs a warning once
     * per name - use {@link Formats.validate} to check a reference.
     *
     * @param value - value to format.
     * @param ref - the format to apply.
     * @param opts - `output` selects the result: `'node'` (default) for what the `fmt*` function
     *      returns, `'html'` for an HTML string, or `'text'` for plain text as from the `*TextRenderer`
     *      factories, which ignores options that need markup.
     */
    format<O extends 'node' | 'html' | 'text' = 'node'>(
        value: any,
        ref: FormatRef,
        opts?: {output?: O}
    ): O extends 'node' ? ReactNode : string {
        return formatRegistry.getFormatter(ref, opts?.output)(value);
    },

    /**
     * Return a function that formats a value with a format reference. The reference is resolved
     * once, so prefer this over {@link Formats.format} to format many values.
     *
     * @param ref - the format to apply.
     * @param opts - `output` as for {@link Formats.format}.
     */
    getFormatter<O extends 'node' | 'html' | 'text' = 'node'>(
        ref: FormatRef,
        opts?: {output?: O}
    ): (v: any) => O extends 'node' ? ReactNode : string {
        return formatRegistry.getFormatter(ref, opts?.output);
    },

    /**
     * Check a format reference, such as one read from a stored document.
     *
     * @param ref - the reference to check.
     * @param opts - `path` to prefix each problem with, for a reference nested in a larger document.
     *      `type` of `'number'` or `'date'` to accept only the names of that type, as
     *      {@link Formats.getSchema} does. A preset has the type of its `base`.
     * @returns a list of problems, empty if the reference is valid. Each leads with the path of the
     *      bad option - e.g. `"format.precision: must be 'auto', an integer from 0 to 12 or null"`.
     */
    validate(ref: unknown, opts?: {path?: string; type?: 'number' | 'date'}): string[] {
        return formatRegistry.validate(ref, opts?.path, opts?.type);
    },

    /**
     * Return a JSON Schema for a format reference. It is built on each call, so it lists the names
     * registered at that time.
     *
     * @param opts - `type` of `'number'` or `'date'` to accept only the names of that type.
     */
    getSchema(opts?: {type?: 'number' | 'date'}): PlainObject {
        return formatRegistry.getSchema(opts?.type);
    }
};
