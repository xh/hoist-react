import type {PostProcessPopupParams} from '@xh/hoist/kit/ag-grid';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {placeRowTooltip} from './TooltipSupport';

describe('Grid cell tooltip placement', () => {
    let row: HTMLElement, cell: HTMLElement, ePopup: HTMLElement;

    beforeEach(() => {
        vi.stubGlobal('innerHeight', 600);
        row = document.createElement('div');
        row.className = 'ag-row';
        cell = row.appendChild(document.createElement('div'));
        rect(row, 300, 26);
        ePopup = document.createElement('div');
        popupHeight(100);
    });

    afterEach(() => vi.unstubAllGlobals());

    const popupHeight = (value: number) =>
        Object.defineProperty(ePopup, 'offsetHeight', {value, configurable: true});

    // ag-Grid positions the popup by its style top, here equal to its window top.
    const place = (agTop: number, params: Partial<PostProcessPopupParams> = {}) => {
        ePopup.style.top = `${agTop}px`;
        vi.spyOn(ePopup, 'getBoundingClientRect').mockReturnValue({top: agTop} as DOMRect);
        placeRowTooltip({
            type: 'tooltip',
            ePopup,
            mouseEvent: {target: cell} as unknown as MouseEvent,
            ...params
        } as PostProcessPopupParams);
        return parseFloat(ePopup.style.top);
    };

    it('opens a tooltip just below its row while it fits in the window', () => {
        expect(place(310)).toBe(330);
    });

    it('opens it above its row when below would run past the window', () => {
        rect(row, 480, 26);
        expect(place(500)).toBe(376);
    });

    it('places a tooltip opened by keyboard focus from its cell', () => {
        expect(place(310, {mouseEvent: null, eventSource: cell})).toBe(330);
    });

    it('leaves it where ag-Grid put it when neither side of the row has room', () => {
        popupHeight(320);
        expect(place(280)).toBe(280);
    });

    it('leaves header tooltips and other popups alone', () => {
        const header = document.createElement('div');
        expect(place(310, {mouseEvent: {target: header} as unknown as MouseEvent})).toBe(310);
        expect(place(310, {type: 'contextMenu'})).toBe(310);
    });
});

function rect(el: HTMLElement, top: number, height: number) {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        top,
        bottom: top + height,
        height
    } as DOMRect);
}
