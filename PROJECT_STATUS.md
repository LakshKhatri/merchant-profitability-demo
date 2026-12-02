# Project status

Updated: 2026-12-03 (Asia/Calcutta)

## Public deployment - local preparation complete; hosting blocked

**Actually live: no public dashboard or hosted demo database exists. No public HTTPS URL has been verified.** No resources, paid plans, or charges were created. This is deployment preparation, not a completed deployment. Milestone 6 remains complete; academic submission materials were not created.

- Re-read README and status first, then inspected the production build, relative frontend API calls, Vite proxy, Express listener/routes, restricted database configuration, migration runner, seed scripts, tests, package files, and workspace changes. No applicable AGENTS.md exists. The workspace still is not a Git repository, so there is no Git working-tree diff or source remote to publish. Preserved the local credential file and original database records.
- Hosting discovery found no connected compatible Node/PostgreSQL provider or usable hosting CLI/credential environment. Render is available but not installed/connected; its browser dashboard redirects to sign-in. Suggested Render connection through the available integration discovery workflow. The connected Sites runtime supports static assets/Workers rather than this Express/node-postgres TCP runtime, so no incompatible Site was created.
- Chosen architecture: one Render Node web service serves the Vite production output and Express `/api` from one origin; a NEW Render Postgres instance holds only the demo. Added `render.yaml` with explicit **Free** plans, Singapore region, PostgreSQL 18, private-network DB access, server-side injected credentials, and readiness health check. YAML was parsed locally and its intended resource settings checked against official documentation; actual provider-side validation/provisioning remains pending authorized access. No real resource IDs, hostname, or public URL are invented.
- Added production static serving, `0.0.0.0`/host-assigned `PORT`, and startup guards for a missing frontend build or local database mode. Development still binds to loopback and uses the existing 3086/5186 ports and Vite proxy. The generic load-error suggestion now applies to hosted service failures too.
- Hosted configuration requires `DB_MODE=hosted-demo`, Render hostnames, separate `merchant_intelligence_demo` database/user, explicit TLS, and server-side credentials. Production configuration cannot target the original `merchant_intelligence` DB. Private-network TLS uses Render's self-signed certificate; verified TLS is required for external Render endpoints. The Blueprint denies external DB connections. Local strict privilege checks remain unchanged; hosted managed roles may have create-role/create-database permissions or memberships, but superuser/replication/bypass-RLS are still rejected. Actual hosted TLS and role attributes are not verified yet.
- Added `start:demo`: production-only preparation uses the existing checksum-protected migration and insert-only seed, verifies every original merchant input, and then starts the API. It refuses unexpected data without resetting or overwriting records. Development startup remains free of automatic migrations/seeding. Added a real PostgreSQL regression for repeated preparation and preservation of an unexpected stored edit.
- Production CSV saving is disabled at the API: `POST /api/csv/import` returns **403 / IMPORT_DISABLED** before parsing or repository writes, even for forged tokens or malformed JSON. Public previews remain read-only and issue no import token. `/api/config` exposes the non-secret policy; UI disables confirmation and explains it, including a fail-closed state when policy loading fails. There is no production unlock/password to expose. Existing local imports still work.
- Added a real Edge workflow against Express serving the actual production build on one local origin, with no Vite/API interceptions. It checks the original portfolio, loss filter and Amber Thread explanation, 2.25% simulation, both downloaded exports against screen values, valid preview, disabled confirmation, two denied save requests, no cross-origin requests, and deep equality of full merchant/portfolio responses before/after. This local production-mode QA uses the local DB only for reads; it is distinct from the guarded hosted production launcher.
- Added `frontend/deployment/public.spec.js` and `npm.cmd run test:demo`, requiring an actual public HTTPS `DEMO_BASE_URL`. It shares the verified read-only workflow and rejects missing/local HTTP URLs. **Not run against a public service because none exists.** Existing tests continue to use disposable schemas for all legitimate import writes.
- README documents exact Blueprint/source setup, injected environment, Free plan review, import demonstration (public preview plus headed/debug isolated local save workflow), public verification command, presentation sequence, and cost/expiry limitations. Added `.node-version`; no dependencies were added or upgraded. Deployment source packaging uses an allowlist and excludes credentials, local data, build outputs, dependencies and browser artifacts.

