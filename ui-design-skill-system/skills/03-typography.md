# Skill 03 — Typography and Content Hierarchy

## Purpose
Use type to establish hierarchy, brand personality, and effortless readability.

## Typography system
Define semantic roles rather than choosing random sizes:
- Display / hero;
- H1;
- H2;
- H3;
- body large;
- body;
- supporting / secondary;
- label;
- caption / metadata;
- numeric / tabular.

For each role specify family, weight, size, line-height, letter spacing, and responsive behavior.

## Rules
- Use one strong type family or a carefully chosen pair. A display face plus a highly readable text face is usually enough.
- Use a limited, intentional weight range. Do not use a new font weight for every component.
- Body text should be comfortable at normal viewing distance; avoid tiny text used only to create a premium appearance.
- Keep heading line lengths controlled. Break lines intentionally, not randomly.
- Use line-height appropriate to the text size and font. Dense headings can use tighter leading; body copy needs more open leading.
- Use sentence case for most UI labels unless the brand system has a clear reason otherwise.
- Avoid long all-caps labels; all caps reduce scanning comfort and need appropriate tracking.
- Use tabular numerals for tables, prices, and metrics when alignment matters.
- Right-align numeric columns; keep text columns left-aligned in left-to-right interfaces.
- Do not use multiple font styles to create hierarchy when size, weight, spacing, or position would be clearer.
- Do not use text as an image when real selectable text can achieve the design.

## Copy and labels
- Use short, specific labels.
- Prefer action labels that describe the outcome: "Create account", "Save changes", "Download report".
- Avoid vague labels such as "OK", "Submit", or "Click here" when a more specific label is possible.
- Cut filler words, but preserve essential context, units, and conditions.
- Put supporting explanations near the control they explain.
- Do not use disappearing placeholders as the only labels. Persistent labels remain visible while typing.

## Font sizing
Use a responsive type scale. A typical web starting point might use body 16px, small supporting text 14px, and headings scaled with `clamp()`; adjust for font metrics, audience, language, and device. Do not treat these values as universal minimums. Verify contrast and zoom/reflow.

## Source cues
The PDF emphasizes clear type hierarchy, one typeface per system, concise labels, meaningful wording, text alignment, avoiding wide text lines, and keeping live text rather than embedding important copy in images.
