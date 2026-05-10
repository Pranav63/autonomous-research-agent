
# ARIA — Autonomous Research Intelligence Agent

> A production-grade autonomous research agent built with LangGraph, Groq, Qdrant, and Supabase. Give ARIA a research goal — it decomposes it, searches the web and a RAG knowledge base, critiques its own findings, loops until confident, and delivers a structured report with full audit trail streamed live to the UI.

**Live demo:** https://autonomous-research-agent.fly.dev/

---

## What makes this different from a chatbot

Most LLM demos are single-shot: user asks, LLM answers. ARIA is a genuine autonomous agent:

- **Goal decomposition** — Planner breaks your goal into 3–5 focused sub-questions, deciding `web` vs `rag` source per question
- **Self-critique loop** — Critic scores confidence 0–1. If insufficient, generates refined queries and sends Researcher back for another pass
- **Multi-source retrieval** — Tavily web search + DuckDuckGo fallback + BGE-M3 semantic search over Qdrant vector store
- **Full observability** — every agent decision, tool call, confidence score, and timestamp streamed live to the UI via SSE
- **Auditable reports** — synthesis, sources, sub-questions, and complete audit trail persisted to Supabase

---

## Architecture

```mermaid
graph TD
    U([User Goal]) --> P

    subgraph LangGraph Agent
        P[Planner<br/>Decomposes goal into sub-questions<br/>Assigns web or rag per question]
        R[Researcher<br/>Executes web search + RAG retrieval<br/>Stores findings in shared state]
        C{Critic<br/>Confidence score 0-1<br/>Identifies gaps}
        S[Synthesizer<br/>Writes structured synthesis<br/>from all findings]
        REP[Reporter<br/>Packages final report<br/>with audit trail]
    end

    P --> R
    R --> C
    C -->|insufficient| R
    C -->|sufficient| S
    S --> REP

    R --> WS[Web Search<br/>Tavily + DDG fallback]
    R --> RAG[RAG Retrieval<br/>BGE-M3 + Qdrant<br/>hybrid dense + sparse]

    REP --> DB[(Supabase<br/>long-term storage)]
    REP --> RC[(Redis<br/>session cache)]
    REP --> LS[LangSmith<br/>trace logging]
    REP --> FE[React Frontend<br/>SSE streaming]

    style P fill:#7c6fcd20,stroke:#7c6fcd,color:#a89fe8
    style R fill:#1d9e7520,stroke:#1d9e75,color:#5dcaa5
    style C fill:#ef9f2720,stroke:#ef9f27,color:#ef9f27
    style S fill:#d4537e20,stroke:#d4537e,color:#d4537e
    style REP fill:#378add20,stroke:#378add,color:#378add
```

---

## Agent nodes

| Node | Responsibility | Output |
|------|---------------|--------|
| **Planner** | Decomposes goal into 3–5 sub-questions, assigns `web` or `rag` source | `sub_questions[]` |
| **Researcher** | Executes Tavily search or Qdrant RAG per sub-question | `all_findings[]` |
| **Critic** | Scores confidence 0–1, identifies gaps, generates refined queries | `critique{}` |
| **Synthesizer** | Writes structured markdown synthesis from all findings | `synthesis` |
| **Reporter** | Packages final report with metadata, sources, audit trail | `final_report{}` |

---

## Tech stack

| Layer | Technology | Why |
|-------|-----------|-----|
| Agent orchestration | LangGraph | Conditional edges for critic loop — CrewAI and LCEL can't do dynamic routing |
| LLM | Groq llama-3.3-70b | Sub-second inference at 70B scale — agent loops compound latency fast |
| Web search | Tavily + DuckDuckGo | Tavily for structured research results, DDG as free fallback |
| Vector store | Qdrant Cloud | Hybrid dense + sparse search, named vector support |
| Embeddings | BGE-M3 | 1024-dim dense + sparse BM25 — best multilingual MTEB scores |
| Backend | FastAPI + SSE | Real-time step streaming to frontend |
| Session cache | Redis | TTL-based session storage, recent session history |
| Long-term storage | Supabase Postgres | Report persistence and analytics |
| Frontend | React + Vite | Particle field, live agent trace, tabbed report view |
| Deployment | Fly.io | Single container serving FastAPI + built Vite frontend |
| Observability | LangSmith | Full agent trace per run |

---

## Project structure

```
autonomous-research-agent/
├── agent/
│   ├── state.py          # AgentState TypedDict — shared state across all nodes
│   ├── graph.py          # LangGraph graph definition + conditional edges
│   ├── nodes.py          # Planner, Researcher, Critic, Synthesizer, Reporter
│   └── tools.py          # Tavily, DuckDuckGo, Qdrant RAG search tools
├── api/
│   └── main.py           # FastAPI + SSE streaming endpoint
├── memory/
│   └── redis_store.py    # Session cache + recent session history
├── eval/
│   └── trace_logger.py   # Supabase persistence
├── frontend/
│   └── src/
│       ├── App.jsx               # Main app + SSE consumer
│       └── components/
│           ├── ParticleField.jsx # Canvas particle animation
│           ├── NodeBadge.jsx     # Colored agent node labels
│           ├── StepFeed.jsx      # Live agent trace feed
│           ├── ReportPanel.jsx   # Tabbed report — synthesis, sources, audit
│           └── SessionHistory.jsx # Past session browser
├── scripts/
│   ├── test_agent_local.py  # End-to-end agent test
│   ├── run_local.sh         # Local dev startup
│   └── deploy_fly.sh        # Fly.io deployment with secrets
├── .env.local               # Local environment variables
├── .env.fly                 # Fly.io environment variables
├── Dockerfile               # Production container
├── fly.toml                 # Fly.io config
└── requirements.txt
```

