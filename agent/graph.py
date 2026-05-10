import uuid
from datetime import datetime
from typing import AsyncGenerator
from langgraph.graph import StateGraph, END

from agent.state import AgentState, ResearchStatus
from agent.nodes import (
    planner_node,
    researcher_node,
    critic_node,
    synthesizer_node,
    reporter_node
)


def should_loop_or_proceed(state: AgentState) -> str:
    if state["status"] == ResearchStatus.RESEARCHING:
        return "researcher"
    return "synthesizer"


def build_graph() -> StateGraph:
    graph = StateGraph(AgentState)
    graph.add_node("planner", planner_node)
    graph.add_node("researcher", researcher_node)
    graph.add_node("critic", critic_node)
    graph.add_node("synthesizer", synthesizer_node)
    graph.add_node("reporter", reporter_node)
    graph.set_entry_point("planner")
    graph.add_edge("planner", "researcher")
    graph.add_edge("researcher", "critic")
    graph.add_conditional_edges("critic", should_loop_or_proceed)
    graph.add_edge("synthesizer", "reporter")
    graph.add_edge("reporter", END)
    return graph.compile()


_graph = None

def get_graph():
    global _graph
    if _graph is None:
        _graph = build_graph()
    return _graph


async def run_agent(goal: str) -> AsyncGenerator[dict, None]:
    graph = get_graph()

    initial_state = AgentState(
        goal=goal,
        session_id=str(uuid.uuid4()),
        created_at=datetime.utcnow().isoformat(),
        sub_questions=[],
        plan_reasoning="",
        all_findings=[],
        research_iterations=0,
        max_iterations=3,
        critique=None,
        synthesis="",
        final_report=None,
        status=ResearchStatus.PLANNING,
        steps=[],
        errors=[],
        current_node="start"
    )

    final_report = None

    async for event in graph.astream(initial_state):
        for node_name, node_state in event.items():
            if node_name == "__end__":
                continue

            # capture final report when reporter runs
            if node_name == "reporter" and node_state.get("final_report"):
                final_report = node_state["final_report"]

            if node_state.get("steps"):
                latest_step = node_state["steps"][-1]
                yield latest_step

    # yield complete event with full report at the end
    yield {
        "node": "complete",
        "message": "Research complete",
        "timestamp": datetime.utcnow().isoformat(),
        "data": final_report or {}
    }