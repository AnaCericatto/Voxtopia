export type Appearance = 'light' | 'dark' | 'system';

/**
 * Whether the dark colors exist yet. The dark theme is parked in `app.css` (`.dark-later`),
 * so until it is switched on, nothing may tell the browser the page is dark: that would give
 * dark scrollbars and form controls on a light page. Set it to true together with the CSS.
 */
export const DARK_THEME_READY = false;

/**
 * A saved appearance, or 'system' when there is none or it is not one of the three words. The
 * value lives in the browser and can be edited by hand, so it is checked, not cast.
 */
export function parseAppearance(value: unknown): Appearance {
    return value === 'light' || value === 'dark' || value === 'system'
        ? value
        : 'system';
}

/** The `color-scheme` to give the page. Dark only counts once the dark theme exists. */
export function colorSchemeFor(
    isDark: boolean,
    ready: boolean = DARK_THEME_READY,
): 'light' | 'dark' {
    return isDark && ready ? 'dark' : 'light';
}
