/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    fmtBillions,
    fmtCompactDate,
    fmtDate,
    fmtDateTime,
    fmtDateTimeSec,
    fmtMillions,
    fmtNumber,
    fmtCompact,
    fmtPercent,
    fmtPrice,
    fmtQuantity,
    fmtThousands,
    fmtTime,
    type BuiltInFormatName,
    type FormatRef,
    type FormatRegistrationConfig,
    Formats,
    millionsTextRenderer,
    percentTextRenderer,
    quantityTextRenderer
} from '@xh/hoist/format';
import {formatRegistry} from '@xh/hoist/format/impl/FormatRegistry';
import {difference, every, isFinite, isInteger, isPlainObject, isString, keys} from 'lodash';
import {isValidElement, type ReactNode} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {afterEach, describe, expect, expectTypeOf, it, vi} from 'vitest';

/**
 * Named formats let a format be defined as data - stored, sent from a server, or generated - and
 * applied with Hoist's own formatters. These tests pin that each name formats as its `fmt*`
 * function does, the three outputs, that HTML output is safe against markup in a reference, the
 * problems that validation reports, that the JSON Schema agrees with validation, and the rules for
 * registering presets.
 *
 * The registry is global, so each test restores it afterwards.
 */
afterEach(() => {
    formatRegistry.reset();
    vi.restoreAllMocks();
});

const date = new Date(2026, 1, 8, 15, 45, 30);

