# Review desk

Mode: Operate. Used by a person reviewing a software handoff in a normally lit workspace. The delivery and requirements take precedence over branding and application chrome.

## Composition

Compact horizontal navigation links review, changes and history. The task heading is small; the delivery name anchors the review. At wide widths the evidence ledger occupies the main column and the approval receipt occupies a narrower right column. At 900px the content becomes one main column; below 640px the receipt follows the evidence. No horizontal overflow is acceptable.

## Type

Self-hosted DM Sans is the workhorse for navigation, labels, controls and evidence. Instrument Serif is reserved for the wordmark and the receipt heading, not buttons or factual data. Monospace identifies hashes only. Preserve readable copy and visible keyboard focus.

## Surfaces and states

Neutral paper and graphite form the base. Muted olive is reserved for the approval document, example context and successful review actions. Changed or failed evidence uses rust. Text labels always accompany semantic color. Controls have small consistent radii; navigation uses an underline, not pills. Avoid nested cards, decorative dashboards, oversized slogans and icon tiles.

## Interaction rules

Keep the exact commit, source links and acceptance criteria visible. Approval requires both current automated checks and explicit manual confirmations. Unavailable evidence must remain visible and cannot silently become a pass. Receipt history retains the earlier snapshot. The current delivery's empty comparison must not claim that an unrelated historical receipt approved it.

## Assets

Fonts are vendored from the Fontsource packages with their OFL licenses in `public/fonts`. Icons are a consistent set of authored, geometric line SVGs. There are no generated raster assets, remote font requests, decorative background grids, or autoplay motion.

## References applied

Impeccable's current Operate guidance and craft floor informed task hierarchy, state clarity, restraint, responsive structure and rendered review. Read-only upstream source: https://github.com/pbakaus/impeccable/tree/main/skill. The Impeccable launcher is not installed locally; its commands were not run.
