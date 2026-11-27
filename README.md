<<<<<<< HEAD
# آزمون‌یار — Iranian Master's Entrance Exam Prep Platform

Persian (RTL) exam-preparation platform: question bank, custom exam builder, timed online exams, results with explanations, dashboard, favorites and an admin panel.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the SRS, use cases, architecture, ERD, API, routes, security analysis and roadmap.

## Run locally
```bash
cp .env.example .env            # set DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npx drizzle-kit push            # create tables
npm run dev                     # starter data is seeded on first start (or: npx tsx scripts/seed.ts)
```
Development admin (from `.env`): `admin@azmoonyar.local` / `Admin#12345` — change before deploying.

## Tests
```bash
npx vitest run                  # unit + PostgreSQL integration tests (needs DATABASE_URL)
```

## Docker
```bash
docker compose up --build       # app on :3000 with PostgreSQL and a persistent uploads volume
```

## Backups
`scripts/backup.sh` writes compressed `pg_dump` files to `backups/` and keeps 14 days. Schedule it with cron, e.g. `0 3 * * * /app/scripts/backup.sh`.

## Production checklist
`COOKIE_SECURE=true` (HTTPS), `RESET_LINK_IN_RESPONSE=false`, strong `ADMIN_PASSWORD`, persistent `UPLOAD_DIR`, Redis-backed rate limiting if you run multiple instances, SMTP for password recovery.
=======
# Rada
RADA is an online platform designed to help students prepare for Iran's Master's degree entrance examination. Inspired by platforms like CSHub, RADA provides educational resources, exam preparation tools, practice tests, and academic guidance to help students achieve their graduate admission goals.
>>>>>>> 89216adc317fafef8f4d958abcf654e854968b2a
