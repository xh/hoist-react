/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {XH} from '@xh/hoist/core';
import {hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it} from 'vitest';

/**
 * The app-wide sizing mode, read from the `xhSizingMode` pref on boot and saved to it when the user
 * picks a mode. Boot must not save it - that would pin every user to the current default.
 */
describe('SizingModeModel', () => {
    beforeAll(async () => {
        // The fake serves hoist-core's default for the pref - no mode saved for any platform.
        await initTestAppAsync();
    });

    it('applies the standard mode on boot without saving it', async () => {
        // Fixed in 92.0.0 - boot saved the default mode for any user with no mode of their own.
        expect(XH.sizingMode).toBe('standard');
        expect(document.body.classList.contains('xh-standard')).toBe(true);
        expect(XH.prefService.isSet('xhSizingMode')).toBe(false);

        await XH.prefService.pushPendingAsync();
        expect(hoistCore.requestsTo('xh/setPrefs')).toHaveLength(0);
    });

    it('saves a mode the user picks, keyed by platform', async () => {
        XH.setSizingMode('compact');
        expect(document.body.classList.contains('xh-compact')).toBe(true);

        await XH.prefService.pushPendingAsync();
        const [req] = hoistCore.requestsTo('xh/setPrefs');
        expect(req.json).toEqual({xhSizingMode: {desktop: 'compact'}});
    });
});
