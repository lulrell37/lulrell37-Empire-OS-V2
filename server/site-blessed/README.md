# Blessed Visionary website

Built 2026-12-19 (job #487), updated the same day (job #493) for blessedvisionary.com. One modern page:
hero with Proverbs 29:18 (KJV), the moving line, the shop, collections, Our Story (S.C.R.I.B.E.'s
brand copy), the email list and a contact form, his email (tarellburrus@gmail.com) and Instagram
(@tarellb01). Served by `server/routes/blessedSite.js` at `/blessed/` and, once the domain points at this
server, at the root of blessedvisionary.com. Forms land in `site_leads` (`site: 'blessed'`), reach him from
A.R.A.'s bot, and the visitor gets a fixed "we got it" email from his Gmail. This file isn't served.

## The shop (`server/blessedShop.js`)
- Shirts are in `shirts.json` (titles exactly as he named them). Each is made of his Printify products:
  the listed `printify` ids (with the back print each carries) plus any product whose title holds the
  shirt's `match` words. Prices, sizes, colors and mockups come live from Printify (10-min cache).
- Every colorway shows its own photo (owner, 2026-12-20: "I need all the shirts on there"): each variant carries the
  Printify mockup tagged with its id (`shape`; a back-print colorway like the Basic Tee's pink / green head shows its
  back mockup; no tag = read from the mockup address, `fillVariantImages`), the card's photo follows the color picked,
  and a row of small pictures under the description shows every colorway at once.
- **Nothing for sale is typed into the page** (owner, 2026-12-22, job #520). Shirts, hoodies, phone cases and accessories each
  show only when Printify has one live (`kindOf`: title, then Printify's tags); no "coming soon" anywhere. A kind gets a row in
  the shop and, once there are two kinds, a tile with its own picture. A product titled "Blessed Visionary …" or "Mark 11:24 …"
  shows by itself; Noir Zodiac never does. The old "Mark 11:24 Mountain Case" section was a drawing with a typed price: that case
  isn't in Printify (only Etsy draft #4628223731, no photo). Make it there under that name and it appears.
- While card payment is closed each button says "Order this shirt" and writes the pick into the contact form, so sending it
  reaches him as an order request. It turns into "Buy now" by itself when checkout opens (below).
- Descriptions are read live from the Drive note "Blessed Visionary — Shirt Descriptions" (S.C.R.I.B.E.'s);
  the copy in `shirts.json` is used only when the note can't be read.
- SHOWN by default since job #494 (his order 2026-12-19: "take it from draft status and turn it into showing
  on the site"); `app_settings.blessed_shop` = `off` hides it. `[BLESSED_SHOP]` (J.A.R.V.I.S., A.R.A.) says
  what's on it and which colorways he named aren't in Printify yet; `[BLESSED_SHOP: off|on]` on his words.
  Only live (visible) Printify products show: a draft made by J.A.R.V.I.S.'s tools stays off until published (Printify
  itself marks every new product visible, so one made by hand on Printify's own site under a brand title shows right away). Read from shop 27648841 (his Etsy-connected
  one, where the shirts already are); no new shop, no new products. Doves Fly Black is the Printify product
  titled "Copy of Unisex Heavy Cotton Tee", listed by id. No "Also on Etsy" link unless
  `app_settings.blessed_etsy_links` = `on` (the old Etsy connection may be dead).
- Checkout (Stripe → one Printify order, held for his approval in Printify, never sent to production)
  opens only with a Stripe secret key (`STRIPE_SECRET_KEY` / `app_settings.stripe_secret_key`), a webhook
  secret (`STRIPE_WEBHOOK_SECRET` / `app_settings.stripe_webhook_secret`, endpoint
  `<server>/blessed/api/stripe-webhook`, event `checkout.session.completed`) and
  `app_settings.blessed_checkout` = `live`. Printify shop: `app_settings.blessed_printify_shop`, else one
  27648841 (where his shirts are), else one named Blessed Visionary, else his Etsy-connected one. Orders are recorded in `app_settings.blessed_orders`.

## The moving line (Purpose, Faith, Vision, Discipline)
One strip, two identical copies (`.band-copy`), moved together by exactly one copy (`translate3d(-50%)`, linear). Change a word in
BOTH copies. Never put a gap, padding or margin on `.band-strip`, and never animate the words themselves: that was the overlap and jump.

## His photos (drop in, no code change)
Save the picture in this folder under the slot's name, as a .jpg; until then the page looks as designed.
- `photo-hero.jpg`: behind the headline (wide, 1920 x 1080 or bigger)
- `photo-story.jpg`: Our Story, in place of the logo (square)
- `photo-look-1.jpg` to `photo-look-9.jpg`: the "Wear the vision" picture wall, in order; it shows once the first is in
- Logo: the same names as today (`logo.jpg`, `logo-square.jpg`, the favicons). Keep each file under about 500 KB.

## Placeholders still to swap
- The logo is his real one (2026-12-20): `logo.jpg` (header, footer), `logo-square.jpg` (Our Story), `favicon.ico` / `favicon-32.png` / `favicon-192.png` / `apple-touch-icon.png` (tab and home-screen icon), all made from the photo he sent. Still placeholders: the five colors at the top of `styles.css`.

Tests: `node server/scripts/test-blessed-site.js`, `node server/scripts/test-blessed-shop.js`, `node server/scripts/test-blessed-colorway-photos.js`,
`test-blessed-picks.js`, `test-blessed-sizes-taps.js`, `test-blessed-live-only.js`.

## Preview link (before it ships)
`node server/scripts/blessed-preview.js` (needs `PRINTIFY_TOKEN`, or `--products file.json`, or `--live file.json` = the live
server's own `/blessed/api/products` answer, e.g. `node scripts/empire-api.js GET /blessed/api/products > f.json` from a job; `--note` = S.C.R.I.B.E.'s
description note text) writes `docs/preview/blessed-visionary/`: these page files plus a snapshot of `api/products`
made with `blessedShop.js`'s own code, a "Preview" ribbon, forms that send nothing, and ONE self-contained page,
`docs/preview/blessed-visionary.html` (styles, script, pictures and the shirts inside; `--single` rebuilds just it).
Commit, push the branch, and open
`https://htmlpreview.github.io/?https://github.com/lulrell37/lulrell37-Empire-OS-V2/blob/<commit sha>/docs/preview/blessed-visionary.html`.
Not raw.githack: it puts an ad page ("One more step") in front of the site in a browser, and its shop file
redirected to another site.
A branch also opens on his own server at `/preview/blessed/<job number>/` (server/sitePreview.js). Prices in the snapshot are as of when it was made. `node server/scripts/test-blessed-preview.js`.
