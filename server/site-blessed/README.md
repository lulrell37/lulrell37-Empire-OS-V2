# Blessed Visionary website

Built 2026-12-19 (job #487) for blessedvisionary.com. One modern page: hero with Proverbs 29:18 (KJV),
collections (Tees, Hoodies, Phone Cases, Accessories, all "Coming soon"), Our Story, a first-drop email
list and a contact form. Served by `server/routes/blessedSite.js` at `/blessed/` and, once the domain
points at this server, at the root of blessedvisionary.com. Forms land in `site_leads` (`site: 'blessed'`)
and reach Mr. Burrus from A.R.A.'s bot. This file isn't served (the route only serves page files).

## Placeholders to swap when he sends the brand kit
- `logo.svg`: the logo (also the browser-tab icon). Replace the file, keep the name, or update the `<img>`s.
- `styles.css` top: the five brand colors (`--ink`, `--ink2`, `--cream`, `--muted`, `--gold`).
- The four `.ph` boxes in `index.html` (`data-placeholder="product photo"`): product photos.
- The "Our Story" text and the pillars are a first draft from what we know of the brand.
- Shop: no products or checkout yet. Plan on record: its own store with Printify fulfilling.

Test: `node server/scripts/test-blessed-site.js`.
