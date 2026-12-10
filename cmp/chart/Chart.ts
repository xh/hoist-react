/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {box, div} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, PlainObject, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, HoistModel, lookup, useLocalModel, uses, XH} from '@xh/hoist/core';
import {useContextMenu} from '@xh/hoist/dynamics/desktop';
import {Highcharts} from '@xh/hoist/kit/highcharts';
import {runInAction} from '@xh/hoist/mobx';
import {logError, mergeDeep} from '@xh/hoist/utils/js';
import {
    useComposedRefs,
    createObservableRef,
    getLayoutProps,
    useOnResize,
    useOnVisibleChange
} from '@xh/hoist/utils/react';
import {assign, castArray, cloneDeep, forOwn, isEqual, isPlainObject, omit} from 'lodash';
import {placeholder} from '../layout';
import './Chart.scss';
import {ChartModel} from './ChartModel';
import {installCopyToClipboard} from './impl/copyToClipboard';
import {installZoomoutGesture} from './impl/zoomout';
import {DarkTheme} from './theme/Dark';
import {LightTheme} from './theme/Light';

installZoomoutGesture(Highcharts);
installCopyToClipboard(Highcharts);

export interface ChartProps<M extends ChartModel = ChartModel>
    extends HoistProps<M>, LayoutProps, TestSupportProps {
    /**
     * Ratio of width-to-height of displayed chart.  If defined and greater than 0, the chart will
     * respect this ratio within the available space.  Otherwise, the chart will stretch on both
     * dimensions to take up all available space.
     */
    aspectRatio?: number;
}

/**
 * Wrapper Component for a Highcharts chart. Provides basic rendering / lifecycle management
 * as well as configuration and theme defaults. Sourced from a {@link ChartModel}, either
 * passed directly via the `model` prop or resolved from context.
 */
export const [Chart, chart] = hoistCmp.withFactory<ChartProps>({
    displayName: 'Chart',
    model: uses(ChartModel),
    className: 'xh-chart',

    render({model, className, aspectRatio, testId, ...props}, ref) {
        if (!Highcharts) {
            logError(
                'Highcharts not imported by this app - import and register modules in Bootstrap.ts. See the XH Toolbox app for an example.',
                Chart
            );
            return placeholder('Highcharts library not available.');
        }
        if (model.highchartsConstructor === 'stockChart' && !Highcharts.stockChart) {
            logStockMissingOnce();
            return placeholder('Highcharts Stock not available.');
        }

        const impl = useLocalModel(ChartLocalModel);
        ref = useComposedRefs(
            ref,
            useOnResize(impl.onResize),
            useOnVisibleChange(impl.onVisibleChange)
        );

        // Default flex = 1 (flex: 1 1 0) if no dimensions / flex specified, i.e. do not consult child for dimensions;
        const layoutProps = getLayoutProps(props);

        if (layoutProps.width == null && layoutProps.height == null && layoutProps.flex == null) {
            layoutProps.flex = 1;
        }

        // Inner div required to be the ref for the chart element
        const coreContents = box({
            ...layoutProps,
            className,
            testId,
            ref,
            children: [
                div({
                    style: {margin: 'auto'},
                    ref: impl.chartRef
                }),
                div({
                    className: 'xh-chart__empty-text',
                    omit: model.emptyText == null || !model.hasNoPoints,
                    children: model.emptyText
                })
            ]
        });

        // Must check isMobileApp here because `useContextMenu` is not defined in mobile
        return !XH.isMobileApp ? useContextMenu(coreContents, model.contextMenu) : coreContents;
    }
});

class ChartLocalModel extends HoistModel {
    override xhImpl = true;

    @lookup(ChartModel)
    model: ChartModel;

    chartRef = createObservableRef<HTMLElement>();
    prevSeriesConfig;
    /** The inputs of the rendered chart, to skip a rebuild that would draw the same chart. */
    private renderedInputs: unknown[] = null;

    override onLinked() {
        this.addReaction({
            track: () => this.renderInputs,
            run: inputs => {
                // A series change may have rebuilt the chart from these inputs already.
                const rendered = this.renderedInputs;
                if (this.chart && rendered && inputs.every((it, idx) => it === rendered[idx])) {
                    return;
                }
                this.renderHighChart();
            },
            equals: 'shallow',
            debounce: 0
        });
        this.addReaction({
            track: () => this.model.series,
            run: () => this.updateSeries()
        });
    }

