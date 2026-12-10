/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {Thunkable} from '@xh/hoist/core';
import {isFunction} from 'lodash';
import {LocalDate} from './LocalDate';

/**
 * The day a date control treats as today: the browser's day (`'localDay'`), the app's day
 * (`'appDay'`), or a pinned or computed `LocalDate`, e.g. an as-of date. A function must be cheap.
 */
export type AnchorDay = 'localDay' | 'appDay' | Thunkable<LocalDate>;

/** The current day for an {@link AnchorDay}. Null is `'localDay'`. */
export function resolveAnchorDay(anchorDay: AnchorDay): LocalDate {
    if (anchorDay == null || anchorDay === 'localDay') return LocalDate.today();
    if (anchorDay === 'appDay') return LocalDate.currentAppDay();
    return isFunction(anchorDay) ? anchorDay() : anchorDay;
}
