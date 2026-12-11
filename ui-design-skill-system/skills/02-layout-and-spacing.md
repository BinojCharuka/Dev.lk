# Skill 02 — Layout, Grid, Spacing, and Alignment

## Purpose
Create structure that makes the interface easy to scan and gives content room to breathe.

## Layout rules
- Establish a clear page container and consistent horizontal alignment.
- Use a grid that supports the content; do not force every page into the same number of columns.
- Use a readable maximum line length for long-form text.
- Group related items by proximity, not by drawing borders around everything.
- Keep spacing inside a group smaller than spacing between separate groups.
- Align related text, controls, and edges consistently.
- Use indentation to communicate hierarchy only when the relationship is real.
- Give important sections enough breathing room; avoid both cramped density and empty ornamental whitespace.
- Keep repeated cards and rows aligned unless content hierarchy intentionally requires variation.
- Make the next section partly visible when it helps users understand that scrolling continues, but do not use artificial teaser slivers everywhere.

## Practical spacing scale
Start with a consistent 4px-based scale and adapt to the product:
- 4px: micro separation;
- 8px: tight related items;
- 12px: compact control internals;
- 16px: default component/content spacing;
- 24px: related blocks;
- 32px: section subgroups;
- 48px: major section separation;
- 64–96px: large page section rhythm, when appropriate.

These are starting tokens, not immutable laws. The source demonstrates a 4/8/16/24-style progression and emphasizes that spacing inside groups should be less than spacing between groups.

## Content density
- Dense admin tables need efficient scanning, clear headers, row breathing room, and strong numeric alignment.
- Marketing pages need enough space for hierarchy and storytelling.
- Mobile screens need compact but tappable controls.
- Do not create long scrolling cards when a short summary plus "View details" is clearer.
- Avoid excessively wide text lines and overly narrow columns that create awkward wrapping.

## Visual hierarchy
Use a deliberate combination of:
- size;
- weight;
- contrast;
- position;
- whitespace;
- grouping;
- imagery;
- shape;
- interaction state.

Only one or two elements should dominate each visual region. Use a clear heading → supporting text → action sequence.

## Common layout failures
- inconsistent gutters and baselines;
- too little internal padding;
- equal spacing between every element regardless of grouping;
- excessive nested cards;
- giant footer that overwhelms page content;
- multiple floating action buttons competing for attention;
- important CTA placed far from the relevant content;
- columns that collapse into unreadable narrow strips;
- unbalanced empty space;
- content hidden behind sticky UI.

## Responsive layout
Use content-driven breakpoints. At narrow widths:
- stack related columns;
- simplify navigation;
- reduce decorative elements before reducing text size;
- keep primary actions visible and reachable;
- avoid horizontal page scrolling unless the content genuinely requires it (e.g. a data table with an accessible alternative).
