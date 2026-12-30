/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {form, FormModel} from '@xh/hoist/cmp/form';
import {textInput} from '@xh/hoist/cmp/input';
import {appBar} from '@xh/hoist/desktop/cmp/appbar';
import {formField} from '@xh/hoist/desktop/cmp/form';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * An app ends its `rightItems` with '-' to set them off from the standard buttons that follow.
 * App bar items lay out in a row, as in a toolbar.
 */
describe('AppBar', () => {
    beforeAll(() => initTestAppAsync());

    it('keeps a trailing separator in rightItems when standard buttons follow it', () => {
        const {container} = render(appBar({rightItems: [button({text: 'Mine'}), '-']}));
        expect(rightGroup(container).querySelectorAll('[role=separator]')).toHaveLength(1);
    });

    it('drops a trailing separator in rightItems when no buttons follow it', () => {
        const {container} = render(
            appBar({
                rightItems: [button({text: 'Mine'}), '-'],
                hideAppMenuButton: true,
                hideRefreshButton: true,
                hideWhatsNewButton: true
            })
        );
        expect(rightGroup(container).querySelectorAll('[role=separator]')).toHaveLength(0);
    });

    it('lays out a FormField on either side as a row, as a toolbar does', () => {
        const model = new FormModel({fields: [{name: 'region'}]});
        onTestFinished(() => model.destroy());

        const field = formField({field: 'region', children: textInput()}),
            {container} = render(
                form({model, children: appBar({leftItems: [field], rightItems: [field]})})
            ),
            fields = container.querySelectorAll('.xh-form-field');

        expect(fields).toHaveLength(2);
        for (const it of fields) {
            expect(it.classList).toContain('xh-form-field--in-row');
            expect(it.classList).toContain('xh-form-field--label-left');
        }
    });
});

function rightGroup(container: HTMLElement): HTMLElement {
    return container.querySelector('.xh-appbar__group--right');
}
