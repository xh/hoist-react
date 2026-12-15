/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type XYChartConfig, XYChartModel} from '@xh/hoist/cmp/chart';
import {installHighcharts} from '@xh/hoist/kit/highcharts';
import {autorun, runInAction} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {LocalDate} from '@xh/hoist/utils/datetime';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

// XYChartModel reads one point per row and never merges rows. These tests pin how rows become
// points: which rows it skips, the order of line points and the record behind each point, the
// x axis type, and how new data reaches a live chart.
describe('XYChartModel', () => {
    beforeAll(() => initTestAppAsync());

    describe('points', () => {
        it('draws one point per row, in store order, with no merging', () => {
            const model = create();
            model.store.loadData([
                {vol: 0.2, ret: 0.05},
                {vol: 0.1, ret: 0.02},
                {vol: 0.2, ret: 0.07}
            ]);
            expect(model.chartModel.series[0].data).toEqual([
                [0.2, 0.05],
                [0.1, 0.02],
                [0.2, 0.07]
            ]);
        });

        it('skips rows with no number for x or y, or for the size of a bubble', () => {
            const model = create({
                series: [
                    {id: 'ret', field: 'ret'},
                    {id: 'aum', type: 'bubble', field: 'ret', sizeField: 'aum'}
                ]
            });
            model.store.loadData([
                {vol: 0.1, ret: 0.02, aum: 5},
                {vol: null, ret: 0.03, aum: 5},
                {vol: 0.3, ret: null, aum: 5},
                {vol: 0.4, ret: 0.04}
            ]);
            const [ret, aum] = model.chartModel.series;
            expect(ret.data).toEqual([
                [0.1, 0.02],
                [0.4, 0.04]
            ]);
            expect(aum.data).toEqual([[0.1, 0.02, 5]]);
        });

        it('sorts line points by x, and finds the record behind each sorted point', () => {
            const onPointClick = vi.fn(),
                model = create({onPointClick, series: [{id: 'curve', type: 'line', field: 'ret'}]});
            model.store.loadData([
                {name: 'b', vol: 2, ret: 20},
                {name: 'c', vol: 3, ret: 30},
                {name: 'a', vol: 1, ret: 10}
            ]);
            expect(model.chartModel.series[0].data).toEqual([
                [1, 10],
                [2, 20],
                [3, 30]
            ]);
            click(model, 'curve', 0);
            expect(onPointClick).toHaveBeenCalledWith(
                expect.objectContaining({seriesId: 'curve', x: 1, value: 10})
            );
            expect(onPointClick.mock.calls[0][0].record.data.name).toBe('a');
        });

        it('keeps scatter points in store order, so the record lookup matches the store', () => {
            const onPointClick = vi.fn(),
                model = create({onPointClick});
            model.store.loadData([
                {name: 'b', vol: 2, ret: 20},
                {name: 'a', vol: 1, ret: 10}
            ]);
            click(model, 'ret', 1);
            expect(onPointClick.mock.calls[0][0].record.data.name).toBe('a');
        });

        it('splits rows into one series per value', () => {
            const model = create({series: [{id: 'ret', field: 'ret', splitBy: 'sector'}]});
            model.store.loadData([
                {sector: 'Tech', vol: 0.3, ret: 0.1},
                {sector: 'Energy', vol: 0.2, ret: 0.04},
                {sector: 'Tech', vol: 0.25, ret: 0.08}
            ]);
            expect(model.chartModel.series.map(it => [it.id, it.data.length])).toEqual([
                ['ret|Tech', 2],
                ['ret|Energy', 1]
            ]);
        });

        it('reports split values past splitLimit in splitCounts, and warns once', () => {
            const warn = vi.spyOn(XYChartModel.prototype, 'logWarn'),
                model = create({
                    series: [{id: 'ret', field: 'ret', splitBy: 'sector', splitLimit: 2}]
                });
            onTestFinished(() => warn.mockRestore());
            model.store.loadData([
                {sector: 'Tech', vol: 0.3, ret: 0.1},
                {sector: 'Energy', vol: 0.2, ret: 0.04}
            ]);
            expect(model.splitCounts).toEqual({ret: {valueCount: 2, seriesCount: 2}});
            expect(warn).not.toHaveBeenCalled();

            model.store.loadData([
                {sector: 'Tech', vol: 0.3, ret: 0.1},
                {sector: 'Energy', vol: 0.2, ret: 0.04},
                {sector: 'Cash', vol: 0, ret: 0.01}
            ]);
            expect(model.chartModel.series.map(it => it.id)).toEqual(['ret|Tech', 'ret|Energy']);
            expect(model.splitCounts).toEqual({ret: {valueCount: 3, seriesCount: 2}});
            expect(warn).toHaveBeenCalledOnce();
            expect(warn).toHaveBeenCalledWith(
                expect.stringMatching(
                    /'ret' has 3 split values, and its splitLimit draws the first 2/
                )
            );
        });

        it('rebuilds splitCounts as rows and series change, with no entry left behind', () => {
            const model = create({series: [{id: 'ret', field: 'ret', splitBy: 'sector'}]}),
                seen = [];
            onTestFinished(autorun(() => seen.push(model.splitCounts)));
            model.store.loadData([{sector: 'Tech', vol: 0.3, ret: 0.1}]);
            model.store.loadData([]);
            model.addSeries({id: 'aum', field: 'aum', splitBy: 'name'});
            model.removeSeries('ret');
            model.setSpec({xField: 'vol', series: [{id: 'ret', field: 'ret'}]});
            expect(seen).toEqual([
                {ret: {valueCount: 0, seriesCount: 0}},
                {ret: {valueCount: 1, seriesCount: 1}},
                {ret: {valueCount: 0, seriesCount: 0}},
                {
                    ret: {valueCount: 0, seriesCount: 0},
                    aum: {valueCount: 0, seriesCount: 0}
                },
                {aum: {valueCount: 0, seriesCount: 0}},
                {}
            ]);
        });

        it('draws a split value in its splitColors color, and others from the palette', () => {
            const model = create({
                series: [
                    {id: 'ret', field: 'ret', splitBy: 'sector', splitColors: {Tech: '#123456'}}
                ]
            });
            model.store.loadData([
                {sector: 'Tech', vol: 0.3, ret: 0.1},
                {sector: 'Energy', vol: 0.2, ret: 0.04}
            ]);
            expect(model.chartModel.series.map(it => [it.id, it.color])).toEqual([
                ['ret|Tech', '#123456'],
                ['ret|Energy', 'var(--xh-chart-color-1)']
            ]);
        });

        it('skips values a log axis cannot show, with a warning', () => {
            const warn = vi.spyOn(XYChartModel.prototype, 'logWarn'),
                model = create({xAxis: {type: 'logarithmic'}});
            onTestFinished(() => warn.mockRestore());
            model.store.loadData([
                {vol: 0, ret: 1},
                {vol: -1, ret: 1},
                {vol: 2, ret: 1}
            ]);
            expect(model.chartModel.series[0].data).toEqual([[2, 1]]);
            expect(warn).toHaveBeenCalledWith(
                expect.stringMatching(/'ret' has 2 point\(s\) at or below zero/)
            );
        });
    });

    describe('x axis', () => {
        it('draws dates on a datetime axis by default, as epoch ms', () => {
            const model = create({
                store: {
                    fields: [
                        {name: 'day', type: 'localDate'},
                        {name: 'ret', type: 'number'}
                    ]
                },
                xField: 'day'
            });
            model.store.loadData([{day: LocalDate.get('2026-03-31'), ret: 0.01}]);
            expect(model.xType).toBe('datetime');
            expect(model.chartModel.highchartsConfig.xAxis[0].type).toBe('datetime');
            expect(model.chartModel.series[0].data).toEqual([
                [new Date(2026, 2, 31).getTime(), 0.01]
            ]);
        });

        it('reads epoch ms as numbers unless the axis says datetime', () => {
            const ms = new Date(2026, 0, 2).getTime(),
                linear = create(),
                dated = create({xAxis: {type: 'datetime'}});
            linear.store.loadData([{vol: ms, ret: 1}]);
            dated.store.loadData([{vol: ms, ret: 1}]);
            expect(linear.xType).toBe('linear');
            expect(dated.chartModel.highchartsConfig.xAxis[0].type).toBe('datetime');
            expect(dated.chartModel.series[0].data).toEqual([[ms, 1]]);
        });
    });

    describe('live chart', () => {
        // Highcharts keeps a point it matches by x at its old index. A load that reordered rows
        // then showed the wrong record for a clicked point.
        it('replaces live points on new data, so point indexes follow the new rows', () => {
            expect(create().chartModel.matchPointsOnUpdate).toBe(false);
        });

        it('zooms the live chart out on resetZoom', () => {
            const model = create(),
                chart = {series: [], zoomOut: vi.fn(), redraw: vi.fn()};
            runInAction(() => (model.chartModel.highchart = chart));
            model.resetZoom();
            expect(chart.zoomOut).toHaveBeenCalled();
        });

        it('sends a bubble to the chart only once its Highcharts module is loaded', () => {
            installHighcharts({version: '12.4.0', setOptions: () => {}, seriesTypes: {}});
            onTestFinished(() =>
                installHighcharts({
                    version: '12.4.0',
                    setOptions: () => {},
                    seriesTypes: {bubble: {}}
                })
            );
            const model = create(),
                config = model.chartModel.highchartsConfig;
            model.setSeries([{id: 'aum', type: 'bubble', field: 'ret', sizeField: 'aum'}]);
            expect(model.missingSeriesType).toBe('bubble');
            expect(model.chartModel.highchartsConfig).toBe(config);
        });

        it('reports the size of a clicked bubble', () => {
            const onPointClick = vi.fn(),
                model = create({
                    onPointClick,
                    series: [{id: 'aum', type: 'bubble', field: 'ret', sizeField: 'aum'}]
                });
            model.store.loadData([{vol: 1, ret: 2, aum: 300}]);
            click(model, 'aum', 0);
            expect(onPointClick).toHaveBeenCalledWith(
                expect.objectContaining({x: 1, value: 2, size: 300})
            );
        });
    });

    describe('definition', () => {
        it('takes back the definition it gives, keeping the user state', () => {
            const model = create({
                xAxis: {title: 'Vol', format: 'percent'},
                xLines: [{value: 0.2}],
                labelField: 'name'
            });
            model.hideSeries('ret');
            const spec = model.getSpec();
            model.setSpec(spec);
            expect(model.getSpec()).toEqual(spec);
            expect(model.seriesState).toEqual([{id: 'ret', hidden: true}]);
        });

        it('rejects unknown config keys', () => {
            expect(() => create({categoryField: 'x'} as any)).toThrow(/categoryField/);
        });
    });
});

//------------------
// Test support
//------------------
function create(config: Partial<XYChartConfig> = {}): XYChartModel {
    const model = new XYChartModel({
        store: {
            fields: [
                {name: 'vol', type: 'number'},
                {name: 'ret', type: 'number'},
                {name: 'aum', type: 'number'},
                'name',
                'sector'
            ]
        },
        xField: 'vol',
        series: [{id: 'ret', field: 'ret'}],
        ...config
    });
    onTestFinished(() => model.destroy());
    return model;
}

function click(model: XYChartModel, seriesId: string, index: number) {
    model.chartModel.highchartsConfig.plotOptions.series.point.events.click.call({
        series: {options: {id: seriesId}},
        index
    });
}
