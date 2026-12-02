# YASH BUILD V11.0 — hosting, AI studio and developer repository explorer

An upgraded fork of the supplied original V3 hosting project. Original admin controls, editable branding/channels, user/site metadata and Redis key layout are retained. The useful paste-and-preview workflow from the supplied PHP file is reimplemented in JavaScript; the insecure PHP filesystem backend is not used. Original credit is configurable in the retained admin branding settings.

## Included
- Mobile-friendly dark/light workspace; project metrics, search, link sharing.
- ZIP/HTML upload, paste-code publication, starter template, sandboxed preview (desktop/tablet/mobile widths).
- Public GitHub ZIP import for repositories with already-built static files at the root (or a single enclosing directory).
- Project management: text editor, new text files, rename, delete, ZIP export, three V4 deployment revisions and rollback.
- Expiring staging hashes and atomic Redis Lua pointer switch with owner/quota/concurrency checks; old published version survives a failed staged write.
- ZIP size, path, file type, decompression and CRC checks. No execution of PHP, Python, Node.js or other server programs uploaded by users.
- Signed cookies, scrypt passwords, origin checks, password change and session-version revocation, rate limits, sandboxed hosted documents and no cached hosted responses.
- Original admin dashboard: user/site management, limits, settings, maintenance, branding, channels, recent logs; 25-row client-side pagination and abuse reports.
- Dependency-free Node 22 runtime, lockfile, automated syntax/unit tests, GitHub Actions and Vercel build checks.

## New in V4.1 (all V4.0 features retained)
- Clone your own project into a new name and quota slot; copies current files, not visits, notes or revision history.
- Redeploy the current snapshot; download any of the retained three revisions as a compressed ZIP.
- Owner pause/resume independent of the admin disable flag. Paused sites return HTTP 503; admin-disabled sites still return 403.
- Optional SPA fallback for missing extensionless routes. Does not run builds or remove the hosted-content sandbox.
- Dashboard-only project notes (administrators with database access can read them).
- Seven-day UTC page request chart; counts start on upgrade. Daily counters expire after 14 days and are scoped to the project's creation timestamp. These are not unique visitors; analytics consume additional Redis commands/storage.
- Project sorting, status filters, device-local per-user favorites, JSON inventory export, file search, editor text download/copy, and upload cancellation while bytes are transferring. Cancelling after receipt cannot undo a server-side commit; verify the project list before retrying.
- Admin filter distinguishes owner-paused sites from live and admin-disabled ones.
- Compressed exports use DEFLATE when smaller; the existing 4 MB response cap remains.
- New tests cover settings validation, ownership checks, revisions, analytics, SPA behavior, pause precedence, compressed ZIPs and existing regressions. Redis calls are mocked; no live cloud verification.

