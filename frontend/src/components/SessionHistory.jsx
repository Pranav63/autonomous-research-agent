import { useEffect, useState } from 'react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function SessionHistory({ onSelect }) {
  const [sessions, setSessions] = useState([])

  useEffect(() => {
    fetch(`${API}/sessions`)
      .then(r => r.json())
      .then(d => setSessions(d.sessions || []))
      .catch(() => {})
  }, [])

  if (sessions.length === 0) return null

  return (
    <div style={{
      borderRadius: '14px',
      border: '1px solid #1e1e2e',
      background: '#13131f',
      overflow: 'hidden',
    }}>
      <div style={{ padding: '10px 16px', borderBottom: '1px solid #1e1e2e' }}>
        <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#6b6b8a' }}>recent sessions</span>
      </div>
      <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
        {sessions.map((s, i) => (
          <button
            key={s.session_id}
            onClick={() => onSelect(s)}
            style={{
              width: '100%',
              padding: '12px 16px',
              textAlign: 'left',
              background: 'transparent',
              border: 'none',
              borderBottom: i < sessions.length - 1 ? '1px solid #1e1e2e' : 'none',
              cursor: 'pointer',
            }}
            onMouseEnter={e => e.currentTarget.style.background = '#0f0f1a'}
            onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
          >
            <p style={{ fontSize: '12px', color: '#9494b0', marginBottom: '4px', fontFamily: 'monospace', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {s.goal}
            </p>
            <div style={{ display: 'flex', gap: '16px' }}>
              <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#3a3a5a' }}>
                {new Date(s.created_at).toLocaleDateString()}
              </span>
              <span style={{
                fontSize: '11px', fontFamily: 'monospace',
                color: s.confidence_score > 0.7 ? '#1d9e75' : s.confidence_score > 0.5 ? '#ef9f27' : '#d85a30'
              }}>
                {Math.round(s.confidence_score * 100)}% conf
              </span>
              <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#3a3a5a' }}>
                {s.total_findings} findings
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}