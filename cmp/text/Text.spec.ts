/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {heading, text} from '@xh/hoist/cmp/text';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import {beforeAll, describe, expect, it} from 'vitest';

/** Text and Heading set a text type by class, and combine it with color, muted, caps and truncation. */
describe('Text', () => {
    beforeAll(() => initTestAppAsync());

    const renderEl = (el: any) => render(el).container.firstElementChild as HTMLElement;
    const renderText = (props: any) => renderEl(text({children: 'Positions', ...props}));
    const renderHeading = (props: any) => renderEl(heading({children: 'Positions', ...props}));

    describe('type', () => {
        it('renders body text as a span with no type', () => {
            const el = renderText({});

            expect(el.tagName).toBe('SPAN');
            expect(el.className).toBe('xh-text');
        });

        it('adds the class of its type', () => {
            expect(renderText({type: 'label'}).classList).toContain('xh-text--label');
            expect(renderText({type: 'code'}).classList).toContain('xh-text--code');
        });

        it('renders a description as a span, so it is valid inside any text element', () => {
            expect(renderText({type: 'description'}).tagName).toBe('SPAN');
        });

        it('renders an app type as a span with its class', () => {
            const el = renderText({type: 'ticker'});

            expect(el.tagName).toBe('SPAN');
            expect(el.classList).toContain('xh-text--ticker');
        });
    });

    describe('muted', () => {
        it('mutes descriptions and captions by default', () => {
            expect(renderText({type: 'description'}).classList).toContain('xh-text--muted');
            expect(renderText({type: 'caption'}).classList).toContain('xh-text--muted');
            expect(renderText({type: 'label'}).classList).not.toContain('xh-text--muted');
        });

        it('mutes any type on request', () => {
            expect(renderText({type: 'label', muted: true}).classList).toContain('xh-text--muted');
        });

        it('unmutes a muted type with muted: false', () => {
            const el = renderText({type: 'caption', muted: false});

            expect(el.classList).not.toContain('xh-text--muted');
            expect(el.classList).toContain('xh-text--unmuted');
        });

        it('leaves a type that is not muted by default without either class', () => {
            const el = renderText({type: 'label', muted: false});

            expect(el.classList).not.toContain('xh-text--muted');
            expect(el.classList).not.toContain('xh-text--unmuted');
        });
    });

    describe('color', () => {
        it('colors text with its intent family', () => {
            const el = renderText({intent: 'warning'});

            expect(el.classList).toContain('xh-text--colored');
            expect(el.style.getPropertyValue('--_color-text-color')).toBe(
                'var(--xh-intent-warning-text-color)'
            );
        });

        it('lets a color take precedence over an intent', () => {
            const el = renderText({intent: 'warning', color: 'teal'});

            expect(el.style.getPropertyValue('--_color-text-color')).toBe(
                'var(--xh-teal-text-color)'
            );
        });

        it('keeps a muted type muted in its color', () => {
            const el = renderText({type: 'caption', intent: 'warning'});

            expect(el.classList).toContain('xh-text--colored');
            expect(el.classList).toContain('xh-text--muted');
        });
    });

    describe('caps and truncate', () => {
        it('adds the caps class', () => {
            expect(renderText({caps: true}).classList).toContain('xh-caps');
        });

        it('truncates to one line with true', () => {
            const el = renderText({truncate: true});

            expect(el.classList).toContain('xh-text--truncate');
            expect(el.classList).not.toContain('xh-text--clamp');
        });

        it('clamps to a number of lines with a number', () => {
            const el = renderText({truncate: 3});

            expect(el.classList).toContain('xh-text--clamp');
            expect(el.style.getPropertyValue('--xh-text-lines')).toBe('3');
        });
    });

    it('passes layout props through as style', () => {
        expect(renderText({maxWidth: 200}).style.maxWidth).toBe('200px');
    });

    describe('Heading', () => {
        it('renders an h3 with the heading type by default', () => {
            const el = renderHeading({});

            expect(el.tagName).toBe('H3');
            expect(el.classList).toContain('xh-text');
            expect(el.classList).toContain('xh-text--heading');
        });

        it('renders the h-level it is given, with the same classes', () => {
            const el = renderHeading({level: 1});

            expect(el.tagName).toBe('H1');
            expect(el.className).toBe(renderHeading({}).className);
        });

        it('combines caps, color and muted as text does', () => {
            const el = renderHeading({caps: true, intent: 'primary', muted: true});

            expect(el.classList).toContain('xh-caps');
            expect(el.classList).toContain('xh-text--colored');
            expect(el.classList).toContain('xh-text--muted');
        });
    });
});
