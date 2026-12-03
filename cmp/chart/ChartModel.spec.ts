/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {CategoryChartModel, ChartModel, TimeSeriesChartModel} from '@xh/hoist/cmp/chart';
import {unescapeCsvRows} from '@xh/hoist/cmp/chart/impl/ChartCsv';
import {escapeChartText} from '@xh/hoist/cmp/chart/impl/ChartSpecSupport';
import {installHighcharts} from '@xh/hoist/kit/highcharts';
import {runInAction} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

// The copy and export methods are the public way for an app to offer chart downloads from its
// own buttons. The context menu and both declarative chart models route through them, so these
// tests pin what each call asks of the rendered Highcharts chart.
describe('ChartModel', () => {
    beforeAll(() => initTestAppAsync());

    describe('localExportAsync', () => {
        it.each([
            ['png', 'image/png'],
            ['jpeg', 'image/jpeg'],
            ['svg', 'image/svg+xml'],
            ['pdf', 'application/pdf']
        ] as const)('exports %s as %s, with an optional filename', async (type, mime) => {
            const {model, chart} = create();
            await model.localExportAsync(null, type);
            await model.localExportAsync('pnl', type);
            expect(chart.exportChartLocal.mock.calls).toEqual([
                [{type: mime}],
                [{type: mime, filename: 'pnl'}]
            ]);
        });

        it('defaults to a PNG', async () => {
            const {model, chart} = create();
            await model.localExportAsync(null);
            expect(chart.exportChartLocal).toHaveBeenCalledWith({type: 'image/png'});
        });

        it('downloads CSV through Highcharts when no filename is given', async () => {
            const {model, chart} = create();
            await model.localExportAsync(null, 'csv');
            expect(chart.downloadCSV).toHaveBeenCalled();
        });

        it('downloads CSV under a given filename', async () => {
            const {model, chart} = create(),
                {createObjectURL, revokeObjectURL} = URL,
                click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
            // jsdom has no object URLs.
            URL.createObjectURL = vi.fn(() => 'blob:csv');
            URL.revokeObjectURL = vi.fn();
            onTestFinished(() => {
                Object.assign(URL, {createObjectURL, revokeObjectURL});
                click.mockRestore();
            });

            await model.localExportAsync('pnl', 'csv');

            expect(chart.getCSV).toHaveBeenCalledWith(true);
            expect(chart.downloadCSV).not.toHaveBeenCalled();
            expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('pnl.csv');
        });

        it('does nothing before the chart renders', async () => {
            const model = new ChartModel({highchartsConfig: {}});
            onTestFinished(() => model.destroy());
            await expect(model.localExportAsync('pnl', 'csv')).resolves.toBeUndefined();
            await expect(model.copyToClipboardAsync()).resolves.toBeUndefined();
        });
    });

    describe('copyToClipboardAsync', () => {
        it('copies the rendered chart', async () => {
            const {model, chart} = create();
            await model.copyToClipboardAsync();
            expect(chart.copyToClipboardAsync).toHaveBeenCalled();
        });
    });

    describe('declarative chart models', () => {
        it.each([
            [
                'TimeSeriesChartModel',
                () =>
                    new TimeSeriesChartModel({
                        store: {fields: ['date', 'nav']},
                        timeField: 'date',
                        series: [{id: 'nav', field: 'nav'}]
                    })
            ],
            [
                'CategoryChartModel',
                () =>
                    new CategoryChartModel({
                        store: {fields: ['sector', 'pnl']},
                        categoryField: 'sector',
                        series: [{id: 'pnl', field: 'pnl'}]
                    })
            ]
        ])('%s copies and exports through its rendered chart', async (_, build) => {
            const model = build(),
                chart = fakeChart();
            onTestFinished(() => model.destroy());
            runInAction(() => (model.chartModel.highchart = chart));

            await model.copyToClipboardAsync();
            await model.localExportAsync('nav', 'svg');

            expect(chart.copyToClipboardAsync).toHaveBeenCalled();
            expect(chart.exportChartLocal).toHaveBeenCalledWith({
                type: 'image/svg+xml',
                filename: 'nav'
            });
        });

        // The models escape names and categories for Highcharts, which writes its CSV cells from
        // that text as it is.
        it('downloads CSV with names and categories as written, not as escaped', async () => {
            const model = new CategoryChartModel({
                    store: {fields: ['sector', {name: 'pnl', type: 'number', displayName: 'P&L'}]},
                    categoryField: 'sector',
                    title: 'Desk P&L',
                    series: [{id: 'pnl', field: 'pnl'}]
                }),
                chart = csvChart(model.chartModel),
                csv = captureDownloads();
            onTestFinished(() => model.destroy());
            model.store.loadData([
                {sector: 'R&D', pnl: 1},
                {sector: 'A &amp; B', pnl: 2},
                {sector: '<b>"Q"</b>', pnl: 3}
            ]);
            runInAction(() => (model.chartModel.highchart = chart));

            await model.localExportAsync(null, 'csv');

            expect(csv.files).toEqual(['Desk P&L.csv']);
            expect(await csv.text()).toBe(
                ['"Sector","P&L"', '"R&D",1', '"A &amp; B",2', '"<b>""Q""</b>",3'].join('\n')
            );
            expect(chart.downloadCSV).not.toHaveBeenCalled();
        });
    });

    describe('unescapeCsvRows', () => {
        it('reverses the escaping of chart text exactly, and doubles quotes for CSV', () => {
            const texts = ['P&L', 'A &amp; B', `<a href="x">'q'</a>`, '&lt;'];
            expect(unescapeCsvRows([texts.map(escapeChartText), [1, null]])).toEqual([
                ['P&L', 'A &amp; B', `<a href=""x"">'q'</a>`, '&lt;'],
                [1, null]
            ]);
        });
    });
});

