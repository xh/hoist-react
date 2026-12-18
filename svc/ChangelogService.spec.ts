/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {XH} from '@xh/hoist/core';
import {hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
// @ts-ignore - written by hoist-dev-utils at build time, and an empty object in tests.
import changelogJson from '@xh/app-changelog.json';
import {find} from 'lodash';
import {beforeAll, describe, expect, it} from 'vitest';

// The changelog JSON that hoist-dev-utils writes from the app's CHANGELOG.md.
const CHANGELOG = {
    title: 'Changelog',
    versions: [
        {
            version: '3.0-SNAPSHOT',
            title: 'v3.0-SNAPSHOT - unreleased',
            date: null,
            sections: [{title: 'New Features', items: ['Added `Qux`.']}]
        },
        {
            version: '2.0.0',
            title: 'v2.0.0 - 2026-11-01',
            date: '2026-11-01',
            sections: [
                {title: null, items: ['Hoist React v91.0']},
                {title: 'New Features', items: ['Added `Foo`.']},
                {title: 'Technical Notes', items: ['Upgraded `Bar`.\n* Removed `Baz`.']}
            ]
        }
    ]
};

/** Release notes as `ChangelogService` reads them from the build's changelog JSON. */
describe('ChangelogService', () => {
    beforeAll(async () => {
        hoistCore.configs.xhChangelogConfig = {
            enabled: true,
            excludedVersions: [],
            excludedCategories: ['Technical'],
            limitToRoles: []
        };
        Object.assign(changelogJson, CHANGELOG);
        await initTestAppAsync();
    });

    it('reads each section of a version as a category, minus excluded categories', () => {
        expect(getVersion('2.0.0').categories).toEqual([
            {title: null, items: ['Hoist React v91.0']},
            {title: 'New Features', items: ['Added `Foo`.']}
        ]);
    });

    it('prompts for the latest released notes, not for unreleased ones, until marked read', () => {
        const svc = XH.changelogService;
        expect(svc.latestAvailableVersion).toBe('3.0-SNAPSHOT');
        expect(svc.currentVersionIsUnread).toBe(true);

        svc.markLatestAsRead();

        expect(XH.getPref('xhLastReadChangelog')).toBe('2.0.0');
        expect(svc.currentVersionIsUnread).toBe(false);
    });

    it('reads the release date and flags a SNAPSHOT version as unreleased', () => {
        expect(getVersion('3.0-SNAPSHOT')).toMatchObject({date: null, isUnreleased: true});
        expect(getVersion('2.0.0')).toMatchObject({date: '2026-11-01', isUnreleased: false});
    });
});

function getVersion(version: string) {
    return find(XH.changelogService.versions, {version});
}
