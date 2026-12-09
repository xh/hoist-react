/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {placeholder} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, uses} from '@xh/hoist/core';
import {logError} from '@xh/hoist/utils/js';
import {XYChartModel} from './XYChartModel';
import {chart} from './Chart';

export interface XYChartProps extends HoistProps<XYChartModel>, LayoutProps, TestSupportProps {
    /**
     * Ratio of width-to-height of the chart. If greater than 0, the chart keeps this ratio
     * within the available space. Otherwise it fills the space in both dimensions.
     */
    aspectRatio?: number;
}

/**
 * A declarative XY chart - scatter, bubble or line - sourced from an {@link XYChartModel}. A bubble
 * needs the Highcharts `highcharts-more` module - shows an error placeholder if the app has not
 * loaded it.
 */
export const [XYChart, xyChart] = hoistCmp.withFactory<XYChartProps>({
    displayName: 'XYChart',
    model: uses(XYChartModel),
    className: 'xh-xy-chart',

    render({model, ...props}, ref) {
        const missing = model.missingSeriesType;
        if (missing) {
            logMissingOnce(missing);
            return placeholder(`Highcharts ${missing} series not available.`);
        }
        return chart({...props, model: model.chartModel, ref});
    }
});

const missingLogged = new Set<string>();
function logMissingOnce(type: string) {
    if (missingLogged.has(type)) return;
    missingLogged.add(type);
    logError(
        `Highcharts ${type} series not available - import and register the highcharts-more ` +
            `module in Bootstrap.ts to draw ${type} charts.`,
        XYChart
    );
}
