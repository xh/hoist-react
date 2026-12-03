/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {placeholder} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, uses} from '@xh/hoist/core';
import {Highcharts} from '@xh/hoist/kit/highcharts';
import {logError} from '@xh/hoist/utils/js';
import {CategoryChartModel} from './CategoryChartModel';
import {chart} from './Chart';

export interface CategoryChartProps
    extends HoistProps<CategoryChartModel>, LayoutProps, TestSupportProps {
    /**
     * Ratio of width-to-height of the chart. If greater than 0, the chart keeps this ratio
     * within the available space. Otherwise it fills the space in both dimensions.
     */
    aspectRatio?: number;
}

/**
 * A declarative category chart, sourced from a {@link CategoryChartModel}. A waterfall needs the
 * Highcharts `highcharts-more` module - shows an error placeholder if the app has not loaded it.
 */
export const [CategoryChart, categoryChart] = hoistCmp.withFactory<CategoryChartProps>({
    displayName: 'CategoryChart',
    model: uses(CategoryChartModel),
    className: 'xh-category-chart',

    render({model, ...props}, ref) {
        if (model.hasWaterfall && Highcharts && !Highcharts.seriesTypes?.waterfall) {
            logWaterfallMissingOnce();
            return placeholder('Highcharts waterfall series not available.');
        }
        return chart({...props, model: model.chartModel, ref});
    }
});

let waterfallMissingLogged = false;
function logWaterfallMissingOnce() {
    if (waterfallMissingLogged) return;
    waterfallMissingLogged = true;
    logError(
        'Highcharts waterfall series not available - import and register the highcharts-more ' +
            'module in Bootstrap.ts to draw waterfall charts.',
        CategoryChart
    );
}