## Deploy from your phone (new project recommended)
1. Create a Redis database in Upstash. Copy REST URL and **read/write** REST token. Never share these values or place them in public code.
2. Extract this ZIP. Upload its **contents** (including `api`, `lib`, `public`, `scripts`, `tests`, `.github`, `package.json`, `package-lock.json`, `vercel.json`) to your own GitHub repository root. Do not upload the original insecure PHP file.
3. In Vercel, import the repo. Framework preset: Other; root: repo root; Node.js: 22.x. Build/output settings are in `vercel.json`. Do not overwrite them with framework defaults.
4. Set `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `ADMIN_PASSWORD` (use a strong unique 16+ character password), and optionally `SESSION_SECRET` (random, at least 32 bytes). Enable Production. Deploy. Never use example placeholders as actual secrets.
5. Open `/api/health`. It should return `ok:true`. Open `/`, create a test user, paste a small HTML site, update it, roll back, export, delete, and verify `/admin` controls. Test with a separate account that cannot edit the first user's site. Do not enable public signup until tests pass and abuse reporting is monitored.

### Existing data
Before upgrading, back up your existing database. V5 reads V4.0 and V3 `files:<name>` if no active version pointer exists; old files are retained, and revision history starts on the first V4 update. V3 cannot read V4 revisions, so rolling back application code alone will not restore recent content. Do not use a V3 and V4 writer on the same database simultaneously. Existing `cfg` branding overrides defaults. New session version fields are backward-compatible with existing users; configuring a new secret logs out older sessions. Use a new database/project for evaluation first.

## Limits and intentionally unimplemented features
- Static websites only. ZIP transport max 4 MB, individual file max 600 KB, expanded project max 8 MB, default 200 files and five sites/user (admin configurable); ZIP export max 4 MB. The ZIP reader handles common single-disk stored/deflated archives, not encrypted/ZIP64 archives; filenames use a restricted ASCII path set. Oversized files, even unsupported files, can cause rejection. Dotfiles are ignored. Three revisions consume extra Redis storage; abandoned stage hashes expire after one hour. Active-storage metrics exclude history and legacy data. Total global storage budget is not enforced; monitor usage and shut off new signups if necessary.
- GitHub import is manual, public repositories only, no build execution or automatic push webhooks. GitHub network import not verified in this environment.
- Hosted sites use `/s/name/`, not per-site domains. Same-origin sandbox is a partial isolation measure; for a public multi-tenant service, use a separate dedicated untrusted-content origin and tighten CSP, add abuse moderation, storage quotas, backups and an external security review. Sandboxed sites cannot access dashboard cookies/localStorage; fetch-based SPAs may not work. Root-relative HTML/CSS references are rewritten on delivery, but not arbitrary JS URLs.
- Admin table pagination is client-side over up to 1,000 records per type; larger-scale server-side pagination not implemented. Reports appear in the bounded recent log (not a durable moderation ticket queue). Counters are approximate page loads, not unique visitors.
- No custom DNS, R2, private/password-protected sites, automated cloud backups, build workers, autoscaling or guaranteed free/unlimited hosting. No malware scanning engine; file checks do not prove uploaded content is safe. Vercel/Upstash plan conditions and quotas apply. Verify current pricing/eligibility before public or commercial use.

## Tests
`npm ci` then `npm run build` and `npm test`. Test coverage includes archive round-trip, malformed/oversized archives, path safety, password/session behavior, cross-origin request rejection, Redis REST serialization using mocked fetch, and staged-write sequencing using mocked storage. No real Vercel deployment, Upstash Lua execution, GitHub network import, load test or security audit was performed here. Review and run live smoke tests before production.


## V5.0 additions and setup

All V4.1 files and workflows are retained or extended; the Redis schema for existing accounts, projects, active revisions and admin configuration is unchanged. Extra project settings are held in a separate generation-scoped Redis hash (`adv:<name>:<created>`). Existing sites default to public. No migration required, but test with a separate database first. Older app versions do not enforce V5 privacy or API-key controls; **do not roll back to an older version while private projects exist**. Remove access to old production and preview deployments sharing the same Redis database.

### Project control center

Open My Websites → Manage → V5 Project control center → Load / refresh. New controls include password-protected public URLs, expiring access grants, password rotation, read-only team insights, per-project developer keys, GitHub source and sync, manual R2 backup/restore, project status, AI prompt assistant, visual layout builder with reorderable sections, HTML metadata checklist, and PWA installation. Team viewers use Account security → Shared project insights; they can see metadata, traffic and deployment history only, never edit, deploy, or download private files. Team names are existing usernames, not full team workspaces. The page builder can preview, download and deploy generated HTML; it does not edit arbitrary existing layouts. The HTML checklist uses regex heuristics only.

### Password-protected sites

Set a unique password (12–100 characters). Every hosted file route checks an expiring project-scoped grant; the password hash and token digests never enter public project metadata. Access expires in eight hours; changes invalidate prior grants. Enter the password at `/s/project-name/`. Third-party-cookie blocking and sandbox isolation may affect subresources; verify in target browsers before relying on private hosting. Files already downloaded by visitors cannot be recalled. Dashboard preview may show a blocked frame for the unlock screen; use the live link. This is access control, not end-to-end encryption. Keep sensitive files out of hosted sites. Use a separately isolated public content origin where possible.

### Developer API and GitHub automation

Owner creates/rotates/revokes one token per scope. Keys are shown once and stored as SHA-256 digests. Keep keys in CI secrets and never in uploaded HTML. Each key is limited to its project and permission. Examples (replace the host and project):
- `GET https://YOUR_HOST/api/advanced?name=PROJECT&action=status` (status scope)
- `POST https://YOUR_HOST/api/advanced?name=PROJECT&action=auto-deploy` (deploy scope)
- `POST https://YOUR_HOST/api/advanced?name=PROJECT&action=cloud-backup` (backup scope)
Send `Authorization: Bearer YOUR_TOKEN`; POST sends JSON `{}`. Status is a storage/index check, not full end-to-end uptime monitoring. GitHub sync imports a public repository's configured ref without executing any user code. The same ZIP size/file/expanded limits apply. Root `index.html` is required. Source changes revoke the deploy token. Download the sample workflow in the dashboard (`public/github-sync.yml.txt`) and copy to `.github/workflows/yash-build-sync.yml` in the source repository. Change `branches: [main]` to your chosen branch; set repository variable `YASH_BUILD_DEPLOY_URL` to the full auto-deploy URL and secret `YASH_BUILD_DEPLOY_KEY` to the deploy token. Use reviewed, protected branches. GitHub Actions usage and availability limits apply.

