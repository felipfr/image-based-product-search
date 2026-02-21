/// <reference types="@testing-library/jest-dom" />
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { ResultCard } from '../result-card'

afterEach(() => {
  cleanup()
})

describe('ResultCard Component', () => {
  const mockResult = {
    product: {
      _id: '123',
      title: 'Modern Leather Sofa',
      category: 'Sofas',
      type: 'Sectional',
      price: 1599,
      width: 200,
      height: 85,
      depth: 90,
    },
    score: 85,
    explanation: 'High stylistic match due to the leather material.',
  }

  it('renders correctly with given product information', () => {
    render(<ResultCard result={mockResult} />)
    expect(screen.getByText('Modern Leather Sofa')).toBeInTheDocument()
    expect(screen.getByText('Sofas')).toBeInTheDocument()
    expect(screen.getByText('Sectional')).toBeInTheDocument()
    expect(screen.getByText('$1,599')).toBeInTheDocument()
    expect(screen.getByText(/200cm × 85cm × 90cm/i)).toBeInTheDocument()
  })

  it('toggles explanation visibility', () => {
    render(<ResultCard result={mockResult} />)

    const explanationText = 'High stylistic match due to the leather material.'
    expect(screen.queryByText(explanationText)).not.toBeInTheDocument()
    const button = screen.getByText(/View explanation/i)
    fireEvent.click(button)
    expect(screen.getByText(explanationText)).toBeInTheDocument()
    expect(screen.getByText(/Hide explanation/i)).toBeInTheDocument()
    fireEvent.click(screen.getByText(/Hide explanation/i))
    expect(screen.queryByText(explanationText)).not.toBeInTheDocument()
  })

  it('renders moderate scores using the warning variant', () => {
    const modResult = { ...mockResult, score: 50 }
    render(<ResultCard result={modResult} />)
    expect(screen.getByText('50%')).toBeInTheDocument()
  })

  it('renders low scores using the destructive variant', () => {
    const lowResult = { ...mockResult, score: 20 }
    render(<ResultCard result={lowResult} />)
    expect(screen.getByText('20%')).toBeInTheDocument()
  })
})
