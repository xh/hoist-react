/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {logWarn, throwIf} from '@xh/hoist/utils/js';
import {capitalize, compact, isString, map, mapKeys, mapValues, round, sortBy, uniq} from 'lodash';
import type {
    ColorGroupConfig,
    ColorInfo,
    ColorMember,
    ColorName,
    ColorRegistrationConfig
} from '../Colors';

// Keep in step with the `color-family` mixin in styles/helpers.scss. Colors.spec.ts checks it.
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
            `oklch(from ${b} var(--xh-text-lightness-muted) calc(c * var(--xh-muted-chroma)) h)`
    },
    labelColor: {
        suffix: '-label-color',
        derive: b => `oklch(from ${b} clamp(0, (0.62 - l) * 1000, 1) 0 0)`
    },
    tint: {suffix: '-tint', derive: b => `rgb(from ${b} r g b / var(--xh-tint-alpha))`},
    tintStrong: {
        suffix: '-tint-strong',
        derive: b => `rgb(from ${b} r g b / var(--xh-tint-strong-alpha))`
    }
};

const SEMANTIC_ALIASES = {positive: 'success', negative: 'danger', accent: 'orange'},
    INTENTS = ['primary', 'success', 'warning', 'danger'],
    NAMED_COLORS = ['blue', 'green', 'teal', 'purple', 'pink', 'red', 'orange', 'yellow'],
    GROUP_ORDER = ['semantic', 'intent', 'palette', 'app'],
    GROUP_LABELS = {semantic: 'Values', intent: 'Status', palette: 'Colors', app: 'Other'},
    HEX_PATTERN = '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$',
    HEX_RE = new RegExp(HEX_PATTERN),
    STYLE_ELEMENT_ID = 'xh-color-vars',
    PROBLEM = 'must be a registered color name or a hex color';

interface ColorEntry {
    cssVar: string;
    label: string;
    group: string;
    color?: string;
    darkColor?: string;
    alias?: string;
    isApp?: boolean;
    // A built-in replaced by the app keeps its own var, which points at `target` if one is given.
    isBuiltIn?: boolean;
    target?: string;
}

/**
 * Registry of named colors, behind the public `Colors` API.
 *
 * @internal - apps should use the public API on the {@link Colors} singleton.
 */
class ColorRegistry {
    private entries = new Map<string, ColorEntry>([
        ...map(SEMANTIC_ALIASES, (alias, it) => builtIn(it, `--xh-${it}`, 'semantic', alias)),
        ...INTENTS.map(it => builtIn(it, `--xh-intent-${it}`, 'intent')),
        ...NAMED_COLORS.map(it => builtIn(it, `--xh-${it}`, 'palette'))
    ]);
    private groupLabels = new Map<string, string>(Object.entries(GROUP_LABELS));
    private warnings = new Set<string>();

    /** Implementation for {@link Colors.register}. */
    register(config: ColorRegistrationConfig, replace: boolean = false) {
        const {name, cssVar, color, darkColor, alias, label, group} =
            config ?? ({} as ColorRegistrationConfig);
        throwIf(
            !isString(name) || !name,
            "Colors.register() | Must provide a 'name' for the color."
        );
        throwIf(
            compact([cssVar, color, alias]).length !== 1,
            `Colors.register() | '${name}' | Provide exactly one of 'cssVar', 'color' or 'alias'.`
        );
        throwIf(
            cssVar != null && !cssVar.startsWith('--'),
            `Colors.register() | '${name}' | 'cssVar' must be a CSS var name, starting with '--'.`
        );
        throwIf(alias === name, `Colors.register() | '${name}' | A color cannot alias itself.`);
        throwIf(
            alias != null && !this.entries.has(alias),
            `Colors.register() | '${name}' | 'alias' names '${alias}', which is not a registered color.`
        );

        // A repeat of an app registration, e.g. when hot reload re-runs an app's color module.
        const existing = this.entries.get(name),
            isRepeat = existing?.isApp && kindOf(existing) === kindOf(config);
        if (existing && !replace && !isRepeat) {
            logWarn(
                `Colors.register() | '${name}' is already a color, so the existing color was kept. ` +
                    `Pass '{replace: true}' to override it, or register under another name.`,
                'Colors'
            );
            return;
        }

        const builtInVar =
            existing && (!existing.isApp || existing.isBuiltIn) ? existing.cssVar : null;
        this.entries.set(name, {
            cssVar: builtInVar ?? cssVar ?? `--xh-app-color-${name}`,
            isBuiltIn: !!builtInVar,
            target: builtInVar && cssVar !== builtInVar ? cssVar : undefined,
            label: label ?? existing?.label ?? capitalize(name),
            group: group ?? existing?.group ?? 'app',
            ...(color != null ? {color, darkColor} : null),
            ...(alias != null ? {alias} : null),
            isApp: true
        });
        this.writeRuntimeVars();
    }

