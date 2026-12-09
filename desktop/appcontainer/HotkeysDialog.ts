/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {card} from '@xh/hoist/cmp/card';
import {kbd, span} from '@xh/hoist/cmp/layout';
import {propertyTable} from '@xh/hoist/cmp/propertytable';
import {hoistCmp} from '@xh/hoist/core';
import {dialog} from '@xh/hoist/cmp/dialog';
import type {HotkeyConfig} from '@xh/hoist/desktop/hooks';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {hotkeysRegistry} from '@xh/hoist/desktop/hooks/impl/HotkeysRegistry';
import {
    comboKeysForDisplay,
    comboMatches,
    getKeyCombo,
    isMac,
    isTextInput,
    parseKeyCombo
} from '@xh/hoist/desktop/hooks/impl/KeyCombo';
import {Icon} from '@xh/hoist/icon';
import {useEffect} from 'react';
import {groupBy, map, sortBy, uniqWith} from 'lodash';
import './HotkeysDialog.scss';

const DIALOG_COMBO = parseKeyCombo('?');

/**
 * Lists the hotkeys of every mounted component, opened by pressing `?` outside a text input.
 * Global hotkeys come first, then the rest by group.
 * @internal
 */
export const hotkeysDialog = hoistCmp.factory({
    displayName: 'HotkeysDialog',
    model: false,

    render() {
        useEffect(() => {
            const onKeyDown = (e: KeyboardEvent) => {
                if (!isTextInput(e.target) && comboMatches(DIALOG_COMBO, getKeyCombo(e))) {
                    hotkeysRegistry.openDialog();
                }
            };
            document.addEventListener('keydown', onKeyDown);
            return () => document.removeEventListener('keydown', onKeyDown);
        }, []);

        const {isDialogOpen} = hotkeysRegistry;
        return dialog({
            title: 'Keyboard Shortcuts',
            icon: Icon.questionCircle(),
            className: 'xh-hotkeys-dialog',
            isOpen: isDialogOpen,
            onClose: () => hotkeysRegistry.closeDialog(),
            children: isDialogOpen
                ? panel({
                      scrollable: true,
                      // No top padding: the first card's title fills that space.
                      contentBoxProps: {padding: true, paddingTop: 0},
                      children: hotkeyList(hotkeysRegistry.hotkeys)
                  })
                : null
        });
    }
});

//------------------------
// Implementation
//------------------------
function hotkeyList(hotkeys: HotkeyConfig[]) {
    const sorted = sortBy(uniqWith(hotkeys, sameHotkey), [
        it => !it.global,
        it => groupOf(it) ?? ''
    ]);
    return map(
        groupBy(sorted, it => groupOf(it) ?? ''),
        (groupHotkeys, group) =>
            card({
                key: group,
                title: group || null,
                children: propertyTable({
                    columns: 1,
                    valueAlign: 'right',
                    entries: groupHotkeys.map(it => ({
                        label: it.label,
                        value: keyComboTag(it.combo)
                    }))
                })
            })
    );
}

function keyComboTag(combo: string) {
    return span({
        className: 'xh-key-combo',
        children: comboKeysForDisplay(combo).map((key, idx) => {
            const glyph = glyphFor(key.toLowerCase());
            return kbd({
                key: idx,
                className: 'xh-key',
                children: [
                    glyph
                        ? span({
                              className: 'xh-key__glyph',
                              title: glyph.title,
                              children: glyph.char
                          })
                        : null,
                    DISPLAY_NAMES[key.toLowerCase()] ?? key
                ]
            });
        })
    });
}

const GLYPHS: Record<string, {char: string; title: string; macOnly?: boolean}> = {
    alt: {char: '⌥', title: 'Alt/Option key', macOnly: true},
    cmd: {char: '⌘', title: 'Command key', macOnly: true},
    ctrl: {char: '⌃', title: 'Control key', macOnly: true},
    shift: {char: '⇧', title: 'Shift key', macOnly: true},
    arrowup: {char: '↑', title: 'Up key'},
    arrowdown: {char: '↓', title: 'Down key'},
    arrowleft: {char: '←', title: 'Left key'},
    arrowright: {char: '→', title: 'Right key'},
    enter: {char: '↵', title: 'Enter key'},
    delete: {char: '⌦', title: 'Delete key'}
};

const DISPLAY_NAMES: Record<string, string> = {
    arrowup: 'up',
    arrowdown: 'down',
    arrowleft: 'left',
    arrowright: 'right'
};

function glyphFor(key: string) {
    const glyph = GLYPHS[key];
    return glyph && (!glyph.macOnly || isMac()) ? glyph : null;
}

function groupOf(hotkey: HotkeyConfig): string {
    return hotkey.global && hotkey.group == null ? 'Global' : hotkey.group;
}

// The same hotkey may be registered by several mounted components - list it once.
function sameHotkey(a: HotkeyConfig, b: HotkeyConfig): boolean {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    keys.delete('onKeyDown');
    keys.delete('onKeyUp');
    return [...keys].every(k => a[k] === b[k]);
}
