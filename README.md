# AI Student Learning Assistant

Monorepo starter for your final-year CSE project:

- `apps/web`: Next.js frontend + backend API routes + Prisma/PostgreSQL
- `apps/ml-service`: FastAPI ML service for keyword ranking + study plan generation
- Hugging Face Inference API (free tier) for NLP question generation

## 1) Prerequisites

- Node.js 20+
- Python 3.11+
- PostgreSQL 15+

## 2) Environment

Copy env files:

```powershell
Copy-Item .env.example .env
Copy-Item apps/web/.env.example apps/web/.env.local
```

Update DB + secrets. Add your Hugging Face token in `HF_API_TOKEN`.
Set `CRON_SECRET` in both Next.js and FastAPI environments with the same value.
Set `NEXT_APP_URL` for FastAPI scheduler (usually `http://localhost:3000`).

## 3) Run PostgreSQL (Docker optional)

```powershell
docker compose up -d db
```

## 4) Setup and run Next.js app

```powershell
Set-Location apps/web
npm install
npx prisma generate
npx prisma db push
npm run dev
```

Web app runs on `http://localhost:3000`.

## 5) Setup and run FastAPI service

```powershell
Set-Location apps/ml-service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

ML service runs on `http://localhost:8000`.

## 6) Main flow

1. Register/Login
2. Create a section (example: `GATE 2027`)
3. Open section -> Upload page
4. Fill exam date, subject, daily hours + upload required PDFs
5. Click `Generate Study Plan`
6. Visit Study Plan tab (mark complete to auto-rebalance pending items)
7. Visit Topic Ranking tab
8. Visit Practice tab for AI-generated questions
9. Visit Analytics tab for performance insights charts
10. Use Reminder Settings + bell icon for notifications
