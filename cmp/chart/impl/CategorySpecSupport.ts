/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {CategorySeriesSpec} from '@xh/hoist/cmp/chart/CategoryChartTypes';

/** Keys of a category series spec. @internal */
export const CATEGORY_SERIES_SPEC_KEYS = [
    'id',
    'name',
    'type',
    'field',
    'splitBy',
    'splitLimit',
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
