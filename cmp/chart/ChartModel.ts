/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {MouseEvent, ReactNode} from 'react';
import type {
    ChartContextMenuSpec,
    ChartExportType,
    ChartMenuToken
} from '@xh/hoist/cmp/chart/Types';
import {getContextMenuItems} from '@xh/hoist/cmp/chart/impl/ChartContextMenuItems';
import {getUnescapedCsv} from '@xh/hoist/cmp/chart/impl/ChartCsv';
import type {PlainObject, Some} from '@xh/hoist/core';
import {HoistModel, XH} from '@xh/hoist/core';
import {action, bindableRef, computed, observableRef} from '@xh/hoist/mobx';
import {castArray, cloneDeep, isEmpty, isFunction, isNil} from 'lodash';
import {downloadBlob, mergeDeep} from '@xh/hoist/utils/js';

interface ChartConfig {
    /** The initial highchartsConfig for this chart. */
    highchartsConfig: PlainObject;

    /** The initial data series to be displayed. */
    series?: Some<any>;

    /**
     * Text/element to display over the chart while none of its series has a point. Defaults to
     * null, in which case no empty text will be shown.
     */
    emptyText?: ReactNode;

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

    /**
     * True if the chart's options and series hold text escaped as HTML, as the declarative chart
     * models build them. A CSV export then unescapes its text cells.
     * @internal
     */
    escapedText?: boolean;

    /**
     * True (default) to let Highcharts match the points of new data to the live points by x, and
     * animate each point to its new value. False to replace the points. Highcharts keeps a matched
     * point at its old index, so a model that finds a point's record by its index, and whose
     * points can change order, must replace them.
     * @internal
     */
    matchPointsOnUpdate?: boolean;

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

    @bindableRef accessor emptyText: ReactNode = null;

    contextMenu: ChartContextMenuSpec;

    /** @internal */
    readonly highchartsConstructor: 'chart' | 'stockChart';

    /** @internal */
    readonly escapedText: boolean;

    /** @internal */
    readonly matchPointsOnUpdate: boolean;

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

    /** True if no series has a point to display. @internal */
    @computed
    get hasNoPoints(): boolean {
        return this.series.every(it => isEmpty(it?.data));
    }

    constructor(config?: ChartConfig) {
        super();

        const {
            highchartsConfig,
            series = [],
            emptyText = null,
            contextMenu,
            highchartsConstructor = 'chart',
            escapedText = false,
            matchPointsOnUpdate = true,
            xhName = null,
            xhImpl = false
        } = config ?? {};

        this.xhImpl = xhImpl;
        this.xhName = xhName;
        this.highchartsConfig = highchartsConfig;
        this.series = castArray(series);
        this.emptyText = emptyText;
        this.contextMenu = this.parseContextMenu(contextMenu);
        this.highchartsConstructor = highchartsConstructor;
        this.escapedText = escapedText;
        this.matchPointsOnUpdate = matchPointsOnUpdate;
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

    //------------------------
    // Copy and export
    //------------------------
    /**
     * Copy the rendered chart to the clipboard, as a PNG image, and toast the result. Supported in
     * WebKit-based browsers only, such as Chrome, Edge and Safari. Does nothing if the chart has
     * not rendered.
     */
    async copyToClipboardAsync() {
        await this.highchart?.copyToClipboardAsync();
    }

    /**
     * Download the rendered chart as an image or a PDF, or its data as CSV, built in the browser.
     * Requires the Highcharts `exporting` and `offline-exporting` modules, and `export-data` for
     * CSV. Does nothing if the chart has not rendered.
     *
     * @param filename - name of the file, without its extension. Null for a name taken from the
     *      chart's title, or `exporting.filename` in its Highcharts config.
     * @param type - default 'png'.
     */
    async localExportAsync(filename: string, type: ChartExportType = 'png') {
        const chart = this.highchart;
        if (!chart) return;
        if (type !== 'csv') {
            const opts = {type: EXPORT_MIME_TYPES[type], ...(filename ? {filename} : {})};
            await chart.exportChartLocal(opts);
        } else if (this.escapedText) {
            downloadCsv(getUnescapedCsv(chart), filename ?? chart.getFilename());
        } else if (filename) {
            downloadCsv(chart.getCSV(true), filename);
        } else {
            chart.downloadCSV();
        }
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

function downloadCsv(csv: string, filename: string) {
    // Highcharts' own CSV download takes no filename. Excel needs the byte order mark.
    downloadBlob(new Blob(['\uFEFF' + csv], {type: 'text/csv'}), `${filename}.csv`);
}

const EXPORT_MIME_TYPES: Record<Exclude<ChartExportType, 'csv'>, string> = {
    png: 'image/png',
    jpeg: 'image/jpeg',
    svg: 'image/svg+xml',
    pdf: 'application/pdf'
};
