// bini-router/runtime — API dispatcher shared by dev, vite preview, bini-server and hosts.
// Web-standard only (Request / Response / URL). No node:* imports.

export type ApiMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export const API_METHODS: readonly ApiMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

export interface ApiRouteEntry {
  routePath: string;
  catchallParamName?: string;
  /** Source file, used only for diagnostics. */
  file?: string;
  load: () => Promise<any>;
}

export interface ApiOptions {
  routes: ApiRouteEntry[];
  /** Router basename ('' or '/prefix'). */
  base?: string;
  /** Bytes. `false` / 0 / undefined disables the limit. */
  bodySizeLimit?: number | false;
  /** Cache loaded handler modules (default true). Dev turns this off so edited handlers are picked up. */
  cache?: boolean;
}

export interface ApiExecutionContext {
  waitUntil?: (promise: Promise<unknown>) => void;
  passThroughOnException?: () => void;
  /** Optional structured log (dev wires this to Vite's logger). */
  log?: (level: 'warn' | 'error', message: string, file?: string, error?: unknown) => void;
}

function stripQuery(s: string): string {
  const q = s.indexOf('?');
  const h = s.indexOf('#');
  const i = q === -1 ? h : h === -1 ? q : Math.min(q, h);
  return i === -1 ? s : s.slice(0, i);
}

/**
 * Canonical form of a URL path: no query/hash, no trailing slash, each segment
 * decoded then re-encoded. Must stay identical across router, preview and server.
 */
export function canonUrl(input: string): string {
  const pathOnly = stripQuery(input) || '/';
  const segs = pathOnly.split('/').filter(Boolean).map((s) => {
    let decoded = s;
    try {
      decoded = decodeURIComponent(s);
    } catch {
      /* keep raw */
    }
    return encodeURIComponent(decoded);
  });
  return '/' + segs.join('/');
}

/** Strip the router base and the `/api` prefix. Returns null when the path is outside the API. */
export function toApiPath(pathname: string, base = ''): string | null {
  let p = pathname;
  if (base) {
    if (p === base || p.startsWith(base + '/')) p = p.slice(base.length) || '/';
    else return null;
  }
  if (p === '/api') return '/';
  if (p.startsWith('/api/')) return p.slice(4);
  return null;
}

/**
 * Sorts route patterns most specific first, segment by segment:
 * static > dynamic > required catch-all > optional catch-all.
 * A pattern that ends earlier is more specific than one that continues, so
 * `/blog` sorts before `/blog/**` (an optional catch-all matches an empty tail
 * and would otherwise shadow the exact route).
 */
