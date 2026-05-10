import { useEffect, useRef } from 'react'
import NodeBadge from './NodeBadge'

function formatTime(ts) {
  if (!ts) return '--:--:--'
  const d = new Date(ts)
  if (isNaN(d.getTime())) return '--:--:--'
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export default function StepFeed({ steps, isRunning }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [steps])

  if (steps.length === 0 && !isRunning) return null

  return (
    <div style={{
      borderRadius: '14px',
      border: '1px solid #1e1e2e',
      background: '#13131f',
      overflow: 'hidden',
    }}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '10px 16px',
        borderBottom: '1px solid #1e1e2e',
      }}>
        <div style={{ display: 'flex', gap: '6px' }}>
          {['#ff5f57', '#febc2e', '#28c840'].map((c, i) => (
            <div key={i} style={{ width: '10px', height: '10px', borderRadius: '50%', background: c, opacity: 0.6 }} />
          ))}
        </div>
        <span style={{ fontSize: '11px', fontFamily: 'JetBrains Mono, monospace', color: '#6b6b8a', marginLeft: '8px' }}>
          agent.trace
        </span>
        {isRunning && (
          <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span className="pulse-dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#7c6fcd', display: 'inline-block' }} />
            <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#7c6fcd' }}>running</span>
          </div>
        )}
      </div>

      <div style={{
        padding: '12px 16px',
        maxHeight: '280px',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
      }}>
        {steps.map((step, i) => (
          <div key={i} className="node-line" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#3a3a5a', flexShrink: 0, minWidth: '64px' }}>
              {formatTime(step.timestamp)}
            </span>
            <NodeBadge node={step.node} />
            <span style={{ fontSize: '12px', color: '#9494b0', lineHeight: 1.5, fontFamily: 'monospace' }}>
              {step.message}
            </span>
          </div>
        ))}

        {isRunning && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '4px 0' }}>
                <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#3a3a5a', minWidth: '64px' }}>live</span>
                <span className="pulse-dot" style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#7c6fcd', display: 'inline-block' }} />
                <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#7c6fcd' }}>agent thinking...</span>
            </div>
            )}
        <div ref={bottomRef} />
      </div>
    </div>
  )
}