//------------------
// Implementation
//------------------
function create() {
    const model = new ChartModel({highchartsConfig: {}}),
        chart = fakeChart();
    onTestFinished(() => model.destroy());
    runInAction(() => (model.highchart = chart));
    return {model, chart};
}

// A fake chart whose CSV follows Highcharts' export-data: rows from the built options and series,
// an 'exportData' event on them, then each text cell wrapped in quotes as it is.
function csvChart(chartModel: ChartModel) {
    const listeners: ((e: {dataRows: any[][]}) => void)[] = [];
    installHighcharts({
        version: '12.4.0',
        setOptions: () => {},
        addEvent: (_, type: string, fn) => {
            listeners.push(fn);
            return () => listeners.splice(listeners.indexOf(fn), 1);
        }
    });
    // The live axis holds the categories, which the model sets as data loads.
    const axis = {
        categories: [],
        setCategories(categories: string[]) {
            this.categories = categories;
        }
    };
    const getCSV = vi.fn(() => {
        const {highchartsConfig: opts, series} = chartModel,
            dataRows = [
                [opts.xAxis[0].title.text, ...series.map(s => s.name)],
                ...axis.categories.map((c, idx) => [c, ...series.map(s => s.data[idx])])
            ];
        listeners.forEach(fn => fn({dataRows}));
        return dataRows
            .map(row => row.map(v => (typeof v === 'string' ? `"${v}"` : v)).join(','))
            .join('\n');
    });
    return {
        ...fakeChart(),
        xAxis: [axis],
        getCSV,
        getFilename: () => chartModel.highchartsConfig.exporting.filename
    };
}

// Records the files that downloadBlob saves. jsdom has no object URLs.
function captureDownloads() {
    const {createObjectURL, revokeObjectURL} = URL,
        blobs: Blob[] = [],
        click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    URL.createObjectURL = vi.fn((blob: Blob) => {
        blobs.push(blob);
        return 'blob:csv';
    });
    URL.revokeObjectURL = vi.fn();
    onTestFinished(() => {
        Object.assign(URL, {createObjectURL, revokeObjectURL});
        click.mockRestore();
    });
    return {
        get files() {
            return click.mock.contexts.map(it => (it as HTMLAnchorElement).download);
        },
        // Without the byte order mark that Excel needs.
        text: async () => (await blobs[0].text()).replace(/^\uFEFF/, '')
    };
}

function fakeChart() {
    return {
        exportChartLocal: vi.fn(async () => {}),
        downloadCSV: vi.fn(),
        getCSV: vi.fn(() => 'a,b\n1,2'),
        copyToClipboardAsync: vi.fn(async () => {}),
        // Read by the declarative models when they apply state to a live chart.
        options: {},
        series: [],
        redraw: vi.fn(),
        destroy: vi.fn()
    };
}
