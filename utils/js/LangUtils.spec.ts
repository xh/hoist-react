/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel, HoistService} from '@xh/hoist/core';
import {Exception} from '@xh/hoist/exception';
import {
    genRandomId,
    genUuid,
    getOwn,
    mergeDeep,
    ordinalize,
    parseNameSource,
    pluralize,
    singularize,
    snapToZero,
    throwIf,
    withDefault
} from '@xh/hoist/utils/js';
import {describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * Core language helpers. `withDefault` and `throwIf` sit in hundreds of config-parsing paths, and
 * `mergeDeep` layers the Chart, TreeMap, Box and auth client configs. A small change in their
 * semantics would silently change behavior across every app.
 */
describe('LangUtils', () => {
    describe('withDefault', () => {
        it('skips only undefined values, treating null, false and 0 as set', () => {
            // Apps pass null to clear a default - e.g. `headerName: null` for a Column with no label.
            expect(withDefault(undefined, null, 'Description')).toBeNull();
            expect(withDefault<boolean>(undefined, false, true)).toBe(false);
            expect(withDefault(0, 10)).toBe(0);
            expect(withDefault(undefined, undefined)).toBeUndefined();
        });
    });

    describe('snapToZero', () => {
        it('returns 0 for a rounding remainder of either sign', () => {
            expect(0.1 + 0.2 - 0.3).not.toBe(0);
            expect(snapToZero(0.1 + 0.2 - 0.3)).toBe(0);
            expect(snapToZero(-1.78e-10)).toBe(0);
        });

        it('returns small but real values unchanged', () => {
            expect(snapToZero(0.0001)).toBe(0.0001);
            expect(snapToZero(-0.005)).toBe(-0.005);
        });

        it('snaps only values below a given tolerance', () => {
            expect(snapToZero(0.009, 0.01)).toBe(0);
            expect(snapToZero(0.01, 0.01)).toBe(0.01);
            expect(snapToZero(-25, 0.01)).toBe(-25);
        });

        it('keeps a missing or non-finite value distinct from zero', () => {
            expect(snapToZero(null)).toBeNull();
            expect(snapToZero(undefined)).toBeUndefined();
            expect(snapToZero(NaN)).toBeNaN();
            expect(snapToZero(Infinity)).toBe(Infinity);
        });
    });

    describe('throwIf', () => {
        it('throws a HoistException with the message only when the condition is truthy', () => {
            expect(() => throwIf(0, 'Store required')).not.toThrow();
            expect(() => throwIf(null, 'Store required')).not.toThrow();

            try {
                throwIf('yes', 'Store required');
                expect.unreachable();
            } catch (e) {
                expect(e.message).toBe('Store required');
                expect(e.isHoistException).toBe(true);
            }
        });

        it('throws a provided exception as-is', () => {
            const ex = Exception.create({message: 'Server too old', isRoutine: true});
            try {
                throwIf(true, ex);
                expect.unreachable();
            } catch (e) {
                expect(e).toBe(ex);
                expect(e.isRoutine).toBe(true);
            }
        });
    });

    describe('mergeDeep', () => {
        it('merges nested objects into the target and returns it', () => {
            const target = {chart: {type: 'line', height: 300}, credits: false},
                ret = mergeDeep(target, {chart: {height: 400}, legend: {enabled: true}});

            expect(ret).toBe(target);
            expect(target).toEqual({
                chart: {type: 'line', height: 400},
                credits: false,
                legend: {enabled: true}
            });
        });

        it('replaces arrays rather than merging them by index', () => {
            // 66.1.1 (b346a49a0) fixed mergeDeep keeping the target's arrays.
            const conf = mergeDeep(
                {series: [{name: 'Bid'}, {name: 'Ask'}], yAxis: [{min: 0, title: {text: 'Px'}}]},
                {series: [{name: 'Mid'}], yAxis: [{max: 100}]}
            );

            expect(conf.series).toEqual([{name: 'Mid'}]);
            expect(conf.yAxis).toEqual([{max: 100}]);
        });

        it('applies sources in order, skipping undefined values but not null', () => {
            const conf = mergeDeep(
                {},
                {height: 300, title: 'Positions', zoom: 'x'},
                {height: undefined, title: null},
                {zoom: 'xy'}
            );

            expect(conf).toEqual({height: 300, title: null, zoom: 'xy'});
        });

        it('leaves its sources unmodified, so one default can seed many results', () => {
            // Chart merges the same default axis config into a new object for each axis.
            const defaults = {labels: {style: {fontSize: '11px'}}},
                left = mergeDeep({}, defaults, {labels: {style: {color: 'red'}}}),
                right = mergeDeep({}, defaults, {labels: {format: '{value}%'}});

            expect(defaults).toEqual({labels: {style: {fontSize: '11px'}}});
            expect(left.labels).toEqual({style: {fontSize: '11px', color: 'red'}});
            expect(right.labels).toEqual({style: {fontSize: '11px'}, format: '{value}%'});
        });
    });

    describe('pluralize', () => {
        it('pluralizes to match a count, optionally prefixed with that count', () => {
            // Pins the contract of this wrapper over the inflection package.
            expect(pluralize('role', 1, true)).toBe('1 role');
            expect(pluralize('role', 0, true)).toBe('0 roles');
            expect(pluralize('selected entry', 3, true)).toBe('3 selected entries');
            expect(pluralize('Hibernate Cache', 2, true)).toBe('2 Hibernate Caches');
            expect(pluralize('file', 1)).toBe('file');
            expect(pluralize('person')).toBe('people');
            expect(pluralize('roles', 1)).toBe('role');
        });
    });

    describe('singularize', () => {
        it('returns the singular form of a plural word', () => {
            expect(singularize('entries')).toBe('entry');
            expect(singularize('people')).toBe('person');
            expect(singularize('selected entries')).toBe('selected entry');
        });
    });

    describe('ordinalize', () => {
        it('appends the ordinal suffix for a number', () => {
            expect(ordinalize(1)).toBe('1st');
            expect(ordinalize(2)).toBe('2nd');
            expect(ordinalize(3)).toBe('3rd');
            expect(ordinalize(11)).toBe('11th');
            expect(ordinalize(22)).toBe('22nd');
            expect(ordinalize(113)).toBe('113th');
        });
    });

    describe('genRandomId', () => {
        it('returns distinct alphanumeric IDs of the requested length', () => {
            const ids = Array.from({length: 50}, () => genRandomId(16));
            expect(new Set(ids).size).toBe(50);
            ids.forEach(id => expect(id).toMatch(/^[a-zA-Z0-9]{16}$/));
            expect(genRandomId()).toHaveLength(8);
        });
    });

    // Apps store these IDs on a server, so they must be version 4 UUIDs over HTTPS or plain HTTP.
    describe('genUuid', () => {
        const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

        it('returns distinct version 4 UUIDs', () => {
            const ids = Array.from({length: 1000}, () => genUuid());
            ids.forEach(id => expect(id).toMatch(UUID_V4));
            expect(new Set(ids).size).toBe(1000);
        });

        it('builds a version 4 UUID when the browser has no randomUUID, as over plain HTTP', () => {
            const {getRandomValues} = crypto;
            vi.stubGlobal('crypto', {getRandomValues: getRandomValues.bind(crypto)});
            onTestFinished(() => {
                vi.unstubAllGlobals();
            });

            const ids = Array.from({length: 1000}, () => genUuid());
            ids.forEach(id => expect(id).toMatch(UUID_V4));
            expect(new Set(ids).size).toBe(1000);
        });
    });

    // Apps look up keys from user input or a server, which must never resolve to an Object built-in.
    describe('getOwn', () => {
        const map: Record<string, string> = {weather: 'Weather', 'a.b': 'Dotted'};

        it('returns the value of an own property, treating a dotted key as one key', () => {
            expect(getOwn(map, 'weather')).toBe('Weather');
            expect(getOwn(map, 'a.b')).toBe('Dotted');
        });

        it('returns null for a key that only Object.prototype has', () => {
            expect(getOwn(map, 'constructor')).toBeNull();
            expect(getOwn(map, 'toString')).toBeNull();
            expect(getOwn(map, '__proto__')).toBeNull();
        });

        it('returns null for a missing key, a non-string key or no object', () => {
            expect(getOwn(map, 'missing')).toBeNull();
            expect(getOwn(map, null)).toBeNull();
            expect(getOwn(null, 'weather')).toBeNull();
        });
    });

    describe('parseNameSource', () => {
        class PositionsModel extends HoistModel {}
        class QuoteService extends HoistService {}

        it('labels a HoistBase instance by class and name, or by short id when unnamed', () => {
            const named = new PositionsModel(),
                unnamed = new PositionsModel();
            onTestFinished(() => {
                named.destroy();
                unnamed.destroy();
            });
            named.xhName = 'positions';

            expect(parseNameSource(named)).toBe('PositionsModel [positions]');
            expect(parseNameSource(unnamed)).toMatch(/^PositionsModel \[\d+]$/);
        });

        it('labels a singleton service by its class name alone', () => {
            // Service install names each singleton after its class, e.g. `quoteService`.
            const svc = new QuoteService();
            onTestFinished(() => svc.destroy());
            svc.xhName = 'quoteService';

            expect(parseNameSource(svc)).toBe('QuoteService');
        });

        it('names other sources by string, displayName or class name', () => {
            class CsvParser {}

            expect(parseNameSource('Bootstrap')).toBe('Bootstrap');
            expect(parseNameSource({displayName: 'GridCountLabel'})).toBe('GridCountLabel');
            expect(parseNameSource(new CsvParser())).toBe('CsvParser');
            // 7ba022459 fixed logging with no source throwing.
            expect(parseNameSource(null)).toBeNull();
        });
    });
});
