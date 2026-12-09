# Suncrest Ridge Farm — guest waiver

A guest waiver site plus a staff dashboard. It is a static site with Vercel serverless functions, and it stores waivers in **Cloud Firestore**.

- **`/`**: the guest waiver. Guests enter their details, read the rules and release, add children, and sign with a finger or mouse. When they finish they get a reference (`SRF-XXXXXX`) and a signed copy they can save or print.
- **`/admin`**: the staff dashboard, behind a password. It shows today's, 7-day, 30-day and all-time counts. You can search by name or reference, filter by date, check guests in, add staff notes, view the full signed record with signature, IP, device and text hash, print it, and export CSV.

## How it works

```
public/            static site (served as-is)
  waiver.js        THE waiver wording (shared by browser and server)
  index.html, app.js           guest form
  admin.html, admin.js         staff dashboard
api/
  waivers.js       POST: validate + store a signed waiver (public)
  admin/session.js sign in / out (signed HttpOnly cookie)
  admin/waivers.js list, search, view, check-in, notes
  admin/stats.js   dashboard counts
  admin/export.js  CSV export
lib/               Firestore store, auth, http helpers
firestore.rules    denies ALL direct client access
```

The browser never talks to Firebase directly. All reads and writes go through the API using the Firebase Admin SDK, and the Firestore rules lock everything else out.

For each waiver the server stores the **exact text** the guest agreed to, its **SHA-256 hash** and **version**, a **server timestamp**, the IP address, the device, both consent checkboxes, and the signature PNG.

## Set up Firebase (once)

1. Create a project at <https://console.firebase.google.com>, then go to **Build → Firestore Database → Create database** (production mode; `nam5` or `us-east4` is closest to NY).
2. Go to **Project settings → Service accounts → Generate new private key**. This downloads a JSON file. Keep it secret and never commit it.
3. Deploy the locked-down rules and index settings:
   ```bash
   npm i -g firebase-tools
   ```
   ```bash
   firebase login
   ```
   ```bash
   firebase use --add
   ```
   ```bash
   npm run deploy:rules
   ```

## Deploy on Vercel

1. Import this repo at <https://vercel.com/new>. No framework preset or build command is needed; `vercel.json` handles it.
2. Under **Settings → Environment Variables**, add:
   | Name | Value |
   |---|---|
   | `FIREBASE_SERVICE_ACCOUNT` | the whole service-account JSON (or its base64) |
   | `ADMIN_PASSWORD` | a long password for staff |
   | `SESSION_SECRET` *(optional)* | a random string; defaults to one derived from the password |
   | `FARM_TIME_ZONE` *(optional)* | defaults to `America/New_York` |
3. Deploy. The guest form is at your domain, and staff sign in at `/admin`.

Changing `ADMIN_PASSWORD` signs everyone out.

## Run locally

```bash
npm install
```
```bash
npm run dev
```

This opens <http://localhost:3000>, with admin at `/admin` (password `letmein`). Waivers are stored **in memory**, so nothing touches Firebase. To test against real Firestore, put the variables in `.env.local` and run `vercel dev`.

```bash
npm test
```

## Changing the waiver wording

Edit `public/waiver.js` and bump `WAIVER_VERSION`. Each stored waiver keeps the text and hash of the version that guest signed. Anyone with the old version still open is asked to reload before signing.

## New York law notes (have a NY attorney review before use)

This is not legal advice. The wording was written with these NY rules in mind, but a New York attorney should review it, especially before you charge guests.

- **General Obligations Law §5-326.** If the farm charges a fee for using its recreational facilities (admission, rides, pool, range, rentals or a paid stay), NY treats a release of the farm's own negligence as **void**. That is why the waiver separately states an **assumption of risk** (section 2), which NY courts still honor for voluntary recreational activities, and why section 8 keeps the rest of the waiver in force if section 3 is struck. If you charge, ask your attorney how §5-326 applies.
- **Minors.** NY generally does not let a parent waive a child's own injury claims. The child section has the parent consent, supervise and agree *on their own behalf*; it does not claim to give up the child's rights. Keep records until every listed child is well past 21 (the 3-year limit for injury claims usually starts running at 18).
- **Release wording.** The release names *negligence* expressly and in capitals, carves out gross negligence and intentional misconduct, and uses plain, captioned language (GOL §5-702). Printed copies use 10pt or larger type (CPLR 4544 requires at least 8-point).
- **ATVs (VTL Article 48-C).** Helmets are required. The farm rule bars drivers under 10, and lets 10–15 year olds drive only with a safety certificate and adult supervision.
- **Firearms.** Handguns require a NY pistol permit. Firearms are allowed on the property only with the farm's express permission, which matches the private-property consent rule in Penal Law §265.01-d. Minors may shoot only as Penal Law §265.20 allows, under qualified adult supervision.
- **E-signatures.** The site follows NY's Electronic Signatures and Records Act. It records explicit consent to e-sign and offers a downloadable copy. The waiver says guests may sign on paper instead, so **keep paper copies available**.
- **Pool.** The NYS Sanitary Code (Subpart 6-1) can require a permit and signage, or a lifeguard, for pools that guests use. Check with the Orange County Health Department.
- **Privacy.** A privacy notice appears at signing, records are stored encrypted in Firestore, and only staff with the admin password can read them. There is deliberately no delete button, so you don't lose legal records by accident.
