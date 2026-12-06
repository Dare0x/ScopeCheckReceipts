# ScopeCheck Receipts

Review a software delivery, record its exact scope and Git commit, and see what changed after approval. A later delivery never silently inherits an earlier approval.

New application started **6 December 2026** for Netlify Unwrapped's work-tools track. This is separate original application code from the earlier ScopeCheck release-review experiment. Hosted Netlify Database integration and final submission are pending verification.

## Run locally

Node.js 22 or later:

```sh
npm ci
npm test
npm start
```

Open `http://127.0.0.1:4195`. The local preview uses persistent Postgres via PGlite in ignored `.data/`. No external AI model or paid service is called.

## Try the complete interaction

1. Open **Delivery review**. The Orbit portal is explicitly fictional example data.
2. Confirm the manual requirement, enter a reviewer label and approve the delivery.
3. Click **Introduce a late change**. The example tag now refers to another commit and package.
4. Inspect **What changed**. Both original and current evidence are visible.
5. Open **Receipt history**. The earlier signed record is still present.
6. Review and approve the new revision. Both receipts are retained. Export either as JSON.

Use **Review a GitHub release** for a real public release. Checks can require a published release, exact asset filename, exact GitHub Actions check on the resolved commit, or manual review. The adapter resolves annotated tags. A missing, failing or unavailable automated check prevents approval. Changed criteria require another evidence check.

Anonymous GitHub API traffic shares a small rate allowance. The server supports an optional `GITHUB_TOKEN` environment variable to authenticate requests to GitHub. Do not paste tokens in the app, commit them, or expose them in browser code. For deployment, use the minimum public-read permissions needed and protect the hosted secret.

## Netlify deployment

- `netlify.toml` publishes `public/` and builds the API as a Netlify Function.
- `@netlify/database` is a production dependency. Netlify provisions the database and applies `netlify/database/migrations/001_workspaces.sql` during deployment.
- The hosted adapter uses `getDatabase().pool`; PGlite is isolated from the hosted function entry.
- The database stores each workspace's document, signing key, expiry and revision. Updates use optimistic concurrency checks.
- Verify the hosted workflow and reload persistence before claiming the required primitive is working. A local PGlite test is not proof of a live Netlify integration.
- No paid plan, paid inference, or auto recharge is required by this application. Stay within the free plan's limits.

## Access and integrity model

The demo creates a private, browser-owned workspace with a random 256-bit capability held in an HttpOnly, SameSite cookie, secure over HTTPS. The database stores its hash. API mutations enforce same-origin requests and an application header. Workspaces expire after seven days and receipt history is bounded. Hosted requests have an IP rate limit. This is a public-data evaluation app, not a production identity or approval system.

Receipt snapshots have SHA-256 fingerprints, server-held HMAC signatures and links to the preceding receipt signature. Stored records are checked before they are returned or changed. A fingerprint alone is not proof of authorship. Exported signatures cannot be independently verified without the originating server key. Reviewer labels are self-reported; receipts are not identity certificates, legal signatures, security audits or payment authorizations. A user with the workspace cookie can act as its reviewer. Do not use confidential scope text or private repositories in the demo.

## Validation

`npm test` covers late commit/package changes, scope additions/removals, unchanged evidence, manual confirmations, failed checks, signature tampering, annotated tags, commit-specific CI, workspace isolation, cross-origin writes and stale revision updates.

## Product research

GitHub and GitLab already support invalidating stale pull/merge-request approvals. Jira Service Management also has approval workflows. We do not claim to invent stale approval detection. This app focuses on the client delivery boundary: acceptance criteria, release evidence and a portable receipt together, without requiring the client to review a pull request.

- [GitHub protected branches](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches)
- [GitLab approval settings](https://docs.gitlab.com/user/project/merge_requests/approvals/settings/)
- [Jira Service Management approvals](https://support.atlassian.com/jira-service-management-cloud/docs/what-are-approvals/)
- [Netlify Unwrapped rules](https://www.netlify.com/unwrapped/rules/)
- [Netlify Database API](https://docs.netlify.com/build/data-and-storage/netlify-database/api/)

Built by Dare Ayodeji with AI-assisted development tools.