---

## Local setup

### Prerequisites

- Python 3.11
- Node.js 18+
- Redis (`brew install redis && brew services start redis`)
- Accounts: Groq, Tavily, LangSmith, Qdrant Cloud, Supabase

### 1. Clone and install

```bash
git clone https://github.com/Pranav63/autonomous-research-agent
cd autonomous-research-agent

pip install -r requirements.txt

cd frontend
npm install
cd ..
```

### 2. Configure environment

```bash
cp .env.local.example .env.local
```

Fill in `.env.local`:

```bash
# LLM
GROQ_API_KEY=your_groq_api_key

# Search
TAVILY_API_KEY=your_tavily_api_key

# RAG
QDRANT_URL=https://your-cluster.qdrant.io:6333
QDRANT_API_KEY=your_qdrant_api_key
QDRANT_COLLECTION=arxiv_rag

# Observability
LANGCHAIN_API_KEY=your_langsmith_key
LANGCHAIN_TRACING_V2=true
LANGCHAIN_PROJECT=autonomous-research-agent

# Storage
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your_supabase_publishable_key

# Redis
REDIS_URL=redis://localhost:6379

# App
ENVIRONMENT=local
CORS_ORIGINS=http://localhost:5173
```

### 3. Run

Terminal 1 — backend:
```bash
export $(cat .env.local | grep -v '^#' | xargs)
uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
```

Terminal 2 — frontend:
```bash
cd frontend
npm run dev
```

Open http://localhost:5173

## Results

![1778405303785](image/README/1778405303785.png)

![1778405275491](image/README/1778405275491.png)

![1778405287709](image/README/1778405287709.png)

### 4. Test agent directly

```bash
python scripts/test_agent_local.py
```

---

## Supabase setup

Run this in your Supabase SQL editor:

```sql
create table research_sessions (
  id uuid default gen_random_uuid() primary key,
  session_id text unique not null,
  goal text not null,
  synthesis text,
  confidence_score float,
  research_iterations int,
  total_findings int,
  sources text[],
  sub_questions text[],
  created_at timestamptz,
  completed_at timestamptz,
  inserted_at timestamptz default now()
);
```

---

## Deploy to Fly.io

### 1. Install Fly CLI and login

```bash
brew install flyctl
fly auth login
```

### 2. Build frontend

```bash
cd frontend
npm run build
cd ..
```

### 3. Create Fly app

```bash
fly launch --no-deploy
```

Edit `fly.toml` — set your app name and region (`sin` for Singapore).

### 4. Set secrets

```bash
chmod +x scripts/deploy_fly.sh
./scripts/deploy_fly.sh
```

Or set manually:

```bash
fly secrets set GROQ_API_KEY=your_key
fly secrets set TAVILY_API_KEY=your_key
fly secrets set QDRANT_URL=your_url
fly secrets set QDRANT_API_KEY=your_key
fly secrets set QDRANT_COLLECTION=arxiv_rag
fly secrets set LANGCHAIN_API_KEY=your_key
fly secrets set LANGCHAIN_TRACING_V2=true
fly secrets set SUPABASE_URL=your_url
fly secrets set SUPABASE_KEY=your_key
fly secrets set REDIS_URL=redis://your-fly-redis:6379
fly secrets set ENVIRONMENT=production
fly secrets set CORS_ORIGINS=https://your-app.fly.dev
```

### 5. Deploy

```bash
fly deploy
```

### 6. Check logs

```bash
fly logs
```

---

## How the agent loop works

```mermaid
sequenceDiagram
    participant U as User
    participant P as Planner
    participant R as Researcher
    participant C as Critic
    participant S as Synthesizer
    participant FE as Frontend

    U->>P: Research goal
    P->>FE: SSE: "Decomposed into N sub-questions"
    P->>R: sub_questions[]

    loop Until confident or max 3 iterations
        R->>FE: SSE: "Searching N questions"
        R->>R: Web search + RAG retrieval
        R->>C: all_findings[]
        C->>FE: SSE: "Confidence: X% | Sufficient: Y"
        alt Insufficient
            C->>R: refined_queries[]
        else Sufficient
            C->>S: proceed
        end
    end

    S->>FE: SSE: "Synthesis complete"
    S->>FE: Final report with sources + audit trail
```

---

## Environment differences

| Config | Local | Fly.io |
|--------|-------|--------|
| `ENVIRONMENT` | `local` | `production` |
| `QDRANT_URL` | localhost or cloud | cloud only |
| `REDIS_URL` | `redis://localhost:6379` | Fly Redis URL |
| `API_PORT` | `8000` | `8080` |
| Frontend | Vite dev server port 5173 | Served by FastAPI from `frontend/dist` |

---

## API reference

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Health check |
| `/research/stream` | POST | Stream agent steps via SSE. Body: `{"goal": "..."}` |
| `/sessions` | GET | List recent sessions. Query: `?limit=10` |
| `/sessions/{id}` | GET | Get full report for a session |

### SSE event format

```json
{
  "node": "researcher",
  "message": "Searched 5 questions, found 22 results",
  "timestamp": "2026-05-10T08:47:15.123456",
  "data": {}
}
```

Final event has `node: "complete"` with full report in `data`.