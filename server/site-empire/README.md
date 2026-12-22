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

**2026-12-19 updates (job #489):** contact email `tarellburrus@gmail.com` and Instagram in every page's footer (X is shown but
not linked: no handle on file yet, link it in the footer's `.x` span); no phone number or phone field anywhere; Charity,
Church and Invest are in the top nav; Marketplace is out of the navigation (the page stays); the Church page's Bible study
links a Telegram group (`#bible-study-link` in `church.html`, a labelled placeholder: change the href); Home has "Tour the
Empire" (`#tourdlg`, also opens at `index.html#tour`). Every form sends the visitor a
fixed "we got it" email from his linked Gmail (`sendConfirmation` in `routes/empireSite.js`: nothing the visitor typed goes in
it, one per address a day, `EMPIRE_CONFIRM_PER_DAY` 150 in all; a failure logs `empire site failed: confirmation email: …`).
The home page's Typeform newsletter embed is Typeform's own form and sends no confirmation from here.

**2026-12-19, job #490:** the Church page's QR code is gone (he never supplied one; the Telegram link stays, still a
placeholder) and the Empire OS section is gone from the site. "Tour the Empire" is now a real 3D city (`tour3d.js`, Three.js
r170 vendored in `vendor/` under its MIT licence, loaded only when the tour opens): one building per place, the Empire Tower in
the middle, low gold sun with soft shadows, lit windows, labels that are real links. Drag to turn, pinch or scroll to zoom, tap
a building to fly to it, tap again or "Go inside" to open the page; `index.html#tour=church` opens on a building. To add a
place: an entry in `PLACES` and a `case` in `build()` in `tour3d.js`, plus its chip in the list under the map in
`index.html` (the test checks they match). No WebGL (or the script fails) = that list is the whole tour.

**2026-12-19, job #491:** the tour was rebuilt from scratch as a real city, because he rejected the first one ("no cylinders,
no boxes, no circles"). **No stock Three.js shapes anywhere**: every piece is modelled from a footprint or a profile
(`ExtrudeGeometry`, `ShapeGeometry`, `LatheGeometry`, custom lofts); the test fails on any `THREE.BoxGeometry`,
`CylinderGeometry`, `CircleGeometry`, `RingGeometry`, `SphereGeometry`… in the three files, and `__tour.audit()` in the browser
lists every geometry type in the scene (`banned` must be empty). `tourkit.js` is the modelling kit (footprints, extrusions,
cornices, hip and gable roofs, arches, columns, lathe-turned pieces, tree crowns, painted facade textures in metres, merging by
material). `tourcity.js` is the city (street grid, kerbs, markings, crosswalks, cars, lamps, trees, the coastline with its
seawall, and `building()` / `fillBlock()` for the ordinary blocks: shopfronts, setbacks, rowhouses, mansards, rooftop plant).
`tour3d.js` places the 13 landmarks (each its own architecture: Art Deco tower, Gothic church, Greek-temple invest, corner
bank, triumphal arch…), the plaza, mall, square, park and greens, the waterfront park and piers, and runs the camera (a close-up
looks at a building's front from whichever side keeps the Empire Tower out of the way). Never add a stock shape: model it.

**2026-12-22, job #517: Marketplace is switched off for now** (his call). `marketplace.html` stays, unlinked and `noindex`: no
menu, footer, card, button or map place leads to it or names it, and `gen.py` skips it on a rebuild (`HIDDEN`). The test walks the
site from Home and fails if any link, label or map building brings it back. To switch it on again: take it out of `HIDDEN`, drop
the `noindex` line, add its link to the Shop group in `menu.html`, and change that test. "Deals" (a market hall on the 3D map) is a
different page and stays.

**Donate button (job #517):** the Charity page's button (`#donate-btn`) takes its address from ONE place, `donationUrl` in
`settings.js` (his GoFundMe, given 2026-12-22), and opens it in a new tab. If that is ever emptied, or isn't a full `https://`
address, the button reads "DONATION LINK PENDING — Mr. Burrus to provide" and can't be clicked. A Canva rebuild would drop the
button (like every other hand edit).

**Physical items (job #518, 2026-12-22):** right under the Donate button, `section.give` in `charity.html` asks for items shipped to
the address that was already on the page (typed there once, in `<address>`; one tap selects all of it). The old "Money
donations" and "Resurrection GoFundme" lines are gone; the GoFundMe is only behind the button.
