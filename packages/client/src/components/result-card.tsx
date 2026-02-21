import { ChevronDown, ChevronUp, DollarSign, Ruler } from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface Product {
  _id: string
  title: string
  category: string
  type: string
  price: number
  width: number
  height: number
  depth: number
}

interface RankedResult {
  product: Product
  score: number
  explanation: string
}

interface ResultCardProps {
  result: RankedResult
}

function getScoreVariant(score: number) {
  if (score >= 70) return 'success'
  if (score >= 40) return 'warning'
  return 'destructive'
}

function getScoreBarColor(score: number): string {
  if (score >= 70) return 'hsl(142 71% 45%)'
  if (score >= 40) return 'hsl(38 92% 50%)'
  return 'hsl(0 62% 50%)'
}

export function ResultCard({ result }: ResultCardProps) {
  const [expanded, setExpanded] = useState(false)
  const { product, score, explanation } = result

  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(product.price)

  const dimensions = [product.width, product.height, product.depth].map((d) => `${d}cm`).join(' × ')

  return (
    <Card id={`result-card-${product._id}`} className="overflow-hidden">
      <CardContent className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p
              className="font-medium text-sm truncate"
              style={{ color: 'hsl(var(--foreground))' }}
              title={product.title}
            >
              {product.title}
            </p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <Badge variant="secondary" className="text-xs">
                {product.category}
              </Badge>
              <span className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                {product.type}
              </span>
            </div>
          </div>
          <Badge variant={getScoreVariant(score)} className="flex-shrink-0 font-mono">
            {score}%
          </Badge>
        </div>

        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'hsl(var(--secondary))' }}>
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${score}%`, background: getScoreBarColor(score) }}
          />
        </div>

        <div className="flex items-center gap-4 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
          <span className="flex items-center gap-1">
            <DollarSign size={12} />
            {formattedPrice}
          </span>
          <span className="flex items-center gap-1">
            <Ruler size={12} />
            {dimensions}
          </span>
        </div>

        <button
          id={`expand-result-${product._id}`}
          onClick={() => setExpanded((v) => !v)}
          className={cn('flex items-center gap-1 text-xs transition-colors cursor-pointer', 'hover:opacity-80')}
          style={{ color: 'hsl(var(--primary))' }}
        >
          {expanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          {expanded ? 'Hide explanation' : 'View explanation'}
        </button>

        {expanded && (
          <p
            className="text-xs leading-relaxed rounded-md p-3"
            style={{
              background: 'hsl(var(--secondary))',
              color: 'hsl(var(--muted-foreground))',
            }}
          >
            {explanation}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
