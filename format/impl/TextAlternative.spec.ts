/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {span} from '@xh/hoist/cmp/layout';
import {describe, expect, it} from 'vitest';
import {createRenderer, dateRenderer, fmtNumber, millionsRenderer, numberRenderer} from '../index';
import {getTextAlternative} from './TextAlternative';

describe('getTextAlternative', () => {
    it('names the text factory for renderers whose options a text renderer supports', () => {
        expect(getTextAlternative(numberRenderer())).toBe('numberTextRenderer');
        expect(getTextAlternative(numberRenderer({colorSpec: true, ledger: true}))).toBe(
            'numberTextRenderer'
        );
        expect(getTextAlternative(millionsRenderer({label: true}))).toBe('millionsTextRenderer');
        expect(getTextAlternative(dateRenderer('YYYY-MM-DD'))).toBe('dateTextRenderer');
    });

    it('names none when an option needs markup', () => {
        expect(getTextAlternative(numberRenderer({withSignGlyph: true}))).toBeNull();
        expect(getTextAlternative(numberRenderer({labelCls: 'my-label', label: 'x'}))).toBeNull();
        expect(getTextAlternative(numberRenderer({colorSpec: {pos: {color: 'green'}}}))).toBeNull();
        expect(getTextAlternative(numberRenderer({nullDisplay: span('-')}))).toBeNull();
        expect(getTextAlternative(dateRenderer({tooltip: () => 'x'}))).toBeNull();
    });

    it('names one for createRenderer over a formatter with a text factory', () => {
        expect(getTextAlternative(createRenderer(fmtNumber)({precision: 0}))).toBe(
            'numberTextRenderer'
        );
    });

    it('names none for other functions', () => {
        expect(getTextAlternative((v: any) => v)).toBeNull();
        expect(getTextAlternative(null)).toBeNull();
    });
});