### Verified locally after deployment changes

| Check | Result |
| --- | --- |
| backend: `npm.cmd test` | **50 passed, 0 failed, 0 skipped** |
| backend: `npm.cmd run test:db` | **11 PostgreSQL checks passed; 12 Node entries including parent; 0 failed, 0 skipped** |
| frontend: `npm.cmd run test:e2e` | **21 passed, 0 failed, 0 skipped**, real headless Microsoft Edge |
| frontend: `npm.cmd run build` | **Passed**, Vite production bundle, 22 transformed modules |
| Local database preservation | **12 merchants exactly match the original fixture inputs; 0 remaining random test schemas** |
| Public HTTPS verification | **Blocked: no authorized hosting/source connection or public deployment URL** |

Local October totals remain **12 merchants; INR 154,000 revenue; INR 128,900 costs; INR 25,100 contribution; 5 loss-making merchants**. Amber's unchanged recorded contribution is **-INR 550**; its hypothetical 2.25% contribution is **INR 1,150** with **INR 1,700 improvement**. Backend/Vite development services remain running on their original ports. Temporary production-test servers close after each browser test.

Prepared source bundle: `artifacts/merchant-profitability-demo-source.zip` (ignored local artifact; no credentials). Its SHA-256 is in the adjacent `.sha256` file. No repository was created or uploaded. Next required user action: install/connect Render for the intended workspace and provide/authorize a source repository that Render can read (or upload the clean source bundle to a private GitHub/GitLab repository). Then provision only after reviewing Free availability and account spending controls; obtain the actual HTTPS URL and run the public test. Ask before creating any paid resource or incurring billable usage.

Proposed limits, verified from Render's official docs on 2026-12-03: Free web service sleeps after 15 idle minutes and can take about a minute to wake; 750 Free instance hours/month shared across the workspace. Free Postgres is limited to 1 GB / one active Free instance per workspace and expires after 30 days, with deletion after a further 14-day upgrade grace period. Bandwidth/build overages may bill an account with a payment method; review spending controls before creating anything. No actual deployment creation/expiry date exists yet. Sources: [Free limits](https://render.com/docs/free), [Express hosting](https://render.com/docs/deploy-node-express-app), [Blueprint specification](https://render.com/docs/blueprint-spec), [Postgres connections](https://render.com/docs/postgresql-creating-connecting).

Historical milestone notes below retain their original verification context.

## Milestone 6 - complete

- Read README and status first; inspected existing npm scripts, backend/integration/browser tests, React components, Express/PostgreSQL boundaries, and configuration. No applicable AGENTS.md was found. The workspace is still not a Git repository, so an uncommitted diff cannot be determined. Preserved existing files outside focused UI/test/documentation edits, credentials, lockfiles, dependencies, database setup, and service ports.
- Starting live PostgreSQL/API portfolio matched October 2026 expectations exactly: **12 merchants; INR 154,000 fee revenue; INR 128,900 attributable costs; INR 25,100 contribution; 5 loss-making merchants** (16.30% margin). No data difference to report or repair.
- Walked the live dashboard in an interactive real browser at **1366 x 768**: loss filter, Amber Thread selection/explanation, 2.25% pricing scenario, both successful downloads, unchanged stored API results, and close-details navigation. Completed the write workflow with real headless Edge against an actual Express server and fresh PostgreSQL test schema, routing browser API requests to that isolated server rather than changing the live app schema.
- Found and fixed one demo navigation issue: selecting a merchant left the details heading below the laptop viewport (observed near y=734 of 768), with focus on the table button. Details now scroll into view and receive heading focus; closing restores focus to the merchant button. Added two regressions at laptop and mobile sizes. Existing table filters, calculations, and API contracts remain in use.
- Isolated full demo: downloaded exact template; previewed fractional gmvPaise and verified CSV row 2 / field-specific validation plus disabled confirmation; previewed/confirmed one valid merchant; verified automatic refresh to **13 merchants / INR 154,025 revenue / INR 128,915 costs / INR 25,110 contribution / 5 losses**; previewed the same file and verified stored-record rejection with confirmation disabled and no duplicate saved.
- Filtered to five loss-making merchants; downloaded and checked every exported row's displayed GMV, revenue, costs, contribution, margin (including zero-revenue N/A), and status. Opened **Amber Thread (M002)** and read its exact **INR 550 shortfall**, **INR 9,000 processing costs / 63.60% cost share**, and processing-only versus all-cost coverage explanation.
- At **2.25%**, Amber's comparison is **INR 13,600 -> INR 15,300 revenue; INR 14,150 unchanged costs; -INR 550 -> INR 1,150 contribution; -4.04% -> 7.52% margin; Loss-making -> Profitable; +INR 1,700 change**. Downloaded comparison matches screen values and exact paise fields **-55000 / 115000 / 170000**. Deep comparisons verify all stored merchants and portfolio responses are unchanged after simulation. Existing Cedar export assertions were retained.
- Visually inspected isolated browser screenshots of the invalid preview and Amber comparison at **1366 x 768** and **390 x 844**. Laptop comparison fits without horizontal clipping; mobile comparison scrolls within its panel and its After values are reachable, without page overflow. No layout rewrite was needed.
- README now includes a click-by-click professor demo with actual merchant figures, import effects, CSV units, repeat handling, unchanged baselines, and optional break-even action. Updated stale test counts and current verification notes.

