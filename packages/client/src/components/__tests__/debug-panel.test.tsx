/// <reference types="@testing-library/jest-dom" />
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { DebugPanel } from '../debug-panel'

afterEach(() => {
  cleanup()
})

const mockAnalysis = {
  category: 'Table',
  type: 'Coffee Table',
  style: 'Modern',
  material: 'Glass',
  color: 'Clear',
  features: ['Round', 'Metal Legs'],
  'search-terms': ['clear round glass coffee table'],
  'user-query-interpretation': 'User wants a transparent centerpiece',
}

const mockDebugInfo = {
  'user-query': 'glass table',
  'search-query': '{ $text: { $search: "clear round glass coffee table" } }',
  'candidate-count': 15,
  timing: {
    'analysis-ms': 2500,
    'search-ms': 150,
    'ranking-ms': 3000,
    'total-ms': 5650,
  },
  'config-used': {
    'max-results': 5,
    'max-candidates': 20,
    'category-filter': [],
  },
}

describe('DebugPanel Component', () => {
  it('renders mostly collapsed layout mapping only total-ms on start', () => {
    render(<DebugPanel debug={mockDebugInfo} analysis={mockAnalysis} />)
    expect(screen.getByText('Debug Info')).toBeInTheDocument()
    expect(screen.getByText('5650ms total')).toBeInTheDocument()
    expect(screen.queryByText('Extracted Attributes')).not.toBeInTheDocument()
  })

  it('expands all analytical panels safely when toggled', () => {
    render(<DebugPanel debug={mockDebugInfo} analysis={mockAnalysis} />)

    const toggleButton = screen.getByRole('button')
    fireEvent.click(toggleButton)
    expect(screen.getByText('Category:')).toBeInTheDocument()
    expect(screen.getByText('Table')).toBeInTheDocument()
    expect(screen.getByText('Round')).toBeInTheDocument()
    expect(screen.getByText('{ $text: { $search: "clear round glass coffee table" } }')).toBeInTheDocument()
    expect(screen.getByText('15')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument()
    expect(screen.getByText(/2500ms/)).toBeInTheDocument()
    expect(screen.getByText(/3000ms/)).toBeInTheDocument()
    expect(screen.getByText('User wants a transparent centerpiece')).toBeInTheDocument()
  })

  it('handles empty missing analysis properties gracefully', () => {
    const emptyAnalysis = { ...mockAnalysis, style: '', features: [], 'user-query-interpretation': undefined }
    render(<DebugPanel debug={mockDebugInfo} analysis={emptyAnalysis} />)

    const toggleButton = screen.getByRole('button')
    fireEvent.click(toggleButton)
    expect(screen.queryByText('Style:')).not.toBeInTheDocument()
    expect(screen.queryByText('Query Interpretation')).not.toBeInTheDocument()
  })
})
