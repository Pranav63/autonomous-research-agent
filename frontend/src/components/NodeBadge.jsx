const NODE_CONFIG = {
  planner:     { label: 'planner',     symbol: '◈', color: '#7c6fcd', bg: '#7c6fcd12', border: '#7c6fcd35' },
  researcher:  { label: 'researcher',  symbol: '◉', color: '#1d9e75', bg: '#1d9e7512', border: '#1d9e7535' },
  critic:      { label: 'critic',      symbol: '◎', color: '#ef9f27', bg: '#ef9f2712', border: '#ef9f2735' },
  synthesizer: { label: 'synthesizer', symbol: '◆', color: '#d4537e', bg: '#d4537e12', border: '#d4537e35' },
  reporter:    { label: 'reporter',    symbol: '◇', color: '#378add', bg: '#378add12', border: '#378add35' },
  complete:    { label: 'complete',    symbol: '✦', color: '#1d9e75', bg: '#1d9e7512', border: '#1d9e7535' },
}

export default function NodeBadge({ node }) {
  const cfg = NODE_CONFIG[node] || {
    label: node, symbol: '○', color: '#6b6b8a', bg: '#6b6b8a12', border: '#6b6b8a35'
  }

  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '4px',
      padding: '2px 8px',
      borderRadius: '4px',
      fontSize: '10px',
      fontFamily: 'JetBrains Mono, monospace',
      fontWeight: 500,
      letterSpacing: '0.04em',
      color: cfg.color,
      background: cfg.bg,
      border: `1px solid ${cfg.border}`,
      flexShrink: 0,
      whiteSpace: 'nowrap',
    }}>
      <span style={{ fontSize: '8px' }}>{cfg.symbol}</span>
      {cfg.label}
    </span>
  )
}