/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {card, CardModel} from '@xh/hoist/cmp/card';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it} from 'vitest';

/**
 * How a Card's inline header behaves in a mobile app. It is the same component as on desktop.
 */
describe('Card (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('collapses and expands when its header button is clicked', () => {
        const model = new CardModel({collapsible: true});
        render(card({model, title: 'Details', children: 'Body text'}));
        const header = screen.getByRole('button', {name: /Details/});
        expect(header.tagName).toBe('BUTTON');
        expect(screen.getByText('Body text')).toBeTruthy();

        fireEvent.click(header);
        expect(model.collapsed).toBe(true);

        fireEvent.click(header);
        expect(model.collapsed).toBe(false);
    });

    it('renders a plain header, with no button, when not collapsible', () => {
        render(card({title: 'Static', children: 'Body'}));
        expect(screen.getByText('Static')).toBeTruthy();
        expect(screen.queryByRole('button')).toBeNull();
    });

    it('shows no tooltip', async () => {
        const model = new CardModel({collapsible: true});
        render(card({model, title: 'Details', tooltip: 'More info'}));
        fireEvent.focus(screen.getByRole('button', {name: /Details/}));
        await new Promise(resolve => setTimeout(resolve, 600));
        expect(screen.queryByText('More info')).toBeNull();
    });
});
