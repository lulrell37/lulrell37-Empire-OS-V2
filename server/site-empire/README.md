# The Empire — Tarell's website

Live at `<server>/empire/` (served by `server/routes/empireSite.js`). Rebuilt on 2026-11-23 from his
Canva website design "Welcome to The Empire" (`DAG_bBmR7rI`), 39 of its 53 pages (he left out Canva
pages 2, 5, 16, 20, 25, 29 and 46-53).

- **Since job #527 nothing is placed by hand any more** (last section of this file); the next lines describe how it began.
- **Pages** are plain HTML here (inside server/, because the self-updating boot downloads only server/), one file per page (`index.html` = Home). Edit them directly.
  On a computer every element sits where the Canva design put it (positions in %, text sized off the
  section width via container units); under 700px wide the same elements stack in one column
  (`style.css`). Layered pieces (the crown + TB logo) stay together as a group.
- **Media** (his photos and videos, ~37 MB) is NOT in the repo: it's in the GitHub release
  `empire-site-media`. `media.json` lists every file the pages use; the server fetches each once into
  `~/.empire-bin/site-media` and serves it. To add one: `gh release upload empire-site-media file.webp`,
  add it to `media.json`, reference it as `media/file.webp`.
- **Forms**: every "Contact me / Apply Here / RSVP / Reserve / Secure your seat" button opens one form
  (`app.js`) that POSTs to `/empire/api/form` → synced table `site_leads` + a message to him from A.R.A.'s bot.
  The footer's newsletter sign-up goes to its own list (see job #519 below).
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
- "Let's Do Business" is Empire HQ (`empire-hq`) since job #522; both old addresses redirect there.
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
r170 vendored in `vendor/` under its MIT licence, loaded only when the tour opens): one building per place, Empire HQ's tower in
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
`tour3d.js` places the 12 landmarks (each its own architecture: Art Deco tower, Gothic church, Greek-temple invest, corner
bank, triumphal arch…), the plaza, mall, square, park and greens, the waterfront park and piers, and runs the camera (a close-up
looks at a building's front from whichever side keeps Empire HQ's tower out of the way). Never add a stock shape: model it.

**2026-12-22, job #517: Marketplace is switched off for now** (his call). `marketplace.html` stays, unlinked and `noindex`: no
menu, footer, card, button or map place leads to it or names it, and `gen.py` skips it on a rebuild (`HIDDEN`). The test walks the
site from Home and fails if any link, label or map building brings it back. To switch it on again: take it out of `HIDDEN`, drop
the `noindex` line, add its link to the Shop group in `menu.html`, and change that test.

