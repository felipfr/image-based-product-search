import { createStore } from 'jotai'
import { describe, expect, it } from 'vitest'

import {
  analysisAtom,
  clearImageAtom,
  currentStepAtom,
  isLoadingAtom,
  previewAtom,
  resetPipelineAtom,
  selectedFileAtom,
  showResultsAtom,
  stepMessageAtom,
} from '../search-atoms'

describe('Search Atoms (Jotai Store)', () => {
  it('resets the pipeline correctly to its base state', () => {
    const store = createStore()

    store.set(currentStepAtom, 'ranking')
    store.set(stepMessageAtom, 'Please wait...')
    store.set(analysisAtom, {
      'is-furniture': true,
      category: 'Desk',
      type: 'Office Desk',
      style: 'Modern',
      material: 'Wood',
      color: 'Brown',
      features: [],
      'search-terms': [],
    })

    store.set(resetPipelineAtom)
    expect(store.get(currentStepAtom)).toBe('idle')
    expect(store.get(stepMessageAtom)).toBe('')
    expect(store.get(analysisAtom)).toBeNull()
  })

  it('completely wipes image and cache when clearImageAtom fired', () => {
    const store = createStore()

    const mockFile = new File([''], 'test.png', { type: 'image/png' })
    store.set(selectedFileAtom, mockFile)
    store.set(previewAtom, 'blob:test-buffer')
    store.set(currentStepAtom, 'done')
    store.set(clearImageAtom)
    expect(store.get(selectedFileAtom)).toBeNull()
    expect(store.get(previewAtom)).toBeNull()
    expect(store.get(currentStepAtom)).toBe('idle')
  })

  it('calculates isLoading derived state based on current step', () => {
    const store = createStore()

    store.set(currentStepAtom, 'idle')
    expect(store.get(isLoadingAtom)).toBe(false)

    store.set(currentStepAtom, 'done')
    expect(store.get(isLoadingAtom)).toBe(false)

    store.set(currentStepAtom, 'error')
    expect(store.get(isLoadingAtom)).toBe(false)

    store.set(currentStepAtom, 'searching')
    expect(store.get(isLoadingAtom)).toBe(true)
  })

  it('calculates showResults derived state based on current step and analysis', () => {
    const store = createStore()
    expect(store.get(showResultsAtom)).toBe(false)

    store.set(analysisAtom, {
      'is-furniture': true,
      category: '',
      type: '',
      style: '',
      material: '',
      color: '',
      features: [],
      'search-terms': [],
    })
    store.set(currentStepAtom, 'analyzing')
    expect(store.get(showResultsAtom)).toBe(false)
    store.set(currentStepAtom, 'ranking')
    expect(store.get(showResultsAtom)).toBe(true)
    store.set(currentStepAtom, 'done')
    expect(store.get(showResultsAtom)).toBe(true)
  })
})
