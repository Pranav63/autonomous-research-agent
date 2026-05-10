import os
import json
import uuid
from datetime import datetime
from typing import AsyncGenerator
from dotenv import load_dotenv

env_file = ".env.local" if os.getenv("ENVIRONMENT") != "production" else ".env.fly"
load_dotenv(env_file)

from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

from agent.state import AgentState, ResearchStatus, SubQuestion, SearchResult, CritiqueResult
from agent.tools import web_search, rag_search

# ── LLM ──
llm = ChatGroq(
    api_key=os.getenv("GROQ_API_KEY"),
    model="llama-3.3-70b-versatile",
    temperature=0.3,
    max_tokens=1024
)


def _log_step(node: str, message: str, data: dict = None) -> dict:
    return {
        "node": node,
        "message": message,
        "timestamp": datetime.utcnow().isoformat(),
        "data": data or {}
    }


async def planner_node(state: AgentState) -> AgentState:
    """Decomposes the goal into sub-questions and decides web vs RAG per question."""
    goal = state["goal"]

    prompt = f"""You are a research planning expert. Break down this research goal into 3-5 focused sub-questions.

Goal: {goal}

For each sub-question decide the best source:
- "web": current events, news, product comparisons, recent releases, pricing
- "rag": academic concepts, technical fundamentals, research papers

Respond ONLY with valid JSON array:
[
  {{"id": "q1", "question": "...", "source": "web", "answered": false, "findings": []}},
  {{"id": "q2", "question": "...", "source": "rag", "answered": false, "findings": []}}
]"""

    response = await llm.ainvoke([
        SystemMessage(content="You are a precise research planner. Output only valid JSON."),
        HumanMessage(content=prompt)
    ])

    try:
        # strip markdown code blocks if present
        raw = response.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        sub_questions: List[SubQuestion] = json.loads(raw.strip())
    except Exception as e:
        # fallback: single question
        sub_questions = [{
            "id": "q1",
            "question": goal,
            "source": "web",
            "answered": False,
            "findings": []
        }]

    return {
        **state,
        "sub_questions": sub_questions,
        "plan_reasoning": f"Decomposed into {len(sub_questions)} sub-questions",
        "status": ResearchStatus.RESEARCHING,
        "current_node": "planner",
        "research_iterations": 0,
        "max_iterations": 3,
        "all_findings": [],
        "errors": [],
        "steps": [_log_step("planner", f"Decomposed goal into {len(sub_questions)} sub-questions", {"sub_questions": [q["question"] for q in sub_questions]})]
    }


async def researcher_node(state: AgentState) -> AgentState:
    """Executes searches for each unanswered sub-question."""
    sub_questions = state["sub_questions"]
    new_findings = []
    updated_questions = []

    for q in sub_questions:
        if q["answered"]:
            updated_questions.append(q)
            continue

        results = []
        if q["source"] == "web":
            raw = await web_search(q["question"], max_results=4)
            results = [
                SearchResult(
                    source="web",
                    query=q["question"],
                    content=r["content"],
                    url=r.get("url", ""),
                    relevance_score=r.get("score", 0.5)
                )
                for r in raw if r["content"]
            ]
        else:
            raw = rag_search(q["question"], top_k=4)
            results = [
                SearchResult(
                    source="rag",
                    query=q["question"],
                    content=r["content"],
                    url=r.get("url", "internal"),
                    relevance_score=r.get("score", 0.5)
                )
                for r in raw if r["content"]
            ]

        new_findings.extend(results)
        updated_questions.append({**q, "answered": True, "findings": results})

    return {
        **state,
        "sub_questions": updated_questions,
        "all_findings": new_findings,
        "research_iterations": state["research_iterations"] + 1,
        "status": ResearchStatus.CRITIQUING,
        "current_node": "researcher",
        "steps": [_log_step("researcher", f"Searched {len(updated_questions)} questions, found {len(new_findings)} results")]
    }