**Donate button (job #517):** the Charity page's button (`#donate-btn`) takes its address from ONE place, `donationUrl` in
`settings.js` (his GoFundMe, given 2026-12-22), and opens it in a new tab. If that is ever emptied, or isn't a full `https://`
address, the button reads "DONATION LINK PENDING — Mr. Burrus to provide" and can't be clicked. A Canva rebuild would drop the
button (like every other hand edit).

**Physical items (job #518, 2026-12-22):** right under the Donate button, `section.give` in `charity.html` asks for items shipped to
the address that was already on the page (typed there once, in `<address>`; one tap selects all of it). The old "Money
donations" and "Resurrection GoFundme" lines are gone; the GoFundMe is only behind the button.

**2026-12-22, job #519 (his notes on the preview, his words over everything above that differs):**
- **Header:** his TB crown logo on the left, three lines on the right that open **Home** and **Map**. Nothing else, on every page.
  The logo is `tb-logo.webp` / `tb-logo-small.webp`: his two crown pictures and "TB" / "Tarell Burrus" drawn in his own Canva
  fonts (Ahsing, Moontime) at the exact positions of the design. It is a picture on purpose: the fonts are Canva's, so no font file
  is on the site.
- **His Canva design is readable:** the `/view` address of the share link he gave on Nov 22 holds the whole design in
  `#__bootstrap_json__` (`page.Pm.E.draft.content`). Look, never edit: that link can change the design. **A text's link is in its
  style (`Q`)**, not on the element (`G`): `extract.py` reads only `G`, which is why the first rebuild lost ~90 links. They are
  back (`a.lk`), checked one by one. `#page-<id>` ids were mapped by the label that uses them.
- **Map:** opens at once. `tour-wide.webp` / `tour-tall.webp` are pictures of the live city's own first view and every label over
  them is a link (`--wx/--wy`, `--tx/--ty` = % of the height from the middle); `start()` in `tour3d.js` models the city behind in
  short steps and takes over unseen. If it can't run, the picture stays and works. One tap on a building or label = its page. A tap on a building of the
  picture works too: `tour-hit.js` says which building is where. Labels step apart by themselves (`spread` in `app.js`). Changed the
  city, the camera's first view or a place? Take the pictures (wide 2592x936 seen at 1/1.3, tall 600x1000 at 1/1.25: `look({ zoom })`),
  the label numbers and `tour-hit.js` again. `./#tour` opens
  it from any page; `empire-map.html` only forwards there. **Rotation kept "for now".**
- **Newsletter:** one sign-up, daily, in the footer ("News & updates") → `newsletter_subscribers` (`server/newsletter.js`), a real
  confirmation email from his Gmail with an unsubscribe link, and the page says "you're on the list" only when it was saved. On a
  preview link nothing is saved or sent, and it says so. **Nothing sends the daily issue yet**: his OK on the plan comes first.
- **Motivation Wall:** each tile is a button over its video: a tap plays it with sound and stops the others; stills are in `posters/`.
- **Blueprint:** "Use The Blueprint" is whole and is the link, all four times: the first two go to his live Stripe checkout ($197 a
  month), the last two to his "The Blueprint" Google Form (his design sent them to the pricing page he left out). One of his two
  Stripe links is switched off and isn't used.
- **Store and Remote Jobs** are flowing layouts (nothing can overlap); Remote Jobs holds the five openings on his Canva site now.
- `node server/scripts/test-empire-site.js`, `test-empire-newsletter.js`, and in a real Chrome `test-empire-site-browser.js`.

**2026-12-22, job #522 (his words on the #519 preview; over everything above that differs):**
- **Empire HQ** is the new name of Empire Tower / "Let's Do Business" (map label, list, sign on the building, page, address
  `empire-hq`). The building itself did not change. No video on it. It lists two services only: **Empire Digital** and
  **Miscellaneous**. Construction, Outdoor Maintenance, Website Development, Consulting and Resume Writing are off.
- **Empire Digital** (`empire-digital`) is his one business offer. It took the place of the Consulting page (its wording: job #525 below). **Miscellaneous** holds his business card word for word; the last line is bright yellow. Never reword it.
- **Off the site:** Consulting, Application Assistance (resume services and the application packages) and its Testimonials. Their
  addresses redirect to Empire Digital (`MOVED` in `routes/empireSite.js`); git history has the pages (before this job).
- These three pages are plain flowing layouts (`.biz` in `style.css`), so text can't overlap. The browser test measures every line,
  picture and button at 16 widths.

**2026-12-22, job #525 (his words on the #522 preview):**
- **Empire HQ:** each big block IS the button (`a.door`, the whole of it). No button inside a block, nothing red on that page's own part.
- **Empire Digital says the old words again**, word for word from the #519 Consulting page (`consulting.html` on branch
  `worker/519-empire-site-rebuild-header-map`), in #522's layout; its block on Empire HQ has the old Consulting card's words
  (`lets-do-business.html`, same branch). One change: "Empire Consulting" reads "Empire Digital" in the last paragraph. He turned the
  "We find the leaks" wording down: don't bring it back.
- **Miscellaneous:** "Bring me your idea" is the heading of a form right on the page (`#idea`, sent like every other form). His card is untouched.

**2026-12-22, job #527 (his words on the #525 preview; over everything above that differs):**
- **Nothing may overlap, on any page.** The percent-placed Canva layout (`section.cv`, `.el`) is gone from every page and from
  `style.css`: each page is flowing sections (`.two`, `.three`, `.books`, `.box`, `.topics`…). Never place text with left / top again:
  the test refuses it. The one exception is the gym picture's buttons. A rebuild with `scripts/canva-site/gen.py` would bring the old layout back: don't.
- **One look:** every `main > section` gets the same red glow (`--glow`, one place in `style.css`) and a white bar above it, no exceptions:
  what belongs together goes in one section. Text is white everywhere (some pages had black text left over from his light backgrounds).
- **Deals is off the site:** page, map building, menu, links, pictures. Its old address opens Home. An ordinary block stands on its lot.
- **The gym's pictures are his own originals** (`pics/`, from his live Canva site at tarellbempire.com, page `#page-1a`; the full 53-page PDF
  export is in his Drive, "Welcome to The Empire_20261122…pdf"). Each `.gymspot` holds the exact place he gave it: `--x` / `--y` are parts of the
  whole picture, `--cx --cy --cw --ch` say which part of it shows (a tighter cut on a phone, the buttons stay on their spots).
- **"Home" and "Gym" on the workout pages are headings** (train at home, train at the gym), as in his design. They used to be links to the home page and the gym page by mistake.
- **To see his original design:** the live Canva site is still at tarellbempire.com; `#page-<base36 number>` opens each page.
- `test-empire-site-browser.js` now checks every page at 16 widths: no overlap, nothing cut off, the glow, the bars, readable words, and a tap on every workout.
