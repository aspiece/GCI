# Scholarship Websites

Draft scholarship directory for the Genesee Learning Lab website. The page is not linked in the main navigation and uses `noindex,nofollow`; this does not make the URL private.

> Never pay a fee to apply. Confirm deadlines and eligibility on the official provider website. A listing is not a guarantee of eligibility.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Scholarship finder page with education-year, eligibility-group, and text-search filters. |
| `scholarships.json` | Curated scholarship records used to build the result cards and details pages. |
| `scholarships.js` | Loads the local records, filters them, and renders name, deadline, and Learn more links. |
| `details.html` | Separate detail-page template opened by each Learn more link. |
| `details.js` | Loads the selected record and shows eligibility checks, deadline, source, and official link. |
| `scholarships.css` | Existing scholarship page styles. |
| `directory.css` | Styles for the directory-specific notes and details view. |
| `README.md` | Documentation and source list. |

## Inclusion criteria

List an individual award only when its eligibility information supports both Michigan residency (including Genesee County) and a technology-related major. Keep awards with additional criteria only when those criteria are clearly shown on the details page. Do not treat general scholarship search engines as individual scholarships.

The initial dataset contains the MCWT Scholarship Program. It has additional requirements, including its current stated applicant group, Michigan enrollment, GPA, and citizenship requirements. Review the current official requirements to determine personal eligibility. Other websites from the original spreadsheet are not yet individual awards verified against both criteria, so they are not shown as scholarship results.

## Current listed award

| Scholarship | Official information |
| --- | --- |
| [Michigan Council of Women in Technology (MCWT) Scholarship Program](https://mcwt.org/programs/university-initiatives/scholarship-program/) | Michigan residency and technology-related degree requirements; current cycle deadline is shown in the directory. Verify all requirements and the deadline with MCWT before applying. |

## Updating records

- Add or edit award records in `scholarships.json`.
- Include a stable `id`, name, provider, official `link`, deadline and display label, description, eligible `levels`, any additional `groups`, eligibility `requirements`, source URL, and `sourceChecked` date.
- Add a record only after checking the official provider source for both Michigan residency and technology-major eligibility.
- Do not infer a deadline from a prior award cycle. Use a clear “Check official page” deadline label if the current date is not verified.
- The pages load the JSON using `fetch`, so preview them using a local web server rather than opening the HTML file directly.
- Keep the page unlinked until it is ready. `noindex,nofollow` does not prevent someone with the direct URL from viewing it.
