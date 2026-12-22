# adnanjasarevic.com

Source for my personal portfolio site, [adnanjasarevic.com](https://adnanjasarevic.com).

- **backend/**: Go API using only the standard library `net/http`, PostgreSQL via pgx, migrations with goose. Serves CV and project data in English and Bosnian, stores project screenshots, handles the contact form and an admin area with GitHub sign-in.
- **frontend/**: React, TypeScript and Vite. Content comes from the API: a production build includes a copy of it, and the page then checks for changes. In English and Bosnian.

The API runs on Render with Postgres on Neon and Resend for contact form emails. The frontend is a static site on Cloudflare Workers.

## Running locally

Requires Go, Node and Docker.

```sh
docker compose up -d                  # Postgres on localhost:5433
cd backend && go run ./cmd/api        # API on localhost:8080, reads backend/.env
cd frontend && npm install && npm run dev   # site on localhost:5173
```

Run the last two in separate terminals from the repo root.

`npm run build` with `VITE_API_URL` set fetches the CV, projects and project images from that API and puts them in `dist/`, so visitors see them without waiting for the API to wake. If the API can't be reached, the build prints a warning and still succeeds, and the site loads its content at runtime. Without `VITE_API_URL` this step is skipped. `npm run dev` always reads from the running API.

The backend needs at least `DATABASE_URL`. Email notifications and admin login are turned off when their environment variables (`RESEND_API_KEY`, `GITHUB_CLIENT_ID`, ...) are missing; see `backend/internal/config`. `DEPLOY_HOOK_URL` is optional too: with it set, `POST /admin/deploy` starts a new frontend build.
