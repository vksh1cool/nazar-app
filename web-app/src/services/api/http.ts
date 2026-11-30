// Thin fetch wrapper: timeouts, typed errors and retry with backoff.
//
// Only idempotent requests are retried by default. Writes are made safe to
// replay by sending an `Idempotency-Key`, which lets the offline outbox
// re-send them without creating duplicates server-side.

export class NetworkError extends Error {
  constructor(message = 'Network unavailable') {
    super(message);
    this.name = 'NetworkError';
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** 5xx, 408 and 429 are worth retrying; other 4xx are permanent. */
  get retryable(): boolean {
    return this.status >= 500 || this.status === 408 || this.status === 429;
  }
}

/** True for failures that should leave a write queued for later. */
export function isTransientError(error: unknown): boolean {
  return error instanceof NetworkError || (error instanceof ApiError && error.retryable);
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  idempotencyKey?: string;
  timeoutMs?: number;
  /** Defaults to 2 for GET and 0 otherwise (unless an idempotency key is set). */
  retries?: number;
  signal?: AbortSignal;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class HttpClient {
  constructor(private readonly baseUrl: string) {}

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const method = options.method ?? 'GET';
    const retries = options.retries ?? (method === 'GET' || options.idempotencyKey ? 2 : 0);

    let attempt = 0;
    for (;;) {
      try {
        return await this.once<T>(path, method, options);
      } catch (error) {
        if (attempt >= retries || !isTransientError(error) || options.signal?.aborted) throw error;
        // Exponential backoff with full jitter: 0..(300 * 2^attempt) ms.
        await sleep(Math.random() * 300 * 2 ** attempt);
        attempt++;
      }
    }
  }

  private async once<T>(path: string, method: string, options: RequestOptions): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) throw new NetworkError();

    const url = new URL(
      path.replace(/^\//, ''),
      this.baseUrl.endsWith('/') ? this.baseUrl : `${this.baseUrl}/`
    );
    for (const [k, v] of Object.entries(options.query ?? {})) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 10_000);
    options.signal?.addEventListener('abort', () => controller.abort(), { once: true });

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(options.idempotencyKey ? { 'Idempotency-Key': options.idempotencyKey } : {}),
          ...options.headers,
        },
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });
    } catch {
      throw new NetworkError();
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new ApiError(`${method} ${url.pathname} failed with ${response.status}`, response.status);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }
}
