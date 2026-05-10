import os
from supabase import create_client, Client
from typing import Optional

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_KEY = os.getenv("SUPABASE_KEY")

_client: Optional[Client] = None

def get_supabase() -> Client:
    global _client
    if _client is None:
        _client = create_client(SUPABASE_URL, SUPABASE_KEY)
    return _client


async def log_report_to_supabase(report: dict):
    """Persist final report to Supabase for long-term storage and analytics."""
    try:
        client = get_supabase()
        client.table("research_sessions").insert({
            "session_id": report.get("session_id"),
            "goal": report.get("goal"),
            "synthesis": report.get("synthesis"),
            "confidence_score": report.get("confidence_score"),
            "research_iterations": report.get("research_iterations"),
            "total_findings": report.get("total_findings"),
            "sources": report.get("sources", []),
            "sub_questions": report.get("sub_questions", []),
            "created_at": report.get("created_at"),
            "completed_at": report.get("completed_at"),
        }).execute()
    except Exception as e:
        print(f"Supabase logging failed: {e}")