async def critic_node(state: AgentState) -> AgentState:
    """Evaluates research quality. Decides to loop or proceed."""
    findings_summary = "\n\n".join([
        f"[{f['source'].upper()}] Q: {f['query']}\nA: {f['content'][:300]}..."
        for f in state["all_findings"][:8]
    ])

    prompt = f"""You are a critical research evaluator.

Original Goal: {state['goal']}

Current Findings Summary:
{findings_summary}

Iteration: {state['research_iterations']} of {state['max_iterations']}

Evaluate if the findings sufficiently answer the goal. Be strict.

Respond ONLY with valid JSON:
{{
  "is_sufficient": true/false,
  "confidence_score": 0.0-1.0,
  "gaps": ["gap1", "gap2"],
  "refined_queries": ["query1 if gaps exist"],
  "reasoning": "brief explanation"
}}"""

    response = await llm.ainvoke([
        SystemMessage(content="You are a strict research quality evaluator. Output only valid JSON."),
        HumanMessage(content=prompt)
    ])

    try:
        raw = response.content.strip()
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
        critique: CritiqueResult = json.loads(raw.strip())
    except Exception:
        critique = CritiqueResult(
            is_sufficient=True,
            confidence_score=0.7,
            gaps=[],
            refined_queries=[],
            reasoning="Could not parse critique, proceeding."
        )

    # force proceed if max iterations hit
    if state["research_iterations"] >= state["max_iterations"]:
        critique["is_sufficient"] = True
        critique["reasoning"] += " (max iterations reached)"

    next_status = ResearchStatus.SYNTHESIZING if critique["is_sufficient"] else ResearchStatus.RESEARCHING

    # if looping back, reset unanswered questions with refined queries
    updated_questions = state["sub_questions"]
    if not critique["is_sufficient"] and critique["refined_queries"]:
        for i, q in enumerate(critique["refined_queries"]):
            updated_questions.append({
                "id": f"refined_{i}",
                "question": q,
                "source": "web",
                "answered": False,
                "findings": []
            })

    return {
        **state,
        "critique": critique,
        "sub_questions": updated_questions,
        "status": next_status,
        "current_node": "critic",
        "steps": [_log_step("critic", f"Confidence: {critique['confidence_score']:.0%} | Sufficient: {critique['is_sufficient']}", {"critique": critique})]
    }


async def synthesizer_node(state: AgentState) -> AgentState:
    """Synthesizes all findings into a coherent answer."""
    findings_text = "\n\n".join([
        f"Source [{f['source'].upper()}]: {f['content'][:500]}"
        for f in state["all_findings"][:12]
    ])

    prompt = f"""You are an expert research synthesizer.

Goal: {state['goal']}

Research Findings:
{findings_text}

Write a comprehensive, well-structured synthesis that directly answers the goal.
Be specific, cite sources as [WEB] or [RAG], and highlight key insights.
Use markdown formatting with headers and bullet points."""

    response = await llm.ainvoke([
        SystemMessage(content="You are an expert research synthesizer. Be thorough and precise."),
        HumanMessage(content=prompt)
    ])

    return {
        **state,
        "synthesis": response.content,
        "status": ResearchStatus.REPORTING,
        "current_node": "synthesizer",
        "steps": [_log_step("synthesizer", "Synthesis complete", {"length": len(response.content)})]
    }


async def reporter_node(state: AgentState) -> AgentState:
    """Packages everything into a final structured report."""
    report = {
        "session_id": state["session_id"],
        "goal": state["goal"],
        "created_at": state["created_at"],
        "completed_at": datetime.utcnow().isoformat(),
        "synthesis": state["synthesis"],
        "confidence_score": state["critique"]["confidence_score"] if state["critique"] else 0.5,
        "sources": list(set([
            f["url"] for f in state["all_findings"]
            if f["url"] and f["url"] not in ["internal", "tavily_direct_answer"]
        ])),
        "sub_questions": [q["question"] for q in state["sub_questions"]],
        "research_iterations": state["research_iterations"],
        "total_findings": len(state["all_findings"]),
        "audit_trail": state["steps"]
    }

    return {
        **state,
        "final_report": report,
        "status": ResearchStatus.COMPLETE,
        "current_node": "reporter",
        "steps": [_log_step("reporter", "Report generated", {"session_id": state["session_id"]})]
    }