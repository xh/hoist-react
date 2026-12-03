/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {CategoryChartModel, ChartModel, TimeSeriesChartModel} from '@xh/hoist/cmp/chart';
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
