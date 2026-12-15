# Pailworks website

The website of Pailworks: custom Minecraft plugins for Paper, Spigot, Folia, Velocity and BungeeCord.
Plain HTML, CSS and JavaScript. Hosted on Vercel.

| File | What it is |
|---|---|
| `index.html` | Start page: hero with the live 3D scene, what we build, what's included, steps, prices |
| `pricing.html`, `process.html`, `faq.html` | Packages and comparison, the four steps, questions and answers |
| `request.html` | The request form |
| `imprint.html`, `privacy.html` | Imprint and privacy policy: **templates with placeholders** |
| `404.html` | Page not found |
| `assets/style.css`, `assets/site.js` | Design and behaviour |
| `assets/world.js` | The block landscape: a real-time ray tracer in WebGL2 (own code, no game assets) |
| `api/request.js` | Receives the request form and posts it to Discord (Vercel Function) |
| `fonts/` | Geist, Geist Mono, Instrument Serif: self-hosted, SIL Open Font License |
| `vercel.json` | Clean URLs (`/privacy` instead of `/privacy.html`) and security headers |
| `tools/` | Page sources and the generator (not deployed) |

## Editing pages

The HTML pages in the root are generated. Edit the source in `tools/pages/` (the page body, plus a short header
with title, description and path), or the shared head, navigation and footer in `tools/build.py`, then run:

```
python3 tools/build.py
```

and commit the generated files too. Python 3.12 or newer, no packages needed.

## The landscape

The scenes in the hero and the dark call-to-action bands are not videos or screenshots. `assets/world.js` draws them
live: blocks, sun shadows, water reflections, clouds. A `<canvas class="world" data-look="golden">` (or `dusk`)
is all a page needs. It pauses when it is off screen, lowers its resolution on slow devices, and shows a single
still frame when the visitor prefers reduced motion. Without WebGL2 a warm gradient is shown instead.

To use your own shader screenshots instead, put the image in `assets/` and replace the canvas with an `<img>` inside
the same `.scene-frame`. Only use pictures you took yourself or have permission to use.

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
