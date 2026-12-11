# Skill 01 — UX Foundations and Product Thinking

## Purpose
Design around what people need to do, not around a collection of attractive screens.

## Start with the user
Before drawing UI, answer:
- Who is the primary user and what is their context?
- What task brought them here?
- What information do they need before acting?
- What is the most important next step?
- What can go wrong, and how will the interface help them recover?
- What does success look like to the user?

If the product serves multiple user types, identify their different goals and permissions. Do not force all roles into one overloaded interface.

## Core usability heuristics
Apply these as review questions:
1. **Visibility of system status:** show progress, loading, saved state, selected state, and outcomes.
2. **Match with the real world:** use familiar language and concepts; avoid internal product jargon.
3. **User control and freedom:** provide back, cancel, undo, close, and safe exits where appropriate.
4. **Consistency and standards:** reuse familiar patterns and keep the same action semantics.
5. **Error prevention:** constrain invalid input, explain requirements early, confirm destructive actions.
6. **Recognition over recall:** show labels, options, context, and relevant history instead of making users remember.
7. **Efficiency and flexibility:** support sensible shortcuts for repeat or expert tasks without confusing beginners.
8. **Aesthetic and minimalist design:** remove irrelevant content, not useful context.
9. **Error recovery:** explain what happened, where, and how to fix it in plain language.
10. **Help and documentation:** make the interface self-explanatory; provide contextual help when needed.

## Laws and effects from the source
Treat these as useful heuristics, not mathematical guarantees:
- **Jakob's Law:** people expect familiar conventions. Keep common navigation, search, account, and cart behavior predictable.
- **Hick's Law:** more choices generally increase decision time. Group, prioritize, recommend, and progressively disclose options.
- **Fitts's Law:** larger and closer targets are easier to reach. Make primary controls easy to hit, especially on touch screens.
- **Miller's Law:** working memory is limited. Chunk information and avoid long unstructured lists; do not treat "7±2" as a rigid UI limit.
- **Von Restorff Effect:** a distinct item is more memorable. Highlight only the genuinely important option; if everything is highlighted, nothing is.
- **Doherty Threshold:** responsive feedback helps people stay engaged. Show immediate acknowledgement, skeletons, or progress for waits; do not promise a universal 400ms cutoff for every operation.
- **Aesthetic–Usability Effect:** attractive design can be perceived as easier, but visual polish never replaces usability testing.
- **Peak–End Rule:** the ending and most memorable moments shape overall experience. Make completion, confirmation, and recovery states clear and reassuring.
- **Serial Position Effect:** first and last items may receive more attention. Put important navigation/actions in predictable, easy-to-find positions.
- **Framing Effect:** explain value and consequences honestly. Do not manipulate or conceal material conditions.
- **Occam's Razor:** prefer the simplest design that solves the actual problem; do not remove necessary safeguards.
- **Law of Similarity / proximity:** visually similar or nearby items are perceived as related. Use this intentionally for grouping.
- **Color psychology:** color associations are contextual and cultural. Never assume a color has one universal emotional meaning.

## User-flow requirements
For each primary flow, map:
- entry point;
- user intent;
- required information;
- decision points;
- success state;
- failure / empty / interrupted state;
- back or recovery path.

Keep the number of steps as low as possible without hiding important information. For checkout, booking, onboarding, and account creation, show progress when the flow has multiple meaningful stages.

## Choice architecture
- Recommend a sensible default when the product can do so honestly.
- Explain meaningful differences between plans/options.
- Use one primary action per decision area where possible.
- Do not make the user compare many nearly identical options.
- Keep destructive actions visually distinct from safe actions.
- Never use dark patterns such as false urgency, hidden fees, confusing opt-outs, or misleading button labels.

## Source page cues
PDF pages include UX laws and thinking, Hick/Jakob/Fitts/Miller/Von Restorff/Doherty, authority and framing effects, minimal vs purposeful UI, personalization vs context-aware UX, and product/business thinking. See `references/SOURCE_AUDIT.md`.
