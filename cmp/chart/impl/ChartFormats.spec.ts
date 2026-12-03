/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {validateTimeSeriesChartSpec} from '@xh/hoist/cmp/chart';
import {describe, expect, it} from 'vitest';
import {resolveChartFormat, validateChartFormat} from './ChartFormats';

// A format ref is plain JSON that may come from a stored or generated spec, and its output is
// drawn as HTML in axis labels and tooltips. These tests pin that its args cannot carry markup.
describe('ChartFormats', () => {
    describe('resolveChartFormat', () => {
        it('applies the args of a format ref', () => {
            const fmt = resolveChartFormat({id: 'number', args: {precision: 1, prefix: '$'}});
            expect(fmt(1234.56, {target: 'axis'})).toBe('$1,234.6');
        });

        it('escapes text args, so a spec cannot put markup in the chart', () => {
            const fmt = resolveChartFormat({
                id: 'number',
                args: {precision: 0, prefix: '<a href="x">', label: '<b>'}
            });
            const out = fmt(5, {target: 'tooltip'});
            expect(out).not.toContain('<a');
            expect(out).not.toContain('<b>');
            expect(out).toBe('&lt;a href=&quot;x&quot;&gt;5&lt;b&gt;');
        });

        it('drops args that are not chart format args', () => {
            const fmt = resolveChartFormat({
                id: 'millions',
                args: {precision: 0, labelCls: 'evil" onclick="x', className: 'x'} as any
            });
            expect(fmt(2_000_000, {target: 'axis'})).toBe('2m');
        });

        it('returns a format function as given', () => {
            const fn = (v: number) => `<i>${v}</i>`;
            expect(resolveChartFormat(fn)).toBe(fn);
        });
    });

    describe('validateChartFormat', () => {
        it('accepts the JSON-safe number format options', () => {
            const args = {
                precision: 'auto',
                zeroPad: 2,
                withCommas: true,
                omitFourDigitComma: false,
                withPlusSign: true,
                withSignGlyph: false,
                ledger: true,
                forceLedgerAlign: true,
                strictZero: false,
                prefix: '$',
                label: false
            };
            expect(validateChartFormat({id: 'number', args}, 'format')).toEqual([]);
        });

        it('reports unknown args keys and args of the wrong type', () => {
            const args = {prefix: 5, precision: 20, labelCls: 'x', tooltip: true};
            expect(validateChartFormat({id: 'number', args}, 'format')).toEqual([
                'format.args.prefix: must be a string',
                "format.args.precision: must be 'auto' or 0 to 12",
                'format.args.labelCls: unknown key',
                'format.args.tooltip: unknown key'
            ]);
        });

        it('reports bad args through the spec validators', () => {
            const spec = {
                timeField: 'd',
                series: [{id: 's', field: 'v', format: {id: 'number', args: {colorSpec: true}}}]
            } as any;
            expect(validateTimeSeriesChartSpec(spec)).toEqual([
                'series[0].format.args.colorSpec: unknown key'
            ]);
        });
    });
});