## Milestone 6 verification

| Command | Final result |
| --- | --- |
| backend: `npm.cmd test` | **46 passed, 0 failed, 0 skipped** |
| backend: `npm.cmd run test:db` | **10 checks passed; 11 Node entries including parent; 0 failed, 0 skipped** |
| frontend: `npm.cmd run test:e2e` | **19 passed, 0 failed, 0 skipped**, real headless Microsoft Edge, 2 workers |
| frontend: `npm.cmd run build` | **Passed**, Vite production build, 22 transformed modules |

- Milestone 5 baseline **46 / 10 / 17** passed before changes. Final browser count is **19**: two added navigation regression tests plus a strengthened existing isolated CSV workflow. An initial new mobile screenshot assertion needed to scroll vertically after resizing the test viewport; corrected the test interaction, then all 19 passed.
- Post-verification read-only repository check: **12 merchants exactly equal the original stored fixture inputs**, and **0 remaining `mpi_test_<32 hex>` schemas**. Live API totals remain identical to the starting portfolio. All verification writes used fresh random, absence-checked test schemas and owner-checked cleanup; no live migrations, seed, imports, resets, or baseline updates were performed.
- Screenshots from the full isolated walkthrough are regenerated under `frontend/test-results/csv-real-isolated-CSV-impo-23a82-resh-and-both-exact-exports/`: `invalid-preview.png`, `amber-laptop.png`, and `amber-mobile.png`. Downloaded CSV content is asserted directly in the browser test.
- Both services were initially stopped. Started this project's backend **3086** and Vite **5186**; both remain running at http://127.0.0.1:5186/. PostgreSQL remains independent. No unrelated service was stopped.
- Required checks not verified / blocked: **none**. Interactive browser console showed a cosmetic missing `/favicon.ico` 404; dashboard/API interactions succeeded. Deployment and submission materials were neither prepared nor verified; they remain deferred as requested.

**Milestone 6 complete. Stop here.** Historical milestone notes below describe their respective verification dates.

## Milestone 5 - complete

- Read project guidance, README, status, schema/migration, repository, calculations, simulator, React UI and existing test scripts. No applicable AGENTS.md exists. `C:\Software Project` is not a Git repository, so there is no Git working-tree diff available; existing files/configuration were preserved and modified only for this milestone.
- Added a downloadable UTF-8 CSV template using the actual input names and integer-paise/count units, with a valid quoted example row. October 2026 remains the supported reporting period; other periods are rejected explicitly. No schema changes or migrations were necessary.
- Added file selection, full input preview, valid/total counts, field-specific validation errors with CSV starting-line numbers, and explicit Confirm import. Changing files invalidates the preview. Strict parsing supports BOM, CRLF/LF, quoted commas/newlines and escaped quotes. Limits: 1,000,000 bytes and 5,000 records.
- Validation covers exact required headers, required text, integer syntax/range, cost/portfolio overflow, valid reporting period, existing schema constraints and simulator-compatible IDs. All in-file occurrences of duplicate merchant/month keys are invalid. Existing stored keys, including identical repeated files, and merchant metadata conflicts are visible; there is no silent overwrite or partial import.
- Added preview-bound server tokens, server revalidation, parameterized writes and one transaction. Table locks serialize imports and protect revalidation against concurrent writers; late conflicts return an updated preview. Any failure rolls back new merchant metadata and aggregates, preserving existing records. Dashboard refresh clears filters/selection after success so new totals and merchants appear.
- Added filtered dashboard result CSV export and current simulator comparison CSV export. Both use existing backend calculation responses. Money metrics identify paise; margin differences identify percentage points. Null/categorical differences use N/A. Simulation exports include ID/name/month, proposed rate, original/simulated/difference values and assumption. Editing the scenario clears the export; simulations never write baseline records. Text formula prefixes are escaped for spreadsheet opening.
- Updated README with full CSV format, endpoint contracts, duplicate/conflict handling, limits, export semantics, browser demo steps and verification results. No authentication, saved scenarios, extra reporting-period support, deployment or later milestone was implemented.