describe('Formats', () => {
    describe('format', () => {
        it.each([
            ['number', 1234567.891, fmtNumber],
            ['thousands', 1234567.891, fmtThousands],
            ['millions', -1234567.891, fmtMillions],
            ['billions', 9876543210, fmtBillions],
            ['quantity', 2500000, fmtQuantity],
            ['price', 42.5, fmtPrice],
            ['percent', 0.456, fmtPercent],
            ['compact', 48.5e9, fmtCompact],
            ['date', date, fmtDate],
            ['dateTime', date, fmtDateTime],
            ['dateTimeSec', date, fmtDateTimeSec],
            ['time', date, fmtTime],
            ['compactDate', date, fmtCompactDate]
        ])('formats with %s as its fmt function does', (name, v, fmt: (v: any) => ReactNode) => {
            expect(html(Formats.format(v, name))).toBe(html(fmt(v)));
            expect(html(Formats.format(v, {name}))).toBe(html(fmt(v)));
        });

        it('passes the options of a reference to the formatter', () => {
            const opts = {precision: 1, ledger: true, colorSpec: true, label: true} as const;
            expect(html(Formats.format(-1234567, {name: 'millions', ...opts}))).toBe(
                html(fmtMillions(-1234567, opts))
            );
            expect(Formats.format(date, {name: 'date', fmt: 'MMM D, YYYY'})).toBe('Feb 8, 2026');
            expect(html(Formats.format(2500000, {name: 'quantity', useMillions: false}))).toBe(
                html(fmtQuantity(2500000, {useMillions: false}))
            );
            expect(
                Formats.format(date, {
                    name: 'compactDate',
                    distantFmt: '[old]',
                    distantThreshold: 0
                })
            ).toBe('old');
        });

        it('lists the built-in names', () => {
            expect(Formats.names).toEqual([
                'number',
                'thousands',
                'millions',
                'billions',
                'quantity',
                'price',
                'percent',
                'compact',
                'date',
                'dateTime',
                'dateTimeSec',
                'time',
                'compactDate'
            ]);
        });

        it('ignores options that the formatter does not take, or that are not JSON data', () => {
            const ref = {name: 'millions', precision: 1, fmt: 'YYYY', asHtml: true} as any;
            expect(Formats.format(1234567, ref)).toBe('1.2');
        });

        it('ignores an option with a bad value, and warns once', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}),
                ref = {name: 'number', precision: 2, nullDisplay: {}} as any;

            expect(Formats.format(null, ref)).toBe('');
            expect(Formats.format(1.5, ref)).toBe('1.50');
            expect(warn).toHaveBeenCalledOnce();
            expect(warn.mock.calls[0].join(' ')).toContain('nullDisplay: must be a string');
        });

        it('ignores a colorSpec with a style object in every output, and warns once', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}),
                ref = {name: 'number', precision: 0, colorSpec: {pos: {color: 'red'}}} as any;

            expect(Formats.format(5, ref)).toBe('5');
            expect(Formats.format(5, ref, {output: 'html'})).toBe('5');
            expect(Formats.format(5, ref, {output: 'text'})).toBe('5');
            expect(warn).toHaveBeenCalledOnce();
            expect(warn.mock.calls[0].join(' ')).toContain('ignoring colorSpec: must be');
        });

        it('renders a value as plain text for an unknown name, and warns once per name', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            expect(Formats.format(1234.5, 'unknown')).toBe('1234.5');
            expect(Formats.format(null, {name: 'unknown', precision: 2})).toBe('');
            expect(Formats.format('<b>', 'unknown', {output: 'html'})).toBe('&lt;b&gt;');
            expect(Formats.format(5, {precision: 2} as any)).toBe('5');
            expect(warn).toHaveBeenCalledTimes(2);
        });
    });

    describe('outputs', () => {
        const opts = {precision: 1, ledger: true, colorSpec: true, label: true} as const,
            ref: FormatRef = {name: 'millions', ...opts};

        it("returns what the fmt function returns for 'node'", () => {
            const ret = Formats.format(-1234567, ref);
            expect(isValidElement(ret)).toBe(true);
            expect(html(ret)).toBe(html(fmtMillions(-1234567, opts)));
        });

        it("returns the fmt function's HTML string for 'html'", () => {
            expect(Formats.format(-1234567, ref, {output: 'html'})).toBe(
                fmtMillions(-1234567, {...opts, asHtml: true})
            );
            expect(Formats.format(date, 'date', {output: 'html'})).toBe('2026-02-08');
        });

        it("returns the text renderer's text for 'text'", () => {
            [-1234567, 0, 1234567, null].forEach(v => {
                expect(Formats.format(v, ref, {output: 'text'})).toBe(
                    millionsTextRenderer(opts)(v)
                );
            });
            expect(Formats.format(2500000, 'quantity', {output: 'text'})).toBe(
                quantityTextRenderer()(2500000)
            );
            expect(Formats.format(48.5e9, 'compact', {output: 'text'})).toBe('48.5B');
        });

        it("ignores options that need markup for 'text'", () => {
            const markupRef: FormatRef = {
                name: 'percent',
                precision: 1,
                withSignGlyph: true,
                labelCls: 'app-pct',
                tooltip: true
            };
            expect(Formats.format(-0.032, markupRef, {output: 'text'})).toBe(
                percentTextRenderer({precision: 1})(-0.032)
            );
        });

        it('returns a function of the value from getFormatter', () => {
            const node = Formats.getFormatter(ref),
                text = Formats.getFormatter(ref, {output: 'text'});
            expect(html(node(-1234567))).toBe(html(fmtMillions(-1234567, opts)));
            expect(text(-1234567)).toBe('(1.2m)');
        });
    });

    describe("'html' output", () => {
        const markup = '"><img src=x onerror=alert(1)><b x="';

        it.each<[string, FormatRef, any]>([
            ['prefix', {name: 'number', prefix: markup}, 5],
            ['label', {name: 'number', label: markup}, 5],
            ['label, with no labelCls', {name: 'percent', label: markup}, 5],
            ['nullDisplay', {name: 'number', nullDisplay: markup}, null],
            ['zeroDisplay', {name: 'number', zeroDisplay: markup}, 0],
            ['labelCls', {name: 'number', label: 'm', labelCls: markup}, 5],
            ['colorSpec class', {name: 'number', colorSpec: {pos: markup}}, 5],
            ['date fmt', {name: 'date', fmt: `[${markup}] YYYY`}, date],
            ['date fmt, unbracketed', {name: 'date', fmt: '<img src=x onerror=alert(1)>'}, date],
            ['date nullDisplay', {name: 'dateTime', nullDisplay: markup}, null],
            ['compactDate fmt', {name: 'compactDate', distantFmt: `[${markup}]`}, new Date(0)]
        ])('makes markup in %s safe', (_, ref, v) => {
            vi.spyOn(console, 'warn').mockImplementation(() => {});
            expectSafeHtml(Formats.format(v, ref, {output: 'html'}));
        });

        it('draws allowed class names', () => {
            const ref: FormatRef = {
                    name: 'number',
                    label: 'm',
                    labelCls: 'app-unit',
                    colorSpec: {pos: 'app-gain', neg: 'app-loss'}
                },
                pos = Formats.format(5, ref, {output: 'html'}),
                neg = Formats.format(-5, ref, {output: 'html'});

            expectSafeHtml(pos);
            expect(pos).toContain('class="app-gain"');
            expect(pos).toContain('class="app-unit"');
            expect(neg).toContain('class="app-loss"');
        });
    });

    describe('null options', () => {
        it('passes null to the formatter as is', () => {
            const v = 1234.56789012;
            expect(Formats.format(v, {name: 'number', precision: null})).toBe(
                fmtNumber(v, {precision: null})
            );
            expect(Formats.format(v, {name: 'number', precision: null}, {output: 'text'})).toBe(
                fmtNumber(v, {precision: null})
            );
            expect(Formats.format(v, {name: 'number', withCommas: null, precision: 0})).toBe(
                fmtNumber(v, {withCommas: null, precision: 0})
            );
            expect(
                html(Formats.format(-5, {name: 'number', colorSpec: {pos: 'app-gain', neg: null}}))
            ).toBe(html(fmtNumber(-5, {colorSpec: {pos: 'app-gain', neg: null}})));
        });
    });

    describe('validate', () => {
        it.each<FormatRef>([
            'millions',
            {name: 'millions'},
            {name: 'number', precision: 'auto', zeroPad: 2, label: true, colorSpec: true},
            {name: 'percent', colorSpec: {pos: 'app-gain', neg: 'app-loss xh-neg-val'}},
            {name: 'quantity', useMillions: false, lossless: true, nullDisplay: '-'},
            {name: 'date', fmt: 'MMM D', nullDisplay: ''},
            {name: 'compactDate', distantThreshold: 3, sameDayFmt: '[today]'}
        ])('accepts a valid reference: %j', ref => {
            expect(Formats.validate(ref)).toEqual([]);
        });

        it.each<[string, unknown, string]>([
            [
                'a reference that is a number',
                5,
                "must be a format name, or an object with a 'name' and options"
            ],
            ['a reference with no name', {precision: 2}, 'name: is required'],
            ['a name that is not a string', {name: 5}, 'name: must be a string'],
            [
                'an unknown name',
                'bogus',
                expect.stringMatching(
                    /^unknown format 'bogus' - expected one of number, thousands, /
                )
            ],
            [
                'an unknown name in an object',
                {name: 'bogus'},
                expect.stringMatching(/^name: unknown format 'bogus'/)
            ],
            ['an unknown option', {name: 'millions', bogus: 1}, 'bogus: unknown option'],
            [
                'an option that is not JSON data',
                {name: 'millions', asHtml: true},
                'asHtml: unknown option'
            ],
            [
                'an option named for an Object property',
                {name: 'millions', constructor: 1},
                'constructor: unknown option'
            ],
            [
                "an option of another name's formatter",
                {name: 'millions', fmt: 'YYYY'},
                expect.stringMatching(/^fmt: not an option of 'millions' - expected precision, /)
            ],
            [
                "an option of 'quantity' on 'number'",
                {name: 'number', useMillions: true},
                expect.stringMatching(/^useMillions: not an option of 'number'/)
            ],
            [
                "an option of 'number' on 'date'",
                {name: 'date', precision: 2},
                "precision: not an option of 'date' - expected fmt, nullDisplay"
            ]
        ])('reports %s', (_, ref, problem) => {
            expect(Formats.validate(ref)).toEqual([problem]);
        });

        const CLASS_NAMES = "CSS class names of letters, digits, '_', '-' and spaces",
            COLOR_SPEC = 'a boolean, an object of CSS class names for pos, neg and neutral';

        it.each<[string, PlainObject, string]>([
            [
                'precision, too large',
                {precision: 13},
                "precision: must be 'auto', an integer from 0 to 12 or null"
            ],
            [
                'precision, not an integer',
                {precision: 1.5},
                "precision: must be 'auto', an integer from 0 to 12 or null"
            ],
            [
                'zeroPad',
                {zeroPad: -1},
                'zeroPad: must be a boolean, an integer from 0 to 12 or null'
            ],
            ['ledger', {ledger: 'yes'}, 'ledger: must be a boolean or null'],
            ['label', {label: 5}, 'label: must be a string, a boolean or null'],
            ['nullDisplay', {nullDisplay: {}}, 'nullDisplay: must be a string or null'],
            ['tooltip', {tooltip: 'v'}, 'tooltip: must be a boolean or null'],
            ['labelCls', {labelCls: 'a" onclick="x'}, `labelCls: must be ${CLASS_NAMES} or null`],
            ['colorSpec, a string', {colorSpec: 'red'}, `colorSpec: must be ${COLOR_SPEC} or null`],
            [
                'colorSpec, a number class',
                {colorSpec: {pos: 5}},
                `colorSpec: must be ${COLOR_SPEC} or null`
            ],
            [
                'colorSpec, a bad class name',
                {colorSpec: {pos: 'a;b'}},
                `colorSpec: must be ${COLOR_SPEC} or null`
            ],
            [
                'colorSpec, a style object',
                {colorSpec: {pos: {color: 'red'}}},
                `colorSpec: must be ${COLOR_SPEC} or null`
            ],
            [
                'colorSpec, an unknown key',
                {colorSpec: {up: 'a'}},
                `colorSpec: must be ${COLOR_SPEC} or null`
            ],
            [
                'colorSpec, a key named for an Object property',
                {colorSpec: {constructor: 'x'}},
                `colorSpec: must be ${COLOR_SPEC} or null`
            ]
        ])('reports a bad value of %s', (_, opts, problem) => {
            expect(Formats.validate({name: 'number', ...opts})).toEqual([problem]);
        });

        it('reports a bad date option value', () => {
            expect(Formats.validate({name: 'compactDate', distantThreshold: -1})).toEqual([
                'distantThreshold: must be an integer of 0 or more or null'
            ]);
        });

        it('accepts null for every option, and for colorSpec members', () => {
            [
                {precision: null, zeroPad: null, label: null, labelCls: null, nullDisplay: null},
                {colorSpec: null, tooltip: null, withSignGlyph: null},
                {colorSpec: {pos: 'app-gain', neg: null}}
            ].forEach(opts => expect(Formats.validate({name: 'number', ...opts})).toEqual([]));
            expect(Formats.validate({name: 'compactDate', distantThreshold: null})).toEqual([]);
        });

        it('leads each problem with the given path', () => {
            const path = 'columns[2].format';
            expect(Formats.validate({name: 'number', precision: 13, bogus: 1}, {path})).toEqual([
                `${path}.precision: must be 'auto', an integer from 0 to 12 or null`,
                `${path}.bogus: unknown option`
            ]);
            expect(Formats.validate('bogus', {path})[0]).toMatch(
                /^columns\[2\]\.format: unknown format 'bogus'/
            );
            expect(Formats.validate({name: 'bogus'}, {path})[0]).toMatch(
                /^columns\[2\]\.format\.name: unknown format/
            );
            expect(Formats.validate(null, {path})[0]).toMatch(/^columns\[2\]\.format: must be/);
        });

        const NUMBER_NAMES =
                'number, thousands, millions, billions, quantity, price, percent, compact',
            DATE_NAMES = 'date, dateTime, dateTimeSec, time, compactDate';

        it.each<[FormatRef, 'number' | 'date']>([
            ['millions', 'number'],
            [{name: 'quantity', useMillions: false}, 'number'],
            ['time', 'date'],
            [{name: 'compactDate', distantThreshold: 3}, 'date']
        ])('accepts a name of the given type: %j as %s', (ref, type) => {
            expect(Formats.validate(ref, {type})).toEqual([]);
        });

        it.each<[string, unknown, 'number' | 'date', string]>([
            [
                'a date name as a number format',
                'date',
                'number',
                `'date' is not a number format - expected one of ${NUMBER_NAMES}`
            ],
            [
                'a number name as a date format',
                'millions',
                'date',
                `'millions' is not a date format - expected one of ${DATE_NAMES}`
            ],
            [
                'a name of the other type in an object, and not its options',
                {name: 'percent', fmt: 5, bogus: 1},
                'date',
                `name: 'percent' is not a date format - expected one of ${DATE_NAMES}`
            ],
            [
                'an unknown name, with only the names of the given type',
                'bogus',
                'date',
                `unknown format 'bogus' - expected one of ${DATE_NAMES}`
            ]
        ])('reports %s', (_, ref, type, problem) => {
            expect(Formats.validate(ref, {type})).toEqual([problem]);
        });

        it.each<[FormatRef, 'number' | 'date', string[]]>([
            ['pnl', 'number', []],
            ['tradeDate', 'date', []],
            [
                'pnl',
                'date',
                [`'pnl' is not a date format - expected one of ${DATE_NAMES}, tradeDate`]
            ],
            [
                {name: 'tradeDate'},
                'number',
                [`name: 'tradeDate' is not a number format - expected one of ${NUMBER_NAMES}, pnl`]
            ]
        ])('gives a preset the type of its base: %j as %s', (ref, type, problems) => {
            Formats.register({name: 'pnl', base: 'number', ledger: true});
            Formats.register({name: 'tradeDate', base: 'date', fmt: 'MMM D'});
            expect(Formats.validate(ref, {type})).toEqual(problems);
        });

        it('leads a problem of type with the given path', () => {
            const path = 'axes[0].format';
            expect(Formats.validate({name: 'date'}, {type: 'number', path})).toEqual([
                `${path}.name: 'date' is not a number format - expected one of ${NUMBER_NAMES}`
            ]);
            expect(Formats.validate('date', {type: 'number', path})).toEqual([
                `${path}: 'date' is not a number format - expected one of ${NUMBER_NAMES}`
            ]);
        });

        it.each<'number' | 'date'>(['number', 'date'])(
            'accepts exactly the names in the schema of type %s',
            type => {
                Formats.register({name: 'pnl', base: 'number', ledger: true});
                Formats.register({name: 'tradeDate', base: 'date', fmt: 'MMM D'});
                const names: string[] = Formats.getSchema({type}).anyOf[0].enum,
                    otherNames = difference(Formats.names, names);

                expect(names.length).toBeGreaterThan(0);
                expect(otherNames.length).toBeGreaterThan(0);
                names.forEach(name => {
                    expect(Formats.validate(name, {type}), name).toEqual([]);
                });
                otherNames.forEach(name => {
                    expect(Formats.validate(name, {type}), name).toEqual([
                        expect.stringContaining(`is not a ${type} format`)
                    ]);
                });
            }
        );
    });

    describe('getSchema', () => {
        const samples: unknown[] = [
            'millions',
            'bogus',
            'pnl',
            5,
            null,
            {name: 'millions', precision: 1, ledger: true},
            {name: 'millions', precision: 13},
            {name: 'millions', precision: 'auto', zeroPad: true},
            {name: 'millions', fmt: 'YYYY'},
            {name: 'millions', bogus: true},
            {name: 'quantity', useBillions: false},
            {name: 'number', useBillions: false},
            {name: 'pnl', precision: 2},
            {name: 'pnl', fmt: 'YYYY'},
            {name: 'percent', colorSpec: {pos: 'a', neg: {color: 'red'}}},
            {name: 'percent', colorSpec: true},
            {name: 'percent', colorSpec: {pos: 5}},
            {name: 'percent', colorSpec: {up: 'a'}},
            {name: 'percent', colorSpec: {constructor: 'a'}},
            {name: 'percent', colorSpec: {pos: 'a b_c-d', neg: null}},
            {name: 'percent', colorSpec: {pos: 'a;b'}},
            {name: 'percent', labelCls: 'a"b'},
            {name: 'number', precision: null, nullDisplay: null},
            {name: 'percent', label: true, tooltip: true, withSignGlyph: true},
            {name: 'date', fmt: 'MMM D'},
            {name: 'date', fmt: 5},
            {name: 'date', sameDayFmt: 'h:mma'},
            {name: 'compactDate', sameDayFmt: 'h:mma', distantThreshold: 2},
            {name: 'compactDate', distantThreshold: 2.5},
            {precision: 2},
            {name: 5}
        ];

        it('accepts and rejects the references that validate does', () => {
            Formats.register({name: 'pnl', base: 'number', ledger: true});
            const schema = Formats.getSchema();
            samples.forEach(ref => {
                expect(matchesSchema(ref, schema), JSON.stringify(ref)).toBe(
                    Formats.validate(ref).length === 0
                );
            });
        });

        it('lists the names registered when called', () => {
            expect(schemaNames(Formats.getSchema())).not.toContain('pnl');
            Formats.register({name: 'pnl', base: 'number', ledger: true});
            Formats.register({name: 'tradeDate', base: 'date', fmt: 'MMM D'});

            const schema = Formats.getSchema();
            expect(schemaNames(schema)).toContain('pnl');
            expect(schemaNames(schema)).toContain('tradeDate');
            expect(matchesSchema({name: 'pnl', precision: 2}, schema)).toBe(true);
            expect(matchesSchema({name: 'pnl', fmt: 'YYYY'}, schema)).toBe(false);
            expect(matchesSchema({name: 'tradeDate', fmt: 'YYYY'}, schema)).toBe(true);
        });

        it('narrows to number or date names', () => {
            Formats.register({name: 'pnl', base: 'number', ledger: true});
            const numberSchema = Formats.getSchema({type: 'number'}),
                dateSchema = Formats.getSchema({type: 'date'});

            expect(schemaNames(numberSchema)).toEqual([
                'number',
                'thousands',
                'millions',
                'billions',
                'price',
                'percent',
                'compact',
                'pnl',
                'quantity'
            ]);
            expect(schemaNames(dateSchema)).toEqual([
                'date',
                'dateTime',
                'dateTimeSec',
                'time',
                'compactDate'
            ]);
            expect(matchesSchema('date', numberSchema)).toBe(false);
            expect(matchesSchema({name: 'millions'}, dateSchema)).toBe(false);
        });

        it('describes each option', () => {
            const [, ...objectSchemas] = Formats.getSchema().anyOf;
            objectSchemas.forEach(it => {
                keys(it.properties).forEach(key => {
                    expect(it.properties[key].description, key).toBeTypeOf('string');
                });
            });
        });
    });

    describe('register', () => {
        it('formats a preset as its base, with its options', () => {
            Formats.register({name: 'pnl', base: 'number', precision: 0, ledger: true});

            expect(Formats.names).toContain('pnl');
            expect(Formats.format(-1500, 'pnl', {output: 'text'})).toBe('(1,500)');
            expect(Formats.validate({name: 'pnl', precision: 2})).toEqual([]);
        });

        it("registers a preset of 'compact', with its unit before a label", () => {
            Formats.register({name: 'aum', base: 'compact', label: ' USD'});

            expect(Formats.getBase('aum')).toBe('compact');
            expect(Formats.format(48.5e9, 'aum', {output: 'text'})).toBe('48.5B USD');
        });

        it("applies a reference's options over the preset's", () => {
            Formats.register({name: 'pnl', base: 'number', precision: 0, ledger: true});

            expect(Formats.format(-1500, {name: 'pnl', precision: 2}, {output: 'text'})).toBe(
                '(1,500.00)'
            );
            expect(Formats.format(-1500, {name: 'pnl', ledger: false}, {output: 'text'})).toBe(
                '-1,500'
            );
        });

        it.each<[string, PlainObject, RegExp]>([
            ['no name', {name: '', base: 'number'}, /'name'/],
            ['a base that names a preset', {base: 'pnl'}, /'base' must be one of number, /],
            ['a null base', {base: null}, /'base' must be/],
            ['a base named for an Object property', {base: 'toString'}, /'base' must be/],
            ['a bad option value', {precision: 13}, /precision: must be/],
            ['an option of another formatter', {fmt: 'YYYY'}, /fmt: not an option of 'number'/],
            [
                'a colorSpec with a style object',
                {colorSpec: {pos: {color: 'red'}}},
                /colorSpec: must be/
            ]
        ])('rejects a preset with %s', (_, config, error) => {
            Formats.register({name: 'pnl', base: 'number'});
            expect(() => Formats.register({name: 'x', base: 'number', ...config} as any)).toThrow(
                error
            );
        });

        it('types the options of a preset by its base', () => {
            expectTypeOf<FormatRegistrationConfig['base']>().toEqualTypeOf<BuiltInFormatName>();

            const ok: FormatRegistrationConfig[] = [
                {name: 'a', base: 'percent', precision: 1, colorSpec: true},
                {name: 'b', base: 'quantity', useMillions: false},
                {name: 'c', base: 'time', fmt: 'HH:mm'},
                {name: 'd', base: 'compactDate', distantFmt: 'YYYY'}
            ];
            ok.forEach(it => Formats.register(it));

            // @ts-expect-error - precision is not an option of a date format
            const date: FormatRegistrationConfig = {name: 'x', base: 'date', precision: 2};
            // @ts-expect-error - useMillions is an option of quantity only
            const num: FormatRegistrationConfig = {name: 'x', base: 'number', useMillions: true};
            // @ts-expect-error - replace is the second argument of register()
            const repl: FormatRegistrationConfig = {name: 'x', base: 'number', replace: true};

            [date, num, repl].forEach(it => expect(() => Formats.register(it)).toThrow());
        });

        it('keeps an existing format on a name conflict, and warns', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            Formats.register({name: 'millions', base: 'number'});
            expect(Formats.format(1234567, 'millions')).toBe(fmtMillions(1234567));
            expect(warn).toHaveBeenCalledOnce();

            Formats.register({name: 'pnl', base: 'number', ledger: true});
            Formats.register({name: 'pnl', base: 'percent'});
            expect(Formats.format(-5, 'pnl', {output: 'text'})).toBe('(5)');
            expect(warn).toHaveBeenCalledTimes(2);
            expect(warn.mock.calls[1].join(' ')).toContain("'pnl' is already a format");
        });

        it('reports the built-in format that a name or reference applies', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            Formats.register({name: 'pct', base: 'percent', withSignGlyph: true});
            expect(Formats.getBase('percent')).toBe('percent');
            expect(Formats.getBase('pct')).toBe('percent');
            expect(Formats.getBase({name: 'pct', precision: 1})).toBe('percent');
            expect(Formats.getBase('nope')).toBeNull();
            expect(Formats.getBase({precision: 1} as any)).toBeNull();
            expect(Formats.getBase(null)).toBeNull();
            expect(warn).not.toHaveBeenCalled();

            // A replaced built-in reports the base of its replacement.
            Formats.register({name: 'number', base: 'percent'}, {replace: true});
            expect(Formats.getBase('number')).toBe('percent');
        });

        it("replaces an existing format, including a built-in, with '{replace: true}'", () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            Formats.register({name: 'millions', base: 'millions', label: true}, {replace: true});
            expect(Formats.format(1234567, 'millions', {output: 'text'})).toBe('1.2346m');

            Formats.register({name: 'pnl', base: 'number', ledger: true});
            Formats.register({name: 'pnl', base: 'percent'}, {replace: true});
            expect(Formats.format(-0.05, 'pnl')).toBe('-5.00%');
            expect(warn).not.toHaveBeenCalled();
        });

        it("applies the stock formatter of 'base', even after the app replaces that name", () => {
            Formats.register({name: 'number', base: 'percent'}, {replace: true});
            Formats.register({name: 'plain', base: 'number', precision: 0});

            expect(Formats.format(0.5, 'number')).toBe('50.00%');
            expect(Formats.format(1500, 'plain')).toBe('1,500');
        });

        it('updates a repeat registration of the same base without a warning', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

            Formats.register({name: 'pnl', base: 'number', precision: 0});
            Formats.register({name: 'pnl', base: 'number', precision: 2});
            expect(Formats.format(1.5, 'pnl')).toBe('1.50');
            expect(warn).not.toHaveBeenCalled();
        });
    });
});

