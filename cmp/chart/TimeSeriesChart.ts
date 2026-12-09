/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button, buttonGroup} from '@xh/hoist/cmp/button';
import {hbox, vbox} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, uses} from '@xh/hoist/core';
import {splitLayoutProps} from '@xh/hoist/utils/react';
import {isEmpty} from 'lodash';
import {chart} from './Chart';
import './TimeSeriesChart.scss';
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
 * Highcharts Stock - shows an error placeholder if the app has not loaded it. Range presets show
 * as a row of buttons above the chart.
 */
export const [TimeSeriesChart, timeSeriesChart] = hoistCmp.withFactory<TimeSeriesChartProps>({
    displayName: 'TimeSeriesChart',
    model: uses(TimeSeriesChartModel),
    className: 'xh-time-series-chart',

    render({model, className, aspectRatio, testId, ...props}, ref) {
        const [layoutProps] = splitLayoutProps(props);
        if (layoutProps.width == null && layoutProps.height == null && layoutProps.flex == null) {
            layoutProps.flex = 1;
        }
        return vbox({
            ...layoutProps,
            className,
            testId,
            ref,
            children: [
                rangeBar({model, omit: isEmpty(model.rangePresetButtons)}),
                chart({model: model.chartModel, aspectRatio, flex: 1})
            ]
        });
    }
});

const rangeBar = hoistCmp.factory<TimeSeriesChartModel>({
    displayName: 'TimeSeriesChartRangeBar',
    model: uses(TimeSeriesChartModel),

    render({model}) {
        return hbox({
            className: 'xh-time-series-chart__range-bar',
            children: buttonGroup({
                minimal: true,
                size: 'compact',
                'aria-label': 'Range',
                children: model.rangePresetButtons.map(({label, preset, selected}) =>
                    button({
                        key: label,
                        text: label,
                        active: selected,
                        intent: selected ? 'primary' : null,
                        // The selected preset reads as a pressed toggle to assistive tech.
                        'aria-pressed': selected,
                        onClick: () => model.setRange(preset)
                    })
                )
            })
        });
    }
});
