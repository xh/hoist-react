import {Icon} from '@xh/hoist/icon';
import {describe, expect, it} from 'vitest';
import {agIcon} from './Utils';

describe('agIcon', () => {
    it('returns a separate element on each call, built from the icon HTML', () => {
        const html = Icon.groupRowExpanded({asHtml: true, className: 'ag-group-expanded'}),
            fn = agIcon(html),
            a = fn() as Element,
            b = fn() as Element;

        expect(a).not.toBe(b);
        expect(a.tagName.toLowerCase()).toBe('svg');
        expect(a.classList.contains('ag-group-expanded')).toBe(true);
        expect(a.outerHTML).toBe(b.outerHTML);
    });
});
