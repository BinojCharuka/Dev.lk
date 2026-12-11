# Skill 09 — Responsive Design and Accessibility

## Purpose
Make the product usable across viewport sizes, input methods, and user abilities.

## Responsive principles
- Use content-driven breakpoints rather than designing for device names only.
- Test at narrow phone, wide phone, tablet, laptop, and wide desktop widths.
- Reflow columns based on available space and content length.
- Keep a comfortable reading measure for text.
- Prevent horizontal page overflow.
- Ensure images use intentional aspect ratios and appropriate cropping.
- Avoid stretching images to fill arbitrary frames.
- Do not let fixed/sticky navigation cover content.
- Test long names, translated strings, empty data, and larger text sizes.
- Tables may need horizontal scrolling, but provide clear context and consider a mobile-friendly summary or alternate presentation.
- Maintain the same core functionality as the layout adapts.

## Accessibility baseline
Aim for WCAG 2.2 AA:
- semantic landmarks and heading hierarchy;
- keyboard access to all interactive functions;
- visible focus indicator;
- accessible names for controls;
- labels associated with inputs;
- meaningful alt text for informative images;
- decorative images ignored by assistive technology;
- status/error messages exposed appropriately to assistive technology;
- no color-only communication;
- text contrast at least 4.5:1 for normal text and 3:1 for large text;
- text zoom/reflow without loss of content or function;
- touch targets at least 24×24 CSS px or sufficient spacing under WCAG 2.2 AA; aim for larger targets (often around 44×44 CSS px) for primary touch actions where layout permits;
- avoid keyboard traps;
- provide alternatives to dragging interactions;
- respect reduced motion.

## Keyboard and focus
- Use native controls where possible.
- Keep logical tab order.
- Do not remove browser focus outlines without a visible replacement.
- Focus should not be obscured by sticky headers, overlays, or dialogs.
- Modals should manage focus and return focus to the trigger when closed.
- Menus, tabs, and custom widgets need correct keyboard behavior and semantics.

## Images and media
- Use real text instead of text baked into images when possible.
- Provide descriptive alt text when an image communicates information.
- Avoid using low-resolution, distorted, or irrelevant stock imagery.
- Do not crop the meaningful subject.
- Ensure text overlays remain legible across the full image crop.

## Testing checklist
- Keyboard-only navigation;
- focus-visible states;
- contrast checks;
- 200% text zoom and responsive reflow;
- screen reader labels for custom controls;
- touch target spacing;
- reduced-motion mode;
- narrow viewport and landscape;
- no overflow or clipped content;
- form errors announced and linked to fields.

## Source vs external standard
Some social-media visuals suggest design preferences such as larger tap zones. This pack distinguishes preferences from standards: WCAG 2.2 AA Target Size (Minimum) is 24×24 CSS px with defined exceptions; 44×44 is a useful stronger design target in many touch contexts, not the AA minimum. See `references/EXTERNAL_REFERENCES.md`.