    /** Implementation for {@link Colors.registerGroup}. */
    registerGroup(config: ColorGroupConfig) {
        const {name, label} = config ?? ({} as ColorGroupConfig);
        throwIf(
            !isString(name) || !name,
            "Colors.registerGroup() | Must provide a 'name' for the group."
        );
        throwIf(
            !isString(label) || !label,
            `Colors.registerGroup() | '${name}' | Must provide a 'label' for the group.`
        );
        this.groupLabels.set(name, label);
    }

    /** Implementation for {@link Colors.getGroupLabel}. */
    getGroupLabel(group: string): string {
        return this.groupLabels.get(group) ?? capitalize(group);
    }

    /** Implementation for {@link Colors.list}. */
    list(groups: string[] = null, names: string[] = null): ColorInfo[] {
        if (names) {
            return names.filter(it => this.entries.has(it)).map(it => this.infoOf(it));
        }
        const all = [...this.entries.keys()].map(it => this.infoOf(it)),
            order = uniq([...GROUP_ORDER, ...all.map(it => it.group)]);
        return groups
            ? sortBy(
                  all.filter(it => groups.includes(it.group)),
                  it => groups.indexOf(it.group)
              )
            : sortBy(all, it => order.indexOf(it.group));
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

    /** Implementation for {@link Colors.resolveColor}. */
    resolveColor(color: ColorName, member: ColorMember = 'base'): string {
        const css = this.resolve(color, member);
        if (!css) return null;

        // A probe under body computes the family vars for the current theme. A canvas pixel then
        // gives rgb, which a computed oklch() or relative color would not.
        const probe = document.createElement('span');
        probe.style.color = css;
        document.body.appendChild(probe);
        const computed = window.getComputedStyle(probe).color;
        probe.remove();

        const ctx = document.createElement('canvas').getContext?.('2d', {willReadFrequently: true});
        if (!ctx) return computed;
        ctx.fillStyle = computed;
        ctx.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
        return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${round(a / 255, 2)})`;
    }

    /**
     * Every family member as a private `--_color*` var, all written so a nested colored element
     * never inherits its parent's.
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
        const valid = isString(color) && (this.entries.has(color) || isHexColor(color));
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
    private infoOf(name: string): ColorInfo {
        const {label, group} = this.entries.get(name);
        return {name, label, group};
    }

    /** Write the families Hoist owns at runtime - app colors and app aliases - to one element. */
    private writeRuntimeVars() {
        const written = [...this.entries].filter(
                ([, it]) => it.isApp && (it.color || it.alias || it.target)
            ),
            familyOf = ([name, {cssVar, color, alias, target, isBuiltIn}]: [
                string,
                ColorEntry
            ]) => {
                // A built-in's SCSS derives its other members from its base, unless it is an alias.
                if (color && isBuiltIn && !Object.hasOwn(SEMANTIC_ALIASES, name)) {
                    return `${cssVar}: ${color};`;
                }
                const targetVar = alias ? this.entries.get(alias).cssVar : target;
                return map(MEMBERS, ({suffix, derive}) => {
                    const value = targetVar
                        ? `var(${targetVar}${suffix})`
                        : suffix
                          ? derive(`var(${cssVar})`)
                          : color;
                    return `${cssVar}${suffix}: ${value};`;
                }).join('\n  ');
            },
            dark = written
                .filter(([, it]) => it.darkColor)
                .map(([, it]) => `${it.cssVar}: ${it.darkColor};`);

        let el = document.getElementById(STYLE_ELEMENT_ID);
        if (!el && !written.length) return;
        if (!el) {
            el = document.createElement('style');
            el.id = STYLE_ELEMENT_ID;
            document.head.appendChild(el);
        }
        // `html body` outranks the vars.scss defaults, and an app's `body.xh-app` outranks it.
        el.textContent =
            `html body {\n  ${written.map(familyOf).join('\n  ')}\n}\n` +
            (dark.length ? `html body.xh-dark {\n  ${dark.join('\n  ')}\n}\n` : '');
    }

    private warnOnce(msg: string) {
        if (this.warnings.has(msg)) return;
        this.warnings.add(msg);
        logWarn(msg, 'Colors');
    }
}

/** @internal */
export const colorRegistry = new ColorRegistry();

/** @internal */
export function isHexColor(value: string): boolean {
    return HEX_RE.test(value ?? '');
}

function builtIn(
    name: string,
    cssVar: string,
    group: string,
    alias?: string
): [string, ColorEntry] {
    return [name, {cssVar, group, label: capitalize(name), alias}];
}

function kindOf({cssVar, color, alias}: Partial<ColorEntry>): string {
    return color != null ? 'color' : alias != null ? 'alias' : cssVar != null ? 'cssVar' : null;
}

// Lenient where the browser cannot tell, as in a test environment.
function isCssColor(value: string): boolean {
    return globalThis.CSS?.supports?.('color', value) ?? true;
}
