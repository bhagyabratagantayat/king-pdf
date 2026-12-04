export function getApiBaseUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return `http://${host}:4000`;
    }
    return '';
  }
  return 'http://127.0.0.1:4000';
}

export function isServerBackendConfigured(): boolean {
  return getApiBaseUrl().length > 0;
}

export interface UploadProgressCallbacks {
  onProgress?: (percent: number) => void;
  signal?: AbortSignal;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchWithRetry(url: string, init: RequestInit = {}, maxAttempts = 3): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url, { credentials: 'include', ...init });
      if (res.status >= 500 && res.status !== 503 && attempt < maxAttempts) {
        await sleep(500 * Math.pow(2, attempt - 1));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt >= maxAttempts || (err instanceof DOMException && err.name === 'AbortError')) {
        throw err;
      }
      await sleep(750 * Math.pow(2, attempt - 1));
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Network request failed');
}

export function uploadFileSingleAttempt(
  file: File,
  toolSlug: string,
  callbacks?: UploadProgressCallbacks
): Promise<Response & { jsonData?: unknown }> {
  return new Promise((resolve, reject) => {
    const apiBase = getApiBaseUrl();
    if (!apiBase) {
      reject(new Error('Server API backend is not connected in static hosting mode.'));
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${apiBase}/api/v1/uploads?toolSlug=${encodeURIComponent(toolSlug)}`, true);
    xhr.withCredentials = true;

    const onAbort = () => xhr.abort();
    if (callbacks?.signal) {
      if (callbacks.signal.aborted) {
        reject(new DOMException('Upload cancelled', 'AbortError'));
        return;
      }
      callbacks.signal.addEventListener('abort', onAbort, { once: true });
    }

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && evt.total > 0) {
        callbacks?.onProgress?.(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
      }
    };

    xhr.onload = () => {
      callbacks?.signal?.removeEventListener('abort', onAbort);
      let parsed: unknown = {};
      try {
        parsed = JSON.parse(xhr.responseText || '{}');
      } catch {
        parsed = { message: xhr.responseText };
      }
      resolve({
        ok: xhr.status >= 200 && xhr.status < 300,
        status: xhr.status,
        jsonData: parsed,
        json: async () => parsed,
      } as unknown as Response & { jsonData?: unknown });
    };

    xhr.onerror = () => {
      callbacks?.signal?.removeEventListener('abort', onAbort);
      reject(new Error('Network interruption during file upload'));
    };

    xhr.onabort = () => {
      callbacks?.signal?.removeEventListener('abort', onAbort);
      reject(new DOMException('Upload cancelled', 'AbortError'));
    };

    const form = new FormData();
    form.append('file', file, file.name);
    xhr.send(form);
  });
}

export async function uploadFileWithBackoff(
  file: File,
  toolSlug: string,
  callbacks?: UploadProgressCallbacks,
  maxRetries = 3
) {
  let attempt = 0;
  while (true) {
    attempt += 1;
    try {
      const res = await uploadFileSingleAttempt(file, toolSlug, callbacks);
      if (!res.ok) {
        const body = res.jsonData as { message?: string; error?: string };
        if (res.status >= 500 && attempt < maxRetries) {
          await sleep(800 * Math.pow(2, attempt - 1));
          continue;
        }
        throw new Error(body?.message || `Upload rejected (${res.status})`);
      }
      callbacks?.onProgress?.(100);
      return res.jsonData as {
        fileId: string;
        filename: string;
        sizeBytes: number;
        detectedMime: string;
        pageCount?: number;
        isEncrypted?: boolean;
        expiresAt: string;
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      if (attempt >= maxRetries) {
        throw err;
      }
      await sleep(800 * Math.pow(2, attempt - 1));
    }
  }
}
