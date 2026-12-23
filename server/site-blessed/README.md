# Blessed Visionary website

Built 2026-12-19 (job #487), updated the same day (job #493) for blessedvisionary.com. `index.html`:
hero with Proverbs 29:18 (KJV), the moving line, the shop, collections, Our Story (S.C.R.I.B.E.'s
brand copy), the email list, a contact form and Instagram (@blessedvisionary1, 2026-12-22: the handle he gave, not yet
confirmed by him). No email address of his is on any page (his order, 2026-12-22): people write through the contact form. (The "we got it"
mail below still goes out from his linked Gmail, so whoever fills in a form sees that address as the sender.) The
footer year is 2024, typed in, because he chose it. Served by `server/routes/blessedSite.js` at `/blessed/` and, once the domain points at this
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
- **A tap on a card opens that item's own page** (owner, 2026-12-22, job #521): `product?item=<id>` (`product.html` + `product.js`), with
  only the photos of the color and back print picked (never another color's; the size chart has its own button), every color / back print / size as buttons, the live price, how many, Add to cart, the brand's line and
  Printify's full description of the exact one picked. The color and size picked on the card come along in the link. The old "Order
  this shirt" button that jumped to the message box is gone. `routes/blessedSite.js` puts that shirt's name and photo in the link preview.
- The brand's line on each card is read live from the Drive note "Blessed Visionary — Shirt Descriptions" (S.C.R.I.B.E.'s);
  the copy in `shirts.json` is used only when the note can't be read.
- SHOWN by default since job #494 (his order 2026-12-19: "take it from draft status and turn it into showing
  on the site"); `app_settings.blessed_shop` = `off` hides it. `[BLESSED_SHOP]` (J.A.R.V.I.S., A.R.A.) says
  what's on it and which colorways he named aren't in Printify yet; `[BLESSED_SHOP: off|on]` on his words.
  Only live (visible) Printify products show: a draft made by J.A.R.V.I.S.'s tools stays off until published (Printify
  itself marks every new product visible, so one made by hand on Printify's own site under a brand title shows right away). Read from shop 27648841 (his Etsy-connected
  one, where the shirts already are); no new shop, no new products. Doves Fly Black is the Printify product
  titled "Copy of Unisex Heavy Cotton Tee", listed by id. So are the three Basic Tees he added on 2026-12-22 (black / gray head,
  white / green head, white / gray head), all titled "Copy of …": each was matched by looking at its print, never by its name. No "Also on Etsy" link unless
  `app_settings.blessed_etsy_links` = `on` (the old Etsy connection may be dead).

## Cart, checkout, and the order into Printify (job #521)
`shop.js` is on every page: the live list, and the cart (kept in the buyer's browser: which one and how many, never a price).
`checkout.html` takes name, email and US address, gets Printify's own shipping cost to that address (`api/quote`; the buyer pays exactly
that), then opens Stripe's payment page (`api/checkout`). No card field of ours anywhere.

**The one switch is a LIVE Stripe secret key**: `STRIPE_SECRET_KEY` in the server's secrets (safest: it never sits in a chat), or, in his own message only, `[BLESSED_SHOP: stripe | sk_live_… |
pk_live_… | whsec_…]` to J.A.R.V.I.S. / A.R.A. (checked with Stripe first; only the first is needed; saved as `app_settings.stripe_secret_key`,
`stripe_publishable_key`, `stripe_webhook_secret`). Until then, or with a test key, the payment step says "Checkout opening soon" and
nothing is charged, saved or ordered. The publishable key has a slot but Stripe's own page doesn't use it.

**Paid means Stripe says so when the server asks it** (`confirm`): live money, the exact total, our order number. The buyer coming back, the
webhook (`<server>/blessed/api/stripe-webhook`, `checkout.session.completed`, optional: it only makes it faster) and a look every 5 minutes
all lead to the same question. Then ONE order goes to Printify with the exact variants and the address, is sent to production, and its
number is written on the Stripe payment. It counts as being made only when Printify's own status says so (`follow`); a declined card on his
Printify account, a bad address or a cancel there is told to him, and a sale he refunds in Stripe before it is made is stopped. Printify refuses the same order number twice, so a retry never prints twice. What fails is
tried again by itself and he is told; a refused order (a bad address) is his to place or refund. Orders: `app_settings.blessed_orders`,
listed by `[BLESSED_SHOP]`; a checkout nobody paid is dropped with its address. US only; no sales tax is added.
Printify shop: `app_settings.blessed_printify_shop`, else 27648841 (where his shirts are).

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
`test-blessed-picks.js`, `test-blessed-sizes-taps.js`, `test-blessed-live-only.js`, `test-blessed-product-page.js`, `test-blessed-one-color.js`, `test-blessed-checkout.js`
(his rule: a payment or a Printify order is never faked, not even in a test, so the paid path first runs on a real order).
A change to a page's `.js` or `.css`: raise the `?v=` number in the three `.html` files, or a returning visitor keeps the old one for 10 minutes.

## Preview link (before it ships)
A pushed branch opens on his own server at `/preview/blessed/<job number>/` (`server/sitePreview.js`), always its newest commit, with the
live server's list of shirts. Nothing can be bought or sent there, and the shipping cost isn't worked out. A browser keeps nothing for
a preview page, so the cart rides along in the links there. While the live server is on older code its list has no size charts and no
Printify descriptions; both show once this code is live. It also can't know the three Basic Tees job #526 added to
`shirts.json`, so previews take those from `preview-adds.json` (`withAdds` in `shop.js`; ignored once this code is live, then it can be deleted). (The old one-file preview in `docs/preview/` and its builder are gone, job #521.)
