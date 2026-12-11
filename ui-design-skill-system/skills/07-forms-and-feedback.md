# Skill 07 — Forms, Validation, and Feedback States

## Purpose
Make data entry clear, forgiving, and efficient. Keep users informed about what happened and what to do next.

## Form structure
- Ask only for information needed at this step.
- Group related fields and use a clear sequence.
- Use persistent labels; placeholders are examples or hints, never the only label.
- Put helper text near the field it explains.
- Mark required and optional fields clearly and consistently.
- Use the correct input type, autocomplete, input mode, and constraints.
- Use appropriate controls: radio for one choice, checkbox for multiple independent choices, select for compact choice lists, slider for a bounded continuous/range choice when precision is not essential.
- Avoid making users type values that can be selected more easily and accurately.
- Do not split a simple form into many steps.
- For long forms, group into meaningful sections and show progress when it helps.

## Validation
- Validate at the right time: after blur or submit, and inline for live constraints such as password strength when useful.
- Preserve valid user input after an error.
- Explain the error in plain language and identify the affected field.
- Tell users how to fix the issue.
- Use text plus icon/state, not red color alone.
- Do not show errors before users have had a reasonable chance to enter data.
- For server-side errors, explain whether data was saved and what action is safe to retry.
- For password fields, provide a show/hide control and clear requirements when relevant.

## Feedback and system states
Design these states deliberately:
- loading: show immediate acknowledgement and skeletons for meaningful content waits;
- progress: show current step and remaining steps in multi-stage flows;
- success: confirm the action and next step;
- error: state what happened and how to recover;
- empty: explain why there is no content and provide a relevant next action;
- offline/unavailable: distinguish connection problems from product errors;
- disabled: explain why a control is unavailable when that is not obvious.

## Empty states
A useful empty state contains:
1. a clear statement of the current condition;
2. a brief explanation when needed;
3. one relevant next action;
4. optional illustration only if it supports understanding.

Do not use empty states as advertising banners or add unrelated decoration.

## Notifications, modals, accordions, tooltips
- Notifications should be timely, concise, and non-blocking unless the task requires attention.
- Modals are for focused decisions or tasks that need to interrupt the current flow. Avoid modal overload.
- Confirmation dialogs are especially important for irreversible or high-impact actions; clearly describe the consequence.
- Accordions organize secondary content. Do not hide essential information by default.
- Tooltips provide optional context; they must not contain essential instructions unavailable elsewhere.
- Toasts should not be the only place for important or persistent information.

## Source cues
The PDF includes labels/placeholders, login anatomy, password guidance, form validation, input masks, optional labels, progress indicators, notifications, toasts, modals, accordions, tooltips, empty states, and error support.
