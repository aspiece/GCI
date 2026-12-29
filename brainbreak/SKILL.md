---
name: brainbreak
description: Randomly select, browse, or save classroom brain breaks from the shared activity collection.
---
# Brain Break
Read activities.json in this folder on the current repository branch every time.
For selection, filter by requested maximum minutes and categories, if any. Choose uniformly at random from eligible entries using a random-number tool when available. If unavailable, disclose that true random selection could not be verified. If no entries match, explain and offer to relax filters. Avoid immediate repeats when previous selection is known and alternatives exist.
Return title, minutes, preparation, numbered steps, variation and source. Do not invent missing activities.
For additions, preserve existing entries, use unique IDs, include title, estimated minutes, categories, prep, steps, variation and source (if known). Check for duplicates and valid JSON before committing. Distinguish adaptations from source instructions. Never modify unrelated files.

## Student interface and release checklist
Read current site-page/SKILL.md before changing the page. Preserve all IDs, titles, minutes, categories, source metadata and Agile deep link. Use short student-facing actions, clearly marked alternative interpretations, and existing GLL layout/tokens; no sensitive prompts, student names, required movements or answers on mirrored screens. Only add an activity-specific control when it helps the activity. Keep Password secrets off all shared displays; use a physical card or non-mirrored instructor device. Allow neutral participation, passing and seated alternatives. Avoid unverified tutorial embeds; preserve credits and describe materials. Timer starts on request and cancels on activity change, no autoplay or per-second screen-reader announcements. Classroom view remains reversible and works without native fullscreen. Use keyboard-native buttons, select and checkbox controls, visible focus and text labels; honor reduced motion. No storage, network submission, tracking or live student records.

Test all activities by direct selection, filter counts and empty/single-match cases, no immediate spin repeat where alternatives exist, reset, keyboard/focus, timer start/pause/reset/cleanup, classroom view and Escape, each game control, narrow and projection-sized layouts, shared display safety, source links and category=Agile. Report genuinely untested checks. Stage isolated candidates for independent QA; never change unrelated files or Careers production writers; publish only after approval.
