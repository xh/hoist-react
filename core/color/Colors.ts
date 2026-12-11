/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {colorRegistry} from './impl/ColorRegistry';

/**
 * Names of the colors that Hoist ships: the three semantic aliases, the four intents and the eight
 * named colors.
 */
export type BuiltInColorName =
    | 'positive'
    | 'negative'
    | 'accent'
    | 'primary'
    | 'success'
    | 'warning'
    | 'danger'
    | 'blue'
    | 'green'
    | 'teal'
    | 'purple'
    | 'pink'
    | 'red'
    | 'orange'
    | 'yellow';

/**
 * A color, as the `color` prop of a component takes it: a registered color name, or any CSS color.
 * Any string is valid, and an editor suggests the built-in names. A registered name hides the CSS
 * color keyword of the same name, so `'purple'` is Hoist's purple.
 */
export type ColorName = BuiltInColorName | (string & {});

/**
 * A member of a color family. See the Color Families section of `docs/theming.md`.
 *  - `base` - fills, and icons on their own.
 *  - `muted` - a quieter fill, at half the chroma.
 *  - `light`, `dark` - hover and pressed fills.
 *  - `textColor`, `mutedTextColor` - text in the color, lit for each theme.
 *  - `labelColor` - text on a `base` fill.
 *  - `tint`, `tintStrong` - tints of the base.
 */
export type ColorMember =
    | 'base'
    | 'muted'
    | 'light'
    | 'dark'
    | 'textColor'
    | 'mutedTextColor'
    | 'labelColor'
    | 'tint'
    | 'tintStrong';

/**
 * A group of colors in a picker, in this order: `semantic` for the aliases `positive`, `negative`
 * and `accent`, then `intent`, `palette` for the named colors, and `app`, the default for an app's
 * color. An app can name its own groups, which come last. A picker heads each group with its label
 * - see {@link Colors.registerGroup}.
 */
export type ColorGroup = 'semantic' | 'intent' | 'palette' | 'app' | (string & {});

/** A registered color, as {@link Colors.list} gives it. */
export interface ColorInfo {
    name: string;
    label: string;
    group: ColorGroup;
}

/** Config for {@link Colors.registerGroup}. */
export interface ColorGroupConfig {
    /** Name of the group, as a color registration's `group` gives it. */
    name: ColorGroup;

    /** Heading over the group in a picker, such as `'Brand'`. */
    label: string;
}

/** Config for {@link Colors.register}. Provide exactly one of `cssVar`, `color` or `alias`. */
export interface ColorRegistrationConfig {
    /** Name of the color, as given to a `color` prop or stored in data. */
    name: string;

    /**
     * Base var of a family that the app writes in SCSS with the `color-family` mixin, such as
     * `'--app-rates'`.
     */
    cssVar?: string;

    /**
     * Base color of a family that Hoist writes at runtime, for a color that arrives at startup,
     * such as a client's brand color from config.
     */
    color?: string;

    /** Base color in the dark theme, for a color given by `color`. Default `color`. */
    darkColor?: string;

    /**
     * Name of another color whose family this one follows, such as `'red'`. Hoist writes the
     * family at runtime, as it does for `color`. Remap a semantic alias with it, so everything
     * that reads the alias follows:
     *
     * ```typescript
     * Colors.register({name: 'positive', alias: 'red'}, {replace: true});
     * ```
     */
    alias?: ColorName;

    /** Name shown in a picker. Default the name, capitalized. */
    label?: string;

    /** Group in a picker. Default `'app'`, or the group of the color it replaces. */
    group?: ColorGroup;
}

/**
 * Colors given by name, in code or in data. Each name maps to a color family: a base color and the
 * members Hoist derives from it, such as its text color in each theme. The built-in names are the
 * four intents, the eight named colors of `vars.scss`, and three semantic aliases: `positive` and
 * `negative`, which color values by sign, and `accent`. Apps register their own.
 *
 * A component with a `color` prop resolves it here. A registered name gives the family's vars. Any
 * other CSS color gets a family derived from it, so its text is still lit for each theme.
 */