### Optional private Cloudflare R2 backup

Create a private standard (non-jurisdictional) R2 bucket, do not enable public access. Create a bucket-scoped Object Read & Write S3 API credential and set `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` in Vercel. Redeploy. The owner can back up the active project as one ZIP and restore the latest ZIP as a new revision. Live website content stays in Upstash; R2 is backup-only. Set an R2 lifecycle rule for old/deleted project backups; deleting a project removes Redis settings but not its external object. Configure usage alerts and verify pricing before enabling R2; billing activation may be required. `integrations/backup-and-health.yml` is an opt-in GitHub Actions schedule example. Copy it to a controlled repository's `.github/workflows/`, set variables `YASH_BUILD_STATUS_URL` and `YASH_BUILD_BACKUP_URL`, and secrets `YASH_BUILD_STATUS_KEY` and `YASH_BUILD_BACKUP_KEY`. It checks state and backs up once per scheduled run; failures show in Actions. Schedule is best effort, not 24/7 monitoring. R2 signatures and API are locally tested with mocks/structural checks only. See https://developers.cloudflare.com/r2/api/s3/api/ and https://developers.cloudflare.com/r2/api/tokens/.

### Optional AI assistant

Set `CF_AI_ACCOUNT_ID`, `CF_AI_TOKEN` (Workers AI scoped), and `CF_AI_MODEL` (a supported @cf/vendor/model text generation model returning result.response) in Vercel. Do not share the token. Only explicitly entered prompts are sent, not project files automatically. Review model output before using it. AI responses are not automatically published. Request budget: five per user per hour and thirty across the platform per hour, in addition to general rate limits; charges and provider quotas may apply. AI is disabled unless all three variables are set. Do not enable it publicly before checking costs and provider safety settings. See https://developers.cloudflare.com/api/resources/ai/methods/run/.

### Optional public custom domain / isolated content origin

`integrations/content-worker.mjs` is a separate Cloudflare Worker proxy, not automatically deployed. Create a Worker using that file and attach an owned domain or subdomain in Cloudflare. Set `CONTENT_ORIGIN=https://YOUR_DASHBOARD.vercel.app` and `DOMAIN_MAP={"site.example.com":"project-name"}` as Worker variables. The operator must verify DNS ownership and configure TLS with Cloudflare; the app cannot issue or verify domains by itself. Proxy allows GET/HEAD only, does not forward cookies or credentials, never allows dashboard API routing, and refuses private sites. URL query parameters are not forwarded. Test root URLs, assets and SPA links. This offers an optional isolated origin for public sites; the legacy `/s/` URL still exists. Full self-service domain management and separate-origin enforcement are not implemented. Browser isolation CSP remains in place.

### PWA

The manifest, PNG icons and service worker enable supported browser install prompts; browsers decide eligibility. Use Account security → Install or the browser menu. The service worker never caches private data, API responses or hosted content, and only shows a generic offline landing page. No native APK.

### Remaining limits

No larger direct-to-storage upload, full R2 live storage migration, arbitrary backend execution, private repository build pipeline, multi-editor collaboration, continuous uptime monitoring, self-service DNS/TLS, or full visual editing of existing projects. This is still a static website hosting platform. Limits remain 4 MB request ZIP, 600 KB per file, 8 MB expanded, 3 revisions and configurable count quotas. Optional services may require billing and are not guaranteed free. Review abuse moderation, security, load testing, and real cloud integration before allowing public signups. The new optional workflows and Worker are templates, not deployed resources.

## V10.0 — Repository Explorer and browser toolkit

This release extends the actual V5.0 source archive. V6–V9 were proposed blueprints, not completed source releases; their full feature lists are not included. Existing hosting source is retained except for the navigation link, version label, package metadata and a separate marketplace CSP. Open **Repository Explorer** from the dashboard or visit `/marketplace`.

