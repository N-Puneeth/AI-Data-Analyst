# DataPilot AI

Upload a CSV or Excel file, ask a question in plain English, and an AI agent plans the analysis, writes
Python code, runs it in a sandbox, checks its own work, fixes mistakes and explains the result.

## The problem

Language models are poor at arithmetic on large tables and sound confident when they are wrong.
DataPilot never lets the model state a result from memory. The model writes code, the code computes the
answer, and the answer is checked before the user sees it. When the agent cannot get a reliable answer,
it says so.

## How the agent works

```mermaid
flowchart TD
    Q[Question + dataset profile + chat history] --> P{Plan}
    P -->|clarify| C[Ask one question]
    P -->|cannot answer| N[Say which data is missing]
    P -->|analyze| W[Write Python code]
    W --> R[Validate, then run in E2B<br/>no internet, 60 s limit]
    R --> O{Observe: did it run and<br/>print a valid FINAL_ANSWER?}
    O -->|no: send reason and old code| L{Attempts left?<br/>maximum 4}
    O -->|yes| V{Review: right columns,<br/>filters, calculation?}
    V -->|no: send reason and old code| L
    L -->|yes| W
    L -->|no| G[Stop honestly, no guess]
    V -->|yes| E[Explain in simple English,<br/>only numbers from the output]
```

The loop is a [LangGraph](https://langchain-ai.github.io/langgraph/) graph in
[backend/app/agent/graph.py](backend/app/agent/graph.py). Every step is streamed to the dashboard while it
happens, and is saved with its time and tokens.

## Design decisions

| Decision | Reason |
|---|---|
| **Code execution, not RAG** | RAG finds passages of text that are similar to a question. "Total revenue in March" needs every matching row and exact arithmetic, not the few most similar rows. Code reads the whole table. |
| **LangGraph** | The loop has branches and a way back. A graph makes them explicit and easy to test. |
| **`FINAL_ANSWER: {"answer": ...}` line** | Plain code can check that an answer exists and is not empty. No model is needed for that. |
| **Separate review step** | Code can run without errors and still use the wrong filter. |
| **Number check on the explanation** | If the text contains a number that is not in the program output, it is rejected. After a second failure the computed result is shown directly. |
| **Maximum of 4 attempts** | Limits cost and waiting time. After that the agent stops instead of guessing. |
| **The sandbox is the security boundary** | Generated code runs in E2B without internet, keys or access to the server. The code validator is only an early filter. |
| **Dataset content is data, not instructions** | Column names, file contents and program output are JSON-escaped inside `<data>` tags. |
| **The run does not depend on the connection** | It runs in a background thread, so reloading the page does not lose the answer. Only Stop ends it. |
| **Daily limit in one SQL `UPDATE`** | The check and the increment happen together, so parallel requests cannot go over the limit. |

## Stack

- **Agent:** LangGraph, Gemini (`google-genai`), E2B sandbox
- **Backend:** FastAPI, SQLAlchemy 2.0, PostgreSQL on [Neon](https://neon.com) or SQLite, Alembic, Pandas
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, server-sent events
- **Quality:** pytest with a fake model and sandbox, Vitest with Testing Library, GitHub Actions

## Run it on Windows (PowerShell)

You need Python 3.12, Node.js 22 or newer, and free keys from
[Google AI Studio](https://aistudio.google.com/apikey) and [E2B](https://e2b.dev/dashboard).

**Backend**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements-dev.txt
Copy-Item .env.example .env    # only if you have no .env yet, then fill in the keys and SECRET_KEY
uvicorn app.main:app --reload
```

**Database:** the app reads `DATABASE_URL` from `.env.local` in the project root, which the Neon CLI writes:

```powershell
npm i -g neon@latest
neon login
neon link        # choose the project and branch
neon env pull
```

A `DATABASE_URL` in `backend/.env` overrides it. The tables are created or upgraded when the API starts.
Without any PostgreSQL settings the app uses a local SQLite file.

**Frontend** (second terminal)

```powershell
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173, create an account and choose **Try sample data**, or upload your own file.
Uploading does not use a question from the daily limit. Use npm 10 to add packages
(`npx npm@10 install <package>`), so the lockfile also works in GitHub Actions.

**Try the interface without API keys:** `python -m tests.demo_server` in `backend` starts the real app with
a fake model. Its answers are prepared texts. Questions containing `fix`, `slow`, `fail`, `clarify` or
`missing` show the different paths of the agent.

## Tests

```powershell
cd backend;  pytest          # free: fake model, fake sandbox, temporary database
cd frontend; npm test        # sign in, sign up, protected pages, expired sessions
npm run lint; npm run build  # lint, type check and build
```

## Evaluation

30 questions (10 easy, 8 medium, 6 hard, 6 unanswerable) on generated sales data with a fixed seed, missing
values, duplicates and text prices. The correct answers come from separate Pandas code. One run gives both
columns: the answer of the first script only, and the answer after self-correction.

| Level | Questions | First script only | With self-correction | Avg. seconds | Avg. tokens |
|---|---|---|---|---|---|
| Easy | 10 | not run yet | not run yet | not run yet | not run yet |
| Medium | 8 | not run yet | not run yet | not run yet | not run yet |
| Hard | 6 | not run yet | not run yet | not run yet | not run yet |
| Unanswerable | 6 | not run yet | not run yet | not run yet | not run yet |

```powershell
cd backend
python -m eval.run_eval --dry-run    # show the questions and correct answers, free
python -m eval.run_eval --yes        # real run, uses your API quota
```

Raw results and a report with every failure are saved in `backend/eval/results`.

## Deploy on Render

1. Copy the pooled `DATABASE_URL` of your Neon branch from `.env.local`. Migrations switch to the direct
   connection on their own.
2. Create a **Web Service** with root directory `backend` and the Docker runtime. Set `DATABASE_URL`,
   `SECRET_KEY`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `E2B_API_KEY` and `CORS_ORIGINS` (the frontend URL).
   Keep one instance and one worker.
3. Create a **Static Site** with root directory `frontend`, build command `npm ci && npm run build` and
   publish directory `dist`. Set `VITE_API_URL` to the backend URL.
4. Add a rewrite rule for the static site: `/*` to `/index.html`.
5. Uploads and charts are files. Without a persistent disk they are lost on every restart. With a disk, set
   `UPLOAD_DIR` to its mount path.

## Limitations

- The review step is a language model too, so a wrong answer can still pass.
- The number check covers digits, not words such as "three" or "doubled".
- Active runs are kept in memory, so the API must run as a single process.
- Stop takes effect after the current model call. A running script is interrupted at once.
- After a page reload during a run, the live steps are gone. The answer appears after the next reload.
- One file per chat, CSV (UTF-8) or XLSX, first sheet only.
- A sample of the data and program output is sent to Gemini. Google may use free-tier content to improve
  its products, so do not upload confidential data.

## License

[MIT](LICENSE)
