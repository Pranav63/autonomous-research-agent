import os
import json
import redis.asyncio as redis
from typing import Optional, List

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")

_client = None

async def get_client():
    global _client
    if _client is None:
        url = REDIS_URL
        if url.startswith("rediss://"):
            _client = redis.from_url(url, decode_responses=True, ssl_cert_reqs=None)
        else:
            _client = redis.from_url(url, decode_responses=True)
    return _client


async def save_session(session_id: str, report: dict, ttl_hours: int = 72):
    client = await get_client()
    key = f"session:{session_id}"
    await client.setex(key, ttl_hours * 3600, json.dumps(report))
    # track session list
    await client.lpush("sessions:list", session_id)
    await client.ltrim("sessions:list", 0, 99)  # keep last 100


async def get_session(session_id: str) -> Optional[dict]:
    client = await get_client()
    data = await client.get(f"session:{session_id}")
    return json.loads(data) if data else None


async def get_recent_sessions(limit: int = 10) -> List[dict]:
    client = await get_client()
    session_ids = await client.lrange("sessions:list", 0, limit - 1)
    sessions = []
    for sid in session_ids:
        data = await client.get(f"session:{sid}")
        if data:
            report = json.loads(data)
            # return summary only
            sessions.append({
                "session_id": sid,
                "goal": report.get("goal", ""),
                "created_at": report.get("created_at", ""),
                "confidence_score": report.get("confidence_score", 0),
                "total_findings": report.get("total_findings", 0)
            })
    return sessions