## Milestone 5 verification

- `backend`: `npm.cmd test` — **46 tests passed**. Includes existing profitability/pricing/API checks plus template/parser validation, quoted multiline fields, malformed quotes, BOM, required/unknown/duplicate headers, invalid numeric/date/range/cost values, duplicate identities, preview confirmation binding and file size limit.
- `backend`: `npm.cmd run test:db` — **10 real PostgreSQL checks passed (11 Node test entries including parent)**. Added valid/invalid imports, repeated/concurrent import (exactly one commit), stale-preview HTTP 409, stored metadata conflicts and trigger-induced failure after the first inserted row. Verified complete rollback including merchant metadata and unchanged previous records. Existing migration, seed, persistence, constraint and outage tests still pass.
- `frontend`: `npm.cmd run test:e2e` — **17 browser tests passed** in headless Microsoft Edge. New test runs against a real backend with a fresh random PostgreSQL test schema: template download, invalid preview, disabled confirmation, valid value preview without save, explicit confirm, immediate new merchant/totals, repeat rejection, filtered dashboard download and simulator download contents. Checks Cedar's original 2,500,000 paise revenue, simulated 2,812,500 and 312,500 difference at 2.2500%, and unchanged stored baseline.
- `frontend`: `npm.cmd run build` — **passed**.
- All import writes in automated checks used newly generated `mpi_test_<32 hex>` schemas, verified absent before creation and owner-checked before cleanup. No application-schema test imports, seeding or migrations were run. No temporary test schemas remain.
- Live application API still reports **October 2026: 12 merchants, INR 154,000 revenue, INR 128,900 costs, INR 25,100 contribution, and 5 loss-making merchants**.
- Started the project backend and Vite on their existing ports **3086/5186** for browser verification; services remain available at http://127.0.0.1:5186/. No unrelated services were stopped. No dependency changes were required.

Blocked checks: **none**. Milestone 5 is complete; stop here. Historical milestone notes below describe the state at their respective dates.

## Milestone 1 - complete

- Inspected `C:\Software Project` and checked for applicable `AGENTS.md` instructions. The workspace was empty; no existing files were overwritten and no applicable instructions were found.
- Created separate frontend and backend npm projects with committed-ready dependency lockfiles.
- Created a React + Vite JavaScript interface with the project title, purpose, and live backend connection indicator.
- Added loading, connected, and unavailable states; a manual retry; 10-second periodic checks; a 5-second timeout; and request cleanup when the component unmounts.
- Created an Express `GET /api/health` endpoint returning `{ "status": "ok" }` with caching disabled.
- Configured the Vite `/api` development proxy and local build-preview proxy.
- Selected available local ports: frontend 5186 and backend 3086. Both bind to 127.0.0.1. Port conflicts produce errors; existing applications are not stopped.
- Added `.gitignore`, optional non-secret `.env.example` files, and exact Windows PowerShell instructions in `README.md`.
- No profitability metrics, business features, authentication, database integration, PostgreSQL installation, or deployment were added.

## Verification performed

