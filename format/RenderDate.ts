/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isString} from 'lodash';
import type {ReactNode} from 'react';
import type {DateLike, PlainObject} from '../core/types/Types';
import type {CompactDateFormatOptions, DateFormatOptions} from './FormatDate';
import {fmtCompactDate, fmtDate, fmtDateTime, fmtDateTimeSec, fmtTime} from './FormatDate';
import {createRenderer, type TextRenderer} from './FormatUtils';
import {throwIfMarkupOptions, withTextAlternative} from './impl/Utils';

/**
 * Renderer factories over {@link fmtDate} and friends, for `Column.renderer`. Each takes the
 * options of its format function and returns a function of the value alone.
 */
export const dateRenderer = dateRendererFactory(fmtDate, 'dateTextRenderer'),
    dateTimeRenderer = dateRendererFactory(fmtDateTime, 'dateTimeTextRenderer'),
    dateTimeSecRenderer = dateRendererFactory(fmtDateTimeSec, 'dateTimeSecTextRenderer'),
    timeRenderer = dateRendererFactory(fmtTime, 'timeTextRenderer'),
    compactDateRenderer = dateRendererFactory(fmtCompactDate, 'compactDateTextRenderer');

/**
 * Text-returning counterparts of {@link dateRenderer} and friends, for `Column.textRenderer`.
 * ag-Grid writes their output into the cell as text.
 */
export const dateTextRenderer = createDateTextRenderer(fmtDate),
    dateTimeTextRenderer = createDateTextRenderer(fmtDateTime),
    dateTimeSecTextRenderer = createDateTextRenderer(fmtDateTimeSec),
    timeTextRenderer = createDateTextRenderer(fmtTime),
    compactDateTextRenderer = createDateTextRenderer(fmtCompactDate);

/**
 * Options of {@link dateTextRenderer} and friends: those of the format function, less the options
 * that need markup, which are typed `never`.
 */
export type DateTextRendererOptions<O extends PlainObject = DateFormatOptions> = Omit<
    O,
    'tooltip' | 'asHtml' | 'nullDisplay' | 'originalValue'
> & {
    /** Display value for null values. */
    nullDisplay?: string;

    /** Not supported - set `Column.tooltip` instead. */
    tooltip?: never;

    /** Not supported - a text renderer always returns plain text. */
    asHtml?: never;
};

/** Options of {@link compactDateTextRenderer}. */
export type CompactDateTextRendererOptions = DateTextRendererOptions<CompactDateFormatOptions>;

//---------------
// Implementation
//---------------
function dateRendererFactory<V, C>(fmt: (v: V, opts?: C) => ReactNode, textFactoryName: string) {
    return withTextAlternative(createRenderer(fmt), textFactoryName, ['tooltip', 'asHtml']);
}

function createDateTextRenderer<O extends PlainObject | string>(
    fmt: (v: DateLike, opts?: O) => ReactNode
): (
    opts?: DateTextRendererOptions<Exclude<O, string>> | Extract<O, string>
) => TextRenderer<DateLike> {
    return opts => {
        const fmtOpts = isString(opts) ? {fmt: opts} : {...(opts as PlainObject)};
        throwIfMarkupOptions(fmtOpts, ['tooltip', 'asHtml']);
        return v => fmt(v, fmtOpts as O) as string;
    };
}
