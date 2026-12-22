# Narragate website

The website for Narragate Entertainment LLC, an independent film company in West Lawn, Pennsylvania. Plain HTML, CSS and JavaScript, with no build step and no dependencies.

## Pages

| File | Page |
| --- | --- |
| `index.html` | Home |
| `films.html` | Films |
| `nobody-owes-anybody.html` | *Nobody Owes Anybody* film page, the lead film |
| `duet.html` | *Duet* film page |
| `aileen.html` | *Aileen* film page |
| `music.html` | Music |
| `journal.html` | Journal |
| `about.html` | About |
| `investors.html` | Investors, with the packet request form |
| `contact.html` | Contact |
| `privacy.html` | Privacy |
| `404.html` | Page not found |

## Folders

| Folder | Contents |
| --- | --- |
| `assets/css/` | `narragate.css` (the stylesheet) and `fonts.css` (the `@font-face` rules, including a stand-in shown while EB Garamond loads) |
| `assets/js/` | `site.js`: the menu, the song player and the forms |
| `assets/fonts/` | EB Garamond and Outfit as variable `.woff2` files, with their licenses |
| `assets/img/` | The Narragate logos, the film artwork and posters, stills, share images and the film-grain texture. Posters, the hero, the teaser still and the portrait are `.webp`, each with a smaller size for phones |
| `assets/audio/` | The sixteen songs, named `<film>-<nn>-<slug>.mp3` |
| `assets/favicon/` | The favicon set: the gold mark on navy |
| `worker/` | The Cloudflare Worker behind the two forms. Deployed separately from the pages. |
| `robots.txt`, `sitemap.xml` | Crawler directives. Both assume the site is served at the domain root. |

## Viewing it locally

Fonts load as files, so serve the folder rather than opening it directly:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Publishing on GitHub Pages

In the repository, open **Settings > Pages**, set **Source** to **Deploy from a branch**, and choose `main` and `/ (root)`. The `.nojekyll` file tells GitHub to serve the files exactly as they are.

The `CNAME` file sets the custom domain, narragate.com. Changing the domain under **Settings > Pages** rewrites it.

The stylesheet and script links end in `?v=` and a date. Change the date on every page when either file changes, so returning visitors get the new version straight away.

`404.html` is served automatically for missing addresses. Its links start from the domain root, so it also works for missing addresses inside folders.

## Good to know

- **The forms depend on the Worker.** `site.js` posts to `api.narragate.com`, a Cloudflare Worker that records each submission in KV and emails the notification. The code is in `worker/`; see `worker/README.md` for the deploy steps. If the Worker is down or not deployed, the forms show their failure state.
- **Turnstile is live** with the real widget for `narragate.com`, `www.narragate.com` and `narragate.github.io`. If the site ever moves to another hostname, add it to the widget or the forms will reject every submission.
- **The songs play on the site.** All sixteen are in `assets/audio/` as MP3 and wired to the player, which runs on through a film's tracks in order and stops after the last one. Each song's length is written twice: `len` in `TRACKS` in `site.js`, and the time beside it on the page.
- **The teaser and short films open YouTube** in a new tab.
- **The investor legal notice is a draft that counsel has not reviewed.** It is live on `investors.html` and is marked with an HTML comment in the source. It was written to be conventional and accurate for a pre-offering page, but securities wording is a lawyer's call. Replace it before relying on it.
- **The privacy notice describes the system as built** — what the two forms collect, the IP, country and user-agent recorded with a submission, Cloudflare and Resend as processors, and a two-year retention period. If the forms or the Worker change, `privacy.html` has to change with them.

## Previewing states you cannot reach by clicking

| Address | Shows |
| --- | --- |
| `investors.html?form=failure` | The message shown when a request fails to send |
| `investors.html?form=sent` | The confirmation, with step 1 checked off |
| `duet.html?teaser=ended` | What the teaser frame offers once the teaser ends |

Two addresses start the visitor's message for them, so the email shows what it is about: `contact.html?about=table-read` and `investors.html?about=duet`. The wording is in `ABOUT` in `site.js`.

## Fonts

EB Garamond and Outfit are licensed under the SIL Open Font License 1.1. The license texts are in `assets/fonts/`.