    set chart(newChart) {
        runInAction(() => (this.model.highchart = newChart));
    }

    get chart() {
        return this.model.highchart;
    }

    private get renderInputs(): unknown[] {
        return [
            this.componentProps.aspectRatio,
            this.chartRef.current,
            this.model.highchartsConfig,
            XH.darkTheme
        ];
    }

    private updateSeries() {
        const newSeries = this.model.series,
            seriesConfig = newSeries.map(it => omit(it, 'data')),
            {prevSeriesConfig, chart} = this,
            sameConfig = chart && isEqual(seriesConfig, prevSeriesConfig),
            sameSeriesCount = chart && prevSeriesConfig?.length === seriesConfig.length,
            // New options wait to rebuild the chart: build now, with the new series too.
            configPending = chart && this.renderedInputs?.[2] !== this.model.highchartsConfig;

        // If metadata not changed or # of series the same we can do more minimal in-place updates
        if (configPending) {
            this.renderHighChart();
        } else if (sameConfig) {
            const {matchPointsOnUpdate} = this.model;
            newSeries.forEach((s, i) =>
                chart.series[i].setData(s.data, false, undefined, matchPointsOnUpdate)
            );
            chart.redraw();
        } else if (sameSeriesCount) {
            newSeries.forEach((s, i) => chart.series[i].update(s, false));
            chart.redraw();
        } else {
            this.renderHighChart();
        }
        this.prevSeriesConfig = seriesConfig;
    }

    private renderHighChart() {
        this.renderedInputs = null;
        // Chart does not re-render well in fullscreen mode
        // so just close fullscreen mode if it's open.
        if (this.chart?.fullscreen?.isOpen) {
            this.chart.fullscreen.close();
        }

        this.destroyHighChart();
        const chartElem = this.chartRef.current;
        if (chartElem) {
            const config = this.getMergedConfig(),
                parentEl = chartElem.parentElement,
                parentDims = {
                    width: parentEl.offsetWidth,
                    height: parentEl.offsetHeight
                };

            // Skip creating HighCharts instance if hidden - we will
            // instead create when it becomes visible
            if (parentDims.width === 0 || parentDims.height === 0) return;

            const dims = this.getChartDims(parentDims);
            assign(config.chart, dims);

            // Highcharts observes the element it renders into, and never stops observing it, even
            // once the chart is destroyed. Each build gets its own element, dropped with the chart.
            const renderTo = document.createElement('div');
            chartElem.appendChild(renderTo);
            config.chart.renderTo = renderTo;
            this.chart =
                this.model.highchartsConstructor === 'stockChart'
                    ? Highcharts.stockChart(config)
                    : Highcharts.chart(config);
            this.renderedInputs = this.renderInputs;
            // The built chart holds the model's series, so the next change can apply in place.
            this.prevSeriesConfig = this.model.series.map(it => omit(it, 'data'));
        }
    }

    onResize = size => {
        if (!this.chart) return;
        const {width, height} = this.getChartDims(size);

        if (this.chart.fullscreen.isOpen) return;

        this.chart.setSize(width, height, false);
    };

    onVisibleChange = visible => {
        if (visible && !this.chart) {
            this.renderHighChart();
        }
    };

    private getChartDims({width, height}) {
        const {aspectRatio} = this.componentProps;

        if (!aspectRatio || aspectRatio <= 0) return {width, height};

        return this.applyAspectRatio(width, height, aspectRatio);
    }

    private applyAspectRatio(width, height, aspectRatio) {
        const adjWidth = height * aspectRatio,
            adjHeight = width / aspectRatio;

        if (aspectRatio >= 1) {
            // landscape
            if (width >= height && adjWidth <= width) {
                width = adjWidth;
            } else {
                height = adjHeight;
            }
        } else {
            // portrait
            if (height >= width && adjHeight <= height) {
                height = adjHeight;
            } else {
                width = adjWidth;
            }
        }

        return {width, height};
    }

    override destroy() {
        this.destroyHighChart();
        super.destroy();
    }