- Environment: Node.js v24.16.0, npm v11.13.0, Git v2.54.0.windows.1.
- Installed backend Express and frontend React, React DOM, Vite, and the React Vite plugin with `npm.cmd`. Both npm installation audits reported zero known vulnerabilities at installation time.
- Started both services successfully with `npm.cmd run dev` and default settings, without `.env` files.
- Direct `GET http://127.0.0.1:3086/api/health`: HTTP 200, `{ "status": "ok" }`.
- Proxied `GET http://127.0.0.1:5186/api/health`: HTTP 200, matching JSON.
- Frontend document: HTTP 200 with the project title. React JSX module transformed successfully through Vite.
- `npm.cmd run build`: passed; generated the frontend production bundle.
- Stopped the verification backend and confirmed the Vite proxy returned HTTP 502. The frontend explicitly handles non-success HTTP responses as connection failures.
- Stopped both temporary verification services afterward. No unrelated applications were stopped.
- Verification used HTTP requests and a production build; no automated browser rendering or UI interaction test was performed.

## Milestone 2 - complete

- Re-read the existing project, README and status. No applicable `AGENTS.md` was present. Preserved service ports 3086/5186, Vite proxy settings, environment configuration, lockfiles, and the working health endpoint.
- Confirmed with the user that total attributable cost sums the **five listed cost categories**, resolving the original six-category wording.
- Added 12 deterministic fictional merchant monthly aggregates for October 2026. Includes 5 profitable, 5 loss-making, and 2 break-even merchants; two zero-revenue examples cover both positive and zero costs.
- Documented mutually exclusive cost definitions, refund handling fees versus refunded purchase amounts, and GMV versus payment-company fee revenue.
- Added a pure backend calculation/validation module using safe integer paise, exact status classification, null margins for zero revenue, and overflow rejection.
- Added separate data, async repository, Express app, and listener modules. The repository is the future database replacement boundary; calculations have no data-source dependency.
- Added `GET /api/merchants` and `GET /api/portfolio` with synthetic/month/currency/unit metadata, input validation, uncached responses, and JSON errors. Portfolio margin is contribution divided by revenue across all merchants, never an average of percentages.
- Replaced the large starter hero with a dashboard in the existing green/neutral style: clear synthetic label, month, portfolio-wide summaries, merchant table, combined name/status filters, five-category cost breakdown, INR formatting, N/A margins, compact health indicator, and explicit loading/error/empty states.
- Added Node built-in backend tests and Playwright browser tests using locally installed headless Edge. No global packages or browsers were installed.
- Updated README setup, API contracts, definitions, assumptions, test commands, structure and scope. Browser artifacts are ignored by Git.

## Milestone 2 verification

- `backend`: `npm.cmd test` - **21 tests passed**, including five-category sums, one-paisa status differences, exact break-even, both zero-revenue cases, all required invalid monetary/count inputs, metadata, safe-integer overflow, weighted portfolio aggregation, empty portfolios, duplicate IDs, mixed months, repository isolation, and HTTP API behavior/errors.
- `frontend`: `npm.cmd run build` - **passed**.
- `frontend`: `npm.cmd run test:e2e` - **6 tests passed** in headless Microsoft Edge against the existing Vite and backend services. Covered live synthetic totals/metadata, INR formatting, N/A, combined search/status filters, unchanged portfolio totals, selected merchant cost details, request loading, HTTP error and successful retry, empty API data, health errors, and mobile table scrolling.
- Dependency installation audit reported zero known vulnerabilities when adding the browser test dependency.
- Live API totals: GMV INR 77,80,000.00; fee revenue INR 1,54,000.00; attributable costs INR 1,28,900.00; contribution INR 25,100.00; portfolio contribution margin 16.2987012987013% (display 16.30%).
- Existing project backend restarted through its Node watch parent when source changed; Vite updated the frontend live. Original project services were left running on ports 3086 and 5186. No unrelated service was stopped. Browser tests simulated failures within their own requests.
- No PostgreSQL connection, CSV upload, authentication, pricing simulation, export feature, or deployment was implemented.

## Milestone 3 - complete

