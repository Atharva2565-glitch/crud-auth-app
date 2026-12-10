# Deploying CRUD + Auth App live (free: MongoDB Atlas + Render)

The app deploys as **one Render web service**: at build time the frontend
is compiled (`frontend/dist`), and the Express backend serves both the
API and the frontend from the same URL — so there is no CORS or
`VITE_API_URL` configuration to get wrong, and React Router pages
(`/login`, `/register`, `/students`) work via the SPA fallback.
Total cost: ₹0.

You need two free accounts (about 5 minutes):

1. [MongoDB Atlas](https://www.mongodb.com/atlas) — the database
2. [Render](https://render.com) — the server (sign up with GitHub)

## Step 1 — MongoDB Atlas (database)

1. Create an account → **Create Project** (any name) → **Create Cluster**
   → choose the free **M0** tier → **Create Cluster** (takes ~3 min).
2. **Database Access** → **Add New Database User** → username + password
   (save the password somewhere safe — you need it in Step 3).
3. **Network Access** → **Add IP Address** → **Allow Access from
   Anywhere** (`0.0.0.0/0`). Render's servers have changing IPs, so the
   free tier needs this open rule.
4. **Database** → **Connect** → **Drivers** → copy the connection
   string. It looks like:

   ```
   mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<dbname>?retryWrites=true&w=majority
   ```

   Replace `<username>`, `<password>` and `<dbname>` (e.g. `student_crud_auth`).

## Step 2 — Render (server)

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/Atharva2565-glitch/crud-auth-app)

1. On the linked page (or: Render dashboard → **New +** → **Blueprint** →
   select this repository) review the single service in `render.yaml`
   and click **Apply**.
2. When prompted, paste your Atlas connection string as **`MONGO_URI`**.
   `JWT_SECRET` is generated for you automatically by the blueprint.
3. Wait for the build (≈2–4 min). The build runs:
   `cd frontend && npm install && npm run build && cd ../backend && npm install --omit=dev`
   and starts with `node backend/server.js`.
4. Open the service URL (e.g. `https://atharva-crud-auth-app.onrender.com`):
   - `/` → redirects to the login page
   - `/health` → `{"status":"ok","db":"connected",...}`
   - `/api/auth/register` + `/api/auth/login` → the live auth API

**First run:** open `/register`, create your account, then log in and
add students. (On a brand-new database there are no users yet — that is
expected; the register page creates the first one.)

## Notes & troubleshooting

- **Free tier sleeps** after ~15 min idle; the first visit takes ~50s to
  wake up. This is normal on Render's free plan.
- **“db: disconnected” on `/health`** → check the `MONGO_URI` value in
  Render → service → **Environment**. The most common causes are a wrong
  password (Atlas special characters in passwords must be URL-encoded)
  or the Network Access rule from Step 1 not being added.
- **Login returns 500** → `JWT_SECRET` is probably missing; the blueprint
  generates one, but if you created the service manually, add a long
  random `JWT_SECRET` env var and redeploy.
- **Changing env vars:** Render → service → Environment → edit →
  **Manual Deploy → Deploy latest commit** (or just push a commit).
- **Local development is unchanged:** `backend` on `:5000` +
  `frontend` Vite dev server on `:5173` (the frontend code falls back
  to `http://localhost:5000` in dev automatically).
- Every push to `main` auto-deploys (Blueprint default).
