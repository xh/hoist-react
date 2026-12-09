/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {logWarn, throwIf} from '@xh/hoist/utils/js';
import {isEqual, isString, mapKeys, mapValues} from 'lodash';
import type {ColorMember, ColorName, ColorRegistrationConfig} from '../Colors';

// Keep in step with the `color-family` mixin in styles/helpers.scss.
const MEMBERS: Record<ColorMember, {suffix: string; derive: (base: string) => string}> = {
    base: {suffix: '', derive: b => b},
    muted: {
        suffix: '-muted',
        derive: b => `oklch(from ${b} 0.54 calc(c * var(--xh-muted-chroma)) h)`
    },
    light: {suffix: '-light', derive: b => `oklch(from ${b} calc(l + 0.12) c h)`},
    dark: {suffix: '-dark', derive: b => `oklch(from ${b} calc(l - 0.1) c h)`},
    textColor: {
        suffix: '-text-color',
        derive: b => `oklch(from ${b} var(--xh-text-lightness) c h)`
    },
    mutedTextColor: {
        suffix: '-muted-text-color',
        derive: b =>
            `oklch(from ${b} var(--xh-text-muted-lightness) calc(c * var(--xh-muted-chroma)) h)`
    },
    labelColor: {
        suffix: '-label-color',
        derive: b => `oklch(from ${b} clamp(0, (0.62 - l) * 1000, 1) 0 0)`
    },
    trans1: {suffix: '-trans1', derive: b => `rgb(from ${b} r g b / var(--xh-intent-a1))`},
    trans2: {suffix: '-trans2', derive: b => `rgb(from ${b} r g b / var(--xh-intent-a2))`}
};

const NAMED_COLORS = ['blue', 'green', 'teal', 'purple', 'pink', 'red', 'orange', 'yellow'],
    INTENTS = ['primary', 'success', 'warning', 'danger'],
    HEX_PATTERN = '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$',
    STYLE_ELEMENT_ID = 'xh-color-vars',
    PROBLEM = 'must be a registered color name or a hex color';

interface ColorEntry {
    cssVar: string;
    color?: string;
    darkColor?: string;
    isApp?: boolean;
}

/**
 * Registry of named colors, behind the public `Colors` API.
 *
 * @internal - apps should use the public API on the {@link Colors} singleton.
 */
class ColorRegistry {
    private entries = new Map<string, ColorEntry>([
        ...INTENTS.map(it => [it, {cssVar: `--xh-intent-${it}`}] as const),
        ...NAMED_COLORS.map(it => [it, {cssVar: `--xh-${it}`}] as const)
    ]);
    private warnings = new Set<string>();

    /** Implementation for {@link Colors.register}. */
    register(config: ColorRegistrationConfig, replace: boolean = false) {
        const {name, cssVar, color, darkColor} = config ?? ({} as ColorRegistrationConfig);
        throwIf(
            !isString(name) || !name,
            "Colors.register() | Must provide a 'name' for the color."
        );
        throwIf(
            (cssVar == null) === (color == null),
            `Colors.register() | '${name}' | Provide exactly one of 'cssVar' or 'color'.`
        );
        throwIf(
            cssVar != null && !cssVar.startsWith('--'),
            `Colors.register() | '${name}' | 'cssVar' must be a CSS var name, starting with '--'.`
        );

        const entry: ColorEntry = color
            ? {cssVar: `--xh-app-color-${name}`, color, darkColor, isApp: true}
            : {cssVar, isApp: true};

        // A repeat of an app registration, e.g. when hot reload re-runs an app's color module.
        const existing = this.entries.get(name),
            isRepeat = existing?.isApp && (existing.color != null) === (color != null);
        if (existing && !replace && !isRepeat) {
            logWarn(
                `Colors.register() | '${name}' is already a color, so the existing color was kept. ` +
                    `Pass '{replace: true}' to override it, or register under another name.`,
                'Colors'
            );
            return;
        }
        if (isEqual(existing, entry)) return;

        this.entries.set(name, entry);
        if (color || existing?.color) this.writeRuntimeVars();
    }

    /** Implementation for {@link Colors.names}. */
    get names(): string[] {
        return [...this.entries.keys()];
    }

    /** Implementation for {@link Colors.resolve}. */
    resolve(color: ColorName, member: ColorMember = 'base'): string {
        if (color == null) return null;

        const {suffix, derive} = MEMBERS[member],
            entry = this.entries.get(color);
        if (entry) return `var(${entry.cssVar}${suffix})`;
        if (isCssColor(color)) return derive(color);

        this.warnOnce(
            `Colors | '${color}' is not a registered color name or a CSS color, so it is ignored.`
        );
        return null;
    }

    /**
     * Every member of a color's family as a private CSS var - `--_color`, `--_color-text-color` and
     * so on - for a component's inline style. All are written, so a colored element nested in
     * another never inherits its parent's members.
     *
     * @returns the vars, or null for no color or an unknown name.
     */
    getStyleVars(color: ColorName): PlainObject {
        if (color == null || this.resolve(color) == null) return null;
        return mapKeys(
            mapValues(MEMBERS, (_, member: ColorMember) => this.resolve(color, member)),
            (_, member: ColorMember) => `--_color${MEMBERS[member].suffix}`
        );
    }

    /** Implementation for {@link Colors.validate}. */
    validate(color: unknown, path: string = ''): string[] {
        const valid =
            isString(color) && (this.entries.has(color) || new RegExp(HEX_PATTERN).test(color));
        return valid ? [] : [path ? `${path}: ${PROBLEM}` : PROBLEM];
    }

    /** Implementation for {@link Colors.getSchema}. */
    getSchema(): PlainObject {
        return {
            description: 'A registered color name, or a hex color.',
            anyOf: [
                {enum: this.names, description: 'Name of a registered color.'},
                {type: 'string', pattern: HEX_PATTERN, description: 'A hex color.'}
            ]
        };
    }

    //------------------
    // Implementation
    //------------------
    private writeRuntimeVars() {
        const runtime = [...this.entries.values()].filter(it => it.color),
            familyOf = ({cssVar, color}: ColorEntry) =>
                Object.values(MEMBERS)
                    .map(({suffix, derive}) =>
                        suffix
                            ? `${cssVar}${suffix}: ${derive(`var(${cssVar})`)};`
                            : `${cssVar}: ${color};`
                    )
                    .join('\n  '),
            dark = runtime.filter(it => it.darkColor).map(it => `${it.cssVar}: ${it.darkColor};`);

        let el = document.getElementById(STYLE_ELEMENT_ID);
        if (!el) {
            el = document.createElement('style');
            el.id = STYLE_ELEMENT_ID;
            document.head.appendChild(el);
        }
        el.textContent =
            `body {\n  ${runtime.map(familyOf).join('\n  ')}\n}\n` +
            (dark.length ? `body.xh-dark {\n  ${dark.join('\n  ')}\n}\n` : '');
    }

    private warnOnce(msg: string) {
        if (this.warnings.has(msg)) return;
        this.warnings.add(msg);
        logWarn(msg, 'Colors');
    }
}

// Lenient where the browser cannot tell, as in a test environment.
function isCssColor(value: string): boolean {
    return globalThis.CSS?.supports?.('color', value) ?? true;
}

/** @internal */
export const colorRegistry = new ColorRegistry();
