#!/bin/bash
# setup.sh - Run once to scaffold the entire project

set -e

echo "🤖 Setting up Autonomous Research Agent..."

# ── Create project structure ──
mkdir -p autonomous-research-agent
cd autonomous-research-agent

mkdir -p agent
mkdir -p api
mkdir -p memory
mkdir -p frontend/src/components
mkdir -p frontend/src/hooks
mkdir -p eval
mkdir -p scripts
mkdir -p tests

# ── Create all empty files ──
touch agent/__init__.py
touch agent/graph.py
touch agent/nodes.py
touch agent/tools.py
touch agent/state.py
touch api/__init__.py
touch api/main.py
touch memory/__init__.py
touch memory/redis_store.py
touch eval/__init__.py
touch eval/trace_logger.py
touch tests/__init__.py
touch tests/test_agent.py
touch scripts/test_agent_local.py

# ── .env files ──
cat > .env.local << 'EOF'
# ── LLM ──
GROQ_API_KEY=your_groq_api_key_here

# ── RAG System (Project 1 - local or cloud Qdrant) ──
QDRANT_URL=http://localhost:6333
QDRANT_API_KEY=
QDRANT_COLLECTION=arxiv_rag

# ── Search ──
TAVILY_API_KEY=your_tavily_api_key_here

# ── LangSmith ──
LANGCHAIN_API_KEY=your_langsmith_api_key_here
LANGCHAIN_TRACING_V2=true
LANGCHAIN_PROJECT=autonomous-research-agent

# ── Supabase ──
SUPABASE_URL=your_supabase_url_here
SUPABASE_KEY=your_supabase_anon_key_here

# ── Redis (local) ──
REDIS_URL=redis://localhost:6379

# ── App ──
ENVIRONMENT=local
API_HOST=0.0.0.0
API_PORT=8000
CORS_ORIGINS=http://localhost:3000
EOF

cat > .env.fly << 'EOF'
# ── LLM ──
GROQ_API_KEY=your_groq_api_key_here

# ── RAG System (always cloud Qdrant on Fly) ──
QDRANT_URL=your_qdrant_cloud_url_here
QDRANT_API_KEY=your_qdrant_cloud_key_here
QDRANT_COLLECTION=arxiv_rag

# ── Search ──
TAVILY_API_KEY=your_tavily_api_key_here

# ── LangSmith ──
LANGCHAIN_API_KEY=your_langsmith_api_key_here
LANGCHAIN_TRACING_V2=true
LANGCHAIN_PROJECT=autonomous-research-agent

# ── Supabase ──
SUPABASE_URL=your_supabase_url_here
SUPABASE_KEY=your_supabase_anon_key_here

# ── Redis (Fly Redis) ──
REDIS_URL=redis://your-fly-redis-url:6379

# ── App ──
ENVIRONMENT=production
API_HOST=0.0.0.0
API_PORT=8080
CORS_ORIGINS=https://your-app-name.fly.dev
EOF

# ── .gitignore ──
cat > .gitignore << 'EOF'
.env.local
.env.fly
.env
__pycache__/
*.pyc
*.pyo
.pytest_cache/
.venv/
venv/
node_modules/
dist/
build/
*.log
.DS_Store
EOF

# ── requirements.txt ──
cat > requirements.txt << 'EOF'
# Core
fastapi==0.115.0
uvicorn[standard]==0.30.6
python-dotenv==1.0.1
pydantic==2.8.2

# LangGraph + LangChain
langgraph==0.2.28
langchain==0.3.0
langchain-groq==0.2.0
langchain-community==0.3.0
langsmith==0.1.117

# Search
tavily-python==0.5.0
duckduckgo-search==6.2.13

# RAG / Vector
qdrant-client==1.11.0
sentence-transformers==3.1.1

# Memory
redis==5.1.0

# Database
supabase==2.7.4

# Utilities
httpx==0.27.2
sse-starlette==2.1.3
EOF

# ── Dockerfile ──
cat > Dockerfile << 'EOF'
FROM python:3.11-slim

WORKDIR /app

# Install dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy source
COPY agent/ ./agent/
COPY api/ ./api/
COPY memory/ ./memory/
COPY eval/ ./eval/

# Fly uses .env.fly secrets injected at runtime
# Never copy .env files into image

EXPOSE 8080

CMD ["uvicorn", "api.main:app", "--host", "0.0.0.0", "--port", "8080"]
EOF

# ── fly.toml ──
cat > fly.toml << 'EOF'
app = "autonomous-research-agent"
primary_region = "sin"

[build]

[http_service]
  internal_port = 8080
  force_https = true
  auto_stop_machines = true
  auto_start_machines = true
  min_machines_running = 0

  [http_service.concurrency]
    type = "requests"
    hard_limit = 25
    soft_limit = 20

[[vm]]
  memory = "512mb"
  cpu_kind = "shared"
  cpus = 1
EOF

# ── docker-compose for local ──
cat > docker-compose.yml << 'EOF'
version: "3.9"

services:
  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  api:
    build: .
    ports:
      - "8000:8000"
    env_file:
      - .env.local
    depends_on:
      - redis
    volumes:
      - ./agent:/app/agent
      - ./api:/app/api
      - ./memory:/app/memory
      - ./eval:/app/eval
    command: uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload

volumes:
  redis_data:
EOF

# ── deploy scripts ──
cat > scripts/run_local.sh << 'EOF'
#!/bin/bash
# Runs API locally without Docker (fastest for dev)
echo "Starting local Redis..."
redis-server --daemonize yes 2>/dev/null || echo "Redis already running"

echo "Loading local env..."
export $(cat .env.local | grep -v '^#' | xargs)

echo "Starting API..."
uvicorn api.main:app --host 0.0.0.0 --port 8000 --reload
EOF

cat > scripts/deploy_fly.sh << 'EOF'
#!/bin/bash
# Deploy to Fly.io with secrets from .env.fly
echo "Setting Fly secrets from .env.fly..."

while IFS='=' read -r key value; do
  # skip comments and empty lines
  [[ "$key" =~ ^#.*$ ]] && continue
  [[ -z "$key" ]] && continue
  echo "Setting $key..."
  fly secrets set "$key=$value" --stage
done < .env.fly

echo "Deploying to Fly..."
fly deploy

echo "✅ Deployed. Check: fly logs"
EOF

cat > scripts/test_agent_local.py << 'EOF'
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
EOF

chmod +x scripts/run_local.sh
chmod +x scripts/deploy_fly.sh

echo ""
echo "✅ Project scaffolded successfully!"
echo ""
echo "Next steps:"
echo "  1. cd autonomous-research-agent"
echo "  2. Fill in .env.local with your keys"
echo "  3. pip install -r requirements.txt"
echo "  4. We start writing agent/state.py"
echo ""
echo "Keys you need right now:"
echo "  - GROQ_API_KEY        → already have it"
echo "  - TAVILY_API_KEY      → tavily.com (free tier)"
echo "  - LANGCHAIN_API_KEY   → smith.langchain.com (free)"
echo "  - SUPABASE_URL/KEY    → already have from Project 1"
echo "  - QDRANT cloud creds  → already have from Project 1"