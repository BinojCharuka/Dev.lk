# Skill 05 — Cards, Buttons, Icons, and Reusable Components

## Component-first rules
Every component must have:
- a clear purpose;
- a consistent content hierarchy;
- predictable spacing;
- defined interaction states;
- accessible semantics;
- responsive behavior;
- only the visual complexity it needs.

Do not wrap every piece of content in a card. Use a card when content is a meaningful, independently scannable unit or has a clear action.

## Card anatomy
A card may contain:
1. image or icon (only if useful);
2. category/eyebrow;
3. title;
4. concise supporting description;
5. key metadata/value;
6. optional action.

Rules:
- Keep card content focused. If it needs a long explanation, show a summary and a "View details" action.
- Use consistent padding and alignment across a card group.
- Give the card one clear focal point.
- Do not make the entire card clickable if it contains multiple unrelated actions; define distinct targets.
- If the whole card is clickable, make that behavior clear and keyboard accessible.
- Use consistent image ratios and avoid stretching/cropping important subjects.
- Avoid nested cards unless the information hierarchy truly requires them.
- Keep the card's action close to its content.

## Button hierarchy
- Primary: the main action for the current decision area; use sparingly.
- Secondary: a meaningful alternative.
- Tertiary / text: low-emphasis actions.
- Destructive: clearly differentiated and confirmed when consequences are significant.
- Icon-only: only for universally recognizable actions; otherwise add a visible label or accessible name and tooltip where appropriate.

Rules:
- One primary action per decision area is a strong default.
- Button label should say what happens next.
- Use consistent height, radius, typography, padding, and icon alignment.
- The button should look clickable and have hover, focus-visible, active, disabled, and loading states.
- Do not use multiple equally prominent CTAs in one card or plan unless the user genuinely has two equal next actions.
- Avoid tiny buttons and closely packed destructive/safe actions.

## Icons
- Use one consistent icon family and consistent stroke/fill style.
- Choose simple, recognizable icons.
- Do not use decorative or ambiguous icons where they add no information.
- Pair icons with text for unfamiliar functions.
- Avoid mixing emoji, 3D icons, filled icons, outline icons, and unrelated icon families in one interface.
- Keep icon size proportional to the control and visual weight of surrounding text.
- Use accessible labels for icon-only controls.

## Badges, tags, chips
- Use for compact metadata, status, filters, or categories.
- Avoid using badges for ordinary labels or decorative emphasis.
- Keep badge colors semantically consistent.
- Make selected filters visibly selected and keyboard operable.
- Avoid a page where every item is a pill.

## Component consistency
Create variants for meaningful differences (size, emphasis, state), not arbitrary one-off styling. Use the design tokens. If two components perform the same action, their visual behavior should be consistent.

## Source cues
PDF examples cover padding/margins, card content limits, selected states, CTA emphasis, one button per plan, icon selection/proportions/consistency, button padding, clickable area, border radius, and not squeezing images into frames.
