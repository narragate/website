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
| `assets/css/` | `main.css` (the stylesheet) and `fonts.css` (the `@font-face` rules, including a stand-in shown while EB Garamond loads) |
| `assets/js/` | The scripts, one job each. See "The scripts" below |
| `assets/fonts/` | EB Garamond and Outfit as variable `.woff2` files, with their licenses |
| `assets/img/` | The Narragate logos, the film artwork and posters, stills, share images and the film-grain texture. Posters, the hero, the teaser still and the portrait are `.webp`, each with a smaller size for phones. The `hero-` and `art-` pictures have no title on them. They sit behind a song when it fills the screen, and the *Nobody Owes Anybody* pair is also the large picture on Home and on that film's page, wide for computers and tall for phones. Each also comes as `.avif`, which newer browsers use because it is smaller, so replace both files together. The wide *Nobody Owes Anybody* picture also comes 1200 pixels wide, and `main.css` holds a tiny blurred copy of each of that film's two pictures (look for `data:image/webp`), shown until the real one arrives |
| `assets/audio/` | The sixteen songs, named `<film>-<nn>-<slug>.mp3` |
| `assets/favicon/` | The favicon set: the gold mark on navy |
| `tools/` | Small Python scripts for upkeep: `serve.py`, `stamp.py` and `loudness.py` |
| `worker/` | The Cloudflare Worker behind the two forms. Deployed separately from the pages. |
| `robots.txt`, `sitemap.xml` | Crawler directives. Both assume the site is served at the domain root. |

## The scripts

Every page loads these in this order. Each one keeps to its own job. What one script offers the others is on `window.Narragate`.

| File | Job |
| --- | --- |
| `songs.js` | The catalogue: each film with songs, and each song with its title, file, length and scene note |
| `view.js` | Helpers the others share: `data-if` (show or hide), `data-bind` (fill in text) and `data-act` (what a button does) |
| `player.js` | The sound. Plays one song at a time, remembers the place, and tells its listeners when something changes. Never touches the page |
| `pages.js` | Changes the page without stopping the music. Only while a song is playing, or while a form has something to keep: words left half written, or the answer to a request. If that fails, the link works the ordinary way |
| `controls.js` | The song buttons, the bar at the bottom and the position sliders |
| `scene.js` | A song, full screen |
| `forms.js` | The two forms |
| `start.js` | The menu, and the posters that travel between pages. Loaded last, because it starts everything |

`loudness.json` holds how loud each song is, twice a second. The light in the scene follows it and the slider is drawn from it.

A page that is swapped in by `pages.js` does not run its own scripts, so anything a page needs when it appears goes in an `onArrive` function. Work to do before a page goes, such as keeping a half-written form, goes in `onLeave`.

## Changing a song

1. Put the MP3 in `assets/audio/`, named `<film>-<nn>-<slug>.mp3`.
2. Add or edit its line in `assets/js/songs.js`. `len` is its length in seconds. A new song needs an `id` no other song has, such as `n3`.
3. Edit its row on `music.html` and on the film's page. For a new song, copy a row and change all of these: `data-track` (the `id` from step 2, which decides what the button plays), `data-title`, `aria-label`, the number, the title and the time.
4. Look for other places that name or count a film's songs, and correct them. They are on Home, *Investors*, *Music* and the film's own page.
5. Run `python3 tools/loudness.py`, which needs ffmpeg.
6. Run `python3 tools/stamp.py` with today's date.
7. Play the song locally before publishing. If no song plays, look for a slip in `songs.js`, such as a missing quote mark or comma.

To say what happens during a song, fill in its `note` in `songs.js`, put the same line in its row on the pages, and do steps 6 and 7. Use curly quotes (“ ” ’) inside a note. A song without a note shows its title alone.

Each song has its own link, made from its title: `music.html?song=voice-of-an-angel` opens *Voice of an Angel* full screen, waiting for Play. Changing a title changes the link.

## Viewing it locally

```sh
python3 tools/serve.py
```

Then open http://localhost:8000. Opening the files directly does not work, and Python's own `http.server` cannot jump within a song.

## Publishing on GitHub Pages

In the repository, open **Settings > Pages**, set **Source** to **Deploy from a branch**, and choose `main` and `/ (root)`. The `.nojekyll` file tells GitHub to serve the files exactly as they are.

The `CNAME` file sets the custom domain, narragate.com. Changing the domain under **Settings > Pages** rewrites it.

The stylesheet and script links end in `?v=` and a date. After changing anything in `assets/css` or `assets/js`, run `python3 tools/stamp.py 20270115` with today's date, so returning visitors get the new version straight away. Do not use find and replace for this: YouTube addresses contain `?v=` too.

`404.html` is served automatically for missing addresses. Its links start from the domain root, so it also works for missing addresses inside folders.

## Good to know

- **The forms depend on the Worker.** `forms.js` posts to `api.narragate.com`, a Cloudflare Worker that records each submission in KV and emails the notification. The code is in `worker/`; see `worker/README.md` for the deploy steps. If the Worker is down or not deployed, the forms show their failure state.
- **Turnstile is live** with the real widget for `narragate.com`, `www.narragate.com` and `narragate.github.io`. If the site ever moves to another hostname, add it to the widget or the forms will reject every submission.
- **The songs play on the site.** All sixteen are in `assets/audio/` as MP3 and wired to the player, which runs on through a film's tracks in order and stops after the last one. See "Changing a song".
- **The teaser and short films open YouTube** in a new tab.
- **The investor legal notice is a draft that counsel has not reviewed.** It is live on `investors.html` and is marked with an HTML comment in the source. It was written to be conventional and accurate for a pre-offering page, but securities wording is a lawyer's call. Replace it before relying on it.
- **The privacy notice describes the system as built** — what the two forms collect, the IP, country and user-agent recorded with a submission, Cloudflare and Resend as processors, and a two-year retention period. If the forms or the Worker change, `privacy.html` has to change with them.

## Previewing states you cannot reach by clicking

| Address | Shows |
| --- | --- |
| `investors.html?form=failure` | The message shown when a request fails to send |
| `investors.html?form=sent` | The confirmation, with step 1 checked off |
| `duet.html?teaser=ended` | What the teaser frame offers once the teaser ends |

Home opens through the arch in Narragate's mark when it is the first page of a visit, unless the visitor's device asks for less motion. To see it again, open a new private window.

Two addresses start the visitor's message for them, so the email shows what it is about: `contact.html?about=table-read` and `investors.html?about=duet`. The wording is in `ABOUT` in `forms.js`.

## Fonts

EB Garamond and Outfit are licensed under the SIL Open Font License 1.1. The license texts are in `assets/fonts/`.
