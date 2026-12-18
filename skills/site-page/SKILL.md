---
name: site-page
description: Apply Genesee Learning Lab site standards whenever creating or updating a public page in aspiece/GCI.
---
# Site page integration
Trigger on every new public webpage or request to integrate an existing page. Read the current root index.html, styles.css, and the closest comparable page before editing. Treat live repository files as authoritative, not this document's examples.
1. Preserve existing functionality and data. Use the shared stylesheet, favicon, current site navigation, mobile navigation behavior, and appropriate footer. Resolve relative paths for nested pages. Set aria-current only for the actual current navigation destination.
2. Use existing layout, typography, colors, spacing, buttons and cards. Scope necessary page-specific CSS; avoid overriding shared styles or introducing dependencies unnecessarily.
3. Provide unique title, description, canonical URL, semantic landmarks, one h1, skip link, keyboard access, visible focus, accessible labels, sufficient contrast and reduced-motion support where applicable.
4. Make the page discoverable from the most relevant existing section. Prefer contextual links for specialized tools; add global navigation only when warranted and synchronize all affected pages if doing so.
5. Review UX, accessibility, graphic design, mobile layout, and functional behavior. Check internal links, relative asset paths, browser console, keyboard navigation, responsive layout and page-specific interactions. Test locally or in a browser when available; distinguish static checks from live tests.
6. Commit only relevant changes, preserve unrelated workflows, and verify repository contents and published URL. Report any unverified checks or deployment blockers. Never claim deployment based solely on a commit.
