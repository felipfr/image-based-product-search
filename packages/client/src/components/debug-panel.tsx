import { ChevronDown, ChevronUp, Clock, Database, Layers } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

interface Timing {
  'analysis-ms': number
  'search-ms': number
  'ranking-ms': number
  'total-ms': number
}

interface Analysis {
  category: string
  type: string
  style: string
  material: string
  color: string
  features: string[]
  'search-terms': string[]
  'user-query-interpretation'?: string
}

interface DebugInfoConfigUsed {
  'max-results': number
  'max-candidates': number
  'category-filter': string[]
}

interface DebugInfo {
  'user-query'?: string
  'search-query': string
  'candidate-count': number
  timing: Timing
  'config-used': DebugInfoConfigUsed
}

interface DebugPanelProps {
  debug: DebugInfo
  analysis: Analysis
}

function TimingBar({ label, ms, totalMs }: { label: string; ms: number; totalMs: number }) {
  const pct = Math.round((ms / totalMs) * 100)
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
        <span>{label}</span>
        <span>
          {ms}ms ({pct}%)
        </span>
      </div>
      <div className="h-1.5 rounded-full" style={{ background: 'hsl(var(--secondary))' }}>
        <div
          className="h-full rounded-full"
          style={{
            width: `${pct}%`,
            background: 'hsl(var(--primary))',
          }}
        />
      </div>
    </div>
  )
}

export function DebugPanel({ debug, analysis }: DebugPanelProps) {
  const [open, setOpen] = useState(false)

  return (
    <Card id="debug-panel">
      <button
        id="debug-panel-toggle"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between p-4 text-left hover:opacity-80 transition-opacity cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <Layers size={14} style={{ color: 'hsl(var(--muted-foreground))' }} />
          <span className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
            Debug Info
          </span>
          <span
            className="text-xs px-1.5 py-0.5 rounded"
            style={{
              background: 'hsl(var(--secondary))',
              color: 'hsl(var(--muted-foreground))',
            }}
          >
            {debug.timing['total-ms']}ms total
          </span>
        </div>
        {open ? (
          <ChevronUp size={14} style={{ color: 'hsl(var(--muted-foreground))' }} />
        ) : (
          <ChevronDown size={14} style={{ color: 'hsl(var(--muted-foreground))' }} />
        )}
      </button>

      {open && (
        <CardContent className="pt-0 space-y-5">
          <div className="space-y-2">
            <p
              className="text-xs font-semibold uppercase tracking-wide"
              style={{ color: 'hsl(var(--muted-foreground))' }}
            >
              Extracted Attributes
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono" id="debug-attributes">
              {[
                { label: 'Category', value: analysis.category },
                { label: 'Type', value: analysis.type },
                { label: 'Style', value: analysis.style },
                { label: 'Material', value: analysis.material },
                { label: 'Color', value: analysis.color },
              ].map((attr) =>
                attr.value ? (
                  <Badge key={attr.label} variant="outline" className="text-xs font-normal gap-1">
                    <span style={{ color: 'hsl(var(--muted-foreground))' }}>{attr.label}:</span>
                    {attr.value}
                  </Badge>
                ) : null,
              )}
              {analysis.features.map((f) => (
                <Badge key={f} variant="secondary" className="text-xs font-normal">
                  {f}
                </Badge>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p
              className="text-xs font-semibold uppercase tracking-wide"
              style={{ color: 'hsl(var(--muted-foreground))' }}
            >
              Search Terms
            </p>
            <div className="flex flex-wrap gap-1 mt-2" id="debug-search-terms">
              {analysis['search-terms'].map((term) => (
                <span
                  key={term}
                  className="px-2 py-0.5 rounded text-xs font-mono"
                  style={{
                    background: 'hsl(var(--secondary))',
                    color: 'hsl(var(--foreground))',
                  }}
                >
                  {term}
                </span>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <p
              className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1"
              style={{ color: 'hsl(var(--muted-foreground))' }}
            >
              <Database size={11} />
              MongoDB Query
            </p>
            <code
              id="debug-mongo-query"
              className="block text-xs font-mono rounded-md p-2.5 break-all"
              style={{
                background: 'hsl(var(--secondary))',
                color: 'hsl(var(--foreground))',
              }}
            >
              {debug['search-query']}
            </code>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'Candidates', value: String(debug['candidate-count']) },
              { label: 'Max Results', value: String(debug['config-used']['max-results']) },
              { label: 'Max Candidates', value: String(debug['config-used']['max-candidates']) },
            ].map(({ label, value }) => (
              <div key={label} className="rounded-md p-2.5 text-center" style={{ background: 'hsl(var(--secondary))' }}>
                <p className="text-base font-bold" style={{ color: 'hsl(var(--foreground))' }}>
                  {value}
                </p>
                <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {label}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <p
              className="text-xs font-semibold uppercase tracking-wide flex items-center gap-1"
              style={{ color: 'hsl(var(--muted-foreground))' }}
            >
              <Clock size={11} />
              Timing
            </p>
            <div className="space-y-2.5" id="debug-timing">
              <TimingBar
                label="Image Analysis (Gemini)"
                ms={debug.timing['analysis-ms']}
                totalMs={debug.timing['total-ms']}
              />
              <TimingBar
                label="Catalog Search (MongoDB)"
                ms={debug.timing['search-ms']}
                totalMs={debug.timing['total-ms']}
              />
              <TimingBar
                label="Re-ranking (Gemini)"
                ms={debug.timing['ranking-ms']}
                totalMs={debug.timing['total-ms']}
              />
            </div>
            <p className="text-xs text-right" style={{ color: 'hsl(var(--muted-foreground))' }}>
              Total: {debug.timing['total-ms']}ms
            </p>
          </div>

          {analysis?.['user-query-interpretation'] && (
            <div className="space-y-1">
              <p
                className="text-xs font-semibold uppercase tracking-wide"
                style={{ color: 'hsl(var(--muted-foreground))' }}
              >
                Query Interpretation
              </p>
              <p
                className="text-xs rounded-md p-2.5"
                style={{
                  background: 'hsl(var(--secondary))',
                  color: 'hsl(var(--muted-foreground))',
                }}
              >
                {analysis['user-query-interpretation']}
              </p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  )
}
