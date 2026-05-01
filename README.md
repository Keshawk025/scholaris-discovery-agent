<div align="center">

  <img src="https://readme-typing-svg.demolab.com?font=Space+Grotesk&weight=800&size=34&duration=2600&pause=700&color=60A5FA&center=true&vCenter=true&width=900&lines=Scholaris;Advanced+Research+Discovery+Engine;Search.+Validate.+Export.+Repeat." alt="Animated Scholaris headline" />

  <p>
    <img src="https://img.shields.io/badge/Next.js-14-black?style=for-the-badge&logo=next.js" alt="Next.js 14" />
    <img src="https://img.shields.io/badge/FastAPI-Production-009688?style=for-the-badge&logo=fastapi" alt="FastAPI" />
    <img src="https://img.shields.io/badge/Groq-Llama_3.3-orange?style=for-the-badge" alt="Groq Llama" />
    <img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb" alt="MongoDB Atlas" />
  </p>

  <p>
    <img src="https://capsule-render.vercel.app/api?type=rect&height=3&color=gradient&customColorList=12,14,19,20" alt="animated divider" width="100%" />
  </p>

  <p>
    <strong>Scholaris</strong> turns academic search into an intelligent discovery workflow.
    It queries multiple research registries, standardizes paper metadata, ranks results,
    stores session history, and exports clean PDF research reports.
  </p>

</div>

---

## What It Does

Scholaris is split into a FastAPI backend and a Next.js frontend:

| Area | Description |
| :--- | :--- |
| `scholaris-backend` | FastAPI service that runs research jobs, talks to Groq, queries paper registries, and stores history. |
| `scholaris-frontend` | Next.js 14 UI for searching, polling job status, viewing papers, generating AI explanations, and exporting PDFs. |

---

## Features

| Feature | Details |
| :--- | :--- |
| Cross-registry discovery | Searches arXiv, Semantic Scholar, OpenAlex, PubMed for medical topics, and IEEE when an API key is provided. |
| AI query correction | Uses Groq to clean and normalize search terms before launching research jobs. |
| Background jobs | Long-running discovery is handled asynchronously through `/search` and `/status/{job_id}`. |
| Session isolation | Uses `x-session-id` headers so browser sessions can keep separate research histories. |
| Cloud or local storage | Uses MongoDB Atlas when `MONGO_URI` is set, otherwise falls back to local `db.json`. |
| PDF export | Generates bibliography-style reports directly from the frontend. |

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | Next.js 14, React 18, Tailwind CSS, React Hot Toast, jsPDF |
| Backend | FastAPI, Uvicorn, Python, httpx, Pydantic |
| AI | Groq via `langchain-groq` |
| Data | MongoDB Atlas or local JSON fallback |
| External registries | arXiv, Semantic Scholar, OpenAlex, PubMed, IEEE Xplore |

---

## Environment Variables

Create `scholaris-backend/.env` for local development:

```env
GROQ_API_KEY=your_groq_api_key
MONGO_URI=your_mongodb_atlas_uri_optional
IEEE_API_KEY=your_ieee_api_key_optional
```

Frontend environment variable:

```env
NEXT_PUBLIC_API_BASE=http://localhost:8000
```

For production, set `NEXT_PUBLIC_API_BASE` to your deployed backend URL.

---

## Local Development

### Backend

```bash
cd scholaris-backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

Backend health check:

```bash
curl http://localhost:8000/
```

Expected response:

```json
{"message":"Welcome to SynapseAI API","status":"online"}
```

### Frontend

```bash
cd scholaris-frontend
npm ci
NEXT_PUBLIC_API_BASE=http://localhost:8000 npm run dev
```

Open:

```text
http://localhost:3000
```

---

## Deployment

### Backend on Render

Use these Render settings:

```text
Root Directory: scholaris-backend
Build Command: pip install -r requirements.txt
Start Command: uvicorn main:app --host 0.0.0.0 --port $PORT
```

Set these Render environment variables:

```env
GROQ_API_KEY=your_groq_api_key
MONGO_URI=your_mongodb_atlas_uri
IEEE_API_KEY=your_ieee_api_key_optional
```

### Frontend on Vercel

Use these Vercel settings:

```text
Root Directory: scholaris-frontend
Install Command: npm ci
Build Command: npm run build
```

Set this Vercel environment variable:

```env
NEXT_PUBLIC_API_BASE=https://your-render-backend.onrender.com
```

Then redeploy the frontend after the backend URL is available.

---

## API Overview

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/` | Health check. |
| `POST` | `/search` | Starts a research job. Requires `GROQ_API_KEY`. |
| `GET` | `/status/{job_id}` | Polls research job status. |
| `GET` | `/suggest?q=...` | Returns AI-generated topic suggestions. |
| `GET` | `/history` | Returns session research history. |
| `GET` | `/history/{id}` | Returns a saved research session. |
| `POST` | `/explain` | Generates AI analysis for a selected paper. |
| `POST` | `/clear-history` | Clears current session history. |

---

## Production Notes

- Do not deploy the checked-in `venv` directory. Hosting providers should install dependencies from `requirements.txt`.
- Use MongoDB Atlas in production. The local `db.json` fallback is not reliable for multi-instance or ephemeral deployments.
- Restrict CORS before serious production use. The current backend allows all origins.
- Keep `GROQ_API_KEY`, `MONGO_URI`, and `IEEE_API_KEY` out of Git and configure them only as environment variables.

---

<div align="center">

  <img src="https://capsule-render.vercel.app/api?type=waving&height=120&color=gradient&customColorList=12,14,19,20&section=footer&text=Orchestrate%20Discovery&fontSize=28&fontColor=ffffff&animation=fadeIn" alt="Animated footer" width="100%" />

  <strong>We do not just search for data; we orchestrate discovery.</strong>

</div>