- Re-read the README, status and existing implementation; no applicable `AGENTS.md` was found. Preserved the 12-merchant October 2026 dataset, dashboard, filters, portfolio totals, health endpoint, configuration and ports 3086/5186.
- Merchant details now show fee revenue explicitly alongside the five cost categories, total cost, and contribution. Search placeholder is now “Search merchants”.
- Added a separate pure explanation module: status, exact loss shortfall, largest recorded category/share (ties disclosed), processing and all-cost coverage, zero-cost handling, and cautious review suggestions. Insights are labelled rule-based, not AI predictions, with no abnormality or causal claims.
- Added a separate pricing module and `POST /api/pricing/simulate`. Baseline data comes from the server repository. Client-supplied costs/revenue/GMV are ignored. Scenarios replace all fee revenue, holding GMV/count/costs fixed, reuse the calculation module, and never update baseline data or portfolio totals.
- Rates are decimal strings from 0% to 100% with at most four fractional digits. Exact BigInt rate conversion and multiplication produce integer-paise revenue rounded once to nearest paise, with halves upward. Safe integer boundaries are checked. Errors are explicit (400 invalid input, 404 unknown merchant, 413 oversized JSON).
- Added effective and break-even pricing references. Effective is not labelled contractual. The break-even action uses an exact upward ceiling at four decimal places and verifies nonnegative contribution through simulation. Rates above 100% are explained rather than clamped. Zero GMV disables simulation and displays N/A references. Zero revenue/cost cases remain explicit.
- Added the responsive simulator with input, Simulate/Reset/Use break-even rate controls, before/after comparison, INR contribution change and the required unchanged-volume/cost assumption. Input changes, reset, unmount or merchant switches invalidate results; abort controllers plus request identity checks protect against stale responses.
- Added backend and browser tests; updated definitions, API contract, precision rules, assumptions and layout in README.md. No new dependencies or global installations were required.

## Milestone 3 verification

- `backend`: `npm.cmd test` - **39 tests passed**, including all previous tests and new explanation, simulation, precision, validation and API tests.
- Independent hand calculation: Cedar Basket at 2.25% of INR 12,50,000 GMV gives INR 28,125 revenue; minus INR 16,000 costs gives INR 12,125 contribution, INR 3,125 above baseline. Tests assert these explicit expected amounts.
- Verified half-paise upward rounding, maximum safe integer GMV, exact break-even ceiling, rates infinitesimally above the supported break-even range, zero rate/revenue/GMV/costs, higher/lower scenarios, unknown merchants, ignored client costs, JSON error responses, and unchanged source/portfolio results.
- `frontend`: `npm.cmd run test:e2e` - **15 tests passed** in headless Edge, including all six dashboard tests and nine pricing tests. Covered selecting merchants, explicit baseline values, simulations, reset, client/server validation, loading/retry, mobile break-even results, zero-GMV disabling, and delayed-response prevention after input edits, reset and merchant switches.
- `frontend`: `npm.cmd run build` - **passed**.
- Amber Thread's upward-rounded break-even action uses 2.0809% and yields INR 0.12 contribution. Portfolio baseline remains INR 1,54,000 revenue, INR 1,28,900 costs and INR 25,100 contribution.
- Existing project backend refreshed through its watch process and Vite applied frontend changes. Both project services remain on their original ports. No unrelated application was stopped.
- No PostgreSQL/database integration, CSV upload/export, authentication or deployment was added.

## Milestone 4 - complete

