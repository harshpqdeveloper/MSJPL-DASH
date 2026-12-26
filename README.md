# M Suresh Jewellery — Production &amp; Casting Dashboard

A browser-based dashboard for jewellery WIP (work-in-progress) data. Drop the production
**XLSX** export into the project's `excel/` folder — any user on the company network who
opens the web page instantly sees:

- KPI cards: ordered, balance, **casting pcs**, **casting weight**, metal-at-risk, overdue %
- **Casting plan — month × metal** (Balance Qty · Casting pcs · Casting weight), like the customer's sheet
- **By metal** breakdown, with a toggle between **Column T (Karat_Type, as entered)** and **Karat code (complete)**
- Production **funnel** with automatic bottleneck detection
- **Delivery aging**, **balance by party**, **product mix**, and a **most-overdue orders** table
- Live **Party / Metal / Category** filters

**No upload step.** The dashboard automatically reads the most-recently-modified `.xlsx`/`.xls`
file inside `excel/` and reloads on its own (checks every few seconds) whenever that file is
replaced or a newer one is added — just overwrite the file to update the numbers.

**Privacy:** the Excel file is read on the same machine serving the dashboard, and parsed
inside the requesting browser. Nothing is uploaded to the internet. This matters for
sensitive jewellery/gold data.

---

## Login & users

The dashboard asks for an **ID and password** before it shows anything, and the Excel data
API (`/api/excel/*`) refuses requests without a valid session.

- **Admin** signs in with `ANALYTICS_ADMIN_EMAIL` / `ANALYTICS_ADMIN_PASSWORD` (the same login
  as `/analytics`). The admin opens **`/admin`** (or *Account → Manage users*) to add users,
  reset a password, or remove a user. New passwords are generated automatically and shown
  once — copy them and send them to the person.
- **Users** are stored in the private Supabase bucket as `auth/users.json` (passwords are
  hashed). Removing a user or resetting their password signs them out within ~30 seconds.
- **Admin rights:** on `/admin` (sidebar → Admin → *Users & access*) an admin can **Make admin** /
  **Remove admin** for any user. Users with admin rights can do everything on `/admin` (add/remove
  users, reset passwords, give section access, make other admins) and open Diamond & LGD Inventory,
  Store Operation and Parent Wise without a section password — but not `/analytics`, which stays with the main admin login above.
  Nobody can change their own admin rights or remove their own account, and the main admin login
  can't be changed from `/admin`. Changes take effect within ~30 seconds, without signing in again.
- Sessions last 12 hours. Required env vars (locally in `.env`, and on Vercel):
  `ANALYTICS_ADMIN_EMAIL`, `ANALYTICS_ADMIN_PASSWORD`, `ANALYTICS_SESSION_SECRET`,
  `SUPABASE_URL`, `SUPABASE_SECRET_KEY`.
- **Sign-in page** (`src/auth/LoginPage.jsx`; styles and animations in `loginCss.js`): full-screen
  welcome section | **M. SURESH** logo (`BrandLogo.jsx`, drawn from the original logo with the name in
  capitals) + sign-in card | animated office building with floating charts and a diamond
  (`LoginIllustration.jsx`, follows the mouse slightly), over an animated background
  (`LoginBackground.jsx`). Plain CSS animations, no extra library. Everything stands still for people
  whose computer is set to "reduce motion", and the background pauses while a popup is open. **Forgot ID or
  Password?** opens a popup (`ForgotCredentialsModal.jsx`) naming the admins who can help. It
  resets nothing. Its **Contact Admin** button closes the popup; to make it call or email
  someone, set `VITE_ADMIN_CONTACT_URL` to a `tel:`, `mailto:` or `https://` link (in `.env`
  and on Vercel; it is built into the page, so it is public).

---

## How the numbers are calculated (for reference)

- **Casting pcs** = sum of stage columns **AE:AM** (SO, PMDR, PWAX-A/B, PWAX, PWXST, PWBGD, PWBGD-LGD, PTRI) — this is column **AN**.
- **Casting weight** = **UnitWeight (col Z)** × **Casting pcs (AN)** — this is column **AO**.
- **Metal** — two modes: **Column T** (`Karat_Type`, exactly as typed; blank → "Unspecified"), or **Karat code** (G→Gold, P→Platinum, SL925→Silver; classifies every row).
- **Month** = production delivery date (`Prd Delv Dt`); July is split at the 15th.
- The header row is auto-detected (works whether headers are on row 1 or row 2).

