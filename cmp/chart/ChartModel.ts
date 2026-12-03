/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {MouseEvent} from 'react';
import type {ChartContextMenuSpec, ChartMenuToken} from '@xh/hoist/cmp/chart/Types';
import {getContextMenuItems} from '@xh/hoist/cmp/chart/impl/ChartContextMenuItems';
import type {PlainObject, Some} from '@xh/hoist/core';
import {HoistModel, XH} from '@xh/hoist/core';
import {action, computed, observableRef} from '@xh/hoist/mobx';
import {castArray, cloneDeep, isEmpty, isFunction, isNil} from 'lodash';
import {mergeDeep} from '@xh/hoist/utils/js';

interface ChartConfig {
    /** The initial highchartsConfig for this chart. */
    highchartsConfig: PlainObject;

    /** The initial data series to be displayed. */
    series?: Some<any>;

    /**
     * True (default) to show default ContextMenu. Supported on desktop only.
     */
    contextMenu?: ChartContextMenuSpec;

    /**
     * Highcharts factory used to build the chart. Default 'chart'. 'stockChart' requires
     * Highcharts Stock.
     * @internal
     */
    highchartsConstructor?: 'chart' | 'stockChart';

    /** @internal */
    xhImpl?: boolean;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

export interface ChartModelDefaults {
    contextMenu?: ChartMenuToken[];
}

/**
 * Model for a Highcharts-based {@link Chart} component. Holds the Highcharts configuration
 * object and data series, providing observable state that drives chart rendering.
 *
 * Set `highchartsConfig` for chart-level options (chart type, axes, legend, etc.) and
 * `series` for the data to display. Both are observable and can be updated at any time
 * via their setters to trigger a re-render.
 *
 * The underlying Highcharts instance is available via the `highchart` property for
 * read-only access - mutations should go through `setHighchartsConfig` or `setSeries`.
 *
 * @see Chart
 */
export class ChartModel extends HoistModel {
    /** App-level defaults for ChartModel. Instance config takes precedence. */
    static defaults: ChartModelDefaults = {
        contextMenu: [
            'viewFullscreen',
            '-',
            'copyToClipboard',
            'printChart',
            '-',
            'downloadPNG',
            'downloadSVG',
            'downloadCSV'
        ]
    };

    @observableRef accessor highchartsConfig: PlainObject = {};

    @observableRef accessor series: any[] = [];

    contextMenu: ChartContextMenuSpec;

    /** @internal */
    readonly highchartsConstructor: 'chart' | 'stockChart';

    /**
     * The HighCharts instance currently being displayed. This may be used for reading
     * information about the chart, but any mutations to the chart should
     * be done via {@link setHighchartsConfig} or {@link setSeries}.
     */
    @observableRef accessor highchart: any;

    /** True if this chart has no series to display */
    @computed
    get empty(): boolean {
        return isEmpty(this.series);
    }

    constructor(config?: ChartConfig) {
        super();

        const {
            highchartsConfig,
            series = [],
            contextMenu,
            highchartsConstructor = 'chart',
            xhName = null,
            xhImpl = false
        } = config ?? {};

        this.xhImpl = xhImpl;
        this.xhName = xhName;
        this.highchartsConfig = highchartsConfig;
        this.series = castArray(series);
        this.contextMenu = this.parseContextMenu(contextMenu);
        this.highchartsConstructor = highchartsConstructor;
    }

    /**
     *  Update the Highcharts instance configuration.
     *
     *  See also {@link updateHighchartsConfig} for a method that will allow updating individual
     *  properties in this object.
     *
     *  @param config - Highcharts configuration object. May include any Highcharts options other
     *      than `series`, which should be set via `setSeries()`.
     */
    @action
    setHighchartsConfig(config: any) {
        this.highchartsConfig = config;
    }

    /**
     * Merge new properties settings into the Highcharts configuration (Deep merge)
     *
     * @param update - Updates to Highcharts configuration settings.  May include any
     *      Highcharts options other than `series`, which should be set via `setSeries()`.
     */
    @action
    updateHighchartsConfig(update: any) {
        this.highchartsConfig = mergeDeep(cloneDeep(this.highchartsConfig), update);
    }

    /** @param series - one or more data series to be charted. */
    @action
    setSeries(series: any | any[]) {
        this.series = series ? castArray(series) : [];
    }

    /** Remove all series from this chart. */
    clear() {
        this.setSeries([]);
    }

    private parseContextMenu(spec: ChartContextMenuSpec): ChartContextMenuSpec {
        if (spec === false || !XH.isDesktop) return null;
        if (isNil(spec) || spec === true) spec = ChartModel.defaults.contextMenu;

        return (e: MouseEvent | PointerEvent) => {
            // Convert hoverpoints to points for use in actionFn.
            // Hoverpoints are transient, and change/disappear as mouse moves.
            const getPoint = pt => pt.series?.points.find(it => it.index === pt.index);
            const {hoverPoint, hoverPoints} = this.highchart,
                context = {
                    contextMenuEvent: e,
                    chartModel: this,
                    point: hoverPoint ? getPoint(hoverPoint) : null,
                    points: hoverPoints ? hoverPoints.map(getPoint) : []
                },
                items = isFunction(spec) ? spec(e, context) : spec;

            return getContextMenuItems(items, context);
        };
    }
}
