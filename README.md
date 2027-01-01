# Dynastia

[![CI](https://github.com/cwestgarde/Dynastia/actions/workflows/ci.yml/badge.svg)](https://github.com/cwestgarde/Dynastia/actions/workflows/ci.yml)

A family tree studio. It reads a family history file in the browser and draws a framed print from it: six original designs, 24 × 18 in or A2, as a one-page vector PDF.

There is no account, database, payment code or paid service. Family data is parsed, drawn and exported on the visitor's own device, and the page's content security policy blocks requests to other sites.

## Commands

```bash
npm install          # npm 10.9 can fail here; use `npx npm@11 install`
npm run dev
npm test             # engine, file reader, saved posters, print files
npm run test:e2e     # the studio in Chromium, Firefox and WebKit
npm run typecheck && npm run lint && npm run build
npm run proof -- botanical celestial --gens=4 --a2   # write proofs to artifacts/
npm run build:art    # redraw every picture on the website from the engine
```

`scripts/build-fonts.py` rebuilds `public/fonts` from Google Fonts. It needs `fonttools` and `brotli`.

## Testing

| Tool | What it checks |
| --- | --- |
| [Vitest](https://vitest.dev) | Poster layouts, the family file reader, privacy masking, saved posters and the finished PDFs |
| [Playwright](https://playwright.dev) | The whole site in Chromium, Firefox and WebKit (Safari's engine): import, editing, downloads, error messages, phone width, and that no family data is sent or stored |
| TypeScript and [oxlint](https://oxc.rs) | Types and common mistakes |

Before the first Playwright run, install its browsers with `npx playwright install`. The browser tests build the site and run against that build, so they check what visitors get.

GitHub Actions runs all of this, plus a production build, on every pull request and every push to `main`. The workflow is [`.github/workflows/ci.yml`](.github/workflows/ci.yml). It does not deploy anything.

## How it fits together

| Folder | Purpose |
| --- | --- |
| `src/engine` | Turns a family and some choices into one drawing, used for both the preview and the PDF |
| `src/engine/themes.ts` | Design data only: colours, lettering, descriptions |
| `src/engine/compositions` | How each design arranges a family |
| `src/engine/art` | Reusable ornament: oak, engraving, manuscript, conifer, heavens |
| `src/import` | GEDCOM 5.5.x and 7 reader, run in a worker, and people search |
| `src/studio` | The editor, saved posters and downloads |
| `src/site` | The landing page |

To add a design, add its data to `themes.ts` and a function to `compositions/`. The composition tests then check it for collisions, the 12 mm safe margin and every colourway.

## Rules the code keeps

- People without a recorded death print as “Living” until someone chooses to show them. This happens before anything is drawn.
- Missing ancestors stay missing, and a choice between two sets of parents is never made automatically.
- Names are drawn as outlines, so the preview and the print match. The PDF also carries invisible text for search and screen readers.
- The shield in Imperial Dynasty holds an initial. It is decoration, not a coat of arms.

## Before launch

- Order a physical proof at both sizes. Colour and the smallest lettering have only been checked on screen.
- The C$19 price on the landing page is described as planned. No checkout exists.
