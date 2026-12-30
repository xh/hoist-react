/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {Theme} from '@xh/hoist/core';
import {HoistModel, XH} from '@xh/hoist/core';
import {action, observable} from '@xh/hoist/mobx';

/**
 * Size variables that held unitless numbers before v91 and now require a length (e.g. `8px`).
 * Checked in development mode to catch app overrides left in the old form, which silently break
 * every size derived from them.
 */
const LENGTH_VARS = [
    '--xh-appbar-height',
    '--xh-appbar-title-font-size',
    '--xh-border-radius',
    '--xh-border-width',
    '--xh-button-font-size',
    '--xh-card-border-radius',
    '--xh-card-header-font-size',
    '--xh-card-header-gap',
    '--xh-card-header-min-height',
    '--xh-font-size',
    '--xh-font-size-large',
    '--xh-font-size-small',
    '--xh-grid-cell-padding-inline',
    '--xh-grid-compact-cell-padding-inline',
    '--xh-grid-compact-font-size',
    '--xh-grid-compact-header-font-size',
    '--xh-grid-compact-header-padding-inline',
    '--xh-grid-font-size',
    '--xh-grid-header-font-size',
    '--xh-grid-header-padding-inline',
    '--xh-grid-large-cell-padding-inline',
    '--xh-grid-large-font-size',
    '--xh-grid-large-header-font-size',
    '--xh-grid-large-header-padding-inline',
    '--xh-grid-tiny-cell-padding-inline',
    '--xh-grid-tiny-font-size',
    '--xh-grid-tiny-header-font-size',
    '--xh-grid-tiny-header-padding-inline',
    '--xh-grid-tooltip-font-size',
    '--xh-input-font-size',
    '--xh-input-info-border-width',
    '--xh-input-invalid-border-width',
    '--xh-input-label-font-size',
    '--xh-input-warning-border-width',
    '--xh-panel-border-width',
    '--xh-panel-collapsed-strip-size',
    '--xh-panel-splitter-button-length',
    '--xh-panel-splitter-button-thickness',
    '--xh-panel-splitter-hit-size',
    '--xh-panel-title-font-size',
    '--xh-popup-border-width',
    '--xh-popup-title-font-size',
    '--xh-radio-card-input-border-radius',
    '--xh-resizable-border-width',
    '--xh-resizable-size',
    '--xh-segmented-control-border-radius',
    '--xh-segmented-control-padding',
    '--xh-spacing',
    '--xh-spacing-double',
    '--xh-spacing-half',
    '--xh-tab-font-size',
    '--xh-title-compact-font-size',
    '--xh-title-compact-height',
    '--xh-title-compact-icon-size',
    '--xh-title-font-size',
    '--xh-title-height',
    '--xh-title-icon-size',
    '--xh-title-padding',
    '--xh-toolbar-compact-font-size',
    '--xh-toolbar-compact-min-size',
    '--xh-toolbar-font-size',
    '--xh-toolbar-item-spacing',
    '--xh-toolbar-min-size',
    '--xh-tooltip-border-radius',
    '--xh-tooltip-font-size',
    '--xh-zone-grid-bottom-font-size',
    '--xh-zone-grid-top-font-size'
];

/**
 * @internal
 */
export class ThemeModel extends HoistModel {
    override xhImpl = true;
    override xhName = 'themeModel';

    @observable accessor darkTheme: boolean;

    @action
    toggleTheme() {
        this.setTheme(this.darkTheme ? 'light' : 'dark');
    }

    @action
    setDarkTheme(value: boolean) {
        const classList = document.body.classList;
        classList.toggle('xh-dark', value);

        // Set color-scheme on the document root (<html>) so browser chrome and overscroll / safe-area
        // regions match the theme - the theme class only reaches <body>, leaving the root light.
        // See https://developer.mozilla.org/en-US/docs/Web/CSS/color-scheme
        document.documentElement.style.colorScheme = value ? 'dark' : 'light';

        this.darkTheme = value;
        this.syncThemeColorMeta();
    }

    @action
    setTheme(value: Theme, persist = true) {
        switch (value) {
            case 'system':
                this.setDarkTheme(window.matchMedia('(prefers-color-scheme: dark)').matches);
                break;
            case 'dark':
                this.setDarkTheme(true);
                break;
            case 'light':
                this.setDarkTheme(false);
                break;
            default:
                throw XH.exception(
                    "Unrecognized value for theme pref.  Must be either 'system', 'dark', or 'light'."
                );
        }
        if (persist) {
            XH.setPref('xhTheme', value);
        }
    }

