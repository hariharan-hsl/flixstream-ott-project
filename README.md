# CineHD

Full-stack movie and TV streaming application.

## Project structure

```text
.
├── frontend/               # React + Vite application
│   ├── public/             # Public static assets
│   ├── src/                # App, features, shared components and styles
│   ├── package.json        # Frontend dependencies and scripts
│   └── vite.config.js
└── server/                 # Express + MongoDB backend API
    ├── server.js           # Backend entrypoint
    ├── src/                # App, config, middleware, models and routes
    ├── scripts/            # Backend utilities
    └── package.json        # Backend dependencies and scripts
```

## Development

Run `cd frontend && npm install && npm run dev` for the frontend and
`cd server && npm install && npm run dev` for the backend API. The project
keeps its existing `server/` folder name. Or double-click `start-all.bat`.

### Backend setup (one time)

1. Copy `server/.env.example` to `server/.env` and fill in:
   - `MONGODB_URI` — MongoDB Atlas connection string (include the database name, e.g. `/flixstream`)
   - `SESSION_SECRET` — long random string (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`)
   - `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` — from Razorpay Dashboard → Settings → API Keys (Test Mode first). The secret stays on the server only.
   - `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` — used only by the seed script
2. Install + seed:

   ```text
   cd server
   npm install
   npm run seed
   ```

   The seed upserts categories, the Basic/Standard/Premium plans, the
   movie catalog, and the admin account. Public registration can never
   create an admin.

### Authentication

Server-side sessions only (express-session + MongoDB store, httpOnly
cookie). No JWT tokens are issued. Admin routes require a real admin
session on the backend — client-supplied roles are ignored.

### Payments (Razorpay)

Flow: user picks a plan → backend creates a Razorpay order at the
server-side price → Razorpay Checkout (UPI / GPay / PhonePe / cards /
net banking) → backend verifies the payment signature → only then is
the subscription activated and stored in MongoDB. Failed/cancelled
attempts are recorded too.

Test Mode: use Razorpay's test credentials and methods such as
UPI `success@razorpay` or test card `4111 1111 1111 1111`.
Switching to live payments only requires replacing the keys in
`server/.env` with live (`rzp_live_...`) credentials — no code changes.

### Optional frontend env

- `API_PROXY_TARGET` — local Vite proxy target (defaults to
  `http://localhost:5000`). `VITE_API_URL` can override the API base in
  development; production always uses the same-origin `/api` proxy.

## Deployment

Deploy the backend and frontend as separate services:

1. **Render (backend):** Create a Blueprint from the repository using `render.yaml`.
   Render uses `server/` as the service root, runs `npm install` to build and
   `npm start` to start the API. Set `MONGODB_URI` and `CLIENT_URL` in the
   Render service environment. `CLIENT_URL` must be the deployed Vercel site
   origin (for example, `https://your-app.vercel.app`). Add
   `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` if payments are enabled.
2. **Vercel (frontend):** Import the same repository and set the project root
   directory to `frontend`. `frontend/vercel.json` configures `npm run build`,
   publishes `dist`, proxies `/api` and `/uploads` to Render, and supports
   client-side routes. No `VITE_API_URL` is needed in Vercel; the same-origin
   proxy keeps session cookies first-party.

Redeploy both services after changing deployment configuration. Render's
`CLIENT_URL` should be the final Vercel production origin for direct API access;
the frontend uses the same-origin proxy for auth sessions.
