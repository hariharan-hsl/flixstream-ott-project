# FlixStream

A full-stack OTT catalog and subscription management app. Browse movies and TV shows, explore titles by genre and platform, manage an account, and use a role-protected admin area to manage the catalog, subscriptions, payments, and settings.

> The product is a catalog and subscription experience. Movie playback is not implemented in this repository.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Screens and image assets](#screens-and-image-assets)
- [Project structure](#project-structure)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [Development workflow](#development-workflow)
- [Application routes](#application-routes)
- [API overview](#api-overview)
- [Authentication and payments](#authentication-and-payments)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)

## Features

### Viewer experience

- Home page with featured content and curated movie and TV rows.
- Browse movies and TV shows with search, genre and platform filters, year filtering, sorting, and grid/list views.
- Trending and top-rated title pages.
- Individual movie and show detail pages.
- Responsive layouts for mobile and desktop.

### Account and subscriptions

- Sign up, sign in, sign out, and forgot-password flow.
- Profile page with account, subscription, and payment history information.
- Update profile details and change password.
- Basic, Standard, and Premium subscription plans, with monthly and annual billing options.
- Razorpay checkout with server-created orders and server-side payment verification.

### Admin area

- Dashboard with MongoDB-backed user, movie, subscription, and revenue statistics.
- Animated revenue and subscription charts with 6- and 12-month ranges.
- Create, edit, and delete movies and categories; upload poster and banner images.
- Manage users, subscriptions, payments, and site settings.
- Admin-only pages and API operations protected by the server session.

## Technology

| Area | Stack |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7 |
| Charts and notifications | Recharts, React Hot Toast |
| Backend | Node.js, Express 4 |
| Database and sessions | MongoDB, Mongoose 8, express-session, connect-mongo |
| Payments and uploads | Razorpay, Multer |
| Hosting configuration | Vercel (frontend), Render (API) |

## Screenshots and image assets

Screenshots were captured from the running app at a 1440 × 1000 desktop viewport.

### Home

![FlixStream home page](docs/images/home.png)

### Movie browsing

![Movie browsing page with genre and platform filters](docs/images/movies.png)

### Subscription pricing

![Subscription pricing page](docs/images/pricing.png)

<details>
<summary>More catalog pages: TV, trending, top-rated, and title details</summary>

#### TV shows

![TV shows catalog](docs/images/tv.png)

#### Trending

![Trending titles](docs/images/trending.png)

#### Top rated

![Top-rated titles](docs/images/top-rated.png)

#### Movie detail

![Movie detail page](docs/images/movie-detail.png)

</details>

<details>
<summary>Authentication pages: sign in, sign up, and password recovery</summary>

#### Sign in

![Sign-in page](docs/images/sign-in.png)

#### Sign up

![Sign-up page](docs/images/sign-up.png)

#### Forgot password

![Forgot-password page](docs/images/forgot-password.png)

</details>

Profile and admin pages are protected and are not included in this public-page screenshot set.

Image locations in the application:

- `frontend/src/shared/assets/` — bundled frontend artwork and payment/provider logos.
- `frontend/public/` — static public icons and favicon.
- `uploads/` — movie poster and banner images uploaded by an administrator at runtime. The server exposes these at `/uploads`.

## Project structure

```text
.
├── frontend/
│   ├── public/                  # Public icons and static files
│   ├── src/
│   │   ├── app/                 # App bootstrap, route table, app-level styles
│   │   ├── features/
│   │   │   ├── admin/           # Admin dashboard, catalog, user, payment, settings screens
│   │   │   ├── auth/            # Sign in, sign up, forgot password
│   │   │   ├── browse/          # Home, movies, TV, trending, top-rated
│   │   │   ├── catalog/         # Movie and show detail page
│   │   │   ├── payments/        # Plans and checkout modal
│   │   │   └── profile/         # User profile and account management
│   │   ├── shared/
│   │   │   ├── assets/          # Artwork and provider/payment logos
│   │   │   ├── components/      # Navbar, movie cards/rows, filters, hero components
│   │   │   ├── context/         # Shared authentication context
│   │   │   ├── data/            # Local catalog fallback and catalog metadata
│   │   │   └── services/        # API client and catalog hook
│   │   └── styles/              # Global styles
│   ├── .env.example
│   ├── package.json
│   ├── vercel.json
│   └── vite.config.js
├── server/
│   ├── scripts/                 # Supporting scripts
│   ├── src/
│   │   ├── config/              # MongoDB and plan configuration
│   │   ├── middleware/          # Session authentication and authorization
│   │   ├── models/               # Mongoose models
│   │   ├── routes/               # REST API route modules
│   │   ├── seed/                 # Catalog, plans, categories, admin seed
│   │   ├── services/             # Razorpay integration
│   │   └── app.js                # Express app, middleware, routes, health/stats
│   ├── .env.example
│   ├── package.json
│   └── server.js                 # Connects to MongoDB and starts the API
├── render.yaml                   # Render API service configuration
├── start-all.bat                 # Windows convenience launcher
└── README.md
```

### Frontend component map

- `src/app/App.jsx` owns the browser routes, shared navigation/footer, and protected-route wrappers.
- `src/shared/context/AuthContext.jsx` loads the current session and exposes sign-in/sign-out actions.
- `src/shared/services/api.js` centralizes credentialed API requests and image uploads.
- `src/shared/services/useCatalog.js` loads catalog data for browse pages.
- `src/shared/components/` contains reusable site chrome and catalog UI, including `Navbar`, `MovieCard`, `MovieRow`, `GenreFilter`, and `HeroBanner`.
- `src/features/` keeps page-level UI and styles grouped by product area.

## Run locally

### Requirements

- Node.js 20 or newer and npm.
- A MongoDB database reachable from the development machine.
- Razorpay test keys if you want to exercise checkout. The rest of the app can be explored without live payment credentials.

There is no root `package.json`. Install dependencies and run the frontend and backend from their own folders.

### 1. Configure the backend

In PowerShell:

```powershell
Copy-Item server/.env.example server/.env
```

Edit `server/.env` and provide at least `MONGODB_URI` and a long, random `SESSION_SECRET`. Set the admin seed values (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) before creating the initial admin account. Add Razorpay test credentials to test checkout.

### 2. Install, seed, and start the API

Open a terminal at the repository root:

```powershell
cd server
npm ci
npm run seed
npm run dev
```

The API starts at `http://localhost:5000`. The seed command creates or updates the catalog categories, plans, movie data, and admin account. It reads `ADMIN_*` values from `server/.env`; public signup cannot create an admin account.

### 3. Configure and start the frontend

Open a second terminal at the repository root:


```powershell
cd frontend
npm ci
Copy-Item .env.example .env
npm run dev
```

Open the Vite URL printed in the terminal, usually `http://localhost:5173`. The Vite development proxy forwards `/api` and `/uploads` to `http://localhost:5000` by default. Change `API_PROXY_TARGET` in `frontend/.env` if the API runs elsewhere.

On Windows, `start-all.bat` is also provided as a convenience launcher. Starting the services in separate terminals makes their logs easier to read.

## Environment variables

### Backend (`server/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `MONGODB_URI` | Yes | MongoDB connection string and database name. |
| `SESSION_SECRET` | Yes in production | Signs the server-side session cookie. Use a long random secret. |
| `PORT` | No | API port; defaults to `5000`. |
| `CLIENT_URL` | Recommended | Frontend origin allowed by CORS; use the deployed frontend origin in production. |
| `NODE_ENV` | No | Set to `production` when deployed to enable secure cookie settings. |
| `RAZORPAY_KEY_ID` | For checkout | Razorpay key ID. Use a test key during development. |
| `RAZORPAY_KEY_SECRET` | For checkout | Server-only Razorpay secret. Never expose it to frontend code. |
| `ADMIN_NAME` | For seeding | Name for the admin created by `npm run seed`. |
| `ADMIN_EMAIL` | For seeding | Email for the seeded admin account. |
| `ADMIN_PASSWORD` | For seeding | Password for the seeded admin account. Choose a strong password. |
| `PLAYBACK_SIGNING_SECRET` | Recommended | Signs short-lived playback URLs; falls back to `SESSION_SECRET`. |
| `STREAM_ALLOWED_HOSTS` | No | Extra comma-separated upstream video hosts the signed stream proxy may fetch. |
| `TMDB_API_KEY` / `TMDB_ACCESS_TOKEN` | No | TMDB metadata credentials. Ignored unless commercial authorization is recorded. |
| `TMDB_COMMERCIAL_AUTHORIZED` | No | Must be exactly `true` to enable TMDB discovery after obtaining commercial terms. |
| `VIDEO_HOSTING_PROVIDER` | No | `cloudinary` or `mux`; auto-detected from the credentials below when unset. |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | For Cloudinary hosting | Authorized commercial video hosting account. |
| `MUX_TOKEN_ID` / `MUX_TOKEN_SECRET` | For Mux hosting | Mux API credentials (HLS + MP4 renditions). |

### Frontend (`frontend/.env`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `API_PROXY_TARGET` | No | Vite dev proxy target; defaults to `http://localhost:5000`. |
| `VITE_API_URL` | Usually no | Optional API base override for local development. Production uses the same-origin `/api` proxy. |

Use the checked-in `.env.example` files as templates. Keep real `.env` files and credentials out of version control.

## Development workflow

1. Start MongoDB access and the API (`cd server; npm run dev`).
2. Start Vite in a second terminal (`cd frontend; npm run dev`).
3. Open the app and use the browser routes below. Check `/api/health` to confirm the API is reachable.
4. Make UI changes inside the matching `frontend/src/features/<area>/` folder. Put reusable UI in `frontend/src/shared/components/` and API calls in `frontend/src/shared/services/api.js`.
5. Make API changes in the relevant `server/src/routes/` module; keep persistence in `models/` and shared configuration in `config/`.
6. For catalog changes, update the seed data or use the admin screens, depending on whether the change is initial/demo data or runtime content.
7. Before shipping frontend changes, run the build and lint commands from `frontend/`:

   ```powershell
   npm run build
   npm run lint
   ```

The frontend package does not define a test script. The server package currently provides `start`, `dev`, and `seed` scripts.

## Application routes

| Route | Access | Description |
| --- | --- | --- |
| `/` | Public | Home and featured catalog rows |
| `/movies` | Public | Movie catalog and filters |
| `/tv` | Public | TV catalog and filters |
| `/trending` | Public | Trending titles |
| `/top-rated` | Public | Highest-rated titles |
| `/movie/:id` | Public | Movie or show detail |
| `/signin` | Public | Sign in |
| `/signup` | Public | Create an account |
| `/forgot-password` | Public | Password recovery flow |
| `/pricing` | Public | Subscription plans and checkout |
| `/profile` | Signed in | Profile, plan, security, and payment history |
| `/admin` | Admin | Dashboard and analytics |
| `/admin/movies` | Admin | Manage catalog entries |
| `/admin/movies/add` | Admin | Add a movie or show |
| `/admin/categories` | Admin | Manage catalog categories |
| `/admin/users` | Admin | Manage user accounts |
| `/admin/subscriptions` | Admin | Manage subscription plans |
| `/admin/payments` | Admin | Review payment records |
| `/admin/discovery` | Admin | External discovery, licence verification, video availability and publication gate |
| `/admin/settings` | Admin | Manage application settings |

## API overview

All API routes are under `/api`. The frontend sends session cookies with requests.

| Prefix or endpoint | Purpose |
| --- | --- |
| `/api/auth` | Register, login, logout, current session, profile, password actions |
| `/api/movies` | Public catalog reads and admin catalog management; `/:id/playback` returns a signed URL for subscribers |
| `/api/discovery` | Admin-only external discovery, rights verification, video tests and publication gate |
| `/api/discovery/trailers/status` | Admin: TMDB configuration and trailer coverage for the existing catalogue |
| `/api/discovery/trailers/backfill` | Admin: start/poll the background TMDB trailer backfill |
| `/api/stream` | Signed MP4/HLS playback proxy (short-lived token, subscription enforced before the token is issued) |
| `/api/categories` | Public categories and admin category management |
| `/api/users` | Admin user management |
| `/api/subscriptions` | Public plan listing and admin plan management |
| `/api/payments` | Razorpay checkout, payment verification, history, admin records |
| `/api/uploads` | Admin image upload plus authorized cloud video hosting (file or remote URL) |
| `/api/settings` | Admin settings |
| `/api/stats` | Admin dashboard statistics and monthly analytics |
| `/api/health` | API health and Razorpay configuration status |

## Hybrid catalogue and paid playback

The catalogue keeps every existing title and also supports externally discovered titles. A public metadata record or video URL is **not** a streaming licence, so external titles follow a strict gate:

1. **Discover** with Wikimedia Commons (declared free licences), Internet Archive (investigated item-by-item) or TMDB (metadata only, disabled until `TMDB_COMMERCIAL_AUTHORIZED=true`).
2. **Import** re-fetches the item server-side and stores it as `pending_review`. Duplicate titles are blocked by provider + external id and by title + year.
3. **Verify the licence** in Admin → Discovery & Rights. Commercial rights must be confirmed with a rights-evidence URL or notes; attribution and share-alike requirements are stored on the record.
4. **Attach an authorized video source** (MP4/WebM or HLS). Use your own Cloudinary/Mux account for commercial delivery; raw third-party URLs can be attached but are not assumed licensed.
5. **Test playback** — the API performs a real upstream request and records pass/fail.
6. **Publish** only when all five checks pass: metadata source recorded, video source verified, commercial rights confirmed, licence requirements satisfied, and playback tested.

### Trailers for existing titles

Trailers are promotional and separate from full-movie streaming rights. When `TMDB_ACCESS_TOKEN` (preferred) or `TMDB_API_KEY` is set, the existing catalogue can be enriched with official YouTube trailers:

- Admin → Discovery & Rights → **Trailer enrichment** → *Fetch missing trailers* (runs in the background with live progress), or
- `cd server && npm run trailers`, with optional `-- --dry-run`, `-- --all` (refetch everything) and `-- --write-seed`.

The backfill only touches titles whose `trailerUrl` is empty or not a playable link unless `--all` is passed. `--write-seed` refreshes `server/src/seed/trailers.json`, so a fresh database seed keeps the fetched trailers. Trailers play through YouTube's privacy-enhanced embed and do **not** unlock full-movie playback — that still requires a licensed video source and the publication gate above.

External titles stay hidden from the public API until published. Public responses never expose raw video URLs. Signed in users with an active subscription call `GET /api/movies/:id/playback`, which returns a short-lived HMAC-signed `/api/stream/...` URL. The stream proxy supports MP4/WebM range requests and rewrites HLS manifests so segments also require the signed token.

See [`docs/hybrid-catalog-compliance.md`](docs/hybrid-catalog-compliance.md) for the full checklist and operational notes.

## Authentication and payments

### Sessions

Authentication uses server-side sessions stored in MongoDB and an HTTP-only cookie. The browser does not receive JWTs, and admin access is checked by backend middleware against the session user. In production, set `NODE_ENV=production`, use HTTPS, and set `SESSION_SECRET`.

### Razorpay checkout

The checkout flow is:

1. The signed-in user selects a plan and billing cycle.
2. The API resolves the current plan price and creates a Razorpay order server-side.
3. Razorpay Checkout collects payment details in the browser.
4. The API verifies Razorpay's payment signature before recording success and activating the subscription.
5. Failures and cancellations are recorded through the payment failure endpoint.

Use Razorpay test keys and test payment methods during development. Prices and verification are controlled by the backend; do not put the Razorpay secret in `frontend/.env`.

## Deployment

The repository has configuration for deploying the API to Render and the frontend to Vercel.

### Render API

- `render.yaml` sets the service root to `server/`, installs dependencies, starts `npm start`, and uses `/api/health` as the health check.
- Configure `MONGODB_URI`, `SESSION_SECRET`, `CLIENT_URL`, and `NODE_ENV=production` in the Render service environment.
- Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` when enabling payments.
- Run the seed command in an environment with the correct database and `ADMIN_*` variables when initializing the production catalog/admin.

### Vercel frontend

- Set the project root to `frontend/`.
- `frontend/vercel.json` builds with Vite, publishes `dist`, proxies `/api` and `/uploads` to the configured Render host, and rewrites client-side routes to `index.html`.
- Confirm the API destination in `frontend/vercel.json` matches the deployed Render service. Set Render's `CLIENT_URL` to the deployed Vercel origin.

After changing deployment settings or environment variables, redeploy the affected service. Production requests use the same-origin `/api` proxy so the session cookie works with the frontend.

## Troubleshooting

- **Frontend cannot reach the API:** check that the backend is running on port `5000` and that `API_PROXY_TARGET` points to the correct origin.
- **MongoDB connection fails:** check `MONGODB_URI`, network access rules, credentials, and the database name.
- **Admin sign-in is unavailable:** set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`, then run `npm run seed` from `server/` against the intended database.
- **Admin pages redirect away:** sign in using the seeded admin account; admin privileges are loaded from the server session.
- **Checkout cannot create or verify an order:** check Razorpay test credentials in `server/.env` and inspect the API terminal logs.
- **Uploaded images do not appear:** confirm the backend is running, the image URL uses `/uploads`, and the upload directory is writable by the server process.
