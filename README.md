# Aether Commerce — Full-Stack E-Commerce A/B Testing & Analytics Platform

A full-stack e-commerce storefront and A/B experimentation platform comparing **Checkout A (Traditional Single-Page Checkout)** against **Checkout B (Guided Three-Step Checkout)** using **Flagsmith**, **Supabase PostgreSQL**, **Express.js**, **React + Vite**, and **Chart.js**.

---
## Checkout A
![alt text](image.png)
## Checkout B
![alt text](image-1.png)
---
### Demo
https://drive.google.com/file/d/1lre_D0BtdxXjkCEzX59XjEEgZEgnS2Yj/view?usp=sharing
---

## Documentation Index

- [PROJECT_ROADMAP.md](PROJECT_ROADMAP.md) — Development phases, module order & verification matrix
- [PROJECT_ARCHITECTURE.md](PROJECT_ARCHITECTURE.md) — System design, Flagsmith + fallback flow & security boundaries
- [DATABASE_SCHEMA.md](DATABASE_SCHEMA.md) — PostgreSQL DDL, RLS policies & conversion denominator definitions
- [API_STRUCTURE.md](API_STRUCTURE.md) — REST endpoint specifications, payloads & error envelopes
- [TESTING_STRATEGY.md](TESTING_STRATEGY.md) — Unit, component, integration, E2E & responsive QA strategy
- [PROJECT_LIMITATIONS.md](PROJECT_LIMITATIONS.md) — External service dependencies, risks & scope boundaries

---

## Tech Stack

- **Frontend**: React 18, Vite, React Router, CSS3 Design Tokens, `flagsmith`, `chart.js`, `react-chartjs-2`, `@supabase/supabase-js`
- **Backend**: Node.js, Express.js, `@flagsmith/nodejs`, `@supabase/supabase-js`, `helmet`, `cors`, `express-rate-limit`
- **Database & Auth**: Supabase PostgreSQL + Supabase Auth (Admin RBAC)
- **Testing**: Vitest, React Testing Library, Supertest

---

## Folder Structure

```text
E-com/
├── client/                  # React + Vite frontend
│   ├── .env.example
│   ├── public/images/products/
│   └── src/
│       ├── components/      # Layout, storefront, shared checkout fields, Chart.js graphs
│       ├── config/          # Public Vite env & Supabase Auth client
│       ├── context/         # CartContext, ExperimentContext (Flagsmith + sticky), AuthContext
│       ├── pages/           # Home, Products, ProductDetail, Cart, CheckoutA/B, OrderSuccess, Admin
│       ├── services/        # API wrappers & sendBeacon analytics tracker
│       ├── styles/          # Unified tokens.css, global.css, components.css
│       ├── tests/           # Vitest + React Testing Library suites
│       └── utils/           # Validation, visitor/session IDs, currency/date formatters
└── server/                  # Node.js + Express REST API
    ├── .env.example
    ├── src/
    │   ├── config/          # Env loader, supabaseAdmin, Flagsmith Node client
    │   ├── middleware/      # requireAdmin JWT/RBAC, rateLimiter, errorHandler
    │   ├── repositories/    # Supabase PostgreSQL data access
    │   ├── routes/          # health, products, experiments, events, orders, admin
    │   ├── services/        # Business logic, SHA-256 fallback, order pricing, analytics
    │   ├── tests/           # Vitest + Supertest integration suites + qaServer.js
    │   └── utils/           # Shared validators & deterministic hash allocator
    └── supabase/
        ├── migrations/001_initial_schema.sql
        └── seed/
            ├── 001_products_seed.sql
            └── 002_demo_analytics_seed.sql
```

---

## Local Setup Instructions

### 1. Install Dependencies
```bash
npm install --prefix server
npm install --prefix client
```

### 2. Configure Supabase PostgreSQL & Admin Auth
1. Create a Supabase project at [supabase.com](https://supabase.com).
2. In the Supabase **SQL Editor**, run:
   - `server/supabase/migrations/001_initial_schema.sql`
   - `server/supabase/seed/001_products_seed.sql`
   - *(Optional)* `server/supabase/seed/002_demo_analytics_seed.sql` if you want historical seeded data tagged `is_demo_data = true`.
3. Create an Admin account in **Supabase Authentication -> Users** (e.g., `admin@example.com`), copy its User UUID, and insert its admin profile:
   ```sql
   INSERT INTO public.user_profiles (id, email, role, full_name)
   VALUES ('<USER_UUID>', 'admin@example.com', 'admin', 'Store Admin')
   ON CONFLICT (id) DO UPDATE SET role = 'admin';
   ```

### 3. Configure Flagsmith A/B Experiment
1. Create a Flagsmith project at [flagsmith.com](https://www.flagsmith.com).
2. Create a **Multivariate Feature Flag** named `checkout_experience`:
   - Default/Control value: `checkout_a`
   - Variation 1: `checkout_a` (**50%** weight)
   - Variation 2: `checkout_b` (**50%** weight)
3. Copy:
   - **Server-side SDK Environment Key** -> `FLAGSMITH_SERVER_KEY` in `server/.env` (**never** put this in `client/.env`).
   - **Client-side Environment ID** -> `VITE_FLAGSMITH_CLIENT_KEY` in `client/.env` (optional; public read-only key).

*Fallback*: If Flagsmith is unreachable or unconfigured, the backend automatically uses a deterministic SHA-256 split (`FALLBACK_SPLIT_A` / `FALLBACK_SPLIT_B`) and records `assignment_source = 'fallback_hash'`.

### 4. Environment Variables
Copy the example files and populate your credentials:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
**Security rule**: Never commit `.env` files or expose `SUPABASE_SERVICE_ROLE_KEY` or `FLAGSMITH_SERVER_KEY` in any `VITE_*` variable.

### 5. Run Locally
```bash
# Terminal 1 — Backend API (http://localhost:5000)
npm run dev --prefix server

# Terminal 2 — Frontend Vite Dev Server (http://localhost:5173)
npm run dev --prefix client
```

---

## Testing Commands

```bash
# Backend unit & Supertest API integration suites
npm test --prefix server

# Frontend component, checkout A/B & admin dashboard suites
npm test --prefix client

# Production frontend bundle check
npm run build --prefix client
```

---

## Deployment Guide

### Frontend (Vercel)
1. Import the GitHub repository in Vercel and set **Root Directory** to `client`.
2. Build Command: `npm run build` | Output Directory: `dist`.
3. Add environment variables: `VITE_API_BASE_URL` (your deployed Render API URL + `/api`), `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_FLAGSMITH_CLIENT_KEY`.

### Backend (Render)
1. Create a Render **Web Service** and set **Root Directory** to `server`.
2. Build Command: `npm install` | Start Command: `npm start`.
3. Add environment variables: `NODE_ENV=production`, `CLIENT_ORIGIN` (your Vercel URL), `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `FLAGSMITH_SERVER_KEY`, `FLAGSMITH_API_URL`, `FALLBACK_SPLIT_A=50`, `FALLBACK_SPLIT_B=50`.
