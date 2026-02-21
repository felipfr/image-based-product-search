import { createFileRoute } from '@tanstack/react-router'
import { useAtom } from 'jotai'
import { CheckCircle, Eye, EyeOff, Key, Loader2, RotateCcw, Save, Settings, Tags, XCircle } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { apiKeyAtom } from '@/lib/search-atoms'

export const Route = createFileRoute('/admin')({
  component: AdminPage,
})

interface SearchConfig {
  'max-results': number
  'max-candidates': number
  'category-filter': string[]
  'search-prompt': string
  'ranking-prompt': string
}

interface ApiKeyStatus {
  'is-set': boolean
  'masked-key'?: string
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

function AdminPage() {
  const [apiKeyInput, setApiKeyInput] = useAtom(apiKeyAtom)
  const [apiKeyStatus, setApiKeyStatus] = useState<ApiKeyStatus>({ 'is-set': false })
  const [showKey, setShowKey] = useState(false)
  const [apiKeySaveStatus, setApiKeySaveStatus] = useState<SaveStatus>('idle')

  const [config, setConfig] = useState<SearchConfig | null>(null)
  const [configSaveStatus, setConfigSaveStatus] = useState<SaveStatus>('idle')
  const [categories, setCategories] = useState<string[]>([])

  const loadApiKeyStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/api-key/status')
      if (res.ok) {
        const data: ApiKeyStatus = await res.json()
        setApiKeyStatus(data)
      }
    } catch {
      // Server might be down, ignore
    }
  }, [])

  const loadConfig = useCallback(async () => {
    try {
      const [configRes, catRes] = await Promise.all([fetch('/api/admin/config'), fetch('/api/admin/categories')])

      if (configRes.ok) {
        const data: SearchConfig = await configRes.json()
        setConfig(data)
      }

      if (catRes.ok) {
        const cats: string[] = await catRes.json()
        setCategories(cats)
      }
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadApiKeyStatus()
    loadConfig()
  }, [loadApiKeyStatus, loadConfig])

  const handleSetApiKey = async () => {
    if (!apiKeyInput.trim()) return
    setApiKeySaveStatus('saving')

    try {
      const res = await fetch('/api/admin/api-key', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: apiKeyInput.trim() }),
      })

      if (res.ok) {
        const status: ApiKeyStatus = await res.json()
        setApiKeyStatus(status)
        setApiKeyInput('')
        setApiKeySaveStatus('saved')
      } else {
        setApiKeySaveStatus('error')
      }
    } catch {
      setApiKeySaveStatus('error')
    } finally {
      setTimeout(() => setApiKeySaveStatus('idle'), 2000)
    }
  }

  const handleClearApiKey = async () => {
    try {
      const res = await fetch('/api/admin/api-key', { method: 'DELETE' })
      if (res.ok) {
        setApiKeyStatus({ 'is-set': false })
      }
    } catch {
      // ignore
    }
  }

  const handleSaveConfig = async (override?: SearchConfig | React.MouseEvent) => {
    const isOverride = override && !('nativeEvent' in override)
    const payload = isOverride ? (override as SearchConfig) : config
    if (!payload) return
    setConfigSaveStatus('saving')
    try {
      const res = await fetch('/api/admin/config', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        const updated: SearchConfig = await res.json()
        setConfig(updated)
        setConfigSaveStatus('saved')
      } else {
        setConfigSaveStatus('error')
      }
    } catch {
      setConfigSaveStatus('error')
    } finally {
      setTimeout(() => setConfigSaveStatus('idle'), 2500)
    }
  }

  const handleResetConfig = async () => {
    try {
      const res = await fetch('/api/admin/config/reset', { method: 'POST' })

      if (res.ok) {
        const defaults: SearchConfig = await res.json()
        setConfig(defaults)
        setConfigSaveStatus('saved')
        setTimeout(() => setConfigSaveStatus('idle'), 2000)
      }
    } catch {
      // ignore
    }
  }

  const toggleCategory = (cat: string) => {
    if (!config) return
    const isIncluded = config['category-filter'].includes(cat)
    const newFilters = isIncluded
      ? config['category-filter'].filter((c) => c !== cat)
      : [...config['category-filter'], cat]
    const newConfig = { ...config, 'category-filter': newFilters }
    setConfig(newConfig)
    handleSaveConfig(newConfig)
  }

  return (
    <div className="space-y-6 max-w-2xl" id="admin-page">
      <div>
        <h1 className="text-2xl font-bold" style={{ color: 'hsl(var(--foreground))' }}>
          Admin Panel
        </h1>
        <p className="text-sm mt-1" style={{ color: 'hsl(var(--muted-foreground))' }}>
          Configure API key and search parameters
        </p>
      </div>
      <Tabs defaultValue="api-key" id="admin-tabs">
        <TabsList className="w-full max-w-sm">
          <TabsTrigger value="api-key" className="flex-1 gap-1.5 cursor-pointer">
            <Key size={13} />
            API Key
          </TabsTrigger>
          <TabsTrigger value="config" className="flex-1 gap-1.5 cursor-pointer">
            <Settings size={13} />
            Config
          </TabsTrigger>
          <TabsTrigger value="categories" className="flex-1 gap-1.5 cursor-pointer">
            <Tags size={13} />
            Categories
          </TabsTrigger>
        </TabsList>

        <TabsContent value="api-key">
          <Card id="api-key-card">
            <CardHeader>
              <CardTitle className="text-base">Global Server API Key</CardTitle>
              <CardDescription>
                Set a global fallback key for all users. It is stored in the <strong>Node.js Server Memory</strong> and
                applies to anyone using this application. It will be wiped completely when the server restarts.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-2">
                {apiKeyStatus['is-set'] ? (
                  <>
                    <CheckCircle size={15} style={{ color: 'hsl(var(--success))' }} />
                    <span className="text-sm" style={{ color: 'hsl(var(--foreground))' }}>
                      Active
                    </span>
                    <Badge variant="success" id="api-key-status-badge">
                      {apiKeyStatus['masked-key'] ?? 'set'}
                    </Badge>
                  </>
                ) : (
                  <>
                    <XCircle size={15} style={{ color: 'hsl(var(--destructive))' }} />
                    <span className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      Not set
                    </span>
                    <Badge variant="destructive" id="api-key-status-badge">
                      {apiKeyInput.trim() ? 'Local only (Click Set)' : 'Not Set'}
                    </Badge>
                  </>
                )}
              </div>

              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="api-key-input"
                    type={showKey ? 'text' : 'password'}
                    placeholder="AIza..."
                    autoComplete="new-password"
                    value={apiKeyInput}
                    onChange={(e) => setApiKeyInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSetApiKey()}
                    className="pr-9"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    id="toggle-key-visibility-btn"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                    style={{ color: 'hsl(var(--muted-foreground))' }}
                  >
                    {showKey ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
                <Button
                  id="set-api-key-btn"
                  onClick={handleSetApiKey}
                  disabled={!apiKeyInput.trim() || apiKeySaveStatus === 'saving'}
                >
                  {apiKeySaveStatus === 'saving' ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : apiKeySaveStatus === 'saved' ? (
                    <CheckCircle size={14} />
                  ) : (
                    'Save to Server'
                  )}
                </Button>
              </div>

              {apiKeyStatus['is-set'] && (
                <Button
                  id="clear-api-key-btn"
                  variant="outline"
                  onClick={handleClearApiKey}
                  className="w-full"
                  size="sm"
                >
                  <XCircle size={13} />
                  Clear Key
                </Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="config">
          <Card id="config-card">
            <CardHeader>
              <CardTitle className="text-base">Search Configuration</CardTitle>
              <CardDescription>Adjust search parameters. Changes take effect for subsequent searches.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {config ? (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="max-results-input">Max Results (1–50)</Label>
                      <Input
                        id="max-results-input"
                        type="number"
                        min={1}
                        max={50}
                        value={config['max-results']}
                        onChange={(e) =>
                          setConfig(
                            (p) =>
                              p && {
                                ...p,
                                'max-results': Number(e.target.value),
                              },
                          )
                        }
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="max-candidates-input">Max Candidates (1–100)</Label>
                      <Input
                        id="max-candidates-input"
                        type="number"
                        min={1}
                        max={100}
                        value={config['max-candidates']}
                        onChange={(e) =>
                          setConfig(
                            (p) =>
                              p && {
                                ...p,
                                'max-candidates': Number(e.target.value),
                              },
                          )
                        }
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="search-prompt-input">Search Prompt</Label>
                    <Textarea
                      id="search-prompt-input"
                      rows={4}
                      value={config['search-prompt']}
                      onChange={(e) => setConfig((p) => p && { ...p, 'search-prompt': e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="ranking-prompt-input">Ranking Prompt</Label>
                    <Textarea
                      id="ranking-prompt-input"
                      rows={4}
                      value={config['ranking-prompt']}
                      onChange={(e) => setConfig((p) => p && { ...p, 'ranking-prompt': e.target.value })}
                      className="font-mono text-xs"
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      id="save-config-btn"
                      onClick={handleSaveConfig}
                      disabled={configSaveStatus === 'saving'}
                      className="flex-1"
                    >
                      {configSaveStatus === 'saving' ? (
                        <>
                          <Loader2 size={14} className="animate-spin" /> Saving...
                        </>
                      ) : configSaveStatus === 'saved' ? (
                        <>
                          <CheckCircle size={14} /> Saved
                        </>
                      ) : configSaveStatus === 'error' ? (
                        <>
                          <XCircle size={14} /> Error
                        </>
                      ) : (
                        <>
                          <Save size={14} /> Save Config
                        </>
                      )}
                    </Button>
                    <Button id="reset-config-btn" variant="outline" onClick={handleResetConfig}>
                      <RotateCcw size={14} />
                      Reset
                    </Button>
                  </div>
                </>
              ) : (
                <div className="py-8 text-center">
                  <Loader2
                    size={20}
                    className="animate-spin mx-auto"
                    style={{ color: 'hsl(var(--muted-foreground))' }}
                  />
                  <p className="text-sm mt-2" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    Loading config... (is the server running?)
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categories">
          <Card id="categories-card">
            <CardHeader>
              <CardTitle className="text-base">Available Categories</CardTitle>
              <CardDescription>
                Categories from the product catalog. Use the Config tab to filter searches by category.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {categories.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm" style={{ color: 'hsl(var(--muted-foreground))' }}>
                    No categories loaded. Is the server running?
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <p className="text-xs" style={{ color: 'hsl(var(--muted-foreground))' }}>
                      Click to toggle category filter (active filters restrict search)
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2" id="categories-list">
                    {categories.map((cat) => {
                      const isFiltered = config?.['category-filter']?.includes(cat)
                      return (
                        <button
                          key={cat}
                          id={`category-${cat.toLowerCase().replace(/\s+/g, '-')}`}
                          onClick={() => toggleCategory(cat)}
                          className="px-3 py-1 rounded-full text-xs font-medium transition-all border cursor-pointer"
                          style={
                            isFiltered
                              ? {
                                  background: 'hsl(var(--primary))',
                                  color: 'hsl(var(--primary-foreground))',
                                  borderColor: 'hsl(var(--primary))',
                                }
                              : {
                                  background: 'hsl(var(--secondary))',
                                  color: 'hsl(var(--muted-foreground))',
                                  borderColor: 'hsl(var(--border))',
                                }
                          }
                        >
                          {cat}
                        </button>
                      )
                    })}
                  </div>
                  {config && config['category-filter'].length > 0 && (
                    <p className="text-xs" style={{ color: 'hsl(var(--primary))' }}>
                      Filtering by: {config['category-filter'].join(', ')}
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
