# Cielo Supper Club — cieloarlington.com

The WordPress/Elementor site of Cielo Supper Club (Arlington, VA), rebuilt on Next.js with its
content in Sanity. Every page prints the same HTML WordPress printed, with the same stylesheets,
scripts, fonts and images at the same addresses, so it looks and behaves the same, and every
text, link, image, list item and menu item is editable in the CMS.

## How it works

| Part | Where |
| --- | --- |
| Every public URL (pages, archives, 404, feed, sitemap) | `app/[[...path]]/route.ts` renders a document through `lib/site/render.ts` |
| Site search (`/?s=words`) | `proxy.ts` → `app/search-results/` |
| Content | Sanity (`sanity/`), editor at `/cms`. Built-in copy: `content/seed.json` (served until the CMS is connected, and whenever it cannot be reached) |
| Page skeletons (`<head>`, scripts) | `lib/generated/shells.json` |
| Theme, plugin and WordPress files, uploads | `public/wp-content`, `public/wp-includes` (original paths); inline styles as files in `public/assets/css` |
| Contact form | `app/wp-admin/admin-ajax.php/route.ts`, `lib/lead.ts`, `lib/form-guard.ts` |
| Redirects | `content/redirects.json` → `redirects.ts` (next.config) and `proxy.ts` (shortlinks); slug guessing in `lib/site/guess.ts` |
| SEO fields outside the CMS | `seo/overrides.json`, read by `lib/seo-overrides.ts`: a page's title, description, canonical, structured data and missing alt text, by page address (the `/new/` pages too). It wins over the CMS and the built-in copy. TTR OS writes it by pull request. To go back to the page's own fields, take its entry out |

A page is a tree of typed blocks (container, heading, text, button, image, gallery, icon list,
form…). Each block keeps its original markup as a template with slots (`[[@text:title]]`,
`[[@attr:link]]`, `[[@img:image]]`, `[[@items:items]]`, `[[@nav:dropdown]]` …); the renderer fills the
slots from the block's fields. Header and the two footers are their own documents; menu items are
editable and their "current page" classes are computed for each page. The response header
`X-Content-Source` says where a page came from: `cms` or `built-in`.

## Setup

```bash
npm install
cp .env.example .env.local   # fill in what you have
npm run dev                  # http://localhost:3000, editor at /cms
```

### Environment variables

| Variable | For |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | The site's address (canonical URLs, sitemap, social images). Default `https://cieloarlington.com` |
| `TTR_SITE_KEY`, `TTR_FORM_SECRET` | Hands every contact form lead to TTR OS (both are needed; see Contact form) |
| `GHL_WEBHOOK_URL` | Optional: GoHighLevel inbound webhook for contact form leads |
| `POSTMARK_SERVER_TOKEN`, `LEAD_EMAIL_TO`, `LEAD_EMAIL_FROM` | Lead email through Postmark (`LEAD_EMAIL_FROM` must be a verified sender; optional `POSTMARK_MESSAGE_STREAM`, default `outbound`) |
| `RESEND_API_KEY`, `LEAD_EMAIL_TO`, `LEAD_EMAIL_FROM` | Lead email through Resend instead |
| `FORM_TOKEN_SECRET` | Any long random string: signs the form's anti-spam token |
| `SANITY_REVALIDATE_SECRET` | Secret of the Sanity publish webhook (`/api/revalidate`) |
| `PREVIEW_SECRET` | Signs TTR OS's draft preview links (`/api/preview?path=…&exp=…&sig=…`, HMAC-SHA256 of path, newline, exp). Without it (or the read token) the preview answers 404 |
| `SANITY_READ_TOKEN` | A Sanity Viewer token: drafts are read with it, only in draft mode (which only a signed preview link turns on) |
| `SANITY_WRITE_TOKEN` | Only on your machine, for `npm run seed` / `npm run sanity-cors` |
| `NEXT_PUBLIC_CIELO_SANITY_DATASET` | Optional other dataset (default `production`) |
| `SITE_CONTENT=local` | Optional: show the built-in copy instead of the CMS |

Never commit a webhook URL, key or token. The Sanity project ID is pinned in `sanity/env.ts`;
`NEXT_PUBLIC_SANITY_PROJECT_ID` is deliberately never read (the hosting account sets it for another site).

### Connecting Sanity (done: project `wjmhffht`, dataset `production`)

