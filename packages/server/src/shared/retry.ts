interface RetryOptions {
  maxRetries?: number
  baseDelayMs?: number
  isRetryable?: (err: unknown) => boolean
  onRetry?: (attempt: number, err: unknown) => void
}

export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const maxRetries = options.maxRetries ?? 3
  const baseDelayMs = options.baseDelayMs ?? 1000
  const isRetryable =
    options.isRetryable ??
    ((err: unknown) => {
      const errStr = String(err).toLowerCase()
      if (errStr.includes('429') || errStr.includes('rate limit')) return true
      const errorCode = (err as { code?: string })?.code
      if (errorCode === 'ETIMEDOUT' || errorCode === 'ECONNRESET') return true
      return false
    })

  let attempt = 0
  while (true) {
    try {
      return await fn()
    } catch (error: unknown) {
      if (!isRetryable(error) || attempt >= maxRetries) throw error
      attempt++
      if (options.onRetry) options.onRetry(attempt, error)
      const delay = baseDelayMs * Math.pow(2, attempt - 1)
      await new Promise((resolve) => setTimeout(resolve, delay))
    }
  }
}