- 79 starter repository references across 15 categories, including curated collections. These are links, not vendored source code, and have not been individually audited or all verified live. Starter license fields intentionally say “Check upstream”.
- Discover public GitHub repositories using category, recognized license and language filters. A direct browser request to the official GitHub Search API requests 100 entries per page, up to 10 pages per query. GitHub's rate limits, availability, result count and incomplete-result flag apply. No API token is needed; do not put a GitHub token in public client code.
- Results are deduplicated by repository name, filtered locally, and displayed 24 at a time. The catalog supports up to 10,000 references in memory. Device storage quotas may prevent saving large catalogs; export JSON if needed. A test checks 5,500 synthetic references, not 5,500 real fetched repositories. No background crawl or central/global repository database is included. The 79 seed items are not guaranteed to have free hosted services or a particular open-source license.
- Favorites, filters, source and release links, local catalog JSON export and reset. Selected starter entries include external official demo links; external demos have not all been tested, may require an account, may have usage restrictions and may be unavailable. Arbitrary search-result URLs and repository scripts are not embedded or executed. The external site receives only normal navigation, not local tool inputs.
- 14 original text utilities run locally in the browser: JSON formatting/minification, UTF-8 Base64 encoding/decoding, URL encoding/decoding, slug generation, line deduplication/sorting, text counts, upper/lowercase, UUID v4 and HTML entity escaping. No repository code is copied into these utilities. They do not send input to a server. Do not put secrets in third-party demo sites. A secure HTTPS context is needed for UUID generation and clipboard support.
- A public repository is not necessarily open source. Search license metadata is not legal verification. Review exact upstream license, dependencies, notices, attribution and redistribution obligations before incorporating code. No automatic install, execution, server-side package manager or cloud sandbox is included. Running arbitrary code safely would require audited isolated compute and resource controls, not free unlimited Vercel functions.

Research references: https://docs.github.com/en/rest/search/search ; https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api ; https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository ; https://github.com/sindresorhus/awesome ; https://github.com/yurukusa/dev-toolkit ; https://github.com/mingrammer/devtoolkit ; https://github.com/CorentinTh/it-tools ; https://github.com/hoppscotch/hoppscotch .

Local validation: 48/48 automated tests (41 existing plus 7 new); 26 script syntax checks. Live GitHub search, official demos, Vercel and Upstash were not end-to-end verified here. No actual deployment or remote repository mutation was performed. Use the existing V5 deployment and security setup instructions; no new environment variable or mandatory paid service is introduced for this module.

## V11.0: Local AI and expanded repository explorer
- Open `/ai-studio` from the dashboard. Five allowlisted small ONNX models, eight prompt modes, CPU/WASM default, experimental WebGPU, download consent, bounded generation, stop/unload, copy and chat export. The pinned Transformers.js runtime is fetched from jsDelivr and model artifacts from Hugging Face. Model weights are not in the ZIP. A modern browser, network for initial downloads, sufficient RAM and disk are required. Local inference does not require an API key. Model cards document licenses and limitations. Small models may produce inaccurate results; do not enter secrets. No AI output is executed automatically.
- The previous optional project-scoped Cloudflare AI integration remains unchanged; it is not unlimited and may incur costs on paid provider plans. Configure only eligible models and applicable provider spending controls.
- 246 repository-name references, including AI and machine-learning libraries; 20 category searches, up to 10,000 references in the local catalog. Names are deduplicated case-insensitively, but upstream renames/aliases can refer to the same project. References are not installations or license/security audits. Some references are curated rather than live-verified; check upstream before use. Existing official demo links open external sites. The catalog does not execute arbitrary repositories.
- 30 original browser-side text/JSON/encoding/date/URL utilities; no cloud credentials required.
- Sources: https://huggingface.co/docs/transformers.js/en/index ; https://huggingface.co/docs/transformers.js/en/installation ; https://github.com/mlc-ai/web-llm ; https://developers.cloudflare.com/workers-ai/platform/pricing/ ; GitHub public search and selected upstream repository references.
- Validation: 56 Node tests and 29 JS syntax checks passed. Actual browser model downloads/inference, live GitHub requests, Vercel, Redis, R2 and optional cloud inference have not been tested in this environment. The V6–V9 feature lists are design proposals, not all implemented.

## YASH BUILD branding
New repository/project/package name: `yash-build`. Old R2 object prefixes and local browser preference keys are intentionally retained for compatibility. Existing saved default brand names are mapped to YASH BUILD on read; custom admin branding is preserved. For previously installed workflow templates, update the repository variables and secrets to the new `YASH_BUILD_` names when replacing those workflows.
