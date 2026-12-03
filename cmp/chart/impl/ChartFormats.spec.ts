/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {describe, expect, it} from 'vitest';
import {resolveChartFormat, validateChartFormat} from './ChartFormats';

// A format reference is plain JSON that may come from a stored or generated spec, and its output
// is drawn as HTML in axis labels and tooltips. These tests pin that a reference formats as the
// format package says, and that its options cannot carry markup.
describe('ChartFormats', () => {
    describe('resolveChartFormat', () => {
        it('applies the options of a format reference', () => {
            const fmt = resolveChartFormat({name: 'number', precision: 1, prefix: '$'});
            expect(fmt(1234.56, {target: 'axis'})).toBe('$1,234.6');
        });

        it('shows a unit label only where the reference asks for one, as plain text', () => {
            expect(resolveChartFormat('millions')(2_500_000, {target: 'axis'})).toBe('2.5');
            const fmt = resolveChartFormat({name: 'millions', precision: 1, label: true});
            expect(fmt(2_500_000, {target: 'axis'})).toBe('2.5m');
        });

        it('wraps a unit label in the labelCls the reference sets', () => {
            const fmt = resolveChartFormat({
                name: 'millions',
                precision: 0,
                label: true,
                labelCls: 'units'
            });
            expect(fmt(2_000_000, {target: 'axis'})).toContain('<span class="units"');
        });

        it('escapes text options, so a spec cannot put markup in the chart', () => {
            const fmt = resolveChartFormat({
                name: 'number',
                precision: 0,
                prefix: '<a href="x">',
                label: '<b>'
            });
            const out = fmt(5, {target: 'tooltip'});
            expect(out).not.toContain('<a');
            expect(out).not.toContain('<b>');
            expect(out).toBe('&lt;a href=&quot;x&quot;&gt;5&lt;b&gt;');
        });

        it('returns a format function as given', () => {
            const fn = (v: number) => `<i>${v}</i>`;
            expect(resolveChartFormat(fn)).toBe(fn);
        });
    });

    describe('validateChartFormat', () => {
        it('accepts a function and a missing format', () => {
            expect(validateChartFormat(v => String(v), 'format')).toEqual([]);
            expect(validateChartFormat(null, 'format')).toEqual([]);
        });

        it('reports the problems of a format reference under its path', () => {
            expect(validateChartFormat({name: 'percent', precision: 1}, 'format')).toEqual([]);
            expect(validateChartFormat({name: 'number', prefix: 5}, 'axes[0].format')).toEqual([
                expect.stringMatching(/^axes\[0\]\.format\.prefix: /)
            ]);
        });
    });
});