1. The project ID is pinned in `sanity/env.ts`.
2. `SANITY_WRITE_TOKEN=… npm run seed` — loads `content/seed.json` (header and footers first, then pages, then settings). `-- --force` overwrites the CMS with the built-in copy; `-- --dry-run` validates only.
3. `SANITY_WRITE_TOKEN=… npm run sanity-cors -- https://<project>.vercel.app` — allows `http://localhost:3000`, `https://cieloarlington.com`, `https://www.cieloarlington.com` and the Vercel address to open the editor (needs an admin token; otherwise add them in sanity.io/manage > API > CORS origins, with credentials).
4. In sanity.io/manage > API > Webhooks: `POST https://cieloarlington.com/api/revalidate`, secret = `SANITY_REVALIDATE_SECRET`, so a publish shows at once (otherwise within 5 minutes).
5. Check: `curl -sI https://<site>/ | grep -i x-content-source` → `cms`, then `npm run verify -- migration/crawl --fixed --server=https://<site>`.

### New pages from TTR OS

TTR OS builds a new page from `content/new-page-template.json`: the live `/about-us/` page's shell, frame, banner (the H1 band) and body
container, its H1 widget and its body text widget, in the current design. `lib/site/new-page.ts` gives such a page's H2 and H3 headings
About's section heading style (the H1 widget would print them at banner size). No other page changes (`tests/new-page.test.ts`).
A draft opens on TTR OS's signed preview link (`/api/preview`, `/api/preview/exit`).

Images are not uploaded to Sanity: they stay in `public/wp-content/uploads/…` at their original
addresses. An editor changes an image by pasting another path/URL or with the image field's upload.

## Editing in /cms

