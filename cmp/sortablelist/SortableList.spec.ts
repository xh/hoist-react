/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {div, input, span} from '@xh/hoist/cmp/layout';
import {sortableList} from '@xh/hoist/cmp/sortablelist';
import type {SortableListProps} from '@xh/hoist/cmp/sortablelist';
import {HoistModel} from '@xh/hoist/core';
import {action, observable, observableRef} from '@xh/hoist/mobx';
import {wait} from '@xh/hoist/promise';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {uniq} from 'lodash';
import {act, fireEvent, render, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * Callers turn each reorder into one persisted edit - a pref, a server call, an undoable step - so
 * `onChange` must fire exactly once per completed move and never for a no-op. Lists sit inside
 * surfaces with their own shortcuts, so the keys a list handles must not reach them.
 */
describe('SortableList', () => {
    beforeAll(() => initTestAppAsync());

    const DIMS = [
        {id: 'region', name: 'Region'},
        {id: 'sector', name: 'Sector'},
        {id: 'fund', name: 'Fund'}
    ];

    describe('Alt+Arrow', () => {
        it('moves the focused item one place and reports one reorder', () => {
            const onChange = vi.fn(),
                el = renderList({value: DIMS, onChange});

            fireEvent.keyDown(handles(el)[0], {key: 'ArrowDown', altKey: true});

            expect(onChange).toHaveBeenCalledTimes(1);
            expect(onChange).toHaveBeenCalledWith([DIMS[1], DIMS[0], DIMS[2]], DIMS, {
                item: DIMS[0],
                fromIndex: 0,
                toIndex: 1
            });
        });

        it('reports the moved item with its old and new index', () => {
            const onChange = vi.fn(),
                el = renderList({value: DIMS, onChange});

            fireEvent.keyDown(handles(el)[2], {key: 'ArrowUp', altKey: true});
            expect(onChange.mock.calls[0][2]).toEqual({item: DIMS[2], fromIndex: 2, toIndex: 1});
        });

        it('reports nothing for a move past either end', () => {
            const onChange = vi.fn(),
                el = renderList({value: DIMS, onChange});

            fireEvent.keyDown(handles(el)[0], {key: 'ArrowUp', altKey: true});
            fireEvent.keyDown(handles(el)[2], {key: 'ArrowDown', altKey: true});
            expect(onChange).not.toHaveBeenCalled();
        });

        it('uses the left and right arrows in a horizontal list', () => {
            const onChange = vi.fn(),
                el = renderList({value: DIMS, onChange, vertical: false});

            fireEvent.keyDown(handles(el)[1], {key: 'ArrowDown', altKey: true});
            expect(onChange).not.toHaveBeenCalled();

            fireEvent.keyDown(handles(el)[1], {key: 'ArrowLeft', altKey: true});
            expect(ids(onChange.mock.calls[0][0])).toEqual(['sector', 'region', 'fund']);
        });

        it('stops propagating, while other keys still bubble', () => {
            const ancestorKeyDown = vi.fn(),
                el = render(
                    div({
                        onKeyDown: ancestorKeyDown,
                        children: sortableList({value: DIMS, itemRenderer: it => span(it.name)})
                    })
                ).container.querySelector<HTMLElement>('.xh-sortable-list');

            fireEvent.keyDown(handles(el)[0], {key: 'ArrowDown', altKey: true});
            expect(ancestorKeyDown).not.toHaveBeenCalled();

            fireEvent.keyDown(handles(el)[0], {key: 'x'});
            expect(ancestorKeyDown).toHaveBeenCalledTimes(1);
        });

        it('ignores keys from inputs inside an item', () => {
            const onChange = vi.fn(),
                el = renderList({
                    value: DIMS,
                    onChange,
                    itemRenderer: it => input({className: 'name-input', defaultValue: it.name})
                });

            fireEvent.keyDown(el.querySelector('.name-input'), {key: 'ArrowDown', altKey: true});
            expect(onChange).not.toHaveBeenCalled();
        });

        it('does not move any item in a disabled list', () => {
            const onChange = vi.fn(),
                el = renderList({value: DIMS, onChange, disabled: true});

            fireEvent.keyDown(handles(el)[0], {key: 'ArrowDown', altKey: true});
            fireEvent.keyDown(handles(el)[1], {key: 'ArrowUp', altKey: true});
            expect(onChange).not.toHaveBeenCalled();
        });

        it('works from the item itself with handle: item', () => {
            const onChange = vi.fn(),
                el = renderList({value: DIMS, onChange, handle: 'item'});

            expect(handles(el)).toHaveLength(0);
            fireEvent.keyDown(items(el)[2], {key: 'ArrowUp', altKey: true});
            expect(ids(onChange.mock.calls[0][0])).toEqual(['region', 'fund', 'sector']);
        });
    });

    it('writes the new order through the bound model setter, then calls onChange', () => {
        const model = new DimsModel(),
            onChange = vi.fn(),
            el = renderList({model, bind: 'dims', onChange});

        fireEvent.keyDown(handles(el)[1], {key: 'ArrowDown', altKey: true});

        expect(model.setCount).toBe(1);
        expect(model.dims.map(it => it.id)).toEqual(['region', 'fund', 'sector']);
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    // Rows read model state - a selection, a renamed item - so they must re-render on change.
    it('re-renders an item when observable state read by itemRenderer changes', () => {
        const model = new DimsModel(),
            el = renderList({
                value: DIMS,
                itemRenderer: it =>
                    span(model.selectedId === it.id ? `${it.name} (selected)` : it.name)
            });

        act(() => model.setSelectedId('sector'));
        expect(items(el)[1].textContent).toContain('Sector (selected)');
    });

    // jsdom keeps focus on a node React moves, so this can't catch the browser's focus loss.
    it('leaves focus on the moved item handle after Alt+Arrow', () => {
        const model = new DimsModel(),
            el = renderList({model, bind: 'dims'});

        handles(el)[0].focus();
        fireEvent.keyDown(handles(el)[0], {key: 'ArrowDown', altKey: true});
        expect(document.activeElement).toBe(handles(el)[1]);
        expect(document.activeElement.getAttribute('aria-label')).toBe('region');
    });

    it('names a custom handle after its item', () => {
        const el = renderList({
            value: DIMS,
            handle: 'custom',
            getItemLabel: it => it.name,
            itemRenderer: (it, {handleRef}) => div({ref: handleRef, className: 'my-grip'})
        });

        expect(el.querySelector('.my-grip').getAttribute('aria-label')).toBe('Region');
    });

    describe('compact', () => {
        it('makes buttons inside its items compact', () => {
            const el = renderList({
                value: DIMS,
                compact: true,
                itemRenderer: it => button({text: it.name})
            });

            expect(el.querySelector('.xh-button').classList).toContain('xh-button--compact');
        });
    });

    /**
     * Rows can be heavy - a row may hold a whole editor - so a list re-render, a drag or a move must
     * re-render only the rows it changes.
     */
    describe('render cost', () => {
        function setup(props: Partial<SortableListProps> = {}) {
            const itemRenderer = vi.fn((it: any) => span(it.name)),
                listProps = {value: DIMS, itemRenderer, ...props} as SortableListProps,
                {container, rerender} = render(sortableList(listProps)),
                el = container.querySelector<HTMLElement>('.xh-sortable-list'),
                rendered = () => itemRenderer.mock.calls.map(([it]) => it.id);
            itemRenderer.mockClear();
            return {
                el,
                itemRenderer,
                rendered,
                rerender: () => rerender(sortableList({...listProps, className: 'changed'}))
            };
        }

        it('re-renders no row when the list re-renders with the same items', () => {
            const {itemRenderer, rerender} = setup();
            rerender();
            expect(itemRenderer).not.toHaveBeenCalled();
        });

        it('re-renders only the rows a move swaps', () => {
            const {el, rendered} = setup({
                value: null,
                model: new DimsModel(),
                bind: 'dims'
            });
            fireEvent.keyDown(handles(el)[0], {key: 'ArrowDown', altKey: true});
            expect(rendered().sort()).toEqual(['region', 'sector']);
        });

        it('re-renders only the lifted row at drag start', () =>
            withDragApis(async () => {
                const {el, rendered} = setup();
                await liftWithKeyboard(el, 2);
                await waitFor(() => expect(rendered()).toContain('fund'));
                expect(uniq(rendered())).toEqual(['fund']);
            }));
    });

    describe('keyboard drag', () => {
        it('keeps the Escape that cancels it from ancestors, and reports no reorder', () =>
            withDragApis(async () => {
                const ancestorKeyDown = vi.fn(),
                    documentKeyDown = vi.fn(),
                    onChange = vi.fn(),
                    el = render(
                        div({
                            onKeyDown: ancestorKeyDown,
                            children: sortableList({
                                value: DIMS,
                                onChange,
                                itemRenderer: it => span(it.name)
                            })
                        })
                    ).container.querySelector<HTMLElement>('.xh-sortable-list');
                document.addEventListener('keydown', documentKeyDown);
                try {
                    await liftWithKeyboard(el, 0);
                    fireEvent.keyDown(handles(el)[0], {key: 'ArrowDown', code: 'ArrowDown'});
                    fireEvent.keyDown(handles(el)[0], {key: 'Escape', code: 'Escape'});

                    await waitFor(() =>
                        expect(el.classList).not.toContain('xh-sortable-list--keyboard-drag')
                    );
                    expect(ancestorKeyDown).not.toHaveBeenCalled();
                    expect(documentKeyDown).not.toHaveBeenCalled();
                    expect(onChange).not.toHaveBeenCalled();
                } finally {
                    document.removeEventListener('keydown', documentKeyDown);
                }
            }));

        it('lets Escape through once the drag is over', () =>
            withDragApis(async () => {
                const ancestorKeyDown = vi.fn(),
                    el = render(
                        div({
                            onKeyDown: ancestorKeyDown,
                            children: sortableList({value: DIMS, itemRenderer: it => span(it.name)})
                        })
                    ).container.querySelector<HTMLElement>('.xh-sortable-list');

                await liftWithKeyboard(el, 0);
                fireEvent.keyDown(handles(el)[0], {key: 'Escape', code: 'Escape'});
                await waitFor(() =>
                    expect(el.classList).not.toContain('xh-sortable-list--keyboard-drag')
                );
                fireEvent.keyDown(handles(el)[0], {key: 'Escape', code: 'Escape'});
                expect(ancestorKeyDown).toHaveBeenCalledTimes(1);
            }));
    });

    describe('outlined', () => {
        it('draws no outline unless asked', () => {
            expect(renderList({value: DIMS}).classList).not.toContain('xh-sortable-list--outlined');
        });

        it.each([
            ['flush items', {}, false],
            ['a zero gap', {gap: 0}, false],
            ['a gap', {gap: 8}, true],
            ['wrapped items', {vertical: false, wrap: true}, true]
        ])('outlines each item apart only for %s', (_, props, spaced) => {
            const el = renderList({value: DIMS, outlined: true, ...props});

            expect(el.classList).toContain('xh-sortable-list--outlined');
            expect(el.classList.contains('xh-sortable-list--spaced')).toBe(spaced);
        });

        it('applies the gap layout prop as the gap', () => {
            expect(renderList({value: DIMS, outlined: true, gap: 8}).style.gap).toBe('8px');
        });
    });

    it('throws for a duplicate or missing item key', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        expect(() => renderList({value: [DIMS[0], {...DIMS[0]}]})).toThrow(/unique/);
        expect(() => renderList({value: [{name: 'No id'}]})).toThrow(/key for every item/);
        vi.restoreAllMocks();
    });
});

class DimsModel extends HoistModel {
    @observableRef accessor dims = [
        {id: 'region', name: 'Region'},
        {id: 'sector', name: 'Sector'},
        {id: 'fund', name: 'Fund'}
    ];

    @observable accessor selectedId: string = null;

    setCount = 0;

    @action
    setSelectedId(id: string) {
        this.selectedId = id;
    }

    @action
    setDims(dims) {
        this.setCount++;
        this.dims = dims;
    }
}

/** A keyboard drag runs in jsdom given the two browser APIs dnd-kit's drag start calls. */
async function withDragApis(fn: () => Promise<void>) {
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe() {}
            disconnect() {}
        }
    );
    Document.prototype.getAnimations = Element.prototype.getAnimations = () => [];
    try {
        await fn();
    } finally {
        delete Document.prototype.getAnimations;
        delete Element.prototype.getAnimations;
        vi.unstubAllGlobals();
    }
}

async function liftWithKeyboard(el: HTMLElement, index: number) {
    await act(() => wait());
    handles(el)[index].focus();
    fireEvent.keyDown(handles(el)[index], {key: ' ', code: 'Space'});
    await waitFor(() => expect(el.classList).toContain('xh-sortable-list--keyboard-drag'));
}

function renderList(props: Partial<SortableListProps>): HTMLElement {
    return render(
        sortableList({itemRenderer: it => span(it.name), ...props} as SortableListProps)
    ).container.querySelector('.xh-sortable-list');
}

function handles(el: HTMLElement): HTMLElement[] {
    return Array.from(el.querySelectorAll('.xh-sortable-list__handle'));
}

function items(el: HTMLElement): HTMLElement[] {
    return Array.from(el.querySelectorAll('.xh-sortable-list__item'));
}

function ids(value: {id: string}[]): string[] {
    return value.map(it => it.id);
}
