# ScopeCheck Receipts

Mode: Operate. The visitor is reviewing a software delivery, not reading a marketing page.

## User and job

A client or delivery reviewer needs to compare a public GitHub release with agreed acceptance criteria, record the evidence reviewed, and determine whether a subsequent revision still matches that approval.

## Product truth

- A browser-owned workspace contains review state and historical receipts.
- Release evidence resolves to an exact Git commit. Automated checks cover published releases, exact release assets, or named GitHub Actions checks on that commit.
- Manual requirements need explicit reviewer confirmation.
- Approval records preserve their snapshots and server signature.
- A materially changed delivery needs review again. Another project's old receipt does not establish approval for the current project.
- The guided example uses fictional data and must remain labeled. Live GitHub checks must remain distinguishable.
- Reviewer labels are self-reported. The tool does not verify identity, certify software, sign a legal agreement, or authorize payment.

## Primary interaction

Inspect acceptance criteria, confirm manual checks, record approval, then inspect the difference when the commit or relevant scope/evidence changes. Changes and receipt history are navigable views, not decorative navigation.

## Delivery constraints

New application started 6 December 2026. Target: Netlify Unwrapped work tools. Netlify Database must power actual hosted persistence before the app is claimed to satisfy the event integration requirement. The local Postgres preview is not evidence of hosted deployment. No external spend is authorized.
