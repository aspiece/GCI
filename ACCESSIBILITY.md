# Accessibility by design — Genesee Learning Lab

Target WCAG 2.2 Level AA for public learning and career applications. This checklist is an engineering standard, not a claim of conformance. Reference: https://www.w3.org/TR/WCAG22/

## Before a release
- Use semantic landmarks, one meaningful page title and h1, logical headings, native buttons/links/inputs, persistent labels and explicit accessible names. Match visible labels to accessible names; expose control state and purpose without color alone.
- Provide a visible-on-focus skip link to main content and an additional skip link when repeated controls precede key results. Verify logical Tab/Shift+Tab order, Enter/Space activation, Escape for dismissible menus, focus return after updates, and visible, unobscured focus. Avoid trapping focus or resetting it during automatic refresh.
- Ensure text contrast at least 4.5:1 (3:1 for qualifying large text), necessary non-text indicators/controls 3:1, and WCAG 2.2 AA target sizing (24 CSS px minimum or applicable exception; prefer 44×44 for touch). Verify actual rendered states, including hover, focus, selected, errors, placeholder and disabled state where applicable.
- Test 200% text enlargement, reflow at 320 CSS px (equivalent to 400% zoom for a 1280 CSS px viewport), adjusted text spacing and forced colors/high contrast. No loss of information, clipped controls, or horizontal scrolling except content legitimately requiring two dimensions. Respect reduced-motion preferences.
- Make feedback concise and understandable; use a persistent polite status region for search results, saves, copy actions and recoverable errors. Do not announce unchanged automatic refreshes. Keep critical qualifications visible, explain technical terms, and place optional details behind native disclosure controls. Offer a safe, keyboard-accessible recovery path for every empty/error state.
- Verify all images have appropriate alternatives; decorative icons do not add noise. Caption/transcribe audio and video as applicable. Avoid instructions that depend on color, position, sound or mouse gestures alone.
- Protect privacy: no unnecessary account or tracking requirement. Device-local saved jobs remain local. Explain external links and any new tab behavior.
- Provide a clear accessibility feedback/contact route without claiming certification.

## Testing and evidence
1. Run source/syntax checks, contrast calculations, and functional regression tests. Run the browser suite for Careers using `npm install --no-save --package-lock=false playwright @axe-core/playwright`, `npx playwright install chromium`, and `node --test tests/careers-accessibility.mjs` from the repo root. Dependencies are optional test tools, not production dependencies.
2. Review automated axe and Lighthouse results, then manually inspect every important interaction. Automated scans cannot establish full WCAG compliance.
3. Test keyboard-only on desktop, actual mobile touch/zoom, 200% text and 400% browser zoom, Windows high contrast, and custom text spacing. Test NVDA with Firefox/Chrome, VoiceOver with Safari (macOS/iOS), and TalkBack with Android Chrome.
4. Record browser/OS/assistive technology, date, scope, criteria, failures, fixes and retest results. Label untested items honestly. Verify deployed version after publication and use dated fixture data for repeatable job-board tests.
5. Re-run relevant checks when shared components change. Audit each application independently before making an accessibility conformance claim.

## Careers-specific acceptance checks
- Pathways, search, advanced filters, removable filter chips and sorting work using keyboard and touch.
- Results and counts are announced without chatter; focused cards, save buttons and disclosure controls recover focus when removed or re-rendered.
- A shared job and filtered URL work; saved jobs stay local; copy fallback is labelled and returns focus.
- The app displays loading, no results and retry states accessibly. Expired or stale job records are hidden using existing freshness rules.
- Critical age, education and license requirements are visible. Employer application links identify the job and external/new-tab behavior.
- Accessibility statement is reachable from the footer. Test the external employer's application pages separately; this site cannot guarantee their accessibility.
