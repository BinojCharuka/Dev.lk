# Skill 12 — Design Audit and Quality Gate

## Purpose
Run a structured review before calling a UI finished.

## Review order
Fix issues in this order:
1. task completion and information architecture;
2. missing/unclear content or actions;
3. navigation and flow problems;
4. hierarchy and layout;
5. responsive failures;
6. accessibility failures;
7. component consistency;
8. typography and color;
9. visual polish and motion.

Do not spend time tuning shadows while the page's primary action is unclear.

## Audit dimensions

### UX
- Can a first-time user explain what this page is for?
- Is the primary action obvious?
- Are choices grouped and prioritized?
- Are important details visible when needed?
- Can users recover from mistakes?

### Layout
- Are margins, gutters, and alignment consistent?
- Does spacing show grouping?
- Is the page too dense or too empty?
- Are line lengths readable?
- Is the next step visually connected to the content?

### Typography
- Is there a clear type hierarchy?
- Are labels and body copy readable?
- Are long headings broken intentionally?
- Are numeric values aligned and formatted consistently?

### Color
- Is the palette coherent?
- Is the accent color used with restraint?
- Are semantic colors consistent?
- Does contrast meet WCAG 2.2 AA where applicable?
- Is status communicated beyond color?

### Components
- Are cards focused and concise?
- Is button hierarchy clear?
- Are icon styles consistent and understandable?
- Are click targets large enough?
- Are all visible controls functional?

### Feedback and interaction
- Are loading, empty, error, success, disabled, and selected states handled?
- Do destructive actions have safeguards?
- Are motion and transitions purposeful?
- Is reduced motion respected?

### Responsive
- Does the layout adapt at narrow, medium, and wide widths?
- Are there clipped labels or horizontal overflow?
- Are navigation and actions reachable?
- Do long strings and larger text work?

### Accessibility
- Keyboard navigation works.
- Focus is visible and not obscured.
- Inputs have persistent labels.
- Buttons and icon controls have accessible names.
- Contrast is sufficient.
- Screen-reader feedback is available for dynamic states.
- Touch targets meet the applicable standard or have sufficient spacing.
- Dragging/gestures have alternatives.

## Scorecard
Score each area 0–2:
- 0 = broken / absent;
- 1 = partially works / needs improvement;
- 2 = clear and complete.

Areas: UX, hierarchy, layout, typography, color, components, states, responsive, accessibility, distinctiveness.
A score is a diagnostic aid, not a substitute for judgment. Any 0 in UX, responsive, or accessibility must be addressed before delivery.

## Required report
State:
- top 3 issues found;
- fixes made;
- viewport sizes tested;
- accessibility checks performed;
- unresolved issues and why;
- whether the rendered UI was actually inspected.

Never claim a visual audit was completed if you only inspected source code.
