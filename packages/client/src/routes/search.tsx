import { createFileRoute } from '@tanstack/react-router'
import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { AlertCircle, CheckCircle2, ImageOff, Loader2, Search, Upload, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { DebugPanel } from '@/components/debug-panel'
import { ResultCard } from '@/components/result-card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Analysis, DebugInfo, PipelineStep, RankedResult } from '@/lib/search-atoms'
import {
  abortControllerAtom,
  analysisAtom,
  apiKeyAtom,
  candidateCountAtom,
  clearImageAtom,
  completedStepsAtom,
  currentStepAtom,
  debugAtom,
  errorMessageAtom,
  isLoadingAtom,
  previewAtom,
  queryAtom,
  reqIdAtom,
  resetPipelineAtom,
  resultsAtom,
  selectedFileAtom,
  showResultsAtom,
  stepMessageAtom,
} from '@/lib/search-atoms'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/search')({
  component: SearchPage,
})

const STEP_CONFIG: Record<string, { label: string; order: number }> = {
  analyzing: { label: 'Analyzing image', order: 1 },
  searching: { label: 'Searching catalog', order: 2 },
  ranking: { label: 'Ranking results', order: 3 },
}

function SearchPage() {
  const [selectedFile, setSelectedFile] = useAtom(selectedFileAtom)
  const [preview, setPreview] = useAtom(previewAtom)
  const [query, setQuery] = useAtom(queryAtom)
  const [apiKey, setApiKey] = useAtom(apiKeyAtom)
  const [currentStep, setCurrentStep] = useAtom(currentStepAtom)
  const [stepMessage, setStepMessage] = useAtom(stepMessageAtom)
  const [completedSteps, setCompletedSteps] = useAtom(completedStepsAtom)
  const [analysis, setAnalysis] = useAtom(analysisAtom)
  const [candidateCount, setCandidateCount] = useAtom(candidateCountAtom)
  const [results, setResults] = useAtom(resultsAtom)
  const [debug, setDebug] = useAtom(debugAtom)
  const [errorMessage, setErrorMessage] = useAtom(errorMessageAtom)

  const clearImageAction = useSetAtom(clearImageAtom)
  const resetPipelineAction = useSetAtom(resetPipelineAtom)
  const [abortController, setAbortController] = useAtom(abortControllerAtom)
  const [reqId, setReqId] = useAtom(reqIdAtom)

  const isLoading = useAtomValue(isLoadingAtom)
  const showResults = useAtomValue(showResultsAtom)

  const [apiKeyIsSet, setApiKeyIsSet] = useState(true)
  const [isDragging, setIsDragging] = useState(false)

  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    fetch('/api/admin/api-key/status')
      .then((res) => res.json())
      .then((data: { isSet: boolean }) => setApiKeyIsSet(data.isSet))
      .catch(() => setApiKeyIsSet(false))
  }, [])

  const handleFile = useCallback(
    (file: File) => {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
        setCurrentStep('error')
        setErrorMessage('Please upload a JPEG, PNG, or WebP image.')
        return
      }

      if (file.size > 10 * 1024 * 1024) {
        setCurrentStep('error')
        setErrorMessage('Image must be under 10MB.')
        return
      }

      if (abortController) {
        abortController.abort('New image uploaded')
        setAbortController(null)
      }

      setSelectedFile(file)
      setPreview(URL.createObjectURL(file))
      resetPipelineAction()
    },
    [
      abortController,
      setAbortController,
      setCurrentStep,
      setErrorMessage,
      resetPipelineAction,
      setSelectedFile,
      setPreview,
    ],
  )

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setIsDragging(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [handleFile],
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback(() => setIsDragging(false), [])

  const clearImage = useCallback(() => {
    if (abortController) {
      abortController.abort('Search cancelled logic')
      setAbortController(null)
    }

    clearImageAction()
    if (fileInputRef.current) fileInputRef.current.value = ''
  }, [abortController, setAbortController, clearImageAction])

  const handleSearch = async () => {
    if (!selectedFile) return
    if (abortController) abortController.abort('New search requested')
    const newAbortController = new AbortController()
    setAbortController(newAbortController)

    resetPipelineAction()
    setCurrentStep('analyzing')

    const formData = new FormData()
    formData.append('image', selectedFile)
    if (query.trim()) formData.append('query', query.trim())
    if (apiKey.trim()) formData.append('apiKey', apiKey.trim())

    try {
      const res = await fetch('/api/search', {
        method: 'POST',
        body: formData,
        signal: newAbortController.signal,
      })

      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Unknown error' }))
        setCurrentStep('error')
        setErrorMessage(body.error ?? `Error ${res.status}`)
        return
      }

      const contentType = res.headers.get('content-type') ?? ''

      if (contentType.includes('text/event-stream')) {
        const reader = res.body?.getReader()
        if (!reader) return

        const decoder = new TextDecoder()
        let buffer = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')
          buffer = lines.pop() ?? ''

          let currentEvent = ''
          let dataLines: string[] = []

          for (const line of lines) {
            if (line.startsWith('event: ')) {
              currentEvent = line.slice(7).trim()
            } else if (line.startsWith('data: ')) {
              dataLines.push(line.slice(6))
            } else if (line === '' && currentEvent && dataLines.length > 0) {
              const data = JSON.parse(dataLines.join('\n'))
              handleSSEEvent(currentEvent, data)
              currentEvent = ''
              dataLines = []
            }
          }
        }
      } else {
        const data = await res.json()
        setAnalysis(data.analysis)
        setResults(data.results)
        setDebug(data.debug)
        setCurrentStep('done')
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        console.log('Search request aborted')
      } else {
        setCurrentStep('error')
        setErrorMessage('Could not reach the server. Is it running?')
      }
    } finally {
      // Clear controller once finished (success, error, or abort)
      setAbortController(null)
    }
  }

  const handleSSEEvent = (event: string, data: Record<string, unknown>) => {
    if (data && typeof data === 'object' && 'reqId' in data && typeof data.reqId === 'string') {
      setReqId(data.reqId)
    }

    switch (event) {
      case 'step': {
        const step = data.step as PipelineStep
        const message = data.message as string
        setCurrentStep((prev) => {
          if (prev && prev !== 'idle' && prev !== 'done' && prev !== 'error' && prev !== step) {
            setCompletedSteps((cs) => (cs.includes(prev) ? cs : [...cs, prev]))
          }
          return step
        })
        setStepMessage(message)
        break
      }
      case 'analysis': {
        setAnalysis(data.analysis as Analysis)
        setCompletedSteps((cs) => (cs.includes('analyzing') ? cs : [...cs, 'analyzing']))
        break
      }
      case 'candidates': {
        setCandidateCount(data.count as number)
        setCompletedSteps((cs) => (cs.includes('searching') ? cs : [...cs, 'searching']))
        break
      }
      case 'results-chunk': {
        const chunk = data.chunk as RankedResult[]
        setResults((prev) => [...prev, ...chunk].sort((a, b) => b.score - a.score))
        break
      }
      case 'done': {
        const doneData = data as unknown as { results: RankedResult[]; debug: DebugInfo }
        setResults(doneData.results)
        setDebug(doneData.debug)
        setCompletedSteps((cs) => (cs.includes('ranking') ? cs : [...cs, 'ranking']))
        setCurrentStep('done')
        break
      }
      case 'error': {
        setCurrentStep('error')
        setErrorMessage(data.message as string)
        break
      }
    }
  }

  return (
    <div className="space-y-6" id="search-page">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>
          Image-Based Product Search
        </h1>
        <p className="text-sm mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Upload a furniture photo and find similar products using AI
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.5fr]">
        <div className="space-y-4">
          <div
            id="image-dropzone"
            onClick={() => !selectedFile && fileInputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={cn(
              'relative rounded-xl border-2 border-dashed transition-all cursor-pointer overflow-hidden',
              isDragging ? 'border-primary/70 bg-primary/5' : 'border-border hover:border-border/80',
              selectedFile ? 'cursor-default' : '',
            )}
            style={{ minHeight: '220px' }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              id="file-input"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) handleFile(f)
              }}
            />
            {preview ? (
              <>
                <img
                  src={preview}
                  alt="Selected"
                  className="w-full h-full object-cover"
                  style={{ maxHeight: '320px', objectFit: 'cover' }}
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    clearImage()
                  }}
                  id="clear-image-btn"
                  className="absolute top-2 right-2 p-1.5 rounded-full transition-colors cursor-pointer"
                  style={{
                    background: 'hsl(var(--background) / 0.85)',
                    color: 'hsl(var(--foreground))',
                  }}
                >
                  <X size={14} />
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center p-8 h-full gap-3">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center"
                  style={{ background: 'hsl(var(--secondary))' }}
                >
                  <Upload size={22} style={{ color: 'hsl(var(--muted-foreground))' }} />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                    Drop image here or click to upload
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    JPEG, PNG, WebP - Max 10MB
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="query-input">Refine search (optional)</Label>
            <Input
              id="query-input"
              placeholder="e.g., dark wood, under $500, modern style..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              disabled={isLoading}
            />
          </div>

          {!apiKeyIsSet && (
            <div className="space-y-1.5">
              <Label htmlFor="api-key-input">
                Gemini API Key
                <span className="ml-1 text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  (or set in Admin panel)
                </span>
              </Label>
              <Input
                id="api-key-input"
                type="password"
                placeholder="AIza..."
                autoComplete="new-password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                disabled={isLoading}
              />
            </div>
          )}

          <Button
            id="search-btn"
            onClick={handleSearch}
            disabled={!selectedFile || isLoading}
            className="w-full cursor-pointer"
            size="lg"
          >
            {isLoading ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                Searching...
              </>
            ) : (
              <>
                <Search size={16} />
                Search Products
              </>
            )}
          </Button>

          {(isLoading || currentStep === 'done') && (
            <Card id="pipeline-steps">
              <CardContent className="p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <p
                    className="text-xs font-semibold uppercase tracking-wide"
                    style={{ color: 'hsl(var(--muted-foreground))' }}
                  >
                    Pipeline
                  </p>
                  {reqId && (
                    <p className="text-[10px] font-mono" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      reqId: {reqId}
                    </p>
                  )}
                </div>

                {Object.entries(STEP_CONFIG).map(([key, { label, order: _order }]) => {
                  const isCompleted = completedSteps.includes(key)
                  const isActive = currentStep === key

                  return (
                    <div
                      key={key}
                      className="flex items-center gap-2.5"
                      style={{ opacity: !isCompleted && !isActive ? 0.4 : 1 }}
                    >
                      {isCompleted ? (
                        <CheckCircle2 size={14} style={{ color: 'hsl(var(--success))' }} />
                      ) : isActive ? (
                        <Loader2 size={14} className="animate-spin" style={{ color: 'hsl(var(--primary))' }} />
                      ) : (
                        <div
                          className="w-3.5 h-3.5 rounded-full border"
                          style={{ borderColor: 'hsl(var(--border))' }}
                        />
                      )}
                      <span
                        className={cn('text-sm', isActive && 'font-medium')}
                        style={{
                          color: isActive
                            ? 'hsl(var(--foreground))'
                            : isCompleted
                              ? 'hsl(var(--muted-foreground))'
                              : 'hsl(var(--muted-foreground))',
                        }}
                      >
                        {isActive && stepMessage ? stepMessage : label}
                      </span>
                      {key === 'analyzing' && analysis && (
                        <Badge variant="secondary" className="ml-auto text-xs">
                          {analysis.category}
                        </Badge>
                      )}
                      {key === 'searching' && candidateCount !== null && (
                        <Badge variant="secondary" className="ml-auto text-xs">
                          {candidateCount} found
                        </Badge>
                      )}
                      {key === 'ranking' && currentStep === 'done' && (
                        <Badge variant="secondary" className="ml-auto text-xs">
                          {results.length} ranked
                        </Badge>
                      )}
                    </div>
                  )
                })}
                {debug && (
                  <p className="text-xs text-right pt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    {debug.timing['total-ms']}ms total
                  </p>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-4">
          {currentStep === 'idle' && (
            <div
              className="rounded-xl border border-dashed flex items-center justify-center p-12"
              style={{ borderColor: 'hsl(var(--border))' }}
            >
              <div className="text-center">
                <div
                  className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3"
                  style={{ background: 'hsl(var(--secondary))' }}
                >
                  <Search size={20} style={{ color: 'hsl(var(--muted-foreground))' }} />
                </div>
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  Upload an image to start searching
                </p>
              </div>
            </div>
          )}

          {isLoading && analysis && analysis['is-furniture'] && (
            <Card>
              <CardContent className="p-4 space-y-3">
                <p
                  className="text-xs font-semibold uppercase tracking-wide"
                  style={{ color: 'hsl(var(--muted-foreground))' }}
                >
                  Detected Attributes
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[analysis.category, analysis.type, analysis.style, analysis.material, analysis.color]
                    .filter(Boolean)
                    .map((attr) => (
                      <Badge key={attr} variant="secondary" className="text-xs">
                        {attr}
                      </Badge>
                    ))}
                </div>
                {analysis['user-query-interpretation'] && (
                  <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    Query: {analysis['user-query-interpretation']}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          {isLoading && !analysis && (
            <div
              className="rounded-xl border border-dashed flex items-center justify-center p-12"
              style={{ borderColor: 'hsl(var(--border))' }}
            >
              <div className="text-center space-y-3">
                <Loader2 size={24} className="animate-spin mx-auto" style={{ color: 'hsl(var(--primary))' }} />
                <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                  {stepMessage || 'Processing...'}
                </p>
              </div>
            </div>
          )}

          {currentStep === 'error' && errorMessage && (
            <Card id="error-card">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle
                    size={18}
                    className="mt-0.5 flex-shrink-0"
                    style={{ color: 'hsl(var(--destructive))' }}
                  />
                  <div className="flex-1">
                    <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                      Search Failed
                    </p>
                    <p className="text-sm mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      {errorMessage}
                    </p>
                    {reqId && (
                      <p
                        className="text-xs mt-2 font-mono opacity-80"
                        style={{ color: 'hsl(var(--muted-foreground))' }}
                      >
                        reqId: {reqId}
                      </p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {showResults && !analysis?.['is-furniture'] && (
            <Card id="not-furniture-card">
              <CardContent className="p-6">
                <div className="flex items-start gap-3">
                  <ImageOff
                    size={20}
                    className="flex-shrink-0 mt-0.5"
                    style={{ color: 'hsl(var(--muted-foreground))' }}
                  />
                  <div>
                    <p className="text-sm font-medium mb-1" style={{ color: 'hsl(var(--foreground))' }}>
                      Not a furniture image
                    </p>
                    <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      Detected: {[analysis?.category, analysis?.type].filter(Boolean).join(' - ') || 'Unknown object'}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {showResults && analysis?.['is-furniture'] && (
            <div id="results-section" className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium" style={{ color: 'hsl(var(--foreground))' }}>
                  {results.length === 0
                    ? 'No matches found'
                    : `${results.length} result${results.length === 1 ? '' : 's'}`}
                </p>
                {debug && (
                  <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    {debug.timing['total-ms']}ms
                  </p>
                )}
              </div>

              {results.length === 0 ? (
                currentStep === 'ranking' ? (
                  <Card>
                    <CardContent className="p-6 text-center">
                      <Loader2
                        size={24}
                        className="animate-spin mx-auto mb-3"
                        style={{ color: 'hsl(var(--primary))' }}
                      />
                      <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        {stepMessage || 'Ranking candidates...'}
                      </p>
                    </CardContent>
                  </Card>
                ) : (
                  <Card>
                    <CardContent className="p-6 text-center">
                      <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                        No products matched. Try a different image or adjust the search config.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-1.5 justify-center">
                        {analysis?.['search-terms'].map((term: string) => (
                          <span
                            key={term}
                            className="px-2 py-0.5 rounded-full text-xs"
                            style={{
                              background: 'hsl(var(--secondary))',
                              color: 'hsl(var(--muted-foreground))',
                            }}
                          >
                            {term}
                          </span>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )
              ) : (
                results.map((result) => <ResultCard key={result.product._id} result={result} />)
              )}

              {debug && analysis && <DebugPanel debug={debug} analysis={analysis} />}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
