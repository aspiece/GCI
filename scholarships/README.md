# Scholarship Websites

Draft scholarship directory for the Genesee Learning Lab website. The page is not linked in the main navigation and uses `noindex,nofollow`; this does not make the URL private.

> Never pay a fee to apply. Confirm deadlines and eligibility on the official provider website. A listing is not a guarantee of eligibility.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Scholarship finder page with education-year, eligibility-group, sort, and text-search filters. |
| `scholarships.json` | Curated scholarship records including open dates, deadlines, eligibility summaries, and detailed requirements. |
| `scholarships.js` | Hides awards outside their application window, filters and sorts open awards, and renders the cards. |
| `details.html` | Separate detail-page template opened by each Learn more link. |
| `details.js` | Loads the selected record and shows eligibility checks, deadline, source, and official link. |
| `scholarships.css` | Existing scholarship page styles. |
| `directory.css` | Styles for the directory-specific notes, eligibility summaries, and details view. |
| `README.md` | Documentation and source list. |

## Inclusion criteria

List an individual award only when its eligibility information supports both Michigan residency (including Genesee County) and a technology-related major. Only show awards when the current date is on or after `opensAt` and on or before `deadline`. Keep additional criteria visible in the card and full details. Search directories are not individual scholarships and should not be listed as awards.

The initial dataset contains the MCWT Scholarship Program. Its 2027-2028 application window is October 15, 2026 through January 31, 2027 at 11:59 p.m. Eastern Time. Additional requirements include its stated applicant group, Michigan enrollment, GPA, and citizenship requirements. Review the current official requirements to determine personal eligibility.

## Current listed award

| Scholarship | Official information |
| --- | --- |
| [Michigan Council of Women in Technology (MCWT) Scholarship Program](https://mcwt.org/programs/university-initiatives/scholarship-program/) | Michigan residency and technology-related degree requirements; only displayed during the application window. Verify all requirements and the deadline with MCWT before applying. |

## Updating records

- Add or edit award records in `scholarships.json`.
- Include a stable `id`, name, provider, official `link`, `opensAt`, `deadline` (ISO 8601 including timezone), display label, description, eligible `levels`, any additional `groups`, concise `eligibilitySummary`, full `requirements`, source URL, and `sourceChecked` date.
- Add a record only after checking the official provider source for both Michigan residency and technology-major eligibility.
- Do not infer a deadline or application window from a prior award cycle. If current open dates cannot be verified, do not list the award as open.
- The sort control orders currently open awards by closest deadline, furthest deadline, or name.
- The pages load JSON using `fetch`, so preview them using a local web server rather than opening the HTML file directly.
- Keep the page unlinked until it is ready. `noindex,nofollow` does not prevent someone with the direct URL from viewing it.
