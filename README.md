# Merchant Profitability Intelligence

Milestones 1 through 6: a local React + Vite (JavaScript) dashboard powered by Node.js + Express profitability calculations, PostgreSQL storage, and CSV import/export, verified in a real browser.

The project uses synthetic merchant/payment data to calculate fee revenue minus attributable costs, identify loss-making merchants, explain loss drivers, simulate pricing changes, and export comparisons. Monthly aggregates persist in PostgreSQL. CSV imports include a validated preview and explicit confirmation. The public Render demo is live and verified; its URL and expiry are below. Authentication, saved scenarios, and academic submission materials remain deferred.

## Public deployment - live and verified

**Live HTTPS dashboard:** https://merchant-profitability-demo-gr4f.onrender.com

Verified on **2026-12-03 (Asia/Calcutta)** in a real browser. The dashboard/API use one public origin with a separate hosted PostgreSQL database; neither the professor's laptop nor the hosted app depends on your local services.

- **Original October 2026 portfolio:** 12 merchants, INR 154,000 fee revenue, INR 128,900 costs, INR 25,100 contribution, 16.30% margin, and 5 loss-making merchants.
- **Amber Thread:** stored contribution -INR 550. Simulating **2.25%** gives **INR 1,150**, an improvement of **INR 1,700**, with costs unchanged at INR 14,150. A real page refresh confirmed the stored figure is still -INR 550.
- The public Edge test passed template download, valid import preview, both CSV exports against screen values, unchanged full merchant/portfolio responses, and same-origin network checks. Saving is disabled server-side: direct save requests return **403 / IMPORT_DISABLED** and Confirm import is disabled. Previews do not issue a save token.
- **Database expires: 2 January 2027 at 1:18 AM IST** (Render's exact timestamp: `2027-01-01T19:48:40.316987Z`). Recheck the expiry in Render if the plan changes.

### Short public demonstration

1. Open the HTTPS link a few minutes before presenting. Point out the 12 merchants and INR 25,100 portfolio contribution.
2. Choose **Loss-making**, leave search empty, and click **Export filtered results CSV**. It contains the five displayed losses.
3. Open **Amber Thread** and read the exact INR 550 shortfall under Rule-based insights.
4. Enter **2.25** in Proposed fee rate (%) and click **Simulate**. Show -INR 550 before, INR 1,150 after, and +INR 1,700 change. Click **Export simulator comparison CSV**.
5. Refresh the page and open Amber Thread again: its recorded contribution remains -INR 550.
6. Download the CSV template, choose it under CSV file, and click Preview CSV. Show **1 valid of 1 rows** and the shared-demo saving restriction. All public previews are safe for the shared portfolio.

To demonstrate a successful save without changing either portfolio, start the local development services, then run the isolated workflow:

```powershell
Set-Location 'C:\Software Project\frontend'
npm.cmd run test:e2e -- tests/csv.spec.js --headed --workers=1
```

Add `--debug` to step through. This test creates and owner-checks cleanup of a fresh random schema. Keep the public app in production mode so anonymous visitors cannot save imports.

### Hosting configuration and operational details

Private source repository: https://github.com/LakshKhatri/merchant-profitability-demo, branch **main**. All 57 original ZIP files were checked before pushing, preserving the backend/frontend directory structure. Local `.env` files, credentials, dependencies, browser artifacts, and database data were excluded. The local deployment checkout is `deployments/merchant-profitability-demo-20261203-005032`; `artifacts/deployment-progress.json` records non-secret resource IDs for resuming management. The original ZIP remains an unchanged preparation snapshot, not a new database backup.

Render workspace: **My Workspace**. Blueprint: `exs-dc87c1vb9u1s73frov5g`. It was created using the repository's `render.yaml`, validated by Render, and reviewed for exactly two new Free resources before approval:

| Resource | Render name / ID | Plan |
| --- | --- | --- |
| Node web service | `merchant-profitability-demo-gr4f` / `srv-dc87cgtg1s2s738vmhhg` | Free |
| Separate PostgreSQL 18 database | `merchant-profitability-demo-db-gr4f` / `dpg-dc87c5tg1s2s738vlddg-a` | Free |

Render appended the `gr4f` suffix when planning new resources. Retain the existing Blueprint/resource IDs; do not create duplicates or adopt unrelated resources on subsequent work. Blueprint auto-sync is disabled; the web service currently deploys commits on main automatically. Source updates therefore can trigger a web-service rebuild even when the Blueprint itself does not sync.

The service uses these commands from the repository root:

```text
Build: npm ci --prefix backend && npm ci --prefix frontend --include=dev && npm run build --prefix frontend
Start: npm run start:demo --prefix backend
Health check: /api/ready
```

Node **24.16.0** is pinned by `.node-version`. Express serves `frontend/dist` and `/api` together, binding `0.0.0.0` on Render's assigned PORT. Vite's proxy is used only during local development. Hosted startup successfully applied the existing checksum-protected migration, performed the insert-only seed, and verified every original fixture record. Startup refuses unexpected stored data instead of resetting or overwriting it.

Render injects DB_HOST/PORT/NAME/USER/PASSWORD server-side from the separate hosted database, with NODE_ENV=production, DB_MODE=hosted-demo, and DB_SSL=render-internal. Database and user are both `merchant_intelligence_demo`. Production refuses the original local database and a missing frontend build. No VITE_ secret or browser database credential is used. Private-network encrypted TLS uses Render's self-signed certificate; external Render endpoints require verified TLS. The database's empty IP allowlist blocks external connections. Local strict role checks remain unchanged; hosted managed roles may have create/database management permissions or memberships, but superuser/replication/bypass-RLS are rejected. The hosted readiness check and successful fixture verification confirm that the configured runtime checks pass.

GitHub CLI is authenticated as **LakshKhatri**. Render CLI authorization and a Render **Git Deployment Credential** for that private repository were both required; GitHub App repository access alone did not resolve the initial connection failure. For another setup, connect the intended Git account under [Render Account Settings](https://dashboard.render.com/u/settings), then create a Blueprint from a new private source repository and review both plans before deployment. Do not paste passwords/tokens into chat or commit them to the source.

### Repeat public verification

```powershell
Set-Location 'C:\Software Project\frontend'
$env:DEMO_BASE_URL = 'https://merchant-profitability-demo-gr4f.onrender.com'
try { npm.cmd run test:demo } finally { Remove-Item Env:DEMO_BASE_URL }
```

Result: **1 public HTTPS browser test passed** in real headless Microsoft Edge, without API interception. It verifies expected portfolio figures, loss explanation, simulation, exact CSV values, a successful preview, two denied save attempts, unchanged stored data, and no cross-origin application requests. An additional interactive browser run refreshed the page after simulation and verified Amber's stored figures unchanged. No application-code changes were needed for the first successful deployment. The preceding local preparation checks passed 50 backend tests, 11 PostgreSQL checks (12 entries including parent), 21 browser tests, and the production build; they are historical local results, distinct from the public test.

### Costs and limits

Both provisioned resources report **Free** compute plans; no paid plan or upgrade was selected. Render's Free web service sleeps after 15 idle minutes and may take about a minute to wake, so open the link before the presentation. Free Postgres is limited to 1 GB and expires after 30 days; this instance's actual expiry is above. Render deletes an expired database after a further 14-day upgrade grace period. Usage allowances and bandwidth/build overages still apply to the account: approve any paid plan or billable usage before changing resources. [Free plan limits](https://render.com/docs/free), [Blueprint documentation](https://render.com/docs/infrastructure-as-code), [PostgreSQL connections](https://render.com/docs/postgresql-creating-connecting).

No academic submission materials were created.

## Professor demo — click by click (Milestone 6)

Start the backend and frontend with the two terminals in **Setup and start**, then open http://127.0.0.1:5186/. This walkthrough starts from the original October portfolio, verified on **2026-12-03 (Asia/Calcutta)**. Confirming the example import intentionally adds a record to whichever database the app uses. Our verification performed all import writes in disposable test schemas; your local portfolio still has its original 12 merchants. To present without changing it, omit steps 4–5; the remaining steps show **5 of 12** instead of **5 of 13**.

1. Confirm **Backend connected**, **Database ready**, **Synthetic demo data**, and **October 2026**. Point out **12 merchants**, **₹1,54,000 revenue**, **₹1,28,900 costs**, **₹25,100 contribution**, **16.30% margin**, and **5 loss-making merchants**.
2. Click **Download CSV template**. Keep the downloaded original unchanged. In a text editor, save a second copy with the example's `gmvPaise` value changed from `100000` to `1.5` (money must be whole paise).
3. Choose that invalid copy under **CSV file**, then click **Preview CSV**. Point out **CSV row 2 · gmvPaise**, its integer-value error, and disabled **Confirm import**. Nothing has been saved.
4. Choose the original template and click **Preview CSV**. Check **1 valid of 1 rows**, merchant **CSV Demo, Grocery**, ID `CSV_DEMO_001`, and `2500` fee revenue paise (**₹25**). Click **Confirm import** once. The dashboard refreshes to **13 merchants**, **₹1,54,025 revenue**, **₹1,28,915 costs**, **₹25,110 contribution**, and **5 losses**; filters clear. If the ID already exists, keep that record and use a new fictional ID in your copy, then preview again.
5. Click **Preview CSV** again for the same imported file. Point out **Stored record already exists** and disabled **Confirm import**: the merchant cannot be counted twice.
6. Leave **Search merchant** empty and choose **Loss-making** under **Profitability status**. Point out **Showing 5 of 13** (or **5 of 12** without the import). The portfolio cards remain unfiltered. Click **Export filtered results CSV**; it downloads `profitability-2026-10.csv` with just these five merchants.
7. Click **Amber Thread**. Its details move into view. Point out **₹13,600 revenue**, **₹14,150 costs**, and **−₹550 contribution**. Read **Rule-based insights**: the shortfall is exactly **₹550**; processing costs are **₹9,000 / 63.60%** of costs. Revenue covers processing alone, but not all costs. The explanation gives review suggestions, not a proven cause or AI prediction.
8. Under **Proposed fee rate (%)**, enter **2.25**, then click **Simulate**. Scroll to **Before / after comparison**: revenue **₹13,600 → ₹15,300**, costs **₹14,150 → ₹14,150**, contribution **−₹550 → ₹1,150**, margin **−4.04% → 7.52%**, status **Loss-making → Profitable**, and contribution change **+₹1,700**. Read the fixed-volume/cost assumption. The merchant's stored figures and portfolio cards stay unchanged.
9. Click **Export simulator comparison CSV** to download `simulation-M002-2026-10.csv`. Compare `originalContributionPaise=-55000`, `simulatedContributionPaise=115000`, and `differenceContributionPaise=170000` with the screen (divide paise by 100). The filtered CSV's Amber row still has `contributionPaise=-55000`; the stored loss has not changed.
10. Optionally click **Use break-even rate**: **2.0809%** produces **₹0.12 contribution** after rounding. Click **Close details** to return keyboard focus to Amber Thread, then **Refresh data** to show that its stored contribution remains **−₹550**.

For a repeatable full import rehearsal without changing the local portfolio, run `npm.cmd run test:e2e` from `frontend` with both services running. Its real Edge workflow creates, seeds, imports into, and owner-checks cleanup of a fresh random PostgreSQL schema. It also checks downloaded CSVs against the displayed rows. Screenshots from that isolated walkthrough are in `frontend/test-results/csv-real-isolated-CSV-impo-23a82-resh-and-both-exact-exports/` (`invalid-preview.png`, `amber-laptop.png`, `amber-mobile.png`); browser test output is regenerated each run.

## Current local verification after deployment preparation

On **2026-12-03 (Asia/Calcutta)**: **50 backend tests passed**, **11 PostgreSQL integration checks passed (12 Node entries including parent)**, **21 real Edge browser tests passed**, and **production build passed**. Production-mode browser QA verified one local Express origin, import protection, simulations, both exports, and unchanged stored data. The original 12 local records remain exact and no random test schemas remain. These local checks preceded the successful public deployment; see its separate public verification above.

## Requirements

- Windows with PowerShell
- Node.js v24.16.0 and npm v11.13.0 (verified locally)
- Git, if you want version control

Use `npm.cmd` and `npx.cmd` in PowerShell; no execution-policy changes are needed. PostgreSQL is required for dashboard data. The API can remain live while database readiness reports an error; it never falls back to the sample arrays.

## PostgreSQL setup (completed in this workspace)

Verified Windows installation: **PostgreSQL server and psql 18.7**, service **postgresql-x64-18** (running, automatic start), listening on **5432**. `psql` is not on PATH; use its full path:

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\psql.exe' --version
& 'C:\Program Files\PostgreSQL\18\bin\pg_isready.exe' -h 127.0.0.1 -p 5432
```

The project uses database **merchant_intelligence**, schema **merchant_app**, and login **merchant_intelligence_app**. The application login owns only this project's database; it has no superuser, create-role, create-database, replication or bypass-RLS privileges and no role memberships. Runtime connections verify these restrictions. The app never connects as `postgres`. No PostgreSQL authentication settings or unrelated databases/roles were changed.

### First-time setup on another local installation

Install backend dependencies first:

```powershell
Set-Location 'C:\Software Project\backend'
npm.cmd ci
```

Run this block in your own PowerShell terminal. It prompts for the PostgreSQL administrator password without echoing it and sends it to the setup process over stdin, never in command arguments. No execution-policy changes are needed:

```powershell
Set-Location 'C:\Software Project\backend'
$mpiAdminSecret = Read-Host 'PostgreSQL postgres administrator password' -AsSecureString
try {
  @{ password = [System.Net.NetworkCredential]::new('', $mpiAdminSecret).Password; port = 5432 } | ConvertTo-Json -Compress | node scripts/bootstrap.js
  if ($LASTEXITCODE -ne 0) { throw 'Database setup failed; review the safe error code.' }
} finally {
  $mpiAdminSecret.Dispose()
  Remove-Variable mpiAdminSecret
}
```

`scripts/bootstrap.js` creates only the dedicated database/login and schema. It generates a strong application password into **ignored backend/.env**, without printing it; the administrator password is kept only in process memory and is never stored. Existing settings are preserved. Conflicting settings, privileged existing roles, unrelated ownership, or an existing role without its local credential cause a safe refusal rather than a password reset or takeover. If setup is interrupted after the app role is created, its generated credential remains available locally for a subsequent run. Do not paste any password or `.env` contents into chat.

Use the block on a fresh configuration, or with the existing valid project `.env`. `.env.example` is a non-secret template: its password placeholder is not a working credential. Do not replace a working `.env` with the example. An equivalent prompt wrapper is included at `scripts/setup-database.ps1` for environments where local scripts are allowed; the copy/paste block avoids requiring any policy changes.

### Migrate and seed explicitly

Database creation, migrations, and seeding have already been completed here. For a fresh setup or future schema updates:

```powershell
Set-Location 'C:\Software Project\backend'
npm.cmd run db:migrate
npm.cmd run db:seed
```

Migrations are versioned SQL files in `backend/migrations`. The runner uses a transaction, an advisory lock, a migration history table and SHA-256 checksums. Re-running applies only unapplied versions; editing an applied migration is rejected. Add a new numbered migration for a schema change.

The seed command inserts the existing 12 synthetic merchants and October 2026 aggregates **in one transaction** using parameterized inserts and `ON CONFLICT DO NOTHING`. Re-running creates no duplicates and does not overwrite edited names or amounts. A failure rolls back the entire seed transaction. Neither migrations nor seeding runs automatically with local dev/start. The hosted start:demo command explicitly prepares only the separate hosted demo database before serving. There is no reset command or automatic sample fallback.

## Setup and start

The database is prepared and both services are currently running. Open http://127.0.0.1:5186/ and refresh. For subsequent starts, use two PowerShell terminals. There is no root npm package.

Terminal 1 - backend:

```powershell
Set-Location 'C:\Software Project\backend'
npm.cmd ci
npm.cmd run dev
```

Terminal 2 - frontend:

```powershell
Set-Location 'C:\Software Project\frontend'
npm.cmd ci
npm.cmd run dev
```

After dependencies are installed, subsequent starts need only `Set-Location` and `npm.cmd run dev`. The backend uses **http://127.0.0.1:3086** and Vite uses **http://127.0.0.1:5186/**. Stop your service with `Ctrl+C` in its terminal; the backend stops accepting requests and closes the PostgreSQL pool. The Windows PostgreSQL service is independent and does not need restarting with the app. Existing project ports remain unchanged. Port conflicts fail clearly; do not stop unrelated applications.

## Dashboard and API

The page displays **Synthetic demo data** for **October 2026**. It shows portfolio-wide fee revenue, attributable costs, contribution and margin, and loss-making merchant count. Search and status filters affect the merchant table only; summary cards always describe the whole loaded portfolio (12 merchants in the original data). Select a merchant name to expand its five-category cost breakdown, explicit fee revenue and contribution, rule-based insights, pricing references, and merchant pricing simulator.

| Endpoint | Response |
| --- | --- |
| `GET /api/health` | Backend liveness only: HTTP 200, `{ "status": "ok" }` |
| `GET /api/ready` | HTTP 200 `{ "status": "ready", "database": "ready" }` when PostgreSQL/schema are accessible; otherwise HTTP 503 |
| `GET /api/merchants` | Metadata and a `merchants` array containing inputs, calculated results, `insights`, and `pricingReference` |
| `GET /api/portfolio` | Metadata and a `portfolio` object containing totals, margin, and status counts |

Dashboard responses include `storage: "postgresql"`, `dataSource: "synthetic"`, `currency: "INR"`, `moneyUnit: "paise"`, and `reportingMonth: "2026-10"`. Money fields have a `Paise` suffix. All calculations run on the backend; the frontend formats results as INR and margins to two decimals. No client-side profitability calculation is used.

Frontend requests use relative `/api` URLs. Vite proxies these to `http://127.0.0.1:3086`. The compact indicator checks backend liveness **and database readiness** on load, every 10 seconds, and on **Check**, with a 5-second timeout. It displays backend connection and database readiness separately; a live Express process with inaccessible PostgreSQL is not shown as a healthy data service. Dashboard data loads separately on opening the page, **Refresh data**, or **Retry dashboard**, with an 8-second timeout. Successful health checks alone do not imply that dashboard data loaded successfully. Loading, error, empty-dataset and no-filter-match states are explicit. Failed dashboard loads hide totals rather than presenting stale or invented numbers.

All data endpoints read PostgreSQL through a connection pool and parameterized repository queries for the October 2026 reporting month; merchant simulation selects its stored baseline by ID and month. Database/configuration/schema/read failures return HTTP 503 with `code: "DATABASE_UNAVAILABLE"` and a safe explanation, never seed-array results. Calculation failures return a safe HTTP 500. Logs omit connection strings, credentials and raw database errors. All API responses disable caching.

## CSV import and export (Milestone 5)

Open http://127.0.0.1:5186/. The **Import merchant CSV** panel works even if dashboard loading fails, but preview/save require PostgreSQL. The application still supports **October 2026 only**; imports for other months are rejected explicitly. This milestone adds no reporting-period selector or schema migration.

1. Click **Download CSV template**, then choose the downloaded file using **CSV file**.
2. Click **Preview CSV**. Inspect the values in the horizontally scrollable preview. The summary counts valid/total records; errors identify the CSV row, field and reason. Row numbers are physical starting lines (header = row 1), including when a quoted field spans multiple lines.
3. **Confirm import** is enabled only for an entirely valid preview. Click it to save all rows together. The server issues a token for the exact previewed text and rechecks all validation and database conflicts before writing. Changing the file clears the preview. A backend restart requires a new preview.
4. Successful import reloads the dashboard and clears search/status/merchant selection so new records are immediately visible. Dashboard load failures retain the existing retry UI. If an import response is interrupted, preview the file again before retrying: its transaction may already have committed.

CSV is UTF-8, with an optional BOM, comma delimiters, and CRLF or LF endings. Quoted commas, embedded newlines, and escaped double quotes (`""`) are supported. Blank data lines are invalid records. Maximum file size is **1,000,000 bytes**, maximum **5,000 data rows**. All headers below are required exactly once; their order may vary, and unknown headers are rejected:

```csv
id,name,category,reportingMonth,gmvPaise,transactionCount,feeRevenuePaise,processingCostsPaise,refundHandlingCostsPaise,chargebackHandlingCostsPaise,fraudLossesPaise,supportCostsPaise
CSV_DEMO_001,"CSV Demo, Grocery",Grocery,2026-10,100000,10,2500,1000,100,100,0,300
```

Money is **integer paise**, not rupees; `100000` means INR 1,000. Transaction count is an integer count. Numbers must use plain non-negative integer notation from `0` through `9007199254740991`, without separators, decimals, leading zeroes, signs, spaces, or exponents. The sum of the five costs and the resulting portfolio sums must also stay within safe integer precision. Every field is required. ID/name/category must be nonblank without surrounding whitespace; IDs are limited to 64 characters for simulator compatibility. Reporting month must be valid `YYYY-MM` (year 0001–9999) and equal `2026-10`.

The existing database identity is **(merchant ID, reporting month)**. All occurrences of an in-file duplicate are marked invalid. A stored monthly key is a conflict even if its values are identical: reimporting never double-counts records. An existing merchant ID with different name/category is also a conflict, including merchants without an October aggregate. There is no overwrite, merge, skip-invalid, or partial-save option. Resolve all errors first. Writes use parameterized SQL and a single transaction with table locks; conflicts appearing after preview cause a fresh error preview and rollback. A mid-import failure rolls back merchant metadata and aggregates together. Existing rows are never updated.

The downloaded example adds one fictional merchant and INR 25 revenue, INR 15 costs, and INR 10 contribution if confirmed. It therefore changes your demo totals intentionally; automated tests never save it in the application schema. To preview without changing your original portfolio, stop before **Confirm import**.

**Dashboard export:** set **Search merchant** and **Profitability status**, then click **Export filtered results CSV** above Merchant results. Only the visible rows for October are included, with all source fields, costs, contribution, margin and status. Portfolio cards remain unfiltered. An empty filter result downloads headers only.

**Simulator export:** select a merchant, enter **Proposed fee rate (%)**, click **Simulate**, then **Export simulator comparison CSV**. It exports the current backend response: merchant ID/name/month, exact proposed rate, original and simulated values, differences and the scenario assumption. One row contains the current comparison. Column names identify original/simulated/difference values and their units, for example `originalFeeRevenuePaise`, `simulatedFeeRevenuePaise`, `differenceFeeRevenuePaise`, and `differenceContributionMarginPercentagePoints`. Columns ending in `TransactionCount` are integer counts. Unchanged metrics have zero difference; unavailable margins and categorical differences use `N/A`. Editing/resetting the rate or changing the merchant clears the export with the comparison. Simulations remain separate from stored baseline data.

Both exports use the exact backend results already shown by React; no profitability or scenario recalculation occurs during export. CSV preserves integer paise and full numeric precision, while the screen formats INR/percentages. Text fields beginning with spreadsheet formula characters are prefixed with an apostrophe in exports. Exports are result reports, not import templates (their extra columns are deliberately rejected by import).

| Endpoint | Contract |
| --- | --- |
| `GET /api/csv/template` | CSV attachment with header and one valid example |
| `POST /api/csv/preview` | JSON `{ "csv": "<file text>" }`; returns `rows`, `errors`, `validRows`, `totalRows`, and a `previewToken` only when valid |
| `POST /api/csv/import` | JSON `{ "csv": "<same file text>", "previewToken": "<token>" }`; returns `importedRows`/`reportingMonth`; HTTP 409 with an updated `preview` for revalidation conflicts |

Malformed requests return 400, oversized request bodies 413, and unavailable database/write failures 503. The JSON transport body limit is 2 MB; the decoded CSV limit is 1,000,000 bytes. All responses are uncached. Export files are generated locally from the loaded dashboard/comparison data.

Milestone 5 verification on **2026-11-26 (Asia/Calcutta)**: `backend npm.cmd test` **46 passed**; `backend npm.cmd run test:db` **10 integration checks passed (11 entries including parent)**; `frontend npm.cmd run test:e2e` **17 passed** in headless Edge; `frontend npm.cmd run build` **passed**. Database and browser import writes used fresh random schemas with owner-checked cleanup. Tests cover quoted fields, invalid files/headers/values/periods, duplicate identities, stored metadata conflicts, concurrent/repeated imports, stale previews, mid-transaction rollback, confirmation, automatic dashboard refresh, template download and downloaded export values. The live October database remains **12 merchants; INR 154,000 revenue; INR 128,900 costs; INR 25,100 contribution; 5 loss-making merchants**. No checks were blocked.

## Storage model and precision

`merchant_app.merchants` stores merchant ID/name/category. `merchant_app.merchant_monthly_aggregates` stores a first-of-month date, GMV, transaction count, fee revenue and all five cost categories. `(merchant_id, reporting_month)` is the primary key and merchant ID is a foreign key. Text metadata must be non-empty; required values are not nullable.

Money is stored in an integer **BIGINT domain** constrained to `0..9007199254740991`, the application's safe integer range. Transaction counts use the same non-negative integer domain. A database constraint also limits the sum of the five costs to that range, using numeric intermediates to avoid overflow in the constraint itself. Negative, missing, fractional textual inputs, invalid dates, duplicate month keys and orphan merchants are rejected. No floating-point money columns are used.

The repository explicitly reads database integers as decimal text, checks them with BigInt, then converts to Number only within the safe range. It performs no global lossy PostgreSQL type-parser overrides. Portfolio sums retain the existing overflow guards. Parameter values never become SQL text; schema identifiers are restricted to `merchant_app` and internally generated test-schema names.

Profitability, explanation and exact pricing logic remain independent of SQL/storage. `sampleMerchants.js` is now used **only by the explicit seed command and test fixtures**. The server never imports sample arrays as a repository. Reporting metadata identifies the data as synthetic even though it is persisted. Simulations remain read-only hypothetical calculations and do not insert or update scenario/baseline records.

## Rule-based explanations

Each merchant includes `insights` calculated by the backend. These describe contribution status, the exact revenue shortfall for loss-making merchants, processing-only and all-cost coverage, and the largest recorded cost category with its percentage of total costs. Ties are disclosed. Zero total cost returns no largest category and N/A cost shares, avoiding division by zero. Coverage includes equality.

Review suggestions follow explicit rules: zero revenue prompts a review of the recorded zero; zero costs prompt a completeness review; uncovered processing costs prompt a joint review of recorded charges and fee revenue; coverage of processing but not all costs prompts review of the remaining categories and shortfall. The largest category may be reviewed for composition. These suggestions do not imply that a cost is abnormal or the proven cause of losses. No benchmark or causal evidence is available. The UI labels this **Rule-based insights**, explicitly **not AI predictions**.

## Pricing simulator

Select a merchant, enter **Proposed fee rate (%)**, and choose **Simulate**. **Reset** clears the input, results, and errors. **Use break-even rate** fills the backend's upward-rounded rate and immediately simulates it. Existing table filters, baseline merchant records, and portfolio totals are unaffected.

`POST /api/pricing/simulate` accepts JSON:

```json
{"merchantId":"M001","proposedFeeRatePercent":"2.25"}
```

The rate is deliberately a **decimal string**, preserving its precision for validation and exact conversion. Send `"2.25"`, not a JSON number. Use plain decimal notation with one to three integer digits and optionally one to four fractional digits, within **0% to 100% inclusive**. Blank strings, spaces, signs, scientific notation, decimal commas, missing values, non-string values, negative rates, rates above 100, and more than four fractional digits are rejected. For example, use `"0.5"` rather than `".5"`.

The endpoint loads baseline data server-side by merchant ID. Client-supplied costs, GMV, or baseline revenue are ignored. The proposed fee replaces **all** existing fee revenue with a simplified percentage-of-GMV fee; it is not an increment added to current revenue. GMV, transaction count, all five costs, and the reporting month remain fixed. The existing calculation module computes scenario contribution, margin and status.

The response includes synthetic metadata, `merchantId`, normalized `proposedFeeRatePercent`, full calculated `baseline` and `scenario` records, integer `contributionChangePaise`, and an `assumption` string. Validation errors return HTTP **400**, unknown merchant IDs return **404**, and oversized JSON bodies return **413** (16 KB limit). Invalid stored source data remains a server error. Responses are uncached.

Try through Vite in PowerShell:

```powershell
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:5186/api/pricing/simulate' -ContentType 'application/json' -Body '{"merchantId":"M001","proposedFeeRatePercent":"2.25"}'
```

### Formulas and exact precision

```text
Rate units = proposed percent * 10,000 (parsed as decimal text, using integers)
Scenario fee revenue in paise = round_half_up(GMV paise * rate units / 1,000,000)
Scenario contribution = scenario fee revenue - unchanged attributable cost
Contribution change = scenario contribution - baseline contribution
Current effective fee rate (%) = existing fee revenue / GMV * 100
Break-even fee rate (%) = total attributable cost / GMV * 100
Break-even action rate units = ceil(total attributable cost paise * 1,000,000 / GMV paise)
```

Rate parsing, multiplication, rounding and break-even ceiling use **BigInt** intermediates. Scenario revenue is rounded **once**, to the nearest paise, with an exact half paise rounded **up**. Because all revenue inputs are non-negative, this is `floor((GMV * rateUnits + 500000) / 1000000)` using integer division. Money is converted to Number only after checking safe integer bounds, and the existing calculation module validates money/cost sums. Contribution change is also checked for safe integer bounds. Percentages for display may be floating point; they are never used to calculate scenario money or the break-even action rate.

Current rate is labelled **effective**, not a known contractual rate. Displayed reference percentages are approximate (six decimal places); the actionable rate is an exact decimal string at four decimal places. The break-even action rounds **up**, never down, and the backend simulates that rate to verify contribution is non-negative. It may leave a small positive contribution due to rate precision. If the mathematical required rate exceeds 100%, the UI explains this and disables the break-even action rather than clamping it; other supported rates may still be simulated. This check uses exact integers, including tiny excesses above 100%.

For zero GMV, effective and break-even rates are `null`/N/A and percentage simulation is disabled with an explanation; the API also rejects it. Zero revenue with positive GMV has an effective rate of 0% and may be simulated. Zero costs with positive GMV have a verified 0.0000% break-even rate. If scenario revenue is zero, scenario margin is null/N/A, including zero-cost break-even scenarios.

Independently checked example: Cedar Basket has INR 12,50,000 GMV, INR 25,000 baseline revenue and INR 16,000 costs. At 2.25%, new revenue is INR 28,125, contribution INR 12,125, and contribution change **+INR 3,125**. Amber Thread's break-even action uses 2.0809%, producing revenue INR 14,150.12 against INR 14,150 costs: contribution **INR 0.12**.

### Scenario assumptions and request safety

The comparison shows before/after revenue, unchanged costs, contribution, margin, status, and contribution change in INR. Results include this assumption:

> Scenario assumes unchanged payment volume and costs, with all fee revenue replaced by the proposed percentage-of-GMV fee. Merchant behaviour is not predicted.

This is a static hypothetical comparison, not a forecast, a contractual price recommendation, or a saved pricing change. Typing in the rate, resetting, closing details, changing merchants, filtering away a selection, or refreshing the dataset clears the old scenario. Requests have an 8-second timeout; cancellation and request identity checks prevent late responses from appearing for a newer rate or another merchant. Loading and server validation/error states are displayed explicitly.

## Synthetic dataset and definitions

The deterministic fixture contains 12 fictional merchants in grocery, apparel, books, electronics, dining, travel, wellness, home and craft, digital goods, education, and flowers. Every row covers the same calendar reporting month, **October 2026 (`2026-10`)**, and represents merchant-level monthly aggregates rather than individual transactions. It is demo data, not a model of actual merchant performance.

| Input | Definition |
| --- | --- |
| `id`, `name`, `category`, `reportingMonth` | Unique fictional merchant identifier, display name, category, and month in `YYYY-MM` format |
| `gmvPaise` | Processed payment volume (GMV); **not payment-company revenue** |
| `transactionCount` | Non-negative integer count of processed transactions in the month |
| `feeRevenuePaise` | Fees earned by the payment company, distinct from merchant sales/GMV |
| `processingCostsPaise` | Attributable processing/network costs |
| `refundHandlingCostsPaise` | Refund handling fees only; excludes refunded purchase amounts |
| `chargebackHandlingCostsPaise` | Chargeback handling fees only; excludes fraud principal counted below |
| `fraudLossesPaise` | Fraud losses actually borne by the payment company; excludes handling fees |
| `supportCostsPaise` | Attributable merchant support costs, excluding all other listed costs |

The **five cost categories are mutually exclusive**: each attributable cost is assigned once, never to two categories. The original scope referred to six categories; the confirmed milestone definition uses the five explicitly listed categories above.

All source money is stored as **non-negative integer paise** (`100 paise = INR 1`). Calculations reject missing values, nulls, strings, fractions, negatives, non-finite values, and numbers beyond JavaScript safe integer precision. Transaction counts follow the same integer validation. Metadata is required; portfolio inputs must have unique IDs and one reporting month. Summation overflow is rejected rather than rounded silently. Contribution is a derived value and may be negative.

### Calculation assumptions

```text
Total attributable cost = processing + refund handling + chargeback handling + fraud losses + support
Contribution = fee revenue - total attributable cost
Contribution margin (%) = contribution / fee revenue * 100
Portfolio margin (%) = total contribution / total fee revenue * 100
```

Margins are `null` when fee revenue is zero and display **N/A**, including zero-revenue break-even merchants. Positive contribution means `profitable`; negative means `loss-making`; exactly zero paise means `break-even`. Classification uses exact integer contribution, with no rounding tolerance. Portfolio margin is calculated from totals, never as an average of merchant margins. Percentage values remain unrounded in the API and are rounded only for display.

GMV and transaction count are descriptive inputs; neither is used as payment-company revenue or as the margin denominator. Contribution here is before unallocated company overhead and other costs outside the five specified categories, and is not company net profit. No taxes, pricing projections, or additional cost allocations are inferred.

Sample portfolio checks: fee revenue **INR 1,54,000.00**, attributable cost **INR 1,28,900.00**, contribution **INR 25,100.00**, margin **16.30%**; **5 profitable, 5 loss-making, and 2 break-even** merchants. Brightbridge Learning has zero fee revenue with positive costs (loss-making); Harbor Petals has zero fee revenue and zero costs (break-even). Juniper Table is exact break-even with nonzero revenue.

## Configuration and port conflicts

The backend requires its ignored `.env` with application credentials. The bootstrap preserves any existing `PORT` and adds missing database settings. Defaults exist for non-secret local host, port, database and role; a real application password is required. Backend runtime/CLI commands load `.env` with Node's native env-file support. Shell environment variables take precedence, so avoid stale overrides. Frontend defaults still work without a frontend `.env`.

| File | Variable | Local value / meaning |
| --- | --- | --- |
| `backend/.env` | `PORT` | `3086` |
| `backend/.env` | `DB_HOST` | `127.0.0.1` |
| `backend/.env` | `DB_PORT` | `5432` |
| `backend/.env` | `DB_NAME` | `merchant_intelligence` (enforced project database) |
| `backend/.env` | `DB_USER` | `merchant_intelligence_app` (enforced restricted login) |
| `backend/.env` | `DB_PASSWORD` | Locally generated secret; never print or commit it |
| `frontend/.env` (optional) | `DEV_PORT` | `5186` |
| `frontend/.env` (optional) | `API_PROXY_TARGET` | `http://127.0.0.1:3086` |

Pool limits: five connections, two-second connection timeout, five-second query/statement timeout, ten-second idle timeout. The pool closes during normal SIGINT/SIGTERM shutdown and test/CLI cleanup.

Inspect ports without stopping applications:

```powershell
Get-NetTCPConnection -State Listen | Sort-Object LocalPort | Select-Object LocalAddress, LocalPort, OwningProcess
```

Restart only the relevant project service after changing its `.env`. Keep ports 3086/5186 unless an intentional configuration change is agreed. Database authentication has not been weakened and must not be changed to `trust` to bypass a password prompt. Local `.env` files are ignored by Git; examples use placeholders. Never put database credentials in frontend files or variables prefixed with `VITE_`.

## Verify and build

With both services running, use another PowerShell terminal:

```powershell
Invoke-RestMethod 'http://127.0.0.1:3086/api/health'
Invoke-RestMethod 'http://127.0.0.1:5186/api/health'
Invoke-RestMethod 'http://127.0.0.1:5186/api/ready'
Invoke-RestMethod 'http://127.0.0.1:5186/api/merchants'
Invoke-RestMethod 'http://127.0.0.1:5186/api/portfolio'
Set-Location 'C:\Software Project\frontend'
npm.cmd run build
```

Both liveness requests should report `status` as `ok`; readiness must separately report `ready`. If PostgreSQL is stopped or configuration/schema is invalid, liveness remains available while readiness and data endpoints return 503. After resolving it, use **Check** and **Retry dashboard** or refresh the page. The production build is written to `frontend/dist` (ignored by Git).

For an optional local build preview, leave the backend running and run:

```powershell
Set-Location 'C:\Software Project\frontend'
npm.cmd run preview
```

The local preview is at http://127.0.0.1:5187/ and uses the same API proxy configuration. If that preview port is occupied, select an unused one with `npm.cmd run preview -- --port 5188`. Vite preview is a local verification tool. The static build needs an API server. For public use, Express serves this build and /api together using the deployment setup above.

## Tests

Backend calculation, validation, dataset and isolated HTTP unit tests use Node's built-in runner and isolated automatically assigned test ports. These tests do not need the development services running:

```powershell
Set-Location 'C:\Software Project\backend'
npm.cmd test
```

Real PostgreSQL integration tests use the restricted app login and a fresh random `mpi_test_<32-hex-digits>` schema inside `merchant_intelligence`. They verify that the generated name did not already exist, never migrate/seed/update the application schema, and remove only their own schema after checking its owner. No separate administrator or test password is stored. Tests fail instead of silently skipping if the database or credentials are unavailable:

```powershell
Set-Location 'C:\Software Project\backend'
npm.cmd run test:db
```

The eleven database checks (twelve Node test entries including the parent) cover migration replay/checksum validation, hosted demo preparation and exact-record verification, seed repeatability and preservation of edits, transactional rollback, constraints, safe repository reads, expected portfolio/Amber results, parameterized IDs, stored-data API reads, unchanged simulation baselines, fresh pool reads, missing schema, and a real refused connection. Outage tests use a separate isolated pool pointed at an unused port; they do not stop PostgreSQL or change live configuration. Interrupted tests can leave only a randomly named test schema; normal cleanup was verified to leave none.

For browser tests, start both project services first using the commands above. Playwright uses the locally installed Microsoft Edge in headless mode; no global browser install is performed. The tests use the existing services and do not restart them:

```powershell
Set-Location 'C:\Software Project\frontend'
npm.cmd run test:e2e
```

If Edge is not installed on another machine, install it or change `channel` in `frontend/playwright.config.js` to an available Playwright browser. For a custom frontend port, set `$env:TEST_BASE_URL = 'http://127.0.0.1:YOUR_PORT'` before running the tests. Browser reports are ignored by Git.

Historical verification for **Milestone 6 on 2026-12-03 (Asia/Calcutta)**: **46 backend tests passed**, **10 PostgreSQL integration checks passed (11 Node entries including parent)**, **19 browser tests passed** in real headless Microsoft Edge, and **production build passed**. Compared with the Milestone 5 baseline (46 / 10 / 17), two navigation regressions now verify laptop/mobile detail visibility and focus restoration. The expanded isolated CSV workflow checks field-specific errors, template download, explicit import, all refreshed totals, repeated-file rejection, all five filtered loss rows against the screen, Amber Thread's loss explanation and comparison CSV values, responsive comparison access, and complete stored-merchant/portfolio immutability after simulation. Existing Cedar export checks remain. Browser screenshots were visually inspected at 1366 x 768 and 390 x 844. The application portfolio still exactly matches the original 12 stored fixtures and expected totals; no temporary test schemas remain. No required check was blocked.

Error/empty browser scenarios intercept requests inside the test browser; they do not interrupt the backend. Database/browser import writes use fresh random schemas and owner-checked cleanup. No application-schema migration, seed, or import was run during verification.

## Layout

```text
backend/
  .env.example
  package.json / package-lock.json
  src/
    server.js                      # Listener; original port preserved
    app.js                         # Express application and API routes
    domain/profitability.js        # Pure validation and calculation functions
    domain/explanations.js         # Transparent rule-based insights
    domain/pricing.js              # Exact rate arithmetic, simulation, references
    data/sampleMerchants.js        # Deterministic fictional monthly aggregates
    repositories/merchantRepository.js  # Parameterized PostgreSQL reads
    reporting.js                       # Selected reporting month
    db/database.js                     # Restricted lazy connection pool
    db/migrate.js                      # Transactional version/checksum runner
    db/seed.js                         # Explicit transactional insert-only seed
  migrations/001_initial.sql
  scripts/bootstrap.js                 # Local admin setup; secret only on stdin
  scripts/setup-database.ps1            # Optional hidden-prompt wrapper
  scripts/migrate.js
  scripts/seed.js
  integration/database.integration.js  # Fresh-schema real PostgreSQL checks
  test/
    profitability.test.js
    pricing.test.js
    api.test.js
    database.test.js
frontend/
  .env.example
  index.html
  package.json / package-lock.json
  vite.config.js
  playwright.config.js
  src/
    App.jsx
    HealthIndicator.jsx
    MerchantDetails.jsx
    PricingSimulator.jsx
    format.js
    main.jsx
    styles.css
  tests/dashboard.spec.js
  tests/pricing.spec.js
.gitignore
PROJECT_STATUS.md
README.md
```

`package-lock.json` files record resolved dependencies for repeatable `npm.cmd ci` installs. `.gitignore` excludes dependencies, build outputs, local environment files, editor folders, and logs. No Git commits are created by this setup.

## Scope and references

Authentication, saved scenarios, additional reporting periods, and academic submission materials are deferred. The public deployment is live with import saves disabled; see its URL, verification and expiry above. The pure calculation modules do not depend on PostgreSQL or Express. See `PROJECT_STATUS.md` for completed checks and proposed next steps.

Configuration references: [Vite server options](https://vite.dev/config/server-options), [Vite environment variables](https://vite.dev/guide/env-and-mode), and [Express routing](https://expressjs.com/en/5x/starter/basic-routing/).