---

## Diamond & LGD Inventory page

The sidebar's **Diamond & LGD Inventory** page reads the nightly auto-report, separately from
the production Excel above:

- **Source:** the newest `DIA & LGD STOCK SUMMARY dd.mm.yyyy.xlsx` under
  `\\192.168.2.20\Automation\Auto_Report\Dia & LGD Inventory Report` (the office PC's
  `V:\Auto_Report\Dia & LGD Inventory Report`). In the newest day folder, the file in the folder
  itself or its `With Value\` subfolder — whichever was saved last — is used: the afternoon run
  saves into `With Value\`, the end-of-day report straight into the day folder. Day folders moved
  into month folders such as `NOV 26` count too; days whose folder has no summary file are skipped. Change the location with `inventoryFolder` in `jemmy.config.json`
  (or the `INVENTORY_DATA_FOLDER` env var), then restart the server. (Until 24 Dec 2026 the
  report was in `\\192.168.2.20\stk\PRAMOD\DAILY REPORT 26-27\Auto_Report`.)
- **Figures:** the SUMMARY sheet's number cells are blank in the export, so they're rebuilt from
  the report's detail sheets — WIP In Bag studded ← `Dia In bag` / `LGD In bag`, WIP Loose ←
  `Dia Loose Stk` / `LGD Loose Stk` (weight = sum of **Weight**; value = **Weight × Rate**, since
  the Value column is blank), Advance Export ← `Advance Export` sheet (`DiamondWt`/`DiamondCost`,
  `LGDWt`/`LGDCost`, invoice rows only — its totals row is skipped).
- **Office server** (`npm run dev` / `npm run preview`): reads the report straight from the share,
  so that PC must be able to open the network folder.
- **Vercel site**: the cloud can't reach the office share, so an office PC uploads each new report.
  **Recommended:** double-click **`install-inventory-sync-task.bat`** once. It creates the Windows
  scheduled task "MSJPL Inventory Sync", which **every minute** (while that Windows user is signed
  in, also when the PC is locked) runs a hidden check and uploads as soon as a new or re-saved report
  is there, so it reaches the website within about a minute — nothing has to stay open, it survives
  restarts, and it doesn't depend on the dashboard automation. A check with nothing new only lists
  the share (about a second, no download); what the website has is remembered in
  `logs\inventory-sync-state.json` and re-checked hourly. A report still being written is retried on
  the next run; if the share can't be reached, the website keeps the last report. Last result:
  `logs\inventory-sync.log`. Remove it with `schtasks /Delete /TN "MSJPL Inventory Sync" /F`.
  (Until 22 Dec 2026 the AutoHotkey script `DashBoard_Report.ahk` uploaded it as its STEP 0; the new
  "JemmySoft Report Automation" program doesn't.) Alternative: keep **`start-inventory-sync.bat`**
  (`npm run sync:inventory`) open in a window. Either way it uploads the computed totals
  (`<bucket>/inventory/latest.json`) and the report file itself (`<bucket>/inventory/report.xlsx`, for
  the download button) to the private Supabase bucket; the Vercel page reads them from there. Uses the
  same `SUPABASE_URL` / `SUPABASE_SECRET_KEY` from `.env` as the Excel Auto Sync.
  `npm run sync:inventory -- --once` checks and uploads once.
- **Who can open it:** the admin decides per user on **/admin** (sidebar → Admin → *Users & access*).
  Each user the admin gives access to gets their **own inventory password** (set or generated by the
  admin, shown once), asked on top of their normal login. Users without access don't see the menu
  item, and the server refuses them the page's data and Excel download. The admin always has access
  without an inventory password. A user's unlock ends after 12 hours, on logout, with **Lock**, or when
  the admin gives them a new inventory password or removes their access. Stored with the users in
  Supabase (`auth/users.json`, hashed). Code: `lib/inventoryLock.js`, `lib/userAuth.js`.
- **Download Excel** button (next to the report name): signed-in users get the report file —
  straight from the share on the office server, or via a 60-second signed link on Vercel.
- Code: `lib/inventoryFile.js` (find + parse), `lib/inventoryApi.js` (endpoints + cloud copy),
  `vite-inventory-plugin.js`, `api/inventory/[action].js`, `lib/inventoryLock.js`,
  `scripts/sync-inventory.mjs`, `src/inventory/`.

---

## Store Operation

Sidebar → **Store Operation** opens three reports (read from the `ACC STORE REPORT` folder): **Stock Ledger**, **Material Receipt** and
**Consumption Register**, each with KPI cards, a category-wise chart, a searchable table and
Excel / PDF export.

- **Who can open it:** exactly like Diamond & LGD Inventory — hidden from everyone except the users
  the admin gives access to on **/admin** (*Store Operation access* column). Each of them gets their
  **own Store Operation password** (set or generated by the admin, shown once), asked after their
  normal login; admins always have access without it. Enforced on the server: without access the
  data endpoints answer 403 and send no figures. The unlock ends after 12 hours, on logout, with
  **Lock**, or when the admin sets a new password or removes access. Code: `lib/accStoreLock.js`
  (shared rules in `lib/sectionLock.js`, passwords in `lib/userAuth.js` → "Protected sections").

- **Where the files go:** `ACC STORE REPORT\DD-MM-YYYY\` inside this project folder (change it with
  `accStoreFolder` in `jemmy.config.json` or the `ACC_STORE_FOLDER` env var). The three Excel reports
  can sit directly in the day folder or in report sub-folders; they're recognised by file name
  (`…Stock Ledger…`, `…Material Receipt…`, `…Consumption…`) or, failing that, by the title inside the
  sheet. Excel's `~$` lock files are ignored. The folder is git-ignored — never commit it.
- **Which day:** only folders whose **name** is a real `DD-MM-YYYY` date count (not the folder's
  created/modified time). The newest is shown by default; the **Report date** picker shows older days
  (all three reports switch together). The page re-checks every minute, so a new day folder appears
  by itself; **Refresh** re-reads immediately.
- **What's shown — only the approved columns:** Stock Ledger *Category Description · Closing · Value*;
  Material Receipt and Consumption *Description · Qty · Net Amount*. Totals are the Excel's own
  **Grand Total** row (recognised by that text, never counted as a category) and are cross-checked
  against the sum of the categories; a mismatch is flagged on screen. Blank rows, the receipt
  report's second header row and numbers stored as text are handled. A missing or unreadable report
  shows its own message without affecting the other two.
- **Status:** green = all three loaded · yellow = one or more not available · red = loading failed.
- **Values are Indian rupees** (Stock Ledger *Value*, Receipt/Consumption *Net Amount*), shown as
  `₹12,34,567.89`; quantities `1,23,456.78` (Indian grouping). The currency is set in one place,
  `src/accStore/accStoreFormat.js` (plus the Excel format in `accStoreExport.js`).
- **Exports:** Excel (Indian number format) and PDF (the browser's print dialog → *Save as PDF*),
  with only the approved columns, every category and the Grand Total.
- **Office server:** runs inside the dashboard server (`npm run dev` / `npm run preview`) and reads
  the folder directly — there's no separate data service to start.
- **Website (Vercel):** the cloud can't read this PC's folder, so the office PC uploads each day's
  **parsed figures** (not the Excel files, no PC paths) to the private Supabase bucket:
  `<bucket>/acc-store/index.json` (the list of days) and `<bucket>/acc-store/days/DD-MM-YYYY.json`.
  **Automatic:** the Windows scheduled task **"MSJPL ACC Store Sync"** (set up once with
  `install-acc-store-sync-task.bat`) checks the folder **every minute** with no window
  (`scripts\acc-store-sync-task.vbs`), also while the PC is locked, as long as this Windows user is
  signed in. A new day folder or a re-saved report reaches the website within about a minute (the
  open page picks it up on its next 1-minute check, or at once with **Refresh**). Only days whose
  figures changed are sent; a brand-new folder waits until a report is in it, and a file still
  being copied is retried on the next run; a day folder that is deleted disappears from the website
  too. Last check: `logs\acc-store-sync.log`; every upload: `logs\acc-store-uploads.log`. Upload
  right now by hand: `npm run sync:acc-store -- --once` (without `--once` it keeps checking every
  minute in a window). Remove the task with `schtasks /Delete /TN "MSJPL ACC Store Sync" /F`. Same
  `SUPABASE_URL` / `SUPABASE_SECRET_KEY` from `.env` as the other syncs, same per-user access and
  passwords as on the office server.
- **Making the reports (Acc report program):** `Acc_Report_Automation.exe` drives Acc.exe on the
  screen, so it **can't work while the PC is locked** (it fails in a couple of seconds). It is
  started through **`run-acc-report-if-missing.bat`** (`scripts/run-acc-report.mjs`), which:
  checks yesterday and the 2 days before and does nothing for a day that already has all three
  reports (only the missing ones are made otherwise); skips at once when the PC is locked; always
  starts the program with `run`, so it never waits for Enter; runs one copy at a time; and stops
  trying a day after 3 failed attempts while unlocked (then run the Acc program by hand).
  It is started from two places:
  1. The JemmySoft automation (`%USERPROFILE%\Desktop\config\settings.json`) as its **last**
     program: JemmyDashboard.exe → `sync-once.bat` → `run-acc-report-if-missing.bat`. A failed
     program stops the rest of the list, so the website upload comes before the A/C step.
  2. The Windows scheduled task **"MSJPL Acc Report Retry"** (set up once with
     `install-acc-report-retry-task.bat`): when this user **unlocks the PC**, at log-on and **every
     hour at :30**. It waits while the JemmySoft automation is in the middle of a run (both use the
     screen). Acc.exe and Excel windows show for about a minute while it makes the reports.
  Once the files are in the folder, "MSJPL ACC Store Sync" puts them on the website within a minute.
  History: `logs\acc-report-run.log` (last task run: `logs\acc-report-retry.log`). Remove the task
  with `schtasks /Delete /TN "MSJPL Acc Report Retry" /F`.
- Code: `lib/accStoreFile.js` (find + parse), `lib/accStoreApi.js` (`/api/acc-store/dates`, `/report`),
  `vite-acc-store-plugin.js`, `lib/accStoreCloud.js` + `api/acc-store/[action].js` (website),
  `scripts/sync-acc-store.mjs`, `scripts/run-acc-report.mjs`, `src/accStore/`.

---

## Parent Wise

Sidebar → **Parent Wise** (below Store Operation) shows the **Summary sheet** of the daily
*Inventory Parent Wise* report: KPI cards from its Grand Total row, a parent-wise comparison chart
(any column, Top 5 / Top 10 / All, exact value, share and rank on hover), key highlights, the share
held by the top parents, a profile of one parent across every column, and the full Summary table
(original column names, search, sort, paging, sticky header, Grand Total row, Excel export).

- **Only the Summary sheet** is read and shown. The report's *Details* and *AdvanceExport* sheets are
  never read, uploaded or displayed. The original reports are only read, never changed.
- **Who can open it:** exactly like Diamond & LGD Inventory and Store Operation — hidden from everyone
  except the users the admin gives access to on **/admin** (*Parent Wise access* column), each with
  their **own Parent Wise password**; admins always have access without it. Enforced on the server
  (403 and no figures without access). Code: `lib/parentWiseLock.js` (shared rules in
  `lib/sectionLock.js`).
- **Where the files are:** `\\192.168.2.20\Automation\Auto_Report\Inventory_Parent_Wise` (the office
  PC's `V:\Auto_Report\Inventory_Parent_Wise`), one file per day named like
  `InventoryParentwise26 Dec 2026.xlsx` (also accepted: `… 26 December 2026`, `… 26-12-2026`,
  `… 26.12.2026`, `… (1)`); files in one level of sub-folders count too. Change the
  folder with `parentWiseFolder` in `jemmy.config.json` or the `PARENT_WISE_FOLDER` env var.
- **Which day:** the date in the **file name** decides (if two files have the same date, the newest
  saved one wins). The newest readable day is shown by default; the **Report date** picker opens
  older days and everything on the page follows it. A file that is empty or was saved less than
  30 seconds ago is treated as still being copied and waits for the next check
  (`PARENT_WISE_SETTLE_MS`); a file that can't be read (e.g. half-copied) is listed as "(couldn't
  read)" and skipped until it reads correctly. When a day's report is **saved again** (it happens
  later in the morning), that day keeps showing its previous copy, on the office server and on the
  website, until the new save settles; it never disappears in between.
  The page re-checks every minute and at once when you come back to its tab, so a new day appears
  by itself; **Refresh** checks at once.
- **Columns follow the file:** the Summary header row is found by its *Parent Dept* column, so a day
  without *Sum of Dia Wt* / *Sum of LGD Wt* simply shows fewer cards and columns (the page says
  which are missing). Totals are the sheet's own **Grand Total** row, cross-checked against the
  sum of the parent rows; a mismatch is flagged on screen. Weights show 3 decimals, pieces none,
  in Indian number grouping.
- **Website (Vercel):** the office PC uploads each day's **Summary figures only** (no Excel files, no
  PC paths) to the private Supabase bucket: `<bucket>/parent-wise/index.json` and
  `<bucket>/parent-wise/days/DD-MM-YYYY.json`. **Automatic:** the Windows scheduled task
  **"MSJPL Parent Wise Sync"** (set up once with `install-parent-wise-sync-task.bat`) checks the
  folder **every minute** with no window (`scripts\parent-wise-sync-task.vbs`); a run that hangs
  stops itself after 2 minutes (Windows ends it after 10 at the latest), so the checks never stay
  blocked, and a check missed while the PC was off starts as soon as it can. Only changed days
  are sent; if the report folder can't be reached, the website keeps what it has. A day whose file
  is deleted disappears from the website too. The task runs while this Windows user is signed in
  (also when the PC is locked). Last check:
  `logs\parent-wise-sync.log`; every upload: `logs\parent-wise-uploads.log`. Upload by hand:
  `npm run sync:parent-wise -- --once`. Remove the task with
  `schtasks /Delete /TN "MSJPL Parent Wise Sync" /F`.
- **API:** `/api/inventory/parent-wise-dates`, `-report?date=DD-MM-YYYY`, `-unlock`, `-lock`. On
  Vercel these share the inventory function (`api/inventory/[action].js`, as the plan's function
  limit is reached); the inventory endpoints themselves are unchanged.
- Code: `lib/parentWiseFile.js` (find + parse), `lib/parentWiseApi.js`, `vite-parent-wise-plugin.js`
  (office server), `lib/parentWiseCloud.js` (website), `scripts/sync-parent-wise.mjs`,
  `src/parentWise/`.

---

## Prerequisites (install once on the server PC)

1. **Node.js LTS (v18 or newer)** — download from https://nodejs.org (Windows/Mac/Linux).
   Verify in a terminal / Command Prompt:
   ```
   node -v
   npm -v
   ```

---

## Option A — Quick start (recommended for a shop-floor server)

This builds an optimized production bundle and serves it (along with the small API that
reads `excel/`) so every user on the LAN can open it.

> Note: the dashboard needs its own tiny local API to find the latest Excel file, so it
> must be served with `npm run preview` (below) — a generic static-file server such as
> `npx serve` will **not** work, since it can't answer the `/api/excel/*` requests.

1. Unzip this project somewhere permanent, e.g. `C:\jewellery-dashboard`.
2. Open **Command Prompt / Terminal** in that folder.
3. Install and build:
   ```
   npm install
   npm run build
   ```
   This creates a `dist/` folder (a fast, minified static site).
4. Put the production WIP export into the `excel/` folder (create it if it isn't there),
   e.g. `excel/wip_export.xlsx`.
5. Serve the built app on the network (port 8080):
   ```
   npm run preview
   ```
   Leave this window open (or run it as a service — see below).

6. Find the server PC's LAN IP:
   - Windows: run `ipconfig` → look for **IPv4 Address** (e.g. `192.168.1.50`)
   - Mac/Linux: run `ifconfig` or `ip addr`

7. From **any PC/tablet on the same network**, open a browser to:
   ```
   http://192.168.1.50:8080
   ```
   (replace with your server's IP). The dashboard loads automatically — nothing to click.

---

## Option B — Run from source (easiest for testing / editing)

```
npm install
npm run dev
```
Vite prints a **Network** URL like `http://192.168.1.50:5173`. Share that with users on
the LAN. (Dev mode is fine for a few users; for many users prefer Option A.)

---

## Open the firewall (Windows server)

If other PCs can't reach the page, allow the port through Windows Firewall (run once, as Admin):
```
netsh advfirewall firewall add rule name="Jewellery Dashboard 8080" dir=in action=allow protocol=TCP localport=8080
```
(Use `5173` instead of `8080` if you're using Option B.)

---

## Keep it always running (so it survives reboots)

**Using PM2 (cross-platform, recommended):**
```
npm install -g pm2
pm2 start npm --name jewellery-dashboard -- run preview
pm2 save
pm2 startup      # follow the printed instruction so it auto-starts on boot
```
Manage it with `pm2 status`, `pm2 restart jewellery-dashboard`, `pm2 logs`.

**On Windows without PM2:** put `npm run preview` in a `.bat` file (run from the project
folder) and add it to **Task Scheduler** → "Run at startup".

---

## Remote access (users outside the shop network)

The app is a static site, so any of these work. Pick one:

1. **Company VPN (most secure):** users connect to the office VPN, then use the LAN URL
   (`http://192.168.1.50:8080`). Nothing else to configure.

2. **Cloudflare Tunnel (secure public URL, no port-forwarding):**
   ```
   npm install -g cloudflared        # or download cloudflared for Windows
   cloudflared tunnel --url http://localhost:8080
   ```
   It prints a public `https://<random>.trycloudflare.com` URL. For a permanent named
   tunnel with login protection, create a Cloudflare account and set up a named tunnel +
   Cloudflare Access (recommended if it's exposed to the internet).

3. **ngrok (quick temporary sharing):**
   ```
   ngrok http 8080
   ```
   Gives a temporary public URL. Good for demos; add auth for anything longer-term.

4. **Router port-forwarding:** only if you understand the security implications. Prefer a
   tunnel or VPN instead, and always put a login in front of it.

> Security note: this dashboard has no login of its own. If you expose it to the internet,
> put access control in front of it (Cloudflare Access, a VPN, or a reverse proxy with
> basic auth). On a trusted LAN, that isn't necessary.

---

## Updating the data

Just overwrite or add a file in `excel/` — no rebuild, no restart, nothing to click. The
dashboard polls every few seconds and picks up whichever `.xlsx`/`.xls` file in that folder
has the newest modification time. You can keep old exports there; only the newest is used.

**Website (Vercel):** the Windows scheduled task **"MSJPL Dashboard Sync"** (set up once with
`install-dashboard-sync-task.bat`) checks `excel\` every minute with no window
(`scripts\dashboard-sync-task.vbs` → `node scripts/sync-excel.mjs --once --if-changed`) and uploads
the newest file to `<bucket>/latest/latest.<ext>` if the website doesn't have it yet. So a new
dashboard reaches the website within about a minute, **even if a later step of the JemmySoft
automation run hangs or fails** (on 23 Dec 2026 the runs from 2 to 7 am made the dashboard but
never reached their own upload step). A file saved in the last 15 seconds, or an `.xlsx` that isn't
complete yet, waits for the next check. Last check: `logs\dashboard-sync.log`; what the website has:
`logs\excel-sync-state.json`. `sync-once.bat` (the automation's own upload step) still uploads every
time it runs. Remove the task with `schtasks /Delete /TN "MSJPL Dashboard Sync" /F`.

## Updating the dashboard's code

Edit files in `src/` (visuals in `Dashboard.jsx`, parsing/formulas in `parseWorkbook.js`),
then `npm run build` again and restart `npm run preview`.

## Visitor analytics

A private `/analytics` page tracks real visits to the dashboard (page, anonymous
visitor/session id, device/browser/OS, referrer — no names, no IP addresses) and shows KPIs,
a trend chart, device/browser/OS/traffic-source breakdowns, and a top-pages table. It's
reached by clicking the small, unlabeled icon in the dashboard's footer **three times
quickly** (or by going to `/analytics` directly) and is protected by a separate admin
password — normal visitors never see it, and the data API rejects requests without a valid
session, not just a hidden URL.

Visit data is stored in **Supabase** (Postgres) — the same project used for the Excel file.

**Setup (one-time):**

1. Set these environment variables (Vercel project settings, and/or a local `.env` file for
   `npm run dev`):
   - `SUPABASE_URL` / `SUPABASE_SECRET_KEY` — your Supabase project URL and service (secret)
     key. `SUPABASE_SERVICE_ROLE_KEY` is accepted as an alternative name for the key.
   - `ANALYTICS_ADMIN_EMAIL` / `ANALYTICS_ADMIN_PASSWORD` — the only credentials accepted
     at the `/analytics` sign-in form.
   - `ANALYTICS_SESSION_SECRET` — a random string used to sign the login session cookie
     (e.g. generate one with `openssl rand -hex 32`).
2. Create the analytics table (run once): open the Supabase dashboard → SQL Editor → paste
   and run [`supabase/analytics-setup.sql`](supabase/analytics-setup.sql). (`npm run db:migrate`
   just prints that SQL for you.)

After that, `npm run dev` / `npm run preview` and the Vercel deployment all track visits and
serve `/analytics` the same way — no separate backend to run.

## Project structure

```
jewellery-dashboard/
├─ excel/                  put the WIP .xlsx/.xls export(s) here — newest file wins
├─ index.html              app entry
├─ package.json            dependencies & scripts
├─ vite.config.js          dev/preview server config (LAN host enabled)
├─ vite-excel-plugin.js    tiny local API that finds the latest file in excel/
├─ vite-analytics-plugin.js  tiny local API mirroring /api/analytics/* for `npm run dev`
├─ scripts/
│  └─ migrate-analytics.mjs  one-time analytics_events table/index setup (`npm run db:migrate`)
├─ lib/
│  ├─ excelFile.js         shared logic behind /api/excel/*
│  ├─ analyticsDb.js       Postgres queries (event insert, KPI/trend/breakdown summary)
│  ├─ analyticsUA.js       hand-rolled User-Agent / referrer classification
│  ├─ analyticsAuth.js     admin password check + signed session cookie
│  └─ analyticsApi.js      shared /api/analytics/* request handlers
├─ api/
│  ├─ excel/               Vercel functions serving the Excel file (mirrors vite-excel-plugin.js)
│  └─ analytics/           Vercel functions for track/login/logout/session/summary
├─ src/
│  ├─ main.jsx             React bootstrap — routes "/" to App, "/analytics" to AnalyticsRoute
│  ├─ App.jsx              auto-loads the latest Excel file / loading / empty / error states
│  ├─ parseWorkbook.js     reads the XLSX and computes all metrics (AN, AO, metal, month, phase)
│  ├─ Dashboard.jsx        the full dashboard UI (footer holds the hidden analytics trigger)
│  ├─ ui.jsx               shared cards/panels/tooltips used by both the dashboard and analytics
│  └─ analytics/           FooterTrigger, trackVisit (client tracking), and the /analytics page
└─ dist/                   built static site (created by `npm run build`)
```

## Troubleshooting

- **"No Excel file found"** → make sure a `.xlsx` or `.xls` file exists directly inside the
  `excel/` folder (not a subfolder).
- **"Couldn't read that file"** → make sure it's the WIP export. The app looks for an
  `Order SrNo` column to locate the header row.
- **Casting shows 0 / "Missing columns" note** → the file doesn't contain the SO…PTRI stage
  columns (the older export started at PCAST). Use the newer export that includes wax/tree stages.
- **Metal split doesn't match Excel** → switch the "Metal grouped by" toggle. **Column T**
  matches an Excel filter on Karat_Type exactly (and shows blanks as *Unspecified*);
  **Karat code** classifies every line.
- **Other PCs can't open the URL** → check the firewall rule and that you used the server's
  LAN IP (not `localhost`).
- **Dashboard doesn't notice a replaced file** → wait a few seconds (it polls every 5s), and
  make sure the Excel app fully saved (closing an open lock file like `~$export.xlsx` can help).
