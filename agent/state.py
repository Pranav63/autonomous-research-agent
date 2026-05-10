from typing import TypedDict, Annotated, List, Optional
from enum import Enum
import operator
from datetime import datetime


class ResearchStatus(str, Enum):
    PLANNING = "planning"
    RESEARCHING = "researching"
    CRITIQUING = "critiquing"
    SYNTHESIZING = "synthesizing"
    REPORTING = "reporting"
    COMPLETE = "complete"
    FAILED = "failed"


class SearchResult(TypedDict):
    source: str          # "web" or "rag"
    query: str
    content: str
    url: Optional[str]
    relevance_score: float


class SubQuestion(TypedDict):
    id: str
    question: str
    source: str          # "web" or "rag"
    answered: bool
    findings: List[SearchResult]


class CritiqueResult(TypedDict):
    is_sufficient: bool
    confidence_score: float   # 0.0 - 1.0
    gaps: List[str]
    refined_queries: List[str]
    reasoning: str


class AgentState(TypedDict):
    # ── Input ──
    goal: str
    session_id: str
    created_at: str

    # ── Planning ──
    sub_questions: List[SubQuestion]
    plan_reasoning: str

    # ── Research ──
    all_findings: Annotated[List[SearchResult], operator.add]
    research_iterations: int
    max_iterations: int

    # ── Critique ──
    critique: Optional[CritiqueResult]

    # ── Output ──
    synthesis: str
    final_report: Optional[dict]

    # ── Observability ──
    status: ResearchStatus
    steps: Annotated[List[dict], operator.add]   # full audit trail
    errors: Annotated[List[str], operator.add]
    current_node: str