"""
Quick test to validate agent works locally before deploying.
Run: python scripts/test_agent_local.py
"""
import asyncio
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from dotenv import load_dotenv
load_dotenv(".env.local")

async def test():
    from agent.graph import run_agent
    goal = "What are the main differences between LangGraph and CrewAI for building autonomous agents?"
    print(f"Testing agent with goal: {goal}\n")
    async for step in run_agent(goal):
        print(f"[{step['node']}] {step['message']}")
    print("\n✅ Agent test complete")

asyncio.run(test())
