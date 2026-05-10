import ReactMarkdown from 'react-markdown'
import { useState } from 'react'

function formatTime(ts) {
  if (!ts) return '--:--:--'
  const d = new Date(ts)
  if (isNaN(d.getTime())) return '--:--:--'
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export default function ReportPanel({ report }) {
  const [tab, setTab] = useState('synthesis')

  if (!report) return null

  const sources = report.sources || []
  const auditTrail = report.audit_trail || []
  const confidence = report.confidence_score || 0
  const confColor = confidence > 0.7 ? '#1d9e75' : confidence > 0.5 ? '#ef9f27' : '#d85a30'

  const tabs = [
    { id: 'synthesis', label: 'synthesis' },
    { id: 'sources',   label: `sources (${sources.length})` },
    { id: 'trace',     label: `audit trail (${auditTrail.length})` },
  ]

  return (
    <div
      className="animate-fade-in"
      style={{
        borderRadius: '14px',
        border: '1px solid #1e1e2e',
        background: '#13131f',
        overflow: 'hidden',
      }}
    >
      {/* header */}
      <div style={{ padding: '16px 20px', borderBottom: '1px solid #1e1e2e' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '16px', marginBottom: '16px' }}>
          <div>
            <p style={{ fontSize: '10px', fontFamily: 'monospace', color: '#3a3a5a', marginBottom: '6px', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              research complete
            </p>
            <p style={{ fontSize: '13px', color: '#e8e8f0', lineHeight: 1.5, fontFamily: 'monospace' }}>
              {report.goal}
            </p>
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <p style={{ fontSize: '10px', fontFamily: 'monospace', color: '#3a3a5a', marginBottom: '4px' }}>confidence</p>
            <p style={{ fontSize: '22px', fontFamily: 'JetBrains Mono, monospace', fontWeight: 500, color: confColor }}>
              {Math.round(confidence * 100)}%
            </p>
          </div>
        </div>

        {/* stats */}
        <div style={{ display: 'flex', gap: '24px' }}>
          {[
            { label: 'iterations', value: report.research_iterations },
            { label: 'findings',   value: report.total_findings },
            { label: 'questions',  value: report.sub_questions?.length || 0 },
          ].map(s => (
            <div key={s.label}>
              <p style={{ fontSize: '16px', fontFamily: 'monospace', fontWeight: 500, color: '#7c6fcd' }}>{s.value}</p>
              <p style={{ fontSize: '10px', fontFamily: 'monospace', color: '#3a3a5a' }}>{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid #1e1e2e' }}>
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: '10px 16px',
              fontSize: '11px',
              fontFamily: 'JetBrains Mono, monospace',
              background: 'transparent',
              border: 'none',
              borderBottom: tab === t.id ? '1px solid #7c6fcd' : '1px solid transparent',
              color: tab === t.id ? '#a89fe8' : '#6b6b8a',
              cursor: 'pointer',
              transition: 'color 0.2s',
              marginBottom: '-1px',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* content */}
      <div style={{ padding: '20px', maxHeight: '420px', overflowY: 'auto' }}>

        {tab === 'synthesis' && (
          <div className="report-prose">
            <ReactMarkdown>{report.synthesis}</ReactMarkdown>
          </div>
        )}

        {tab === 'sources' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {sources.length === 0 && (
              <p style={{ fontSize: '12px', fontFamily: 'monospace', color: '#3a3a5a' }}>no external sources</p>
            )}
            {sources.map((url, i) => (
              <div
                key={i}
                onClick={() => window.open(url, '_blank')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '8px',
                  border: '1px solid #1e1e2e',
                  cursor: 'pointer',
                  transition: 'border-color 0.2s',
                }}
                onMouseEnter={e => e.currentTarget.style.borderColor = '#7c6fcd40'}
                onMouseLeave={e => e.currentTarget.style.borderColor = '#1e1e2e'}
              >
                <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#3a3a5a', flexShrink: 0 }}>
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#9494b0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {url}
                </span>
              </div>
            ))}
          </div>
        )}

        {tab === 'trace' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {auditTrail.map((step, i) => (
              <div key={i} style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '8px 10px',
                borderRadius: '6px',
                background: '#0f0f1a',
              }}>
                <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#3a3a5a', flexShrink: 0, minWidth: '64px' }}>
                  {formatTime(step.timestamp)}
                </span>
                <span style={{
                  fontSize: '10px', fontFamily: 'monospace', flexShrink: 0,
                  padding: '2px 6px', borderRadius: '4px',
                  background: '#7c6fcd15', color: '#a89fe8',
                  border: '1px solid #7c6fcd25',
                }}>
                  {step.node}
                </span>
                <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#9494b0', lineHeight: 1.5 }}>
                  {step.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}