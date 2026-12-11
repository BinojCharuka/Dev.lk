# Skill 08 — Interaction Design and Motion

## Purpose
Make controls feel responsive and communicate state, not merely animate for decoration.

## Interaction states
For each interactive element, consider:
- default;
- hover (pointer devices);
- focus-visible (keyboard);
- pressed/active;
- selected;
- disabled;
- loading;
- success/error.

Do not communicate state only through subtle color changes. Add shape, text, icon, or position changes when needed.

## Motion rules
- Motion should explain cause and effect, preserve context, show hierarchy, or confirm a state change.
- Use short, restrained transitions for everyday UI.
- The source suggests 150–300ms as a useful range for many transitions, with ease-out on entry and ease-in on exit. Treat this as a starting point, not a universal law.
- Avoid animating every card, label, and icon on page load.
- Avoid long entrance sequences that delay access to content.
- Do not use motion to hide loading or make a slow action appear complete.
- Respect `prefers-reduced-motion: reduce`; remove nonessential movement and provide a functional alternative.
- Keep layout stable; avoid large shifts when content loads.
- Use skeletons when they represent the shape of the expected content and are genuinely helpful.

## Interaction affordances
- Clickable items should look interactive.
- Make the full intended hit area clickable, not only a tiny icon.
- Provide hover and focus feedback without changing layout unexpectedly.
- Use swipe actions only as an enhancement; expose equivalent visible actions.
- Do not use gesture-only interactions for essential tasks.
- Avoid multiple floating action buttons competing for attention.
- Pause videos when users need to read overlaid text or when motion distracts from the message.

## Micro-interactions
Good examples:
- selected option becomes visibly selected;
- add-to-cart confirms the item was added;
- save action shows a saved state;
- password validation shows which requirement is met;
- form submission shows progress and a clear outcome;
- a navigation indicator moves to the active destination.

Bad examples:
- bouncing controls without meaning;
- constant pulsing;
- animated gradients on every section;
- cursor effects that obscure text or pointer feedback;
- parallax that causes discomfort or harms performance.

## Source cues
The PDF covers optional/eased motion, transition timing, selected-item pop, clickable area, swipe actions, FAB restraint, pause button on video, progress feedback, skeletons, and interaction affordances.
