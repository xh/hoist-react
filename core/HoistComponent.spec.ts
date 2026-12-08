/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div, input, span} from '@xh/hoist/cmp/layout';
import {
    creates,
    elementFactory,
    hoistCmp,
    HoistModel,
    type HoistProps,
    managed,
    uses,
    XH
} from '@xh/hoist/core';
import {bindable, bindableRef} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, render, screen} from '@testing-library/react';
import {createRef, type ReactNode, useState} from 'react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * The contract of the component layer: how `hoistCmp` element factories pass props and children
 * to a component, and how components create, find and publish their models. Every Hoist component
 * and app view is built on it.
 */
describe('hoistCmp', () => {
    beforeAll(() => initTestAppAsync());

    describe('factory', () => {
        it('passes props to render, with children arriving as children', () => {
            render(
                div(
                    card({title: 'Trades', children: [span('Open'), span('Closed')]}),
                    card({title: 'Orders', children: span('Pending')})
                )
            );

            expect(screen.getByTitle('Trades').textContent).toBe('OpenClosed');
            expect(screen.getByTitle('Orders').textContent).toBe('Pending');
        });

        it('accepts the legacy item and items keys as children', () => {
            render(
                div(
                    card({title: 'Trades', items: [span('Open'), span('Closed')]}),
                    card({title: 'Orders', item: span('Pending')})
                )
            );

            expect(screen.getByTitle('Trades').textContent).toBe('OpenClosed');
            expect(screen.getByTitle('Orders').textContent).toBe('Pending');
        });

        it('prefers children over the legacy item and items keys, with a warning', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            onTestFinished(() => warn.mockRestore());

            render(card({children: span('Children'), item: span('Item'), items: span('Items')}));

            expect(texts('.test-card')).toEqual(['Children']);
            expect(warn).toHaveBeenCalledOnce();
        });

        it('does not require keys on an array of children', () => {
            // React warns on unkeyed arrays in props.children, but not on rest-arg children.
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            onTestFinished(() => error.mockRestore());

            render(card({children: [span('Open'), span('Closed')]}));

            expect(texts('.test-card')).toEqual(['OpenClosed']);
            expect(error).not.toHaveBeenCalled();
        });

        it('passes a render function in children through to the component', () => {
            render(countLabel({count: 3, children: (n: number) => span(`${n} open`)}));

            expect(document.body.textContent).toBe('3 open');
        });

        it('accepts children as arguments in its shortcut form', () => {
            // A single element argument is a child, not a config object.
            render(div(card(span('Open'), span('Closed')), card(span('Pending'))));

            expect(texts('.test-card')).toEqual(['OpenClosed', 'Pending']);
        });

        it('warns when passed directly as an array callback', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            onTestFinished(() => warn.mockRestore());

            render(div(['Open', 'Closed'].map(span)));

            expect(warn).toHaveBeenCalledOnce();
        });

        it('warns when given a spec that is not a plain object', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            onTestFinished(() => warn.mockRestore());

            render(empty(new CardSpec()));

            expect(warn).toHaveBeenCalledOnce();
        });

        it('omits the element when omit is true or returns true', () => {
            render(
                div(
                    card({title: 'Shown', omit: false}),
                    card({title: 'Omitted', omit: true}),
                    card({title: 'Shown by function', omit: () => false}),
                    card({title: 'Omitted by function', omit: () => true})
                )
            );

            const titles = Array.from(
                document.querySelectorAll<HTMLElement>('.test-card'),
                it => it.title
            );
            expect(titles).toEqual(['Shown', 'Shown by function']);
        });

        it('passes $items through as a regular prop', () => {
            // For components with an `items` prop of their own, e.g. Hoist's internal overflowList.
            render(tagList({$items: ['Equities', 'Rates']}));

            expect(texts('.test-tag')).toEqual(['Equities', 'Rates']);
        });
    });

    describe('className', () => {
        it('combines its base className with one passed in props', () => {
            render(card({className: 'trades-card'}));

            expect(document.querySelector('.test-card').className).toBe('test-card trades-card');
        });
    });

    describe('ref', () => {
        it('forwards a ref to a render function that accepts one', () => {
            const ref = createRef<HTMLInputElement>();

            render(textField({ref}));

            expect(ref.current).toBeInstanceOf(HTMLInputElement);
        });
    });

    describe('creates', () => {
        it('creates one model for the life of the component and destroys it on unmount', () => {
            const models: DashboardModel[] = [],
                dashboardView = hoistCmp.factory<DashboardModel>({
                    model: creates(DashboardModel),
                    render({model, title}) {
                        models.push(model);
                        return span(title);
                    }
                });

            const {rerender, unmount} = render(dashboardView({title: 'Positions'}));
            rerender(dashboardView({title: 'Orders'}));

            const [model] = models;
            expect(models).toHaveLength(2);
            expect(models[1]).toBe(model);
            expect(model.isDestroyed).toBe(false);

            unmount();
            expect(model.isDestroyed).toBe(true);
        });

        it('does not re-render the components below it when only it re-renders', () => {
            // v60 (d6ab183ea) - each render published a new context, re-rendering every view below.
            let chartRenders = 0;
            const chartLabel = hoistCmp.factory<ChartModel>({
                    model: uses(ChartModel),
                    render({model}) {
                        chartRenders++;
                        return span({className: 'chart', children: model.title});
                    }
                }),
                dashboardView = hoistCmp.factory<DashboardModel>({
                    model: creates(DashboardModel),
                    render: ({model}) =>
                        div(span({className: 'title', children: model.title}), chartLabel())
                }),
                dashboardRef = createRef<DashboardModel>();

            render(dashboardView({modelRef: dashboardRef}));
            act(() => {
                dashboardRef.current.title = 'Risk';
            });

            expect(texts('.title')).toEqual(['Risk']);
            expect(chartRenders).toBe(1);
        });

        it('does not re-render when state read while creating its model changes', () => {
            // The read subscribed the component, which then re-rendered once on the first change.
            const chart = new ChartModel({title: 'Positions'});
            onTestFinished(() => chart.destroy());
            let renders = 0;
            const frameView = hoistCmp.factory<FrameModel>({
                model: creates(() => Object.assign(new FrameModel(), {title: chart.title})),
                render({model}) {
                    renders++;
                    return span({className: 'frame', children: model.title});
                }
            });

            render(frameView());
            act(() => {
                chart.title = 'Orders';
            });

            expect(texts('.frame')).toEqual(['Positions']);
            expect(renders).toBe(1);
        });
    });

    describe('uses', () => {
        it('resolves its model from props, then context, then a default', () => {
            const chartOrDefault = hoistCmp.factory<ChartModel>({
                    model: uses(ChartModel, {createDefault: true}),
                    render: ({model}) => span({className: 'chart', children: model.title})
                }),
                orders = new ChartModel({title: 'Orders'});
            onTestFinished(() => orders.destroy());

            render(
                div(
                    dashboardPanel(chartOrDefault({model: orders}), chartOrDefault()),
                    chartOrDefault()
                )
            );

            // From context, the chart model held by the published DashboardModel.
            expect(texts('.chart')).toEqual(['Orders', 'Positions', 'Chart']);
        });

        it('does not publish a model passed to a model: false component, and warns', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            onTestFinished(() => warn.mockRestore());
            const wrapper = hoistCmp.factory({
                    model: false,
                    render: ({children}) => div(children)
                }),
                chartOrDefault = hoistCmp.factory<ChartModel>({
                    model: uses(ChartModel, {createDefault: true}),
                    render: ({model}) => span({className: 'chart', children: model.title})
                }),
                orders = new ChartModel({title: 'Orders'});
            onTestFinished(() => orders.destroy());

            render(wrapper({model: orders, children: chartOrDefault()}));

            expect(texts('.chart')).toEqual(['Chart']);
            expect(warn).toHaveBeenCalledOnce();
        });

        it('destroys a model it creates from modelConfig, but not one passed in props', () => {
            const passed = new ChartModel({title: 'Orders'}),
                createdRef = createRef<ChartModel>();
            onTestFinished(() => passed.destroy());

            const {unmount} = render(
                div(
                    chartView({model: passed}),
                    chartView({modelConfig: {title: 'Trades'}, modelRef: createdRef})
                )
            );
            const created = createdRef.current;
            expect(texts('.chart')).toEqual(['Orders', 'Trades']);

            unmount();
            expect(created.isDestroyed).toBe(true);
            expect(passed.isDestroyed).toBe(false);
        });

        it('hides a model published in limited mode from wildcard lookups', () => {
            // Panel and other containers publish their own models this way, so the views they
            // wrap still find the app model they belong to.
            const frame = hoistCmp.factory<FrameModel>({
                    model: uses(FrameModel, {
                        fromContext: false,
                        publishMode: 'limited',
                        createDefault: true
                    }),
                    render: ({children}) => div({children})
                }),
                frameTitle = hoistCmp.factory<FrameModel>({
                    model: uses(FrameModel),
                    render: ({model}) => span({className: 'frame', children: model.title})
                });

            render(dashboardPanel(frame(dashboardTitle(), frameTitle())));

            expect(texts('.title')).toEqual(['Dashboard']);
            expect(texts('.frame')).toEqual(['Frame']);
        });

        it('re-resolves its model when an observable reference in context changes', () => {
            // E.g. a grid() rebinding when its app model swaps in a new GridModel.
            const optionalChart = hoistCmp.factory<ChartModel>({
                    model: uses(ChartModel, {optional: true}),
                    render: ({model}) =>
                        span({className: 'chart', children: model?.title ?? 'None'})
                }),
                report = new ReportModel(),
                positions = new ChartModel({title: 'Positions'}),
                orders = new ChartModel({title: 'Orders'});
            onTestFinished(() => XH.safeDestroy(report, positions, orders));

            render(container({model: report, children: optionalChart()}));
            expect(texts('.chart')).toEqual(['None']);

            act(() => {
                report.chartModel = positions;
            });
            expect(texts('.chart')).toEqual(['Positions']);

            act(() => {
                report.chartModel = orders;
            });
            expect(texts('.chart')).toEqual(['Orders']);
        });

        it('remounts its content when given a different model', () => {
            // Views such as Grid keep local state bound to the model they render, which must not
            // carry over to the next one.
            const chartHeader = hoistCmp.factory<ChartModel>({
                    model: uses(ChartModel),
                    render({model}) {
                        const [initialTitle] = useState(model.title);
                        return span({className: 'chart', children: initialTitle});
                    }
                }),
                positions = new ChartModel({title: 'Positions'}),
                orders = new ChartModel({title: 'Orders'});
            onTestFinished(() => XH.safeDestroy(positions, orders));

            const {rerender} = render(chartHeader({model: positions}));
            rerender(chartHeader({model: orders}));

            expect(texts('.chart')).toEqual(['Orders']);
        });

        it('shows an error, not a crash, when its model goes missing between renders', () => {
            // The failed lookup returned before later hooks ran, so React threw on the hook count.
            // A dev-server hot reload of a model class leaves a component in this state.
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            onTestFinished(() => error.mockRestore());
            const positions = new ChartModel({title: 'Positions'});
            onTestFinished(() => positions.destroy());

            const {rerender} = render(chartView({model: positions}));
            rerender(chartView({model: null}));
            expect(document.body.textContent).toBe('No model found');

            rerender(chartView({model: positions}));
            expect(texts('.chart')).toEqual(['Positions']);
        });
    });

    describe('observer', () => {
        it('re-renders when observable state read during render changes', () => {
            const chart = new ChartModel({title: 'Positions'});
            onTestFinished(() => chart.destroy());
            render(chartView({model: chart}));

            act(() => {
                chart.title = 'Orders';
            });

            expect(texts('.chart')).toEqual(['Orders']);
        });
    });
});

