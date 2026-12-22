# Shared tool catalog
Version 1.0 • 2026-12-22

Use tools through a project skill, not as a mandatory stack. Start with the project's existing dependencies. Select the smallest tool that solves the concrete task; if a tool isn't installed, use the official upstream installation guide, review license and dependencies, pin a compatible release, install only in an approved project environment, and record the version. Do not install third-party agent skills or run downloaded scripts blindly. Keep credentials outside source; use synthetic test data. Local execution avoids per-render fees for the open-source renderers, but hosting, API models and hardware may cost money. Confirm actual tool availability and result; do not report skipped checks as passes.

## Web and UX
| Tool and upstream setup | When to use | Evidence / constraints |
| --- | --- | --- |
| [Playwright](https://github.com/microsoft/playwright) | Browser behavior, keyboard, screenshots, narrow and desktop layouts | Test the actual changed user journey; existing test runner first. |
| [axe-core](https://github.com/dequelabs/axe-core) | Automated accessibility checks | Combine with manual reading order, focus and assistive technology checks; no claim of full compliance. |
| [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) | Performance and regression checks | Compare like-for-like conditions; not a usability test. |
| [Lychee](https://github.com/lycheeverse/lychee) | Broken links in HTML and Markdown | Inaccessible external links are review flags, not verified closures. |
| [Gitleaks](https://github.com/gitleaks/gitleaks) | Accidental secrets in source | Redact findings; rotate real exposed credentials through the authorized owner. Not a substitute for authorization tests. |
| [US Web Design System](https://github.com/uswds/uswds) and [18F methods](https://github.com/18F/methods) | Reference accessible patterns and task-based usability research | Adapt to the existing site's design; do not add a framework by default. |
| [Penpot](https://github.com/penpot/penpot) | Wireframes and interface prototypes | Optional; use existing sketches and screenshots for small work. |
| [Pagefind](https://github.com/Pagefind/pagefind) | Search across static public content | Exclude private, unlisted or sensitive pages; use only for requested public search. |

## Learning materials
| Tool / reference | When to use | Evidence / constraints |
| --- | --- | --- |
| [Vale](https://github.com/vale-cli/vale) | Check prose against a configured style guide | Review flags for accuracy; do not simplify necessary vocabulary indiscriminately. |
| [Textstat](https://github.com/textstat/textstat) | Estimate readability of plain student-facing prose | Grade-level estimates are signals, not validated comprehension; exclude code and links. |
| [CAST UDL Guidelines](https://udlguidelines.cast.org/) | Design options for engagement, representation, expression | Reference, not a software dependency; do not infer individual diagnoses. |
| [PptxGenJS](https://github.com/gitbrent/PptxGenJS) | Editable PowerPoint when native slide creation isn't available | Render each slide; prefer existing approved master/template. |
| [Mermaid](https://github.com/mermaid-js/mermaid) / [Excalidraw](https://github.com/excalidraw/excalidraw) | Process diagrams, algorithms, wireframes | Verify labels and flow; supply text equivalents. |
| [eXeLearning](https://github.com/exelearning/exelearning) | Optional interactive lesson authoring | Check export compatibility, accessibility and license before choosing. |

## Graphics, video and AI
| Tool | When to use | Evidence / constraints |
| --- | --- | --- |
| [Lucide](https://github.com/lucide-icons/lucide) | Consistent vector icons | Match current branding; text labels, license notices where required. |
| [Sharp](https://github.com/lovell/sharp) | Thumbnails, resizing, conversion, image optimization | Preserve originals; verify crops, transparency, output dimensions. |
| [HyperFrames](https://github.com/heygen-com/hyperframes) | HTML/CSS/JS-based editable video and reusable templates | Local Apache-2.0 rendering engine; hosted media services and generated assets may have fees. Preview then render and inspect. |
| [FFmpeg](https://github.com/FFmpeg/FFmpeg) | Assemble, caption, mix, resize and encode media | Check actual output duration, dimensions, audio and captions; review distribution license. |
| [Whisper](https://github.com/openai/whisper) | Local transcription | Review names and terms; use approved sources only. |
| [Manim](https://github.com/ManimCommunity/manim) | Code-driven mathematical and CS animations | Confirm instructional sequence and reasoning. |
| [Blender](https://github.com/blender/blender) | 3D graphics, animation, product visualization | Optional; inspect rendering and hardware requirements. |
| [ComfyUI](https://github.com/Comfy-Org/ComfyUI) / [Wan 2.2](https://github.com/Wan-Video/Wan2.2) | Local model-based image/video generation | Check model license, GPU memory, privacy and cost. Not required for motion graphics. |
| [Promptfoo](https://github.com/promptfoo/promptfoo) | Test AI skill outputs against defined criteria | Use fictional examples and approved providers; budget before model calls. |
| [OpenAI Skills](https://github.com/openai/skills) / [Awesome Copilot](https://github.com/github/awesome-copilot) | Study reference agent workflows | Inspect instructions, scripts, permissions and licenses before adaptation. |
| [Phaser](https://github.com/phaserjs/phaser) | New browser games | Prefer existing engine for existing games; do not migrate without a reason. |
| [Metricool](https://metricool.com/chatgpt-connector/) | Optional approved social plan, drafts, analytics and scheduling | Official ChatGPT connector; plan and brand limits apply; confirm supported formats, correct account and permission. |
| [Meta Business Suite](https://business.facebook.com/) / [Meta Page API](https://developers.facebook.com/docs/graph-api/reference/page/feed/) | Approved social publication and scheduling | Draft first; require verified Page, access and authorization. API integration needs the correct permissions and current endpoint checks; no passwords or tokens in GitHub. |

## Practical installation
Follow the linked upstream README for the current compatible version and prerequisites. For JavaScript tools with existing npm projects, use the project's package manager and lockfile (e.g., Playwright and axe-core as development dependencies; Sharp only where processing is needed). For Python tools such as Textstat, Manim or Whisper, use an isolated virtual environment and a pinned requirements file. For FFmpeg or Gitleaks, use official releases appropriate to the OS. For HyperFrames, follow its official local CLI setup; review any skill installer before execution. Run one synthetic smoke test, record commands, version and outcome in the project README; if setup is blocked, keep working with existing tools and label the check unavailable. Never install or schedule paid tools without authorization.

Original catalog text by Andrew Spiece, CC BY 4.0. Each linked tool has its own license; this catalog does not relicense external software.
