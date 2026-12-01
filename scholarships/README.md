# Scholarship Websites

Draft scholarship directory for the Genesee Learning Lab website. This folder is not linked in the main navigation and includes a `noindex, nofollow` setting on the draft page.

> Never pay a fee to apply. Confirm every deadline and eligibility requirement on the official website. The page is currently a visual and interaction draft; no deadline or application-status data has been verified.

## Files

| File | Purpose |
| --- | --- |
| `index.html` | Scholarship page structure, resource cards, filter controls, and safety notice. |
| `scholarships.css` | Page-specific layout, card, filter, and mobile styles. Uses the existing shared site design tokens and typography. |
| `scholarships.js` | Filters scholarship cards by education year, major, location, identity or group, category, and search text. |
| `README.md` | Documentation for this draft directory and its resource list. |

## Filters

- **Education year:** All years, high school, high school junior, high school senior, all undergraduate college years, college freshman, college student, or graduate student
- **Major or interest:** Technology, computing, engineering, cybersecurity, or general eligibility
- **Location:** Genesee County, Michigan, or national
- **Identity or group:** Women, Hispanic or Latino, Black students, or all students
- **Category:** Michigan, technology, or general scholarship search
- **Search:** Matches text in the scholarship title or description

Use **Reset filters** to return the page to all resources.

## Michigan

| Website | What it offers |
| --- | --- |
| [MI Student Aid (state hub)](https://www.michigan.gov/MiStudentAid) | Official state scholarships, grants, and county scholarship search. |
| [MI Student Aid programs list](https://www.michigan.gov/mistudentaid/programs) | All state student-aid programs in one place. |
| [Michigan Achievement Scholarship (BigFuture)](https://bigfuture.collegeboard.org/scholarships/michigan-achievement-scholarship) | Scholarship information for eligible Michigan residents. Verify current award amounts and eligibility. |
| [Federal Student Aid (FAFSA)](https://studentaid.gov) | Federal student-aid and FAFSA information. |
| [Community Foundation of Greater Flint](https://www.cfgf.org) | Local Flint-area scholarship opportunities. |
| [Michigan Council of Women in Technology Scholarship Program](https://mcwt.org/programs/university-initiatives/scholarship-program/) | Michigan technology scholarship opportunity for women. Verify eligibility and deadlines on the official website. |

## Technology

| Website | What it offers |
| --- | --- |
| [Google scholarships](https://buildyourfuture.withgoogle.com/scholarships) | Scholarships for computer science and technology students. |
| [Society of Women Engineers](https://swe.org) | Scholarships for women in engineering and technology. |
| [AnitaB.org](https://anitab.org) | Support for women in computing. |
| [NCWIT Aspirations in Computing](https://www.aspirations.ncwit.org) | Awards for women and nonbinary students in computing. |
| [National Society of Black Engineers](https://nsbe.org) | Scholarships for Black students in engineering. |
| [Hispanic Scholarship Fund](https://www.hsf.net) | Scholarships for Hispanic and Latino students. |
| [CompTIA](https://www.comptia.org) | IT-focused scholarship information. |
| [ISC2](https://www.isc2.org) | Cybersecurity scholarship and education opportunities. |

## General scholarship searches

| Website | What it offers |
| --- | --- |
| [Scholarships360](https://scholarships360.org) | Free scholarship matching and information. |
| [Fastweb](https://www.fastweb.com) | Large scholarship database and search tool. |
| [Scholarships.com](https://www.scholarships.com) | Large scholarship database and search tool. |
| [Bold.org](https://bold.org) | Scholarship search and application opportunities. |
| [College Board BigFuture](https://bigfuture.collegeboard.org/scholarships) | Scholarship search and college planning resources. |

## Maintaining the page

- Add or remove scholarship cards in `index.html`.
- Use `data-year`, `data-major`, `data-location`, `data-identity`, and `data-category` attributes on each card to control filtering.
- Update descriptions and links only after confirming the information on the official website.
- Keep the page unlinked until it is ready for release. `noindex,nofollow` does not make the folder private; a direct URL can still be visited.
