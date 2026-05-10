import { useState, useCallback } from 'react'
import ParticleField from './components/ParticleField'
import StepFeed from './components/StepFeed'
import ReportPanel from './components/ReportPanel'
import SessionHistory from './components/SessionHistory'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

const CATEGORIES = [
  {
    label: 'Agent Frameworks',
    icon: '◈',
    color: '#7c6fcd',
    questions: [
      'Compare LangGraph vs CrewAI for production autonomous agents',
      'When should I use LangGraph over a simple LLM chain?',
      'How does ReAct prompting work in agentic systems?',
    ]
  },
  {
    label: 'RAG & Retrieval',
    icon: '◉',
    color: '#1d9e75',
    questions: [
      'Best vector databases for RAG systems in 2025',
      'How does hybrid search improve RAG retrieval quality?',
      'What is the difference between reranking and retrieval?',
    ]
  },
  {
    label: 'LLM Training',
    icon: '◆',
    color: '#d4537e',
    questions: [
      'GRPO vs PPO for LLM fine-tuning — tradeoffs explained',
      'When should I use QLoRA instead of full fine-tuning?',
      'How does DPO differ from RLHF for alignment?',
    ]
  },
  {
    label: 'Inference & Serving',
    icon: '◇',
    color: '#378add',
    questions: [
      'Latest advances in speculative decoding for LLM inference',
      'How does vLLM PagedAttention reduce GPU memory usage?',
      'What is continuous batching and why does it matter?',
    ]
  },
]

const S = {
  root: { position: 'relative', minHeight: '100vh', background: '#080810', overflow: 'hidden' },
  container: { position: 'relative', zIndex: 10, maxWidth: '780px', margin: '0 auto', padding: '56px 24px 80px' },
  header: { textAlign: 'center', marginBottom: '40px' },
  badge: { display: 'inline-flex', alignItems: 'center', gap: '10px', marginBottom: '24px' },
  badgeIcon: {
    width: '32px', height: '32px', borderRadius: '8px',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: '16px', fontFamily: 'monospace',
    background: '#7c6fcd20', border: '1px solid #7c6fcd40', color: '#a89fe8',
  },
  badgeText: { fontSize: '11px', fontFamily: 'JetBrains Mono, monospace', color: '#6b6b8a', letterSpacing: '0.12em', textTransform: 'uppercase' },
  h1: { fontSize: '2.4rem', fontWeight: 300, color: '#e8e8f0', marginBottom: '12px', letterSpacing: '-0.02em', lineHeight: 1.2 },
  subtitle: { fontSize: '14px', color: '#6b6b8a', lineHeight: 1.7, maxWidth: '520px', margin: '0 auto' },
  inputWrap: (isRunning) => ({
    borderRadius: '14px',
    border: `1px solid ${isRunning ? '#7c6fcd60' : '#1e1e2e'}`,
    padding: '4px', marginBottom: '16px', background: '#0f0f1a',
    transition: 'border-color 0.2s, box-shadow 0.2s',
    boxShadow: isRunning ? '0 0 0 1px #7c6fcd15, 0 0 32px #7c6fcd08' : 'none',
  }),
  textarea: {
    width: '100%', background: 'transparent', color: '#e8e8f0',
    fontSize: '14px', padding: '14px 16px 8px', resize: 'none',
    outline: 'none', border: 'none', fontFamily: 'Inter, sans-serif', lineHeight: 1.6,
  },
  inputFooter: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 12px 10px' },
  hint: { fontSize: '11px', color: '#6b6b8a', fontFamily: 'monospace' },
  runBtn: (isRunning, hasGoal) => ({
    display: 'flex', alignItems: 'center', gap: '8px',
    padding: '7px 18px', borderRadius: '8px',
    fontSize: '12px', fontFamily: 'JetBrains Mono, monospace',
    border: 'none', cursor: isRunning || !hasGoal ? 'not-allowed' : 'pointer',
    background: isRunning ? '#7c6fcd20' : '#7c6fcd',
    color: isRunning ? '#a89fe8' : '#fff',
    opacity: !hasGoal && !isRunning ? 0.4 : 1,
    transition: 'background 0.2s, opacity 0.2s',
  }),
  errorBox: {
    marginBottom: '16px', padding: '12px 16px', borderRadius: '10px',
    fontSize: '12px', fontFamily: 'monospace',
    background: '#d85a3015', border: '1px solid #d85a3040', color: '#f09575',
  },
  outputStack: { display: 'flex', flexDirection: 'column', gap: '16px' },
  footer: { marginTop: '56px', textAlign: 'center' },
  footerText: { fontSize: '11px', fontFamily: 'JetBrains Mono, monospace', color: '#3a3a5a' },

  // categories
  categoriesGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '12px',
    marginBottom: '36px',
  },
  categoryCard: (color) => ({
    borderRadius: '12px',
    border: '1px solid #1e1e2e',
    background: '#0f0f1a',
    overflow: 'hidden',
    transition: 'border-color 0.2s',
  }),
  categoryHeader: (color) => ({
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '10px 14px',
    borderBottom: '1px solid #1e1e2e',
    background: `${color}08`,
  }),
  categoryIcon: (color) => ({
    fontSize: '12px',
    color: color,
  }),
  categoryLabel: (color) => ({
    fontSize: '10px',
    fontFamily: 'JetBrains Mono, monospace',
    color: color,
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
  }),
  questionBtn: {
    display: 'block',
    width: '100%',
    padding: '8px 14px',
    textAlign: 'left',
    background: 'transparent',
    border: 'none',
    borderBottom: '1px solid #1e1e2e',
    cursor: 'pointer',
    fontSize: '11px',
    fontFamily: 'monospace',
    color: '#6b6b8a',
    lineHeight: 1.5,
    transition: 'color 0.15s, background 0.15s',
  },
}