    init() {
        this.setTheme(XH.getPref('xhTheme'));
        if (XH.isDevelopmentMode) {
            this.warnOnUnitlessLengthVars();
            this.warnOnDocumentRootVars();
            this.warnOnBlueprintSelectors();
        }
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', event => {
            if (XH.getPref('xhTheme') === 'system') {
                this.setDarkTheme(event.matches);
            }
        });
    }

    /**
     * Sync the `<meta name="theme-color">` tag to the active theme's app-bar color, creating it if
     * needed. This tints browser chrome to match the app - e.g. Android Chrome's status bar and task
     * switcher, and desktop installed PWAs. Hoist's theme is independent of the OS color scheme, so
     * the tag's content must be updated on each theme change rather than relying on the static
     * `media="(prefers-color-scheme)"` form. Note Safari 26+ ignores `theme-color`, instead deriving
     * its chrome color from the page background (see the companion `color-scheme` handling above).
     */
    private syncThemeColorMeta() {
        // Resolve --xh-appbar-bg (possibly a chain of var() references) to a concrete color via a
        // throwaway probe - reading computed `color` fully substitutes the var chain.
        const probe = document.createElement('div');
        probe.style.cssText = 'display: none; color: var(--xh-appbar-bg)';
        document.body.appendChild(probe);
        const color = window.getComputedStyle(probe).color;
        probe.remove();

        // Bail if the color failed to resolve (e.g. styles not yet applied) rather than write a
        // bad value - the next theme change will sync it.
        if (!color) return;

        // Maintain our own tag, marked so we can find it again on subsequent theme changes. If an
        // app has hand-authored any theme-color tag, defer to it entirely.
        let meta = document.querySelector('meta[name=theme-color][data-xh-managed]');
        if (!meta) {
            if (document.querySelector('meta[name=theme-color]')) return;
            meta = document.createElement('meta');
            meta.setAttribute('name', 'theme-color');
            meta.setAttribute('data-xh-managed', '');
            document.head.appendChild(meta);
        }
        meta.setAttribute('content', color);
    }

    /**
     * Warn about any size variable resolving to a bare number - almost always an app override not
     * yet migrated to v91, where these variables carry units. Checks the current theme only.
     */
    private warnOnUnitlessLengthVars() {
        const style = window.getComputedStyle(document.body),
            unitless = LENGTH_VARS.filter(name =>
                /^-?\d*\.?\d+$/.test(style.getPropertyValue(name).trim())
            );
        if (unitless.length) {
            this.logWarn(
                `CSS size variables must include a unit as of Hoist v91 (e.g. '8px', not '8'). ` +
                    `Unitless values found for: ${unitless.join(', ')}. ` +
                    `See docs/upgrade-notes/v91-upgrade-notes.md.`
            );
        }
    }

    /**
     * Warn about any `--xh-*` variable set on `<html>`, by a stylesheet rule or an inline style.
     * Hoist declares its defaults on `body`, which take precedence over values inherited from
     * `<html>`, so these overrides have no effect. Checks the stylesheets loaded at startup.
     */
    private warnOnDocumentRootVars() {
        const root = document.documentElement,
            names = new Set<string>();

        const collect = (style: CSSStyleDeclaration) => {
            for (let i = 0; i < style.length; i++) {
                if (style[i].startsWith('--xh-')) names.add(style[i]);
            }
        };
        const scan = (rules: CSSRuleList) => {
            for (const rule of Array.from(rules)) {
                if (rule instanceof CSSStyleRule) {
                    if (selectorMatches(root, rule.selectorText)) collect(rule.style);
                } else if ('cssRules' in rule) {
                    scan((rule as CSSGroupingRule).cssRules);
                }
            }
        };

        for (const sheet of Array.from(document.styleSheets)) {
            try {
                scan(sheet.cssRules);
            } catch {
                // Cross-origin sheets do not expose their rules - skip them.
            }
        }
        collect(root.style);

        if (names.size) {
            this.logWarn(
                `CSS variables set on :root or html have no effect - Hoist's defaults on body take ` +
                    `precedence. Move these overrides to body.xh-app: ${[...names].join(', ')}. ` +
                    `See docs/upgrade-notes/v91-upgrade-notes.md.`
            );
        }
    }

    /**
     * Warn about stylesheet rules that target Blueprint's `bp6-*` classes or read its `--bp-*`
     * variables. Hoist renders neither since v92, so these rules no longer apply - almost always app
     * CSS not yet migrated with the v92 codemod.
     */
    private warnOnBlueprintSelectors() {
        const classes = new Set<string>(),
            vars = new Set<string>();

        const scan = (rules: CSSRuleList) => {
            for (const rule of Array.from(rules)) {
                if (rule instanceof CSSStyleRule) {
                    for (const m of rule.selectorText.matchAll(/\.(bp6-[\w-]+)/g))
                        classes.add(m[1]);
                    for (const m of rule.style.cssText.matchAll(/var\((--bp6?-[\w-]+)/g))
                        vars.add(m[1]);
                }
                if ('cssRules' in rule) scan((rule as CSSGroupingRule).cssRules);
            }
        };

        for (const sheet of Array.from(document.styleSheets)) {
            try {
                scan(sheet.cssRules);
            } catch {
                // Cross-origin sheets do not expose their rules - skip them.
            }
        }

        if (classes.size || vars.size) {
            const list = (it: Set<string>) => [...it].sort().join(', ');
            this.logWarn(
                `Stylesheets target Blueprint classes or variables that Hoist no longer renders or ` +
                    `defines, so these rules have no effect. ` +
                    (classes.size ? `Classes: ${list(classes)}. ` : '') +
                    (vars.size ? `Variables: ${list(vars)}. ` : '') +
                    `Run docs/codemod/v92/codemod-bp6-classes.mjs - see ` +
                    `docs/upgrade-notes/v92-upgrade-notes.md.`
            );
        }
    }
}

function selectorMatches(el: Element, selector: string): boolean {
    try {
        return el.matches(selector);
    } catch {
        return false;
    }
}
