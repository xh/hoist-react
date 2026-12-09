/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {chart, ChartModel} from '@xh/hoist/cmp/chart';
import {installHighcharts} from '@xh/hoist/kit/highcharts';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, render} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

describe('Chart', () => {
    beforeAll(() => initTestAppAsync());

    it('leaves one resize observer watching the page however often its config changes', async () => {
        const {build, observed} = installLeakyHighcharts(),
            model = new ChartModel({highchartsConfig: {title: {text: 'A'}}});
        onTestFinished(() => model.destroy());
        mockParentSize();

        render(chart({model}));
        await settle();
        for (let i = 0; i < 5; i++) {
            act(() => model.setHighchartsConfig({title: {text: `B${i}`}}));
            await settle();
        }

        expect(build).toHaveBeenCalledTimes(6);
        expect(observed.filter(it => it.isConnected)).toHaveLength(1);
    });

    it('builds once when its config and series count change together', async () => {
        const {build} = installLeakyHighcharts(),
            model = new ChartModel({highchartsConfig: {title: {text: 'A'}}, series: [{data: []}]});
        onTestFinished(() => model.destroy());
        mockParentSize();

        render(chart({model}));
        await settle();
        act(() => {
            model.setHighchartsConfig({title: {text: 'B'}});
            model.setSeries([{data: []}, {data: []}]);
        });
        await settle();

        expect(build).toHaveBeenCalledTimes(2);
        expect(build.mock.calls[1][0].title.text).toBe('B');
    });

    it('builds once with both, when its config and same-count series change together', async () => {
        const {build} = installLeakyHighcharts(),
            model = new ChartModel({highchartsConfig: {title: {text: 'A'}}, series: [{data: [1]}]});
        onTestFinished(() => model.destroy());
        mockParentSize();

        render(chart({model}));
        await settle();
        const first = build.mock.results[0].value;
        act(() => {
            model.setHighchartsConfig({title: {text: 'B'}});
            model.setSeries([{data: [2], visible: false}]);
        });
        await settle();

        expect(build).toHaveBeenCalledTimes(2);
        expect(build.mock.calls[1][0].series).toEqual([{data: [2], visible: false}]);
        expect(first.series[0].update).not.toHaveBeenCalled();
    });

    it('applies the first data change after it builds in place, without a rebuild', async () => {
        const {build} = installLeakyHighcharts(),
            model = new ChartModel({highchartsConfig: {}, series: [{name: 'A', data: [1]}]});
        onTestFinished(() => model.destroy());
        mockParentSize();

        render(chart({model}));
        await settle();
        const built = build.mock.results[0].value;
        act(() => model.setSeries([{name: 'A', data: [2]}]));
        await settle();

        expect(build).toHaveBeenCalledTimes(1);
        expect(built.series[0].setData).toHaveBeenCalledWith([2], false, undefined, true);
    });

    it('replaces the points of new data when the model asks', async () => {
        const {build} = installLeakyHighcharts(),
            model = new ChartModel({
                highchartsConfig: {},
                series: [{name: 'A', data: [1]}],
                matchPointsOnUpdate: false
            });
        onTestFinished(() => model.destroy());
        mockParentSize();

        render(chart({model}));
        await settle();
        const built = build.mock.results[0].value;
        act(() => model.setSeries([{name: 'A', data: [2]}]));
        await settle();

        expect(built.series[0].setData).toHaveBeenCalledWith([2], false, undefined, false);
    });

    it('updates each series in place when their options change at the same count', async () => {
        const {build} = installLeakyHighcharts(),
            model = new ChartModel({highchartsConfig: {}, series: [{name: 'A', data: [1]}]});
        onTestFinished(() => model.destroy());
        mockParentSize();

        render(chart({model}));
        await settle();
        const built = build.mock.results[0].value;
        act(() => model.setSeries([{name: 'B', data: [2]}]));
        await settle();
        // A series type change at the same count also applies in place.
        act(() => model.setSeries([{name: 'B', type: 'column', data: [2]}]));
        await settle();

        expect(build).toHaveBeenCalledTimes(1);
        expect(built.series[0].update.mock.calls).toEqual([
            [{name: 'B', data: [2]}, false],
            [{name: 'B', type: 'column', data: [2]}, false]
        ]);
        expect(built.series[0].setData).not.toHaveBeenCalled();
        expect(built.redraw).toHaveBeenCalledTimes(2);
    });

    it('builds with Highcharts Stock when asked, or shows a placeholder without it', async () => {
        const {build} = installLeakyHighcharts(),
            model = new ChartModel({
                highchartsConfig: {},
                highchartsConstructor: 'stockChart',
                xhImpl: true
            });
        onTestFinished(() => model.destroy());
        mockParentSize();

        const {container, unmount} = render(chart({model}));
        await settle();
        expect(build).not.toHaveBeenCalled();
        expect(container.textContent).toContain('Highcharts Stock not available');
        unmount();

        const stockChart = vi.fn(() => fakeChart());
        installHighcharts({version: '12.4.0', setOptions: () => {}, chart: build, stockChart});
        render(chart({model}));
        await settle();
        expect(stockChart).toHaveBeenCalledTimes(1);
        expect(build).not.toHaveBeenCalled();
    });
    describe('emptyText', () => {
        const renderChart = async (config: object) => {
            installLeakyHighcharts();
            mockParentSize();
            const model = new ChartModel({highchartsConfig: {}, ...config});
            onTestFinished(() => model.destroy());
            const {container} = render(chart({model}));
            await settle();
            const text = () =>
                container.querySelector('.xh-chart__empty-text')?.textContent ?? null;
            return {model, text};
        };

        it('shows over a chart whose series have no points', async () => {
            const {text} = await renderChart({emptyText: 'No data', series: [{data: []}]});
            expect(text()).toBe('No data');
        });

        it('shows over a chart with no series', async () => {
            const {text} = await renderChart({emptyText: 'No data'});
            expect(text()).toBe('No data');
        });

        it('hides once a series has a point, and shows again when the points go', async () => {
            const {model, text} = await renderChart({emptyText: 'No data'});

            act(() => model.setSeries([{data: []}, {data: [1]}]));
            await settle();
            expect(text()).toBeNull();

            act(() => model.setSeries([{data: []}]));
            await settle();
            expect(text()).toBe('No data');
        });

        it('shows nothing by default', async () => {
            const {text} = await renderChart({series: [{data: []}]});
            expect(text()).toBeNull();
        });
    });
});

//------------------
// Test support
//------------------
// Lets the chart's reactions run, which build it after a tick.
async function settle() {
    await act(() => new Promise(resolve => setTimeout(resolve, 0)));
}

// jsdom has no layout: a chart is built only into a parent with a size.
function mockParentSize() {
    const width = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(400),
        height = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    onTestFinished(() => {
        width.mockRestore();
        height.mockRestore();
    });
}

function fakeChart(): any {
    return {
        destroy: () => {},
        fullscreen: {isOpen: false},
        setSize: () => {},
        redraw: vi.fn(),
        series: [{setData: vi.fn(), update: vi.fn()}]
    };
}

// A fake Highcharts that records each chart's render target, which 12.x's setReflow() observes for good.
function installLeakyHighcharts() {
    const observed: HTMLElement[] = [],
        build = vi.fn((config: any) => {
            observed.push(config.chart.renderTo);
            return fakeChart();
        });
    installHighcharts({version: '12.4.0', setOptions: () => {}, chart: build});
    return {build, observed};
}