export default function App() {
  const [goal, setGoal] = useState('')
  const [steps, setSteps] = useState([])
  const [report, setReport] = useState(null)
  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState(null)
  const [hoveredQ, setHoveredQ] = useState(null)

  const runResearch = useCallback(async (goalText) => {
    const g = (goalText || goal).trim()
    if (!g || isRunning) return

    setSteps([])
    setReport(null)
    setError(null)
    setIsRunning(true)

    try {
      const res = await fetch(`${API}/research/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ goal: g }),
      })

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop()

        for (const line of lines) {
          if (line.startsWith('data:')) {
            try {
              const data = JSON.parse(line.slice(5).trim())
              if (data.node === 'complete') {
                setReport(data.data)
              } else if (data.status === 'complete') {
                // done event — ignore
              } else {
                setSteps(prev => [...prev, data])
              }
            } catch {}
          }
        }
      }
    } catch {
      setError('Connection failed. Is the API running on port 8000?')
    } finally {
      setIsRunning(false)
    }
  }, [goal, isRunning])

  const handleKey = (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) runResearch()
  }

  const handleQuestion = (q) => {
    setGoal(q)
    runResearch(q)
  }

  const showHomepage = !isRunning && steps.length === 0 && !report

  return (
    <div style={S.root}>
      <ParticleField />
      <div style={S.container}>

        <div style={S.header}>
          <div style={S.badge}>
            <div style={S.badgeIcon}>◈</div>
            <span style={S.badgeText}>Autonomous Research Intelligence Agent</span>
          </div>
          <h1 style={S.h1}>What do you want to know?</h1>
          <p style={S.subtitle}>
            ARIA decomposes your goal, searches the web and knowledge base,
            critiques its own findings, and delivers a structured report.
          </p>
        </div>

        <div style={S.inputWrap(isRunning)}>
          <textarea
            value={goal}
            onChange={e => setGoal(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ask anything — ARIA will research it autonomously..."
            disabled={isRunning}
            rows={3}
            style={S.textarea}
          />
          <div style={S.inputFooter}>
            <span style={S.hint}>⌘ + Enter to run</span>
            <button
              onClick={() => runResearch()}
              disabled={isRunning || !goal.trim()}
              style={S.runBtn(isRunning, goal.trim())}
            >
              {isRunning
                ? <><span className="pulse-dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#a89fe8', display: 'inline-block' }} /> researching...</>
                : <>◈ run research</>
              }
            </button>
          </div>
        </div>

        {error && <div style={S.errorBox}>{error}</div>}

        {/* homepage category grid */}
        {showHomepage && (
          <div style={S.categoriesGrid}>
            {CATEGORIES.map((cat) => (
              <div
                key={cat.label}
                style={S.categoryCard(cat.color)}
                onMouseEnter={e => e.currentTarget.style.borderColor = `${cat.color}40`}
                onMouseLeave={e => e.currentTarget.style.borderColor = '#1e1e2e'}
              >
                <div style={S.categoryHeader(cat.color)}>
                  <span style={S.categoryIcon(cat.color)}>{cat.icon}</span>
                  <span style={S.categoryLabel(cat.color)}>{cat.label}</span>
                </div>
                {cat.questions.map((q, qi) => (
                  <button
                    key={qi}
                    style={{
                      ...S.questionBtn,
                      borderBottom: qi < cat.questions.length - 1 ? '1px solid #1e1e2e' : 'none',
                      color: hoveredQ === `${cat.label}-${qi}` ? '#e8e8f0' : '#6b6b8a',
                      background: hoveredQ === `${cat.label}-${qi}` ? '#ffffff08' : 'transparent',
                    }}
                    onMouseEnter={() => setHoveredQ(`${cat.label}-${qi}`)}
                    onMouseLeave={() => setHoveredQ(null)}
                    onClick={() => handleQuestion(q)}
                  >
                    {q}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        <div style={S.outputStack}>
          <StepFeed steps={steps} isRunning={isRunning} />
          <ReportPanel report={report} />
          {showHomepage && <SessionHistory onSelect={s => handleQuestion(s.goal)} />}
        </div>

        <div style={S.footer}>
          <p style={S.footerText}>built with LangGraph · Groq · Qdrant · Supabase</p>
        </div>
      </div>
    </div>
  )
}