//------------------
// Helpers
//------------------
interface ChartConfig {
    title?: string;
}

class ChartModel extends HoistModel {
    declare config: ChartConfig;
    @bindable accessor title: string;

    constructor({title = 'Chart'}: ChartConfig = {}) {
        super();
        this.title = title;
    }
}

class DashboardModel extends HoistModel {
    @bindable accessor title = 'Dashboard';
    @managed chartModel = new ChartModel({title: 'Positions'});
}

class FrameModel extends HoistModel {
    title = 'Frame';
}

class ReportModel extends HoistModel {
    @bindableRef accessor chartModel: ChartModel = null;
}

interface CardProps extends HoistProps {
    title?: string;
}

const card = hoistCmp.factory<CardProps>({
    model: false,
    className: 'test-card',
    render: ({title, className, children}) => div({title, className, children})
});

/** Renders nothing, so a misread spec cannot fail the render. */
const empty = hoistCmp.factory<CardProps>({model: false, render: () => null});

class CardSpec {
    title = 'Trades';
}

const tagList = hoistCmp.factory<HoistProps & {items: string[]}>({
    model: false,
    render: ({items}) => div(items.map(it => span({key: it, className: 'test-tag', children: it})))
});

/** A plain React component that takes a render function as its children. */
function CountLabel({count, children}: {count: number; children: (count: number) => ReactNode}) {
    return children(count);
}
const countLabel = elementFactory(CountLabel);

const textField = hoistCmp.factory<HoistProps>({
    model: false,
    render: (props, ref) => input({ref})
});

/** Publishes the model passed to it in props to its children. */
const container = hoistCmp.factory({
    render: ({children}) => div({children})
});

const dashboardPanel = hoistCmp.factory<DashboardModel>({
    model: creates(DashboardModel),
    render: ({children}) => div({children})
});

/** A typical app view, with the default `uses('*')` spec - it renders the nearest model. */
const dashboardTitle = hoistCmp.factory<DashboardModel>(({model}) =>
    span({className: 'title', children: model.title})
);

const chartView = hoistCmp.factory<ChartModel>({
    model: uses(ChartModel),
    render: ({model}) => span({className: 'chart', children: model.title})
});

function texts(selector: string): string[] {
    return Array.from(document.querySelectorAll(selector), it => it.textContent);
}