- **Pages**: each section and widget of the page, in order. Text, headings, button labels and links, images (with alt text), gallery pictures, list items.
- **Header & menu**, **Footer (home page)**, **Footer (all other pages)**: logo, menu items (label, link, sub-items), phone, address, social links, quick links, copyright (`{year}` prints the current year).
- **Site settings**: forms (success message or thank-you page, CRM tag), business schema (the restaurant's details for search engines: add opening hours and price range there).
- **SEO** on every page: title, description, social image, robots.

## Contact form

The Fluent Forms form on `/contact-us/` still posts to `/wp-admin/admin-ajax.php`. One thing differs from WordPress: the phone
number stays as the guest types it. The plugin's pattern, (000) 000-0000, garbled +1 numbers and cut foreign ones and extensions
(`lib/site/form-guard-html.ts` takes it out).
The route answers in Fluent Forms' own format (success message / field errors with status 423), so
the plugin's script behaves as before. A lead is delivered with labelled fields — Full Name, Email,
Phone Number, Message — plus the page and the form name, by email (`POSTMARK_SERVER_TOKEN` or
`RESEND_API_KEY`, with `LEAD_EMAIL_TO`), to TTR OS and, if `GHL_WEBHOOK_URL` is set, to GoHighLevel. All are sent at the same time,
so none waits for another. If no destination is configured, or every one fails, the visitor is told to call (571) 728-2444.

**TTR OS** (`lib/ttr-os.ts`) needs two values from Cielo's Integrations page there: the site key (`TTR_SITE_KEY`) and
the form secret (`TTR_FORM_SECRET`, server only). Make them in TTR OS first, then add them to the host for Production and
Preview, then redeploy. The message is signed with the secret, and only TTR OS's own "kept" counts. If TTR OS refuses it or is
down, the email still goes out, and the log has a `[lead] delivery failed` line with the reason: look for that lead in
TTR OS, and enter it by hand from the email if it isn't there. With a wrong secret every lead is refused (`401 (refused, signature)`).

Spam protection (`lib/form-guard.ts`): a hidden field people never fill, a signed token fetched as
the page loads (too fast = bot), content checks and 10 submissions per address per hour, 30 per day (guests in
one office, hotel or phone network share an address). No message disappears without a trace:

- **Clearly spam or a bot** (sales pitches, link markup, no token …): not delivered. The sender sees "your message was not sent" with the phone number, in case it was a guest.
- **Might be spam** (a web link, a word such as "casino", an odd phone number, a page that slept for over 3 hours): delivered as usual, with "[Possible spam]" in the email's subject and the tag `possible-spam` in the CRM.

Both are logged as a `[form-guard]` line with the reason, without personal details.

A press on Send before the form is ready (the plugin's script is late, or the token is under 3 seconds old) is kept and sent
once as soon as it is; a line under the button says so, with the phone number after 15 seconds. Without JavaScript the
phone number takes the button's place. A form post to a page itself gets a redirect to that page (`proxy.ts`).

If the connection drops or the site crashes, the sender reads that the message may not have been sent, with the
phone number (`lib/site/form-guard-html.ts`). If TTR OS or the CRM took the message but nobody was emailed (Postmark
failed, or no recipients are set), they read that it is there but may be seen late, so they needn't send it again. TTR OS alone counts only if it has the whole message among
the leads: if it cut it at 2,000 characters or took it for a sales pitch, the sender is told that it was not sent.

Recipients and the sender are in Site settings > Forms ("Send submissions to", "Sender"); `LEAD_EMAIL_TO` /
`LEAD_EMAIL_FROM`, when set, win. Only the Postmark token and the two TTR OS values have to be in the host's environment. The sender
must be verified with Postmark.

Checking delivery on a deployed site without emailing the restaurant: submit the form from a
`@ttrdigitalmarketing.com` address (or a domain in `LEAD_TEST_DOMAINS`) with a message starting `[TEST]`.
It is emailed to that address only, filed in TTR OS as a test, and skips the CRM. The form then says what happened at each
destination, and to how many addresses a guest's message would go. It passes only if a guest's message would
be emailed and reach TTR OS (GoHighLevel is not part of the test). It cannot show that the restaurant's own inboxes let the email in: for that, send one ordinary message.

Test (never against the real destination):

```bash
SITE_CONTENT=local GHL_WEBHOOK_URL=http://127.0.0.1:4010/lead POSTMARK_SERVER_TOKEN=fake \
  POSTMARK_API_URL=http://127.0.0.1:4010/email LEAD_EMAIL_TO=staff@example.com \
  TTR_OS_URL=http://127.0.0.1:4010 TTR_SITE_KEY=local-key TTR_FORM_SECRET=local-form-secret \
  FORM_TOKEN_SECRET=local-test-secret npm run start
```

```bash
NODE_PATH=$(npm root -g) npm run form-test
```

The success message WordPress showed could not be read without sending a real lead; Fluent Forms'
default ("Thank you for your message. We will get in touch with you shortly") is used and is editable
in Site settings > Forms.

## Redirects

`npm run redirects` builds `content/redirects.json` from the live site's recorded answers
(`scripts/probe-redirects.mjs` → `migration/crawl/probe.json`, 1,772 old and alternative URLs):

- 242 path rules (`/home-2/` → `/`, `/index.php`, `/rss/`, `/page/1/`, attachment pages → their file), 301 in `next.config.ts`;
- 279 shortlinks (`/?p=123`, `/?page_id=`, `/?attachment_id=`, `/?cat=`, `/?elementor_library=`), 301 in `proxy.ts`; an ID WordPress never published answers 404, as before;
- slug guessing like WordPress: an unknown URL whose last part is (the start of) a page's slug goes to that page (`/anything/contact/` → `/contact-us/`);
- WordPress' duplicate addresses of a page (`/EVENTS/`, `/events/page/2/`, `/events/embed/`, `/search/words/`) answered 200 on the old site; here they redirect permanently to the page. Feeds stay valid, empty RSS.

`npm run redirect-test` (against `npm run start`) checks every probed URL against the live answer.
The Redirection plugin is installed on the WordPress site; its list cannot be read from outside.
If it holds rules for addresses not probed here, export them (Tools > Redirection > Export) and add them to `content/redirects.json`.

## Migration scripts

```bash
npm run crawl -- migration/crawl        # crawl + mirror the live site (curl and Chrome via Playwright)
npm run extract -- migration/crawl      # crawl → content/seed.json, shells, form fields (the ditto copy)
npm run verify -- migration/crawl       # every crawled URL: identical canonical HTML, head included
npm run favicons && npm run fixes       # launch fixes (below)
npm run verify -- migration/crawl --fixed
npm run build && npm run start
npm run audit                           # or: npm run audit -- https://<deployment>
npm run shots -- <out-dir>              # screenshots live vs clone, 1440px and 390px, pixel difference
```

`npm run verify` without `--fixed` passes only on a fresh `npm run extract` (before `npm run fixes`),
because the fixes change the `<head>` on purpose.

## Launch fixes (`scripts/fixes.ts`, idempotent)

- One H1 per page: the hero heading of About Us, Contact Us and Gallery was an H2 (same look as H1).
- "about us" → "About Us" (page title, browser tab, menu label; menus print capitals anyway).
- The five pages are indexable (WordPress was set to discourage search engines); archives, search and 404 stay `noindex`. Any host other than cieloarlington.com answers `X-Robots-Tag: noindex` (`proxy.ts`), so previews are never indexed.
- Meta description, canonical, Open Graph/Twitter tags and a 1200×630 social image (`public/og/`) per page.
- Structured data per page: WebPage, WebSite (no search action) and Restaurant — name, phone, address, geo, cuisine (American, Spanish), menus (the PDFs of the site menu), reservations (OpenTable), logo, Instagram. Opening hours and price range are not on the website: add them in Site settings > Business schema.
- Alt text on every photo; "Cielo Supper Club" on the logo; decorative graphics keep `alt=""`.
- Footer copyright year is automatic.
- Favicon set at the root (`favicon.ico`, 32/192/512 PNG, `apple-touch-icon.png`, `site.webmanifest`), drawn from the vector logo on the old icon's background.
- Checked and nothing to change: no section is hidden on every breakpoint, nothing is shown twice between 768 and 1024px, header and footer links are at their final addresses, `<html lang>` and `<meta charset>` (first) are on every page.

## What was verified

| Check | Result |
| --- | --- |
| Canonical HTML, head included, before fixes (`npm run verify`) | 12/12 identical (5 pages, 4 archives, 404, 2 searches) — also against the production build |
| Screenshots live vs clone, 1440px and 390px, before fixes | 20/20 identical (0 different pixels) |
| Same, after fixes | 20/20 identical |
| `npm run verify -- --fixed` after fixes | 12/12 |
| Redirects on the production build | 1,772/1,772 URLs answer like the live site; all 521 rules tested |
| Contact form in a browser, 1440px and 390px, local webhook catcher | all checks pass (validation, success, one lead with labelled fields, bots stopped, failure message) |
| Unit tests (`npm test`) | all pass |
| Audit on the local production build | 0 problems |

Sanity is seeded (15 documents) and the site reads from it (`X-Content-Source: cms`); the same checks pass on https://cielo-arlington.vercel.app.

## Menus (PDF)

The menu links point at PDF files in `public/wp-content/uploads/...`. To update a menu, replace the file under the same name so existing links (search results, QR codes) keep working. December 2026: Food (dinner), Cocktail and Dessert were replaced; the print spreads the restaurant sent were split into single pages in reading order. Brunch and Happy Hour are still the August files.

## Gallery photos added (December 2026)

`node --experimental-strip-types scripts/gallery-add.mjs` added two rows (16 photos: venue, food, cocktails, brunch) to the Gallery page from the restaurant's shared photo folder. The images are in `public/wp-content/uploads/2026/12/`; the script is repeatable and also updates the CMS when `SANITY_WRITE_TOKEN` is set. Because of this the Gallery page no longer matches the old WordPress page, so `npm run verify` reports that page as different.

## Redesign preview (/new)

A new design of the whole site lives under `/new/` beside the current pages, which are untouched: `/new/` (home), `/new/menu/`, `/new/about-us/`, `/new/events/`, `/new/gallery/`, `/new/contact-us/`. It is marked `noindex` and nothing on the current site links to it.

- Code: `app/new/` (React pages, `new.css`, components in `_components/`).
- Content is editable in the CMS under **New design (/new)**: one document per page plus a shared one (business details, menus, cocktail chapters, event types, questions, closing band, footer). Every word, link, photo, film and menu PDF has a field; photos, films and PDFs are replaced by upload. An edit shows within 5 minutes of publishing.
- `app/new/_content.ts` is the built-in copy of the same content. It shows wherever a CMS field is empty, so clearing a field brings the built-in words back, and the CMS forms are built from it (`sanity/schemaTypes/newDesign.ts`). `npm run new-seed` adds missing documents to the CMS; `--force` overwrites the CMS with the built-in copy.
- Copy: the restaurant's own wording from the current site and the December 2026 menus. Prices are left to the menu PDFs.
- Photos and films: built from the restaurant's shared Drive folder by `node scripts/new-assets.mjs <folder of originals>` into `public/new/img/` (each photo is used on one page only; sizes are recorded in `app/new/_images.json`). Used: the venue, brunch and menu shoots, the venue and bar photos from Highlights, one photo of each dish and table from the Thanksgiving shoot, and nine short muted films in `public/new/video/`. Left out on purpose: posed guest portraits, near-duplicate angles of the same dish, and clips that carry another outlet's logo or captions.
- Contact form: posts to the same handler as the current form (`/wp-admin/admin-ajax.php`), so spam protection and delivery are shared.
- Interactions: stacking cards (each card pins near the top and the next slides over it: dishes on the home page, the five menus, the event types, the cocktail chapters, the About beliefs), a scroll story with a picture that stays in place, a films strip, a photo wall with filters and a full-screen viewer, and on phones a Call / Reserve bar that hides while a form is on screen. All respect "reduce motion".
