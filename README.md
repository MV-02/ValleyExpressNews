# Valley Express News

A local news site built with React and Vite, an Express API, and SQLite. Readers
can browse news without an account. The newsroom has one owner-admin and
approved journalists.

## Project structure

```text
news-site/
  client/   React frontend (Vite)
  mobile/   Expo app for iOS and Android
  server/   Express API and SQLite database
```

## Local setup

Copy `server/.env.example` to `server/.env` and set at least:

- `ADMIN_EMAIL`: the owner's email address.
- `ADMIN_INITIAL_PASSWORD`: a private initial password of 12-72 bytes. It is
  used only when creating the first admin in a new database.

PowerShell, from the repository root:

```powershell
Copy-Item .\server\.env.example .\server\.env
```

Start the API:

```bash
cd server
npm install
npm run seed
npm start
```

The API listens on `http://localhost:4000`. `npm run seed` inserts sample news
and creates the initial `admin` username. If an admin already exists, seeding
does not change its password; use the password-reset flow instead.

Start the frontend in a second terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api` to the local
API. The development API uses a temporary random JWT secret if `JWT_SECRET` is
empty; existing login sessions are invalidated when the API restarts.

## iOS and Android app

The `mobile` project is an Expo React Native app that reads the public RSS feed
and supports article images and video playback. To run it with Expo Go:

```powershell
Set-Location .\mobile
Copy-Item .\.env.example .\.env
npm install
npx expo start
```

Set `EXPO_PUBLIC_RSS_URL` in `mobile/.env` to the reachable feed URL. Use
`http://10.0.2.2:4000/api/rss.xml` from the Android emulator,
`http://localhost:4000/api/rss.xml` from the iOS simulator, or the computer's
LAN IP address for a physical phone on the same network. For production, use
the public HTTPS API URL. Open the Expo Go app on the phone and scan the QR
code. The iOS simulator requires macOS; iOS app binaries can also be built
through Expo's EAS cloud builds.

Before distributing through the App Store or Google Play, configure unique iOS
bundle and Android package identifiers, app icons, store accounts, and an
Expo/EAS production build.

## Accounts and permissions

- **Readers:** Browse articles, categories, and search without signing in.
- **RSS:** The public feed is available at `/api/rss.xml` (for example,
  `https://your-api-host/api/rss.xml`). It includes the latest 50 public,
  unexpired stories, with content, category, author, and media metadata. It is
  used by the mobile app and can also be added to external RSS readers.
- **Journalists:** Apply at `/journalist/apply`. Their account stays pending
  until the owner approves it from the newsroom dashboard. Approved journalists
  sign in at `/admin/login` with their email and password and can create, edit,
  and delete their own articles. They can attach images or videos to articles;
  their byline comes from their account name.
  Breaking and featured flags are controlled by the admin.
- **Owner-admin:** Signs in at `/admin/login` with the admin username, reviews
  applications, and can manage every article.
- **News management:** Admins use `/admin/news` to search and filter news by
  category and expiration status, with paginated results. New articles expire
  after seven days by default; expired articles are hidden from public pages
  but remain available to admins for editing or deletion. Existing articles
  without an expiry remain public until an admin sets one.
- **Categories:** The owner-admin can add, rename, and remove news categories
  from the newsroom dashboard. Journalists can choose from the current category
  list when creating or editing articles. A category with articles assigned
  cannot be removed until those articles are moved or deleted.

New journalist articles are published immediately. Existing articles without a journalist owner remain manageable by the admin.

## Password-reset email

Reset email delivery uses SMTP. Configure these values in `server/.env`:

| Variable | Purpose |
| --- | --- |
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP port, commonly `587` or `465` |
| `SMTP_USER` / `SMTP_PASS` | SMTP credentials |
| `SMTP_FROM` | Optional sender name and email; defaults to `SMTP_USER` |
| `ADMIN_EMAIL` | Owner email for admin password resets |
| `APP_URL` | Frontend origin used in reset links |

Use your provider's SMTP credentials. Port `465` uses implicit TLS; other ports
use STARTTLS when supported. Restart the API after changing the environment.

Select **Forgot password?** on the newsroom login page. Links expire after one
hour, are single-use, and each account is limited to one email per minute.
Successful resets invalidate existing sessions. `ADMIN_EMAIL` is used for the
admin reset and is not stored on the admin record. Do not commit `server/.env`.

