---
name: project-quality
description: Review or test a website, browser app, or student-built software before release, or diagnose a user-facing issue. Use existing project instructions and tools; not a production maintenance writer.
---
# Project Quality (v1.0)

Read the project's AGENTS.md, current code, design references, and release constraints. Choose a narrow scope and preserve unrelated behavior. Name who uses it, their intended task, and the most important failure states. Start with the existing test tools; use the shared [tool catalog](../../TOOL-CATALOG.md) or download its text alongside this skill.

1. **UX and graphic design:** follow the actual first-use journey; use existing styles and navigation. Check responsive layouts, obvious next actions, loading, empty, error and success states. Compare rendered screenshots on narrow and wider viewports. Use an existing design reference rather than replacing the brand.
2. **Accessibility:** check semantic headings, labels, focus, keyboard order, contrast, zoom, cues beyond color and reduced motion. If available, run axe-core with the existing browser tests. Manually review critical interactions; automated checks do not prove compliance.
3. **Function and performance:** run focused Playwright or existing automated tests for the actual changed path, normal/boundary/error cases, and regression paths. Check console errors; use Lighthouse for performance when meaningful and Lychee for public link checking. Treat external failures as inconclusive until verified.
4. **Security and privacy:** use synthetic fixtures, not live student records or credentials. If available, scan changed code with Gitleaks. For any data access test authentication and server-side authorization, including denied users, direct endpoints, and role separation. Scanning cannot prove privacy. Do not expose records, widen sharing, or circumvent access controls.
5. **Handoff:** list exact checks, tool versions, evidence, pass/fail/not run, and severity (blocker, important, polish). Fix verified issues within the requested scope and repeat affected tests. If only review was requested, propose changes. If a tool is missing, use safe manual checks or label it unavailable. Do not publish, schedule tasks or change production access unless independently authorized; do not touch a separate maintenance job.

Example: "Review a fictional club signup form. Check keyboard and mobile, submit invalid and valid fake inputs, and ensure errors are understandable. Report what passed and what wasn't tested." For an unrelated email or lesson-only review, use the relevant writing or lesson skill instead. 

Original text by Andrew Spiece, CC BY 4.0.