- Re-read the README, status and code and checked applicable instruction locations. No `AGENTS.md` was present. Preserved the existing dashboard, filters, sample definitions, calculations, explanations, simulator, and project ports 3086/5186.
- Verified PostgreSQL server and psql **18.7**, Windows service **postgresql-x64-18** running with automatic startup, full psql path `C:\Program Files\PostgreSQL\18\bin\psql.exe`, and PostgreSQL port **5432**. psql is not on PATH; full executable paths work.
- Initial administrator probe required a password. Prepared a local hidden-password setup prompt; the user ran it successfully. The administrator password was never requested in chat, stored, printed, or passed in command arguments. Authentication configuration was not weakened.
- Created dedicated **merchant_intelligence** database and **merchant_intelligence_app** login, with application schema **merchant_app**. Verified application role flags: no superuser, create-role, create-database, replication or bypass-RLS privileges, and no inherited role memberships. The app never uses the administrator login.
- Bootstrap generates application credentials only into ignored `backend/.env`, preserving existing settings and refusing ownership/privilege conflicts. `.env.example` contains only placeholders and non-secret configuration. No unrelated databases or roles were changed.
- Added node-postgres `pg`, a bounded connection pool with timeouts, restricted database/user checks, safe error handling, and clean shutdown.
- Added versioned migration `001_initial.sql`, transactional migration execution with advisory lock, SHA-256 checksum history, merchants and monthly aggregate tables, unique merchant/month primary key, foreign key, required metadata, first-of-month dates, and non-negative safe integer BIGINT money/count domains. Total cost bounds are enforced without overflow.
- Added a parameterized PostgreSQL repository. Database integers are read as text, validated using BigInt, and only then converted to safe Numbers. Calculation and simulation modules remain independent of PostgreSQL.
- Added explicit transactional insert-only seed command. Initial seed inserted 12 merchants and 12 October 2026 aggregates; a second seed inserted zero. Existing edits are never overwritten. No automatic migration, seed, reset, or sample fallback occurs at startup.
- All dashboard, detail, explanation, portfolio and simulation data now comes from stored records. Responses retain synthetic labels and add `storage: "postgresql"`. Simulations select baseline by merchant ID/month and remain read-only.
- Retained `GET /api/health` as backend liveness and added `GET /api/ready` for database/schema readiness. Database outages return HTTP 503 with a safe `DATABASE_UNAVAILABLE` message. The compact UI separately displays backend connectivity and database readiness, with recovery controls.
- Updated README with setup, secure local prompting, migration, seed, startup, API/readiness, precision, configuration and test instructions.

## Milestone 4 verification

Completed checks:

- `backend`: `npm.cmd test` - **43 unit/API tests passed**, preserving all existing calculation, explanation, simulation and API assertions with explicit test fixtures. New checks cover numeric conversion, restricted connection configuration, closed pools, and liveness versus data unavailability.
- `backend`: `npm.cmd run test:db` - **9 real PostgreSQL integration checks passed (10 Node test entries including their parent)**. Each run creates a fresh random `mpi_test_<32-hex-digits>` schema and verifies nonexistence first; the application schema is never migrated, seeded, or updated by these tests. Cleanup is limited to the generated schema after an owner check.
- Real database checks covered versioned migration replay and checksum protection; repeatable seeding and preservation of edited names/amounts; complete seed rollback after a deliberate mid-transaction SQL error; unique keys, required/negative/unsafe/fractional inputs, date and foreign-key constraints; parameterized merchant IDs; exact stored results; stored-data API reads; unchanged simulation baselines; fresh pool reads; missing schema; and a real refused connection returning data/readiness 503 while liveness remains 200.
- Verified no temporary integration schemas remained after cleanup.
- `frontend`: `npm.cmd run test:e2e` - **16 browser tests passed** against the PostgreSQL-backed services, including the existing dashboard/simulator tests and new independent database-readiness failure/recovery coverage. Browser failure scenarios intercept only their own requests; they do not stop PostgreSQL or alter live data.
- `frontend`: `npm.cmd run build` - **passed**.
- Live seeded portfolio: **fee revenue INR 1,54,000; costs INR 1,28,900; contribution INR 25,100; five loss-making merchants**.
- Live Amber Thread: **baseline contribution -INR 550; simulated contribution INR 0.12 at 2.0809%**.
- Restarted only this project's verified Node watch-mode backend by refreshing its server file. Confirmed a new backend process on port 3086 and identical PostgreSQL-backed portfolio records afterward. Vite remained on 5186, and no unrelated service was stopped. No migration or seed was invoked by restart.
- Dependency installation audit reported zero known vulnerabilities at installation time.

Blocked checks: **none**. The administrator-authentication dependency was resolved by the user's successful local setup. No database credentials or connection secrets were printed.

## Next steps - deferred pending the next milestone

1. Agree on future reporting-month selection, reconciliation and data provenance requirements before expanding beyond the current October 2026 synthetic dataset.
2. Plan CSV import/export validation and comparison requirements in a separately authorized milestone.
3. Define application authentication, saved scenarios, access boundaries and deployment requirements before implementation.

No CSV import/export, authentication, saved scenarios or deployment was added in milestone 4.

To view the current result, refresh http://127.0.0.1:5186/ and confirm both “Backend connected” and “Database ready”. Both project services remain running. No further local setup step is required in this workspace; subsequent startup commands are in README.md.
