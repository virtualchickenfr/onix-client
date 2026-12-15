# Pailworks website

The website of Pailworks: custom Minecraft plugins for Paper, Spigot, Folia, Velocity and BungeeCord.
Plain HTML, CSS and JavaScript, no build step. Hosted on Vercel.

| File | What it is |
|---|---|
| `index.html` | The start page: hero, what's included, process, pricing, request form |
| `imprint.html`, `privacy.html` | Imprint and privacy policy — **templates with placeholders** |
| `404.html` | Page not found |
| `assets/style.css`, `assets/site.js` | Design and behaviour |
| `api/request.js` | Receives the request form and posts it to Discord (Vercel Function) |
| `fonts/` | Geist, Geist Mono, Instrument Serif — self-hosted, SIL Open Font License |
| `vercel.json` | Clean URLs (`/privacy` instead of `/privacy.html`) and security headers |

## Before going live

1. **Discord webhook** — In Discord: open the private channel → *Edit Channel* → *Integrations* → *Webhooks* →
   *New Webhook* → *Copy Webhook URL*. In Vercel: *Project* → *Settings* → *Environment Variables* → add
   `DISCORD_WEBHOOK_URL` with that link (Production and Preview), then redeploy. Keep the link secret.
   Until it is set, the form shows “The form isn’t connected yet”.
2. **Imprint and privacy policy** — replace every highlighted placeholder (name, address, email, VAT, date) in
   `imprint.html` and `privacy.html`, and have both checked.
3. **Packages** — the names (Fix, Command, Feature, System, Advanced, Network) and the one-line scopes in the pricing
   section of `index.html` are placeholders. Prices, delivery times and bug-fix periods are final. If you rename a
   package, change it in three places: the plan card (`data-package`), the `<select>` in the form, and `PACKAGES`
   in `api/request.js`.
4. **Domain** — add `pailworks.com` under *Project* → *Settings* → *Domains*.

## Run it locally

Any static server works for the pages, for example `npx serve .`. The form needs the Vercel Function:
`npx vercel dev`.
