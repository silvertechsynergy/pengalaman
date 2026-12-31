# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Internal STS staff — proposal/tender, sales, and admin teams — looking up past company contracts and partner/distributor contacts on desktop or mobile browsers. Confirmed by project owner.

## Product Purpose

STS Database turns STS's published Google Sheets into a fast, live-searchable reference for company project experience (Pengalaman) and the partner/distributor network (Partner). Staff use it to find relevant past contracts, verify company ownership and contract metadata, and export filtered contract lists to Excel for proposals and tenders. Success means finding the right record in seconds and trusting that results reflect the current sheet.

## Positioning

A zero-backend, always-current view of the company's own Google Sheet records, built around Malaysian tender terminology and workflows (`TAJUK KONTRAK`, `KOD BIDANG`, `SYARIKAT` ownership, officer contacts, direct Excel export of filtered views). Editing the sheet updates the site without redeploying code.

## Operating Context

- Two hash-routed pages: Pengalaman (`#/pengalaman`, default) for contract experience and Partner (`#/partner`) for distributors; Partner data loads lazily on first visit.
- Data lives in Google Sheets maintained by staff and published as CSV; on repeat visits the last good CSV is shown immediately from browser storage while fresh data loads in the background (stale-while-revalidate), and the app falls back to a CORS proxy if needed. The status dot and footer indicate "Updating..." vs "Last synced", and header refresh forces a network reload of the current tab's dataset.
- Typical workflow: search by agency/title/kod bidang/officer/tag (supports multi-word AND, `or`, and `"exact phrase"`), combine multi-select tags with year and owner filters, then export the filtered set to `.xlsx` (`.csv` fallback).
- Ownership (`SYARIKAT`) tracks which group company holds a contract (e.g. `STS`, `SGS`, `TK`); blank owner cells surface as the **Unassigned** pseudo-filter so unassigned rows can be isolated during data entry (and still export as blank).

## Capabilities and Constraints

- Static site with no backend: `index.html`, `app.js`, precompiled `tailwind.css` (Tailwind v4 standalone CLI — must rebuild CSS if new Tailwind utility classes are introduced). Vanilla JS, inline SVG icons, PapaParse (CDN, SRI-pinned), SheetJS lazy-loaded on idle/first export.
- **Unlisted internal tool — confirmed constraint:** although hosted on a public static URL, the site is for known-link internal use. Crawler blocking (`robots.txt` disallow-all and `<meta name="robots" content="noindex, nofollow">`) must not be removed.
- Default project order is newest-first (reverse sheet row order, so the bottom-most sheet rows appear on top); this order also applies to filtered views and exports.
- Date and currency normalization at display time (`DD/Mon/YY`, `$` → `RM`); recently added contracts often have blank start/end dates in the sheet and must display cleanly without them.
- Accessibility: custom listbox dropdowns support keyboard navigation, type-ahead, Escape-to-close-menu (distinct from global Escape-to-clear-filters), and ARIA listbox semantics.

## Brand Commitments

- Product name: **STS Database** (header and page title), with logo asset `favicon.png`.
- Page names in navigation and copy: **Pengalaman** and **Partner**. Mixed Malay/English business terminology (contract titles, `Kod Bidang`, `Pegawai`) is domain-authentic and should be preserved rather than translated away.

## Evidence on Hand

- Real contract records (~322 rows, IDs `id_1`…`id_322`, years 2018–2026) and distributor records served live from the published Google Sheets CSV endpoints configured in `app.js`.
- Logo file: `favicon.png`.
- No marketing testimonials, case studies, or certifications exist in the repo — future work must not invent them.

## Product Principles

1. **The sheet is the source of truth.** Cached data is only an instant-paint bridge and must always be revalidated against Google Sheets in the background, with clear sync status and preserved user scroll/filters. When no data can be shown at all, fail loudly with a clear recovery action.
2. **Speed to lookup and export.** Search, tag, year, and owner filters stay instant and composable; exporting always matches what is on screen.
3. **Data honesty.** Show counts and blank/unassigned ownership faithfully; never hide unassigned records behind silent assumptions.
4. **Internal-first, unlisted posture.** Keep crawler blocking intact and avoid adding public-facing promotional claims to an internal reference tool.
