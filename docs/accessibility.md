# Accessibility notes

Checked in the review (WCAG 2.2 AA, as a target).

## Done
- Every dialog has a title and a description; every page has one `<h1>`.
- Form errors are tied to their input (`aria-invalid`, `aria-describedby`) and announced (`role="alert"`). Status messages use `role="status"`.
- Text colors reach 4.5:1 on the cream background (errors `red-700`, success `green-700`). The focus ring (`--ring`) reaches 3:1.
- The password "show" button is reachable with Tab and reports `aria-pressed`.
- Animations stop for `prefers-reduced-motion`.
- Canvases have a text name (`role="img"` + `aria-label`).

## Known limits
- **Editing a build needs a mouse or touch.** The 2D plan and the 3D scene cannot be operated with the keyboard alone (shortcuts change tool, layer and undo only). The viewer can be walked with the arrow keys.
- Native checkboxes are 16px, below the 24px target size of WCAG 2.2 rule 2.5.8. Most sit beside a clickable label.

## Dark mode (parked)
The dark theme is kept as `.dark-later` in `resources/css/app.css`, and the appearance code is intact. To switch it on:
1. In `app.css`, change `@custom-variant dark (&:is(.dark-later *));` to `@custom-variant dark (&:is(.dark *));` and rename `.dark-later` to `.dark`.
2. Set `DARK_THEME_READY = true` in `resources/js/lib/appearance.ts`.
3. In `resources/views/app.blade.php`, make the inline `html { background-color: #fdf2e9; }` follow the theme (for example `html.dark { background-color: ... }`).
4. Re-check the contrast of every color pair in dark (the numbers above are for light only).