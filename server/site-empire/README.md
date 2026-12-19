# The Empire — Tarell's website

Live at `<server>/empire/` (served by `server/routes/empireSite.js`). Rebuilt on 2026-11-23 from his
Canva website design "Welcome to The Empire" (`DAG_bBmR7rI`), 39 of its 53 pages (he left out Canva
pages 2, 5, 16, 20, 25, 29 and 46-53).

- **Pages** are plain HTML here (inside server/, because the self-updating boot downloads only server/), one file per page (`index.html` = Home). Edit them directly.
  On a computer every element sits where the Canva design put it (positions in %, text sized off the
  section width via container units); under 700px wide the same elements stack in one column
  (`style.css`). Layered pieces (the crown + TB logo) stay together as a group.
- **Media** (his photos and videos, ~37 MB) is NOT in the repo: it's in the GitHub release
  `empire-site-media`. `media.json` lists every file the pages use; the server fetches each once into
  `~/.empire-bin/site-media` and serves it. To add one: `gh release upload empire-site-media file.webp`,
  add it to `media.json`, reference it as `media/file.webp`.
- **Forms**: every "Contact me / Apply Here / RSVP / Reserve / Secure your seat" button opens one form
  (`app.js`); it and the footer newsletter POST to `/empire/api/form` → synced table `site_leads` +
  a message to him from A.R.A.'s bot. The Financial Literacy page keeps its Typeform embed.
- **Not carried over**: Canva Pro stock pictures (they only download watermarked) — the dark texture
  `media/texture.svg` stands in for the black backgrounds; the Empire Map's stock city picture is
  replaced by a grid of links; Canva-only fonts use the closest Google Fonts (`FONT` in the generator).
- **Regenerating from Canva** (only if he redesigns it there): `scripts/canva-site/` — `extract.py`
  reads the design JSON from the Canva view page's `window['bootstrap']`, `gen.py` writes the pages.
  Hand edits made here would be overwritten, so prefer editing the HTML.

- **Share tags and icons** (worker #486, 2026-12-19): every page has its own `<meta name="description">`
  (kept in `pages.json` too) plus og:title / og:description / og:url / og:image. og:url and og:image hold
  `__SITE__`, which `empireSite.js` fills in with the site's own address when it serves the page
  (`EMPIRE_SITE_URL` overrides). `og.jpg` is the share picture; `favicon.ico`, `icon-192.png` and
  `apple-touch-icon.png` are the site icon. These few small files live here, not in the release.
- **Charity heading**: the "t" in Resurrection is `cross-t.svg`, his cross-carrying figure traced to a
  white shape, sized off the font (`img.cross-t` in `style.css`).
- "Let's Do Business" is `lets-do-business`; the old `let-s-do-business` address redirects there.
- A new page with `--fs2` lines or a video tile running off its section gets cut off at the section edge:
  keep `top + height` of every tile within 100%.

`node server/scripts/test-empire-site.js` checks links, media, the form, the share tags and these fixes.
