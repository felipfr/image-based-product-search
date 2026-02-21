import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { withRetry } from '../retry'

describe('withRetry Utility', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('should return successfully if function succeeds on the first try', async () => {
    const fn = vi.fn().mockResolvedValue('success')
    const result = await withRetry(fn)
    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('should retry on 429 and succeed', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error('429 Too Many Requests')).mockResolvedValueOnce('success')
    const onRetry = vi.fn()
    const promise = withRetry(fn, { onRetry, baseDelayMs: 1000 })
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(1000)
    const result = await promise
    expect(result).toBe('success')
    expect(fn).toHaveBeenCalledTimes(2)
    expect(onRetry).toHaveBeenCalledTimes(1)
    expect(onRetry).toHaveBeenCalledWith(1, expect.any(Error))
  })

  it('should exhaust retries on continuous retryable failures and throw', async () => {
    vi.useRealTimers()
    const fn = vi.fn().mockRejectedValue(new Error('rate limit'))
    const promise = withRetry(fn, { maxRetries: 2, baseDelayMs: 0 })
    await expect(promise).rejects.toThrow('rate limit')
    expect(fn).toHaveBeenCalledTimes(3)
  })

  it('should not retry if the error is not retryable', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('401 Unauthorized'))
    await expect(withRetry(fn)).rejects.toThrow('401 Unauthorized')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('should use custom isRetryable function', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error('custom error')).mockResolvedValueOnce('success')
    const isRetryable = (err: unknown) => err instanceof Error && err.message === 'custom error'
    const promise = withRetry(fn, { isRetryable })
    await Promise.resolve()
    await vi.advanceTimersByTimeAsync(1000)
    expect(await promise).toBe('success')
    expect(fn).toHaveBeenCalledTimes(2)
  })
})
