# External references and standards

These references supplement the uploaded visual source. The uploaded PDF provides practical visual examples and heuristics; external standards clarify which requirements are measurable and which are design preferences.

## Usability and interaction
- Nielsen Norman Group — 10 Usability Heuristics for User Interface Design: https://www.nngroup.com/articles/ten-usability-heuristics/
  - Used for system status, real-world language, user control, consistency, error prevention/recovery, recognition, efficiency, minimalist design, and help.
- Nielsen Norman Group — heuristic summary PDF: https://media.nngroup.com/media/articles/attachments/Heuristic_Summary1_Letter-compressed.pdf

## Accessibility
- W3C — Web Content Accessibility Guidelines (WCAG) 2.2: https://www.w3.org/TR/WCAG22/
  - Normative baseline for accessibility checks.
- W3C WAI — Contrast Minimum: https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum
  - Normal text contrast: 4.5:1; large text: 3:1 (WCAG AA).
- W3C WAI — Target Size Minimum: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
  - WCAG 2.2 AA target size is 24×24 CSS px, subject to defined exceptions. A larger target (e.g. 44×44) is often a useful usability goal for important touch controls, but is not the AA minimum.
- W3C WAI — What's New in WCAG 2.2: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/

## Platform and design systems
- Apple Human Interface Guidelines — Layout: https://developer.apple.com/design/human-interface-guidelines/layout
  - Used for visual hierarchy, alignment, grouping, adapting to available display space, safe areas, and text-size adaptation.
- Android Developers — Material 3 theming codelab: https://developer.android.com/codelabs/m3-design-theming
  - Used for semantic color roles, reusable design tokens, typography scales, shape systems, and cohesive themes.

## How to apply
- Prefer normative W3C requirements when stating accessibility conformance.
- Treat heuristics and platform guidance as design guidance, not laws that guarantee conversion or usability.
- Re-check official references when a project needs formal compliance, platform-specific implementation, or legal assurance.
