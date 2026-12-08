import type { Project } from '@/lib/content/types'

export function Diagram({ diagram }: { diagram: NonNullable<Project['diagram']> }) {
  return (
    <figure id="arch-diagram" className="panel diagram" data-perch="top">
      <svg className="arch" viewBox={diagram.viewBox} role="img" aria-labelledby="arch-title arch-desc">
        <title id="arch-title">{diagram.title}</title>
        <desc id="arch-desc">{diagram.desc}</desc>
        <defs>
          <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" />
          </marker>
        </defs>
        {diagram.edges.map((e) => (
          <g key={e.d}>
            <path className="edge" d={e.d} markerEnd="url(#arr)" />
            {e.label && <text className="edge-label" x={e.label.x} y={e.label.y}>{e.label.text}</text>}
          </g>
        ))}
        {diagram.nodes.map((n) => (
          <g key={n.id} className="node" data-node={n.id}>
            <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="8" />
            <text x={n.x + 16} y={n.y + 26}>{n.label}</text>
            {n.sub.map((s, i) => (
              <text key={s} className="sub" x={n.x + 16} y={n.y + 46 + i * 16}>{s}</text>
            ))}
          </g>
        ))}
      </svg>
    </figure>
  )
}