export const Colors = {
    /**
     * Register a color. A color defined in app SCSS names its base var:
     *
     * ```scss
     * body.xh-app {
     *   @include xh.color-family(app-rates, oklch(0.54 0.09 185));
     * }
     * ```
     * ```typescript
     * Colors.register({name: 'rates', cssVar: '--app-rates'});
     * ```
     *
     * A color known only at runtime gives its base color, and Hoist writes its family in a style
     * element, as `--xh-app-color-<name>` and its members:
     *
     * ```typescript
     * Colors.register({name: 'client', color: brandColor, darkColor: brandDarkColor});
     * ```
     *
     * An alias follows another color's family, and takes its name. Remap a semantic alias with
     * `{name: 'positive', alias: 'red'}`. `.xh-pos-val`, the `colorSpec` of number formats and
     * every `color: 'positive'` then follow.
     *
     * Pass `{replace: true}` to replace an existing color, including a built-in. A replaced built-in
     * keeps its own vars, such as `--xh-intent-primary`, so its SCSS readers follow too. Without
     * `replace`, a name that already exists keeps its color and Hoist logs a console warning. Registering an app's
     * color again with the same kind of config, such as when hot reload re-runs an app module,
     * updates it without a warning.
     *
     * @param config - the color: its `name`, and its `cssVar`, `color` or `alias`.
     * @param opts - `replace` true to replace an existing color of the same name.
     */
    register(config: ColorRegistrationConfig, opts?: {replace?: boolean}) {
        colorRegistry.register(config, opts?.replace);
    },

    /**
     * Set the label of a color group, the heading over it in a picker such as `ColorInput`. The
     * built-in groups default to `'Values'` for `semantic`, `'Status'` for `intent`, `'Colors'` for
     * `palette` and `'Other'` for `app`. A group with no label shows its name, capitalized. Call it
     * at startup, from the app or a shared package, to relabel a group for every picker:
     *
     * ```typescript
     * Colors.registerGroup({name: 'app', label: 'Brand'});
     * ```
     *
     * Registering a group again replaces its label.
     *
     * @param config - the group: its `name` and `label`.
     */
    registerGroup(config: ColorGroupConfig) {
        colorRegistry.registerGroup(config);
    },

    /** The label of a color group, for a picker heading. See {@link Colors.registerGroup}. */
    getGroupLabel(group: ColorGroup): string {
        return colorRegistry.getGroupLabel(group);
    },

    /** All color names now registered, built-ins included. */
    get names(): string[] {
        return colorRegistry.names;
    },

    /**
     * The registered colors, by group in picker order.
     *
     * @param opts - `groups` to list only those groups. `names` to list only those colors, in that
     *      order, in place of `groups`.
     */
    list(opts?: {groups?: ColorGroup[]; names?: ColorName[]}): ColorInfo[] {
        return colorRegistry.list(opts?.groups, opts?.names);
    },

    /**
     * CSS for one member of a color's family, for an inline style. See `resolveColor` for a
     * computed color.
     *
     * ```typescript
     * Colors.resolve('danger', 'tint'); // 'var(--xh-intent-danger-tint)'
     * Colors.resolve('#0a8f8a', 'textColor'); // 'oklch(from #0a8f8a var(--xh-text-lightness) c h)'
     * ```
     *
     * @param color - a registered name or a CSS color.
     * @param member - the member to return. Default `'base'`.
     * @returns the CSS value, or null for no color. An unknown name that is not a CSS color also
     *      returns null, and logs a warning once per name.
     */
    resolve(color: ColorName, member: ColorMember = 'base'): string {
        return colorRegistry.resolve(color, member);
    },

    /**
     * The color one member of a color's family computes to now, as `rgb()` or `rgba()`. For a
     * consumer that cannot read CSS vars, such as a chart or a canvas. Call it again after a
     * theme change.
     *
     * @param color - a registered name or a CSS color.
     * @param member - the member to return. Default `'base'`.
     * @returns the color, or null for no color or an unknown name.
     */
    resolveColor(color: ColorName, member: ColorMember = 'base'): string {
        return colorRegistry.resolveColor(color, member);
    },

    /**
     * Check a color stored as data. Data takes a registered name or a hex color, such as
     * `'#3d7ab8'`.
     *
     * @param color - the value to check.
     * @param opts - `path` to prefix each problem with, for a value nested in a larger document.
     * @returns a list of problems, empty if the value is valid.
     */
    validate(color: unknown, opts?: {path?: string}): string[] {
        return colorRegistry.validate(color, opts?.path);
    },

    /**
     * Return a JSON Schema for a color stored as data. It is built on each call, so it lists the
     * names registered at that time.
     */
    getSchema(): PlainObject {
        return colorRegistry.getSchema();
    }
};
