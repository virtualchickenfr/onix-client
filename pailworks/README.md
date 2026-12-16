# Pailworks website

The website of Pailworks: custom Minecraft plugins for Paper, Spigot, Folia, Velocity and BungeeCord.
Plain HTML, CSS and JavaScript. Hosted on Vercel.

| File | What it is |
|---|---|
| `index.html` | Start page: hero with the block island and typing config, what we build, what's included, steps, prices |
| `pricing.html`, `process.html`, `faq.html` | Packages and comparison, the four steps, questions and answers |
| `request.html` | The request form |
| `imprint.html`, `privacy.html` | Imprint and privacy policy: **templates with placeholders** |
| `404.html` | Page not found |
| `assets/style.css`, `assets/site.js` | Design and behaviour |
| `assets/interactive.css` | Styles for the example picker (home) and the package finder (pricing) |
| `api/request.js` | Receives the request form and posts it to Discord (Vercel Function) |
| `fonts/` | Geist, Geist Mono, Instrument Serif: self-hosted, SIL Open Font License |
| `vercel.json` | Clean URLs (`/privacy` instead of `/privacy.html`) and security headers |
| `tools/` | Page sources and the generator (not deployed) |

## Editing pages

The HTML pages in the root are generated. Edit the source in `tools/pages/` (the page body, plus a short header
with title, description and path; `css: interactive` also loads `assets/interactive.css`), or the shared head, navigation and footer in `tools/build.py`, then run:

```
python3 tools/build.py
```

and commit the generated files too. Python 3.12 or newer, no packages needed.

## Animation

There are no pictures of the game on the site. The only drawn block is the orange one on the loading screen
(`_mark()` in `tools/build.py`).

- **Loading screen:** shown on the first page of a visit and on reload (the block builds itself, the name and a bar
  fill in, under a second), then the page opens. Later pages in the same visit open straight away.
- **On the page:** headlines appear word by word, the config in the hero types itself, the quote next to it fills
  in row by row, prices count up, the steps line draws, cards rise in, a ticker runs, the nav has a sliding
  highlight, cards get a light under the pointer, buttons give way when pressed on touch screens and a slow light
  drifts over the call to action.
- Motion only uses `transform` and `opacity` (no blur, no backdrop filter), so it stays at 60 fps on phones.
- Everything is CSS plus a little JavaScript in `assets/site.js`. Visitors who turn off motion in their system
  settings get the finished page without movement.

## Before going live

1. **Discord webhook**:
   1. In Discord, open the private channel → *Edit Channel* → *Integrations* → *Webhooks* → *New Webhook* → *Copy Webhook URL*.
   2. In Vercel, go to *Project* → *Settings* → *Environment Variables* and add `DISCORD_WEBHOOK_URL` with that link (Production and Preview).
   3. Redeploy.

   Keep the link secret. Until it is set, the form shows “The form isn’t connected yet”.
2. **Imprint and privacy policy**: replace every highlighted placeholder (name, address, email, VAT, date) in
   `tools/pages/imprint.html` and `tools/pages/privacy.html`, rebuild, and have both checked.
3. **Packages**: the names (Fix, Command, Feature, System, Advanced, Network) and the one-line scopes are placeholders.
   Prices, delivery times and bug-fix periods are final. A rename touches these places:
   - `tools/pages/pricing.html`: the cards and the comparison table.
   - `tools/pages/index.html`: the price strip.
   - `tools/pages/request.html`: the `<select>`.
   - `api/request.js`: `PACKAGES`.
4. **Domain**: add `pailworks.com` under *Project* → *Settings* → *Domains*.

## Run it locally

Any static server works for the pages, for example `npx serve .`. The form needs the Vercel Function:
`npx vercel dev`.