export function compareSpecificity(a: string, b: string): number {
  const weight = (s: string | undefined): number =>
    s === undefined ? 4 : s === '**' ? 0 : s === '*' ? 1 : s.startsWith(':') ? 2 : 3;
  const as = a.split('/').filter(Boolean);
  const bs = b.split('/').filter(Boolean);
  for (let i = 0; i < Math.max(as.length, bs.length); i++) {
    const d = weight(bs[i]) - weight(as[i]);
    if (d !== 0) return d;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

// Route patterns are a small fixed set, so splitting each one once is enough.
const patternCache = new Map<string, string[]>();
function splitPattern(pattern: string): string[] {
  let parts = patternCache.get(pattern);
  if (!parts) {
    parts = pattern.split('/').filter(Boolean);
    if (patternCache.size < 1000) patternCache.set(pattern, parts);
  }
  return parts;
}

export function matchRoute(
  pattern: string,
  pathname: string,
  options: { enforceNonEmptyCatchAll?: boolean; catchallParamName?: string } = {},
): Record<string, string> | null {
  const isUnsafeSegment = (value: string): boolean =>
    value === '.' || value === '..' || value.includes('/') || value.includes('\\') || value.includes('\0');
  const { enforceNonEmptyCatchAll = false, catchallParamName } = options;
  const patParts = splitPattern(pattern);
  const rawUrl = pathname.split('/');
  if (rawUrl[0] === '') rawUrl.shift();
  if (rawUrl.length > 0 && rawUrl[rawUrl.length - 1] === '') rawUrl.pop();
  if (rawUrl.some((s) => s === '')) return null;
  const urlParts = rawUrl;
  const lastPat = patParts[patParts.length - 1];
  const isOptionalCatchAll = lastPat === '**';
  const isRequiredCatchAll = lastPat === '*';

  if (isOptionalCatchAll || isRequiredCatchAll) {
    const prefix = patParts.slice(0, -1);
    if (urlParts.length < prefix.length) return null;
    if (isRequiredCatchAll && enforceNonEmptyCatchAll && urlParts.length === prefix.length) return null;
    const params: Record<string, string> = {};
    for (let i = 0; i < prefix.length; i++) {
      if (prefix[i].startsWith(':')) {
        let value: string;
        try {
          value = decodeURIComponent(urlParts[i]);
        } catch {
          return null;
        }
        if (isUnsafeSegment(value)) return null;
        params[prefix[i].slice(1)] = value;
      } else if (prefix[i] !== urlParts[i]) return null;
    }
    const rawTail = urlParts.slice(prefix.length);
    const decodedTail: string[] = [];
    for (const seg of rawTail) {
      let decoded: string;
      try {
        decoded = decodeURIComponent(seg);
      } catch {
        return null;
      }
      if (isUnsafeSegment(decoded)) return null;
      decodedTail.push(decoded);
    }
    const name = catchallParamName || 'path';
    params[name] = decodedTail.join('/');
    return params;
  }

  if (patParts.length !== urlParts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < patParts.length; i++) {
    if (patParts[i].startsWith(':')) {
      let value: string;
      try {
        value = decodeURIComponent(urlParts[i]);
      } catch {
        return null;
      }
      if (isUnsafeSegment(value)) return null;
      params[patParts[i].slice(1)] = value;
    } else if (patParts[i] !== urlParts[i]) return null;
  }
  return params;
}

function log(
  ctx: ApiExecutionContext | undefined,
  level: 'warn' | 'error',
  message: string,
  file?: string,
  error?: unknown,
): void {
  if (ctx?.log) {
    ctx.log(level, message, file, error);
    return;
  }
  if (level === 'error') console.error(message, error ?? '');
  else console.warn(message, error ?? '');
}

function json(status: number, body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  if (!headers.has('content-type')) headers.set('content-type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { ...init, status, headers });
}

/** Reads the body while counting bytes. Returns null as soon as the limit is passed. */
async function readLimited(request: Request, limit: number): Promise<Uint8Array | null> {
  const reader = request.body!.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

function isResponse(value: any): value is Response {
  return value instanceof Response || (!!value && typeof value.status === 'number' && typeof value.headers?.get === 'function');
}

function finish(res: Response, method: string): Response {
  if (method === 'HEAD') {
    // Release the unused body so the handler's stream / connection is not left open.
    try {
      if (res.body && !res.bodyUsed) void res.body.cancel().catch(() => {});
    } catch {
      /* locked or already closed */
    }
    return new Response(null, { status: res.status, statusText: res.statusText, headers: res.headers });
  }
  return res;
}

/**
 * Build the shared API dispatcher. CORS is not handled here — when the app
 * provides `src/app/api/_cors.ts`, the generated entry wraps this with `hono/cors`.
 */
export function createApi(
  options: ApiOptions,
): (request: Request, env?: unknown, executionCtx?: ApiExecutionContext) => Promise<Response> {
  const routes = options.routes;
  const base = options.base ?? '';
  const bodySizeLimit = options.bodySizeLimit === false || options.bodySizeLimit == null ? 0 : options.bodySizeLimit;
  const useCache = options.cache !== false;
  const moduleCache = new Map<string, any>();

  const handle = async (request: Request, env?: unknown, executionCtx?: ApiExecutionContext): Promise<Response> => {
    const method = (request.method || 'GET').toUpperCase();
    let url: URL;
    try {
      url = new URL(request.url);
    } catch {
      return json(400, { error: 'Bad request URL' });
    }

    const apiPath = toApiPath(url.pathname, base);
    if (apiPath === null) return json(404, { error: 'Not Found' });

    let matched: { route: ApiRouteEntry; params: Record<string, string> } | null = null;
    for (const route of routes) {
      const params = matchRoute(route.routePath, apiPath, {
        enforceNonEmptyCatchAll: true,
        catchallParamName: route.catchallParamName,
      });
      if (params) {
        matched = { route, params };
        break;
      }
    }
    if (!matched) return json(404, { error: 'Not Found' });

    if (bodySizeLimit > 0 && method !== 'GET' && method !== 'HEAD') {
      const tooLarge = (): Response =>
        json(413, { error: 'Payload Too Large', hint: 'Raise or disable the limit with the bodySizeLimit option.' });
      const len = request.headers.get('content-length');
      const declared = len !== null && /^\d+$/.test(len.trim()) ? Number(len) : null;
      if (declared !== null && declared > bodySizeLimit) return tooLarge();
      // A valid declared length within the limit is enforced by the HTTP layer of the
      // host (Node, Deno, workerd), so the request is passed through untouched. That
      // keeps request.cf and avoids buffering. Only chunked / length-less bodies are
      // counted and rebuilt.
      if (declared === null && request.body) {
        let body: Uint8Array | null;
        try {
          body = await readLimited(request, bodySizeLimit);
        } catch {
          return json(400, { error: 'Could not read request body' });
        }
        if (body === null) return tooLarge();
        request = new Request(request.url, {
          method: request.method,
          headers: request.headers,
          signal: request.signal,
          body: body as any,
        });
      }
    }

    const cacheKey = matched.route.routePath;
    try {
      let mod = useCache ? moduleCache.get(cacheKey) : undefined;
      if (!mod) {
        mod = await matched.route.load();
        if (useCache) moduleCache.set(cacheKey, mod);
      }

      const ctx = {
        params: matched.params,
        request,
        env,
        waitUntil: executionCtx?.waitUntil?.bind(executionCtx),
        passThroughOnException: executionCtx?.passThroughOnException?.bind(executionCtx),
        log: executionCtx?.log,
      };

      // `export default app` (Hono or any { fetch }). It receives the same full URL as named handlers.
      // Named method exports win. Bare default functions are not exposed, so helpers can't become endpoints.
      const hasNamed = typeof mod[method] === 'function' || (method === 'HEAD' && typeof mod.GET === 'function');
      if (!hasNamed && typeof mod.default?.fetch === 'function') {
        const response = await mod.default.fetch(request, env, executionCtx);
        if (!isResponse(response)) throw new Error('default export fetch() must return a Response');
        return response;
      }

      const allow: string[] = API_METHODS.filter((m) => typeof mod[m] === 'function');
      if (allow.includes('GET') && !allow.includes('HEAD')) allow.push('HEAD');
      if (!allow.includes('OPTIONS')) allow.push('OPTIONS');
      const known = (API_METHODS as readonly string[]).includes(method);
      const chosen =
        known && typeof mod[method] === 'function'
          ? method
          : method === 'HEAD' && typeof mod.GET === 'function'
            ? 'GET'
            : null;

      if (!chosen) {
        const headers = { allow: allow.join(', ') };
        if (method === 'OPTIONS') return new Response(null, { status: 204, headers });
        return json(405, { error: 'Method Not Allowed', allow }, { headers });
      }
      const result = await mod[chosen](request, ctx);
      if (!isResponse(result)) throw new Error(`${chosen} handler must return a Response`);
      return result;
    } catch (e) {
      log(
        executionCtx,
        'error',
        `${method} ${url.pathname} failed: ${e instanceof Error ? e.message : String(e)}`,
        matched.route.file,
        e,
      );
      return json(500, { error: 'Internal server error' });
    }
  };

  // Every response (including 404 / 405 / 413 / 500) has its body removed for HEAD.
  return async (request, env, executionCtx) =>
    finish(await handle(request, env, executionCtx), (request.method || 'GET').toUpperCase());
}
