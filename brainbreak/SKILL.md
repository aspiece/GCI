---
name: brainbreak
description: Randomly select, browse, or save classroom brain breaks from the shared activity collection.
---
# Brain Break
Read activities.json in this folder on the current repository branch every time.
For selection, filter by requested maximum minutes and categories, if any. Choose uniformly at random from eligible entries using a random-number tool when available. If unavailable, disclose that true random selection could not be verified. If no entries match, explain and offer to relax filters. Avoid immediate repeats when previous selection is known and alternatives exist.
Return title, minutes, preparation, numbered steps, variation and source. Do not invent missing activities.
For additions, preserve existing entries, use unique IDs, include title, estimated minutes, categories, prep, steps, variation and source (if known). Check for duplicates and valid JSON before committing. Distinguish adaptations from source instructions. Never modify unrelated files.