## Production configuration

Configure these values in the hosting provider's environment settings:

| Variable | Purpose |
| --- | --- |
| `NODE_ENV=production` | Enables production safeguards |
| `JWT_SECRET` | Required; unique, random, and at least 32 bytes |
| `APP_URL` | Public HTTPS frontend origin |
| `PUBLIC_API_URL` | Public API origin used to make uploaded media links absolute in RSS |
| `CORS_ORIGINS` | Comma-separated exact browser origins allowed to call the API |
| `ADMIN_EMAIL` | Owner account's reset email |
| `ADMIN_USERNAME` | Initial admin username; defaults to `admin` |
| `ADMIN_INITIAL_PASSWORD` | Required only when seeding the first admin; remove after provisioning |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Production mail delivery |
| `DATABASE_PATH` | SQLite file path on persistent storage |
| `BACKUP_DIR` | Directory for database snapshots |
| `MEDIA_DIR` | Persistent directory for uploaded article images and videos; defaults to `server/uploads` |
| `TRUST_PROXY_HOPS` | Number of trusted reverse-proxy hops; default `0` |

The API refuses to start in production without `JWT_SECRET`. Do not reuse the
example values or commit credentials. When deploying the frontend separately,
create `client/.env` with `VITE_API_BASE_URL=https://your-api-host/api` before
building; keep `/api` when a same-origin reverse proxy forwards API requests.
Add the frontend origin to `CORS_ORIGINS`. Configure `TRUST_PROXY_HOPS` only for
the actual proxy topology so IP-based request limits use the right client IP.
Generate a signing secret with
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

Login, journalist application, reset-request, and password-update routes have
IP-based limits. The in-memory limiter is suitable for a single API process; use
a shared rate-limit store if running multiple instances.

## Database and backups

SQLite defaults to `server/news.db`; the API creates and migrates its schema on
startup. Set `DATABASE_PATH` and `MEDIA_DIR` to persistent mounted storage in
production. Uploaded media is served from `/api/media/`; ensure the API host has
enough storage and that both the database and uploaded files are included in
your backup and restore procedure.
Run `npm run backup` from `server` to create a consistent snapshot in
`server/backups` (or `BACKUP_DIR`). Schedule backups, retain copies outside the
application host, and restrict access because they contain account data and
password hashes. This command backs up the SQLite database only; back up the
`MEDIA_DIR` contents separately.

The API health check is `http://localhost:4000/api/health`. Build the frontend
from `client` with `npm run build`; output is in `client/dist`.
The RSS feed is `http://localhost:4000/api/rss.xml` locally. Set
`PUBLIC_API_URL` to the public API origin in production so RSS image and video
links work when the frontend and API are hosted separately.

## Before opening to the public

1. Configure real SMTP credentials, `ADMIN_EMAIL`, the production `APP_URL`,
   `CORS_ORIGINS`, and a unique `JWT_SECRET`.
2. Reset the existing seeded admin password using the configured reset email.
   For a new database, set `ADMIN_INITIAL_PASSWORD` before running the seed
   command, then remove that initial secret from the environment.
3. Use HTTPS, a persistent SQLite volume, and scheduled off-host backups.
   Restore a backup once to verify the recovery procedure.
4. Run `npm audit` in `server`, `client`, and `mobile`, build the web client
   with `npm run build`, and export the mobile bundle for both Android and iOS
   before each release.
5. Test reader access, pending and approved journalist access, admin approvals,
   article ownership, email delivery, and reset-link expiry on the production
   configuration.
6. Replace sample articles and template contact details. Test image and video
   uploads, playback, persistent media storage, and media-file backups.
7. Test `GET /api/rss.xml` and both iOS and Android clients against the
   production HTTPS API before publishing the apps.

## Article images and videos

Admins and approved journalists can upload one image or video while creating
or editing an article. Supported formats are JPEG, PNG, GIF, WebP, MP4, and
WebM, with a 100 MB maximum per file. Uploads are stored on disk with generated
filenames and served publicly alongside their articles. Existing image URLs
continue to work. Use a persistent `MEDIA_DIR` in production and include it in
your backup and restore process; video playback depends on the viewer's browser
support for the uploaded format.

