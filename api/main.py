import os
import json
from dotenv import load_dotenv

env_file = ".env.local" if os.getenv("ENVIRONMENT") != "production" else ".env.fly"
load_dotenv(env_file)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from sse_starlette.sse import EventSourceResponse
from pydantic import BaseModel
import asyncio

from agent.graph import run_agent
from memory.redis_store import save_session, get_session, get_recent_sessions
from eval.trace_logger import log_report_to_supabase

app = FastAPI(
    title="Autonomous Research Agent",
    description="LangGraph-powered autonomous research agent with full audit trails",
    version="1.0.0"
)

CORS_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:5173").split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ResearchRequest(BaseModel):
    goal: str


@app.get("/health")
async def health():
    return {"status": "ok", "service": "autonomous-research-agent"}


@app.post("/research/stream")
async def stream_research(request: ResearchRequest):
    if not request.goal or len(request.goal.strip()) < 5:
        raise HTTPException(status_code=400, detail="Goal too short")

    async def event_generator():
        final_report = None
        try:
            async for step in run_agent(request.goal):
                yield {
                    "event": "step",
                    "data": json.dumps(step)
                }
                if step["node"] == "complete":
                    final_report = step.get("data", {})
                await asyncio.sleep(0)

            if final_report:
                session_id = final_report.get("session_id")
                await save_session(session_id, final_report)
                await log_report_to_supabase(final_report)

            yield {
                "event": "done",
                "data": json.dumps({"status": "complete"})
            }

        except Exception as e:
            yield {
                "event": "error",
                "data": json.dumps({"error": str(e)})
            }

    return EventSourceResponse(event_generator())


@app.get("/sessions")
async def list_sessions(limit: int = 10):
    sessions = await get_recent_sessions(limit)
    return {"sessions": sessions}


@app.get("/sessions/{session_id}")
async def get_session_detail(session_id: str):
    session = await get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


# ── Static frontend (Vite build) ──
# Must be LAST — catch-all route serves React for any non-API path
FRONTEND_DIST = os.path.join(os.path.dirname(__file__), "..", "frontend", "dist")

if os.path.exists(FRONTEND_DIST):
    app.mount(
        "/assets",
        StaticFiles(directory=os.path.join(FRONTEND_DIST, "assets")),
        name="assets"
    )

    @app.get("/")
    async def serve_index():
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))

    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        # don't intercept API routes
        if full_path.startswith(("health", "research", "sessions")):
            raise HTTPException(status_code=404)
        file_path = os.path.join(FRONTEND_DIST, full_path)
        if os.path.exists(file_path):
            return FileResponse(file_path)
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))