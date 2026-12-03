/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {HoistProps, LayoutProps, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, uses} from '@xh/hoist/core';
import {chart} from './Chart';
import {TimeSeriesChartModel} from './TimeSeriesChartModel';

export interface TimeSeriesChartProps
    extends HoistProps<TimeSeriesChartModel>, LayoutProps, TestSupportProps {
    /**
     * Ratio of width-to-height of the chart. If greater than 0, the chart keeps this ratio
     * within the available space. Otherwise it fills the space in both dimensions.
     */
    aspectRatio?: number;
}

/**
 * A declarative time series chart, sourced from a {@link TimeSeriesChartModel}. Drawn with
 * Highcharts Stock - shows an error placeholder if the app has not loaded it.
 */
export const [TimeSeriesChart, timeSeriesChart] = hoistCmp.withFactory<TimeSeriesChartProps>({
    displayName: 'TimeSeriesChart',
    model: uses(TimeSeriesChartModel),
    className: 'xh-time-series-chart',

    render({model, ...props}, ref) {
        return chart({...props, model: model.chartModel, ref});
    }
});