    private destroyHighChart() {
        if (this.chart) {
            this.chart.destroy();
            this.chart = null;
        }
        this.chartRef.current?.replaceChildren();
    }

    //----------------------
    // Highcharts Config
    //----------------------
    private getMergedConfig(): PlainObject {
        const propsConf = this.getModelConfig(),
            themeConf = this.getThemeConfig(),
            defaultConf = this.getDefaultConfig();

        this.mergeAxisConfigs(themeConf, propsConf);
        return mergeDeep(defaultConf, themeConf, propsConf);
    }

    private getDefaultConfig() {
        const exporting = {
            enabled: false,
            fallbackToExportServer: false,
            chartOptions: {
                scrollbar: {enabled: false},
                rangeSelector: {enabled: false},
                navigator: {enabled: false},
                xAxis: [{labels: {enabled: true}}],
                yAxis: [{labels: {enabled: true}}]
            },
            menuItemDefinitions: {
                copyToClipboard: {
                    onclick: function () {
                        this.copyToClipboardAsync();
                    },
                    text: 'Copy to clipboard'
                }
            },
            buttons: {
                contextButton: {
                    menuItems: [
                        'viewFullscreen',
                        'separator',
                        ...(Highcharts.isWebKit ? ['copyToClipboard'] : []),
                        'printChart',
                        'separator',
                        'downloadPNG',
                        'downloadSVG',
                        'downloadCSV'
                    ]
                }
            }
        };

        return {
            chart: {
                events: {
                    beforePrint: function () {
                        // When we print, we use the same options provided for exporting, which
                        // can be found at `exporting.chartOptions`
                        const config = cloneDeep(this.options),
                            printChartOptions = {
                                ...config.exporting?.chartOptions,
                                exporting: {enabled: false} // Hide the hamburger menu
                            };

                        // For each option we're going to change for printing, recursively copy the
                        // current settings so we can restore them later.
                        const copySettings = (src, ref) => {
                            const ret = {};
                            forOwn(ref, (v, key) => {
                                ret[key] = isPlainObject(v) ? copySettings(src[key], v) : src[key];
                            });
                            return ret;
                        };
                        this._screenChartOptions = copySettings(config, printChartOptions);

                        // Update the chart with print options
                        this.update(printChartOptions);
                    },
                    afterPrint: function () {
                        // Restore the original screen options
                        this.update(this._screenChartOptions);
                    }
                }
            },
            credits: false,
            title: {text: null},
            accessibility: {enabled: false},
            exporting
        };
    }

    private mergeAxisConfigs(theme, conf) {
        const axisLabels = ['x', 'y', 'z'];
        axisLabels.forEach(lbl => {
            const axis = lbl + 'Axis',
                arr = castArray(conf[axis] || {}),
                defaultAxisConfig = this.getDefaultAxisConfig(axis);

            conf[axis] = arr.map(it => mergeDeep({}, defaultAxisConfig, theme[axis], it));
            theme[axis] = null;
        });
    }

    private getDefaultAxisConfig(axis) {
        const defaults = {
            xAxis: {
                // Padding is ignored by setExtremes, so we default to 0 to make things less jumpy when zooming.
                // This is especially important when the Navigator is shown. The first reload of data can cause a surprising tiny re-zoom.
                minPadding: 0,
                maxPadding: 0,
                dateTimeLabelFormats: {
                    day: '%e-%b-%y',
                    week: '%e-%b-%y',
                    month: '%b-%y',
                    year: '%Y'
                },
                events: {
                    setExtremes: this.onSetExtremes
                }
            },
            yAxis: {},
            zAxis: {}
        };

        return defaults[axis];
    }

    private getThemeConfig() {
        return XH.darkTheme ? cloneDeep(DarkTheme) : cloneDeep(LightTheme);
    }

    private getModelConfig() {
        return {
            ...this.model.highchartsConfig,
            series: this.model.series
        };
    }

    //---------------------------
    // Handlers
    //---------------------------
    onSetExtremes = () => {};
}

let stockMissingLogged = false;
function logStockMissingOnce() {
    if (stockMissingLogged) return;
    stockMissingLogged = true;
    logError(
        'Highcharts Stock not imported by this app - import it in place of the base Highcharts ' +
            'module in Bootstrap.ts to draw time series charts.',
        Chart
    );
}
