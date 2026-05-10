import os
from typing import List, Optional
from dotenv import load_dotenv

# load correct env based on environment
env_file = ".env.local" if os.getenv("ENVIRONMENT") != "production" else ".env.fly"
load_dotenv(env_file)

from duckduckgo_search import DDGS
from qdrant_client import QdrantClient
from qdrant_client.models import Filter
from sentence_transformers import SentenceTransformer
import httpx

# ── Tavily (primary search) ──
TAVILY_API_KEY = os.getenv("TAVILY_API_KEY")

# ── Qdrant (RAG - Project 1) ──
QDRANT_URL = os.getenv("QDRANT_URL")
QDRANT_API_KEY = os.getenv("QDRANT_API_KEY")
QDRANT_COLLECTION = os.getenv("QDRANT_COLLECTION", "arxiv_rag")

# lazy loaded
_qdrant_client = None
_embedding_model = None


def get_qdrant():
    global _qdrant_client
    if _qdrant_client is None:
        _qdrant_client = QdrantClient(
            url=QDRANT_URL,
            api_key=QDRANT_API_KEY if QDRANT_API_KEY else None
        )
    return _qdrant_client


def get_embedder():
    global _embedding_model
    if _embedding_model is None:
        _embedding_model = SentenceTransformer("BAAI/bge-m3")
    return _embedding_model


async def tavily_search(query: str, max_results: int = 4) -> List[dict]:
    """Primary web search via Tavily API."""
    try:
        async with httpx.AsyncClient() as client:
            response = await client.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": TAVILY_API_KEY,
                    "query": query,
                    "max_results": max_results,
                    "search_depth": "advanced",
                    "include_answer": True,
                },
                timeout=15.0
            )
            data = response.json()
            results = []
            # include direct answer if available
            if data.get("answer"):
                results.append({
                    "content": data["answer"],
                    "url": "tavily_direct_answer",
                    "score": 1.0
                })
            for r in data.get("results", []):
                results.append({
                    "content": r.get("content", ""),
                    "url": r.get("url", ""),
                    "score": r.get("score", 0.5)
                })
            return results
    except Exception as e:
        print(f"Tavily failed: {e}, falling back to DuckDuckGo")
        return await ddg_search(query, max_results)


async def ddg_search(query: str, max_results: int = 4) -> List[dict]:
    """Fallback web search via DuckDuckGo."""
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(query, max_results=max_results))
        return [{"content": r["body"], "url": r["href"], "score": 0.5} for r in results]
    except Exception as e:
        return [{"content": f"Search failed: {str(e)}", "url": "", "score": 0.0}]


def rag_search(query: str, top_k: int = 4) -> List[dict]:
    try:
        embedder = get_embedder()
        qdrant = get_qdrant()
        query_vector = embedder.encode(query, normalize_embeddings=True).tolist()
        results = qdrant.search(
            collection_name=QDRANT_COLLECTION,
            query_vector=("dense", query_vector),
            limit=top_k,
            score_threshold=0.4
        )
        return [
            {
                "content": hit.payload.get("text", ""),
                "url": hit.payload.get("source", "internal"),
                "score": hit.score
            }
            for hit in results
        ]
    except Exception as e:
        print(f"RAG search failed: {e}")
        return []


async def web_search(query: str, max_results: int = 4) -> List[dict]:
    """Smart search — Tavily first, DDG fallback."""
    if TAVILY_API_KEY:
        return await tavily_search(query, max_results)
    return await ddg_search(query, max_results)