/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ChartModel} from '@xh/hoist/cmp/chart';
import {GridModel} from '@xh/hoist/cmp/grid';
import {HoistModel, XH} from '@xh/hoist/core';
import {PanelModel} from '@xh/hoist/desktop/cmp/panel';
import {fmtDate, numberRenderer} from '@xh/hoist/format';

/**
 * Displays a small grid/chart combo with a timeseries of the app's model count and memory usage.
 */
export class StatsModel extends HoistModel {
    override xhImpl = true;

    override persistWith = {localStorageKey: `xhInspector.${XH.clientAppCode}.stats`};

    panelModel: PanelModel;
    gridModel: GridModel;
    chartModel: ChartModel;

    get selectedSyncRun(): number {
        return this.gridModel.selectedRecord?.data.syncRun;
    }

    constructor() {
        super();

        this.panelModel = new PanelModel({
            side: 'left',
            defaultSize: 450,
            persistWith: this.persistWith,
            xhImpl: true
        });

        this.gridModel = new GridModel({
            colChooserModel: true,
            filterModel: true,
            headerMenuDisplay: 'hover',
            persistWith: this.persistWith,
            autosizeOptions: {mode: 'managed'},
            store: {
                fields: [
                    {name: 'timestamp', displayName: 'Time', type: 'number'},
                    {name: 'syncRun', displayName: 'Sync', type: 'number'},
                    {name: 'modelCount', displayName: '# Models', type: 'number'},
                    {name: 'modelCountChange', displayName: '#Δ', type: 'number'},
                    {name: 'totalJSHeapSize', type: 'number'},
                    {name: 'usedJSHeapSize', type: 'number'},
                    {name: 'jsHeapSizeLimit', type: 'number'}
                ]
            },
            sortBy: ['timestamp|desc'],
            colDefaults: {autosizeIncludeHeaderIcons: false, filterable: true},
            columns: [
                {field: 'timestamp', renderer: timestampRenderer},
                {field: 'modelCount', renderer: numberRenderer({precision: 0})},
                {
                    field: 'syncRun',
                    headerTooltip:
                        'Sync run counter as of this snapshot. Inspector increments its sync run counter each time it detects newly-created instances. Select a row to filter the Instances grid to the instances created during its sync run.',
                    renderer: numberRenderer({precision: 0})
                },
                {
                    field: 'modelCountChange',
                    renderer: numberRenderer({precision: 0, colorSpec: true, withSignGlyph: true})
                },
                {
                    field: 'usedJSHeapSize',
                    displayName: 'Heap (used)',
                    renderer: v => `${this.convertToMb(v)}mb`
                },
                {
                    field: 'totalJSHeapSize',
                    displayName: 'Heap (total)',
                    hidden: true,
                    renderer: v => `${this.convertToMb(v)}mb`
                },
                {
                    field: 'jsHeapSizeLimit',
                    displayName: '% Limit',
                    rendererIsComplex: true,
                    renderer: (v, {record}) => {
                        const limit = this.convertToMb(v),
                            used = this.convertToMb(record.data.usedJSHeapSize);
                        return `${((used / limit) * 100).toFixed(2)}%`;
                    }
                }
            ],
            xhImpl: true
        });

        this.chartModel = new ChartModel({
            highchartsConfig: {
                chart: {zoomType: 'x', animation: false},
                plotOptions: {series: {animation: false}},
                legend: {enabled: false},
                title: {text: null},
                xAxis: {type: 'datetime'},
                yAxis: [
                    {
                        title: {text: '# Models'},
                        allowDecimals: false,
                        opposite: true,
                        height: '70%'
                    },
                    {title: {text: 'Used JS Heap (mb)'}, height: '70%'},
                    {
                        title: {text: '#Δ'},
                        height: '20%',
                        top: '80%',
                        offset: 0,
                        opposite: true,
                        plotLines: [
                            {
                                value: 0,
                                color: 'var(--xh-border-color)'
                            }
                        ]
                    }
                ]
            },
            xhImpl: true
        });

        this.addReaction({
            track: () => XH.inspectorService.stats,
            run: stats => {
                this.gridModel.loadData(stats);
                this.updateChartModel();
            },
            fireImmediately: true
        });
    }

    private updateChartModel() {
        const {stats} = XH.inspectorService,
            modelCountData = [],
            modelCountChangeData = [],
            usedHeapData = [];

        stats.forEach(stat => {
            const {timestamp, modelCount, modelCountChange, usedJSHeapSize} = stat;
            modelCountData.push([timestamp, modelCount]);
            modelCountChangeData.push({
                x: timestamp,
                y: modelCountChange,
                color: modelCountChange > 0 ? 'var(--xh-pos-val-color)' : 'var(--xh-neg-val-color)'
            });
            usedHeapData.push([timestamp, usedJSHeapSize / 1000000]);
        });

        this.chartModel.setSeries([
            {type: 'area', name: '# Models', data: modelCountData, yAxis: 0},
            {
                type: 'line',
                name: 'Used Heap (mb)',
                data: usedHeapData,
                yAxis: 1,
                color: 'var(--xh-chart-color-2)'
            },
            {type: 'column', name: '#Δ', data: modelCountChangeData, yAxis: 2, borderWidth: 0}
        ]);
    }

    private convertToMb(bytes: number): number {
        return Math.round(bytes / 1000000);
    }
}

const timestampRenderer = v => fmtDate(v, {fmt: 'HH:mm:ss'});