//------------------
// Helpers
//------------------
/** Markup of a rendered element, or a string as-is. */
function html(node: ReactNode): string {
    return isValidElement(node) ? renderToStaticMarkup(node) : (node as string);
}

/** Check that an HTML string holds only spans, with safe class names and Hoist's own styles. */
function expectSafeHtml(str: string) {
    const el = document.createElement('div');
    el.innerHTML = str;
    el.querySelectorAll('*').forEach(it => {
        expect(it.tagName).toBe('SPAN');
        it.getAttributeNames().forEach(attr => {
            expect(['class', 'style', 'title']).toContain(attr);
        });
        expect(it.getAttribute('class') ?? '').toMatch(/^[A-Za-z0-9_ -]*$/);
        const decls = (it.getAttribute('style') ?? '').split(';').filter(d => d.trim());
        decls.forEach(decl => {
            const [prop, value, ...rest] = decl.split(':');
            expect(rest).toEqual([]);
            expect(prop.trim()).toBe('visibility');
            expect(value).not.toMatch(/url\(|expression\(|\/\*|\\/i);
        });
    });
}

/** The names a format schema accepts as a string. */
function schemaNames(schema: PlainObject): string[] {
    const [, ...objectSchemas] = schema.anyOf;
    return objectSchemas.flatMap(it => it.properties.name.enum);
}

/**
 * True if a value matches a JSON Schema, for the keywords a format schema uses. Written apart from
 * the registry's own checks, so that the two can disagree.
 */
function matchesSchema(v: any, schema: PlainObject): boolean {
    const {anyOf, type, minimum, maximum, pattern, properties, required, additionalProperties} =
        schema;
    if (anyOf && !anyOf.some(it => matchesSchema(v, it))) return false;
    if ('const' in schema && v !== schema.const) return false;
    if (schema.enum && !schema.enum.includes(v)) return false;
    switch (type) {
        case 'string':
            if (!isString(v)) return false;
            break;
        case 'boolean':
            if (typeof v !== 'boolean') return false;
            break;
        case 'number':
            if (!isFinite(v)) return false;
            break;
        case 'integer':
            if (!isInteger(v)) return false;
            break;
        case 'object':
            if (!isPlainObject(v)) return false;
            break;
        case 'null':
            if (v !== null) return false;
            break;
    }
    if (pattern && !new RegExp(pattern, 'u').test(v)) return false;
    if (minimum != null && v < minimum) return false;
    if (maximum != null && v > maximum) return false;
    if (type === 'object') {
        if (required && !every(required, key => key in v)) return false;
        return every(keys(v), key => {
            const keySchema =
                properties && Object.hasOwn(properties, key)
                    ? properties[key]
                    : additionalProperties;
            if (keySchema === false) return false;
            return keySchema == null || matchesSchema(v[key], keySchema);
        });
    }
    return true;
}
