# Skill 04 — Color Systems, Themes, and Contrast

## Purpose
Create a coherent palette that supports brand identity, hierarchy, and accessible interaction.

## Build semantic color roles
Define colors by purpose, not by component:
- `background`, `surface`, `surface-raised`, `surface-sunken`;
- `text-primary`, `text-secondary`, `text-muted`, `text-inverse`;
- `border-subtle`, `border-strong`;
- `primary`, `on-primary`, `primary-hover`, `primary-pressed`;
- `secondary`, `accent`;
- `success`, `warning`, `danger`, `info`;
- `focus-ring`, `selection`.

Map light and dark themes to these roles. Do not scatter literal hex values throughout the app.

## Palette rules
- Choose one primary brand color, a small supporting palette, and neutral surfaces.
- Use saturation intentionally. A mostly neutral interface with a controlled accent often feels more mature than many saturated colors.
- Keep semantic colors consistent across the product.
- Use one clear selected/active color treatment. Do not give every navigation item a different color.
- Highlight the most important plan, CTA, or selected option only when that emphasis is justified.
- Use color to create hierarchy, not to decorate every component.
- Check the palette in real components, not only as swatches.
- Check colors in both light and dark themes.

## Contrast and accessibility
- WCAG 2.2 AA normal text contrast: at least 4.5:1.
- Large text contrast: at least 3:1.
- Do not rely on color alone for errors, selection, status, or charts; add text, iconography, shape, or pattern.
- Ensure focus indicators and meaningful component boundaries are visible.
- Check text over images with an overlay or solid surface when necessary.
- Very light gray text on white is not an acceptable shortcut for a refined look.

## Dark mode
- Do not simply invert white and black.
- Avoid pure black as the default background unless there is a deliberate product reason.
- Use layered dark surfaces with subtle luminance differences; shadows are less useful on dark surfaces.
- Raise surfaces through lighter surface colors or borders rather than relying only on shadow.
- Reduce excessive saturation in dark themes.
- Re-check all text, chart, border, and focus contrast.
- Avoid using the same color for unrelated semantic meanings.

## Gradients and effects
- Use gradients only when they strengthen brand identity, focus, or meaningful depth.
- Keep gradient direction and stops intentional. Avoid muddy or low-contrast gradient text.
- Glassmorphism requires a clear reason and must preserve text contrast on all backgrounds.
- Glow, blur, and luminous borders are accents, not the whole visual language.

## Theme token example
```css
:root {
  --color-bg: #fbfaf8;
  --color-surface: #ffffff;
  --color-surface-raised: #ffffff;
  --color-text: #201d1b;
  --color-text-muted: #625d58;
  --color-border: #e7e2dc;
  --color-primary: #315fba;
  --color-on-primary: #ffffff;
  --color-success: #16794b;
  --color-warning: #946000;
  --color-danger: #b42318;
  --color-focus: #235fdb;
}
```
This is an illustrative token structure, not a recommended universal palette. Choose actual values from the project's brand and test contrast.
