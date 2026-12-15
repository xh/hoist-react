/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {
    CategoryChartType,
    CategorySeriesSpec,
    CategorySeriesType
} from '@xh/hoist/cmp/chart/CategoryChartTypes';

/** Every {@link CategoryChartType}, for validation. @internal */
export const CATEGORY_CHART_TYPES = [
    'column',
    'bar',
    'line',
    'spline',
    'area',
    'areaspline',
    'pie',
    'waterfall'
] as const satisfies readonly CategoryChartType[];

/** Every {@link CategorySeriesType}, for validation. @internal */
export const CATEGORY_SERIES_TYPES = [
    'column',
    'line',
    'spline',
    'area',
    'areaspline',
    'waterfall'
] as const satisfies readonly CategorySeriesType[];

// Fails to compile if a member of either type is missing from its list above.
type MissingChartTypes = Exclude<CategoryChartType, (typeof CATEGORY_CHART_TYPES)[number]>;
type MissingSeriesTypes = Exclude<CategorySeriesType, (typeof CATEGORY_SERIES_TYPES)[number]>;
const typesComplete: [MissingChartTypes | MissingSeriesTypes] extends [never] ? true : never = true;
void typesComplete;

/** Keys of a category series spec. @internal */
export const CATEGORY_SERIES_SPEC_KEYS = [
    'id',
    'name',
    'type',
    'field',
    'splitBy',
    'splitLimit',
    'splitColors',
    'axis',
    'color',
    'colorBy',
    'lineWidth',
    'dashStyle',
    'format',
    'hidden',
    'linkedTo',
    'sumField',
    'intermediateSumField',
    'highchartsConfig'
] as const satisfies readonly (keyof CategorySeriesSpec)[];

/** Id of the value axis a category spec gets when it declares none. @internal */
export const DEFAULT_CATEGORY_AXIS_ID = 'main';
