import type { Analysis, Category, Product, ProductInput } from '@sach/shared';

export type FullProduct = Product & { analysis: Analysis; complete: boolean };
export type ExternalHit = ProductInput & { barcode: string; score: number; complete: boolean; localId: number | null };
export interface Page<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}
export interface LabelDraft {
  product: ProductInput;
  missing: string[];
  unreadable: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: init?.body ? { 'Content-Type': 'application/json', ...init.headers } : init?.headers,
    });
  } catch {
    throw new ApiError(0, 'Could not reach the Sach server. Check your connection.');
  }
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const issues = (body.issues as { path: string; message: string }[] | undefined)?.map((i) => `${i.path}: ${i.message}`).join('; ');
    throw new ApiError(res.status, [body.error ?? `Request failed (${res.status})`, issues].filter(Boolean).join(' '), body);
  }
  return body as T;
}

const qs = (o: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '') as [string, string][]).toString();

export const api = {
  list: (o: { q?: string; category?: Category; sort?: 'score' | 'popular' | 'recent' | 'name'; limit?: number; offset?: number }) =>
    call<Page<FullProduct>>(`/products?${qs(o)}`),
  get: (id: number) => call<FullProduct>(`/products/${id}`),
  alternatives: (id: number) => call<FullProduct[]>(`/products/${id}/alternatives`),
  scan: (id: number) => call<void>(`/products/${id}/scan`, { method: 'POST' }),
  create: (p: ProductInput, from?: 'label') =>
    call<FullProduct>(`/products${from ? '?from=label' : ''}`, { method: 'POST', body: JSON.stringify(p) }),
  update: (id: number, p: ProductInput) => call<FullProduct>(`/products/${id}`, { method: 'PUT', body: JSON.stringify(p) }),
  barcode: (code: string, refresh = false) =>
    call<{ from: 'local' | 'off'; product: FullProduct }>(`/barcode/${encodeURIComponent(code)}${refresh ? '?refresh=1' : ''}`),
  externalSearch: (q: string) => call<ExternalHit[]>(`/external/search?${qs({ q })}`),
  categories: () => call<{ category: Category; count: number; avgScore: number }[]>('/categories'),
  readLabel: (images: { mediaType: string; data: string }[]) =>
    call<LabelDraft>('/label/read', { method: 'POST', body: JSON.stringify({ images }) }),
};
