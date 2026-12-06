/// <reference path="../virtual.d.ts" />

// Browser/SSR runtime used by the generated app. Dev-only concerns (HMR, error reporting) are
// passed in by the generated code, so nothing here depends on import.meta.
import { createElement as h, Fragment, Suspense, createContext, useContext, useState, useEffect, useMemo } from 'react';
import { Outlet, useLocation, useParams, useRouteError, useRevalidator, isRouteErrorResponse, matchPath } from 'react-router';
import { ErrorBoundary } from 'react-error-boundary';

export { ErrorBoundary } from 'react-error-boundary';
export { createHead, UnheadProvider } from '@unhead/react/client';
export { useHead, Head, useSeoMeta } from '@unhead/react';

// react-router ships with bini-router, so apps never install it themselves. Everything is re-exported
// here: the generated app, the SSR entry and the auto-imports all import from 'bini-router/client',
// which guarantees a single copy of react-router (one context, one set of hooks).
// Explicit exports above/below win over this star export if a name ever collides.
export * from 'react-router';
export { RouterProvider } from 'react-router/dom';

// ─── Navigation history (intercepting routes) ────────────────────────────────

export const NavContext = createContext<{ prev: string | null; cur: string | null }>({ prev: null, cur: null });

/** Updating state during render is React's pattern for remembering a value from the previous render. */
export function useNavHistory() {
  const { pathname } = useLocation();
  const [nav, setNav] = useState<{ prev: string | null; cur: string | null }>({ prev: null, cur: pathname });
  if (nav.cur !== pathname) setNav({ prev: nav.cur, cur: pathname });
  return nav;
}

export function InterceptGate({ entries, children }: { entries: Array<{ from: string; element: any }>; children?: any }): any {
  const { prev } = useContext(NavContext);
  if (prev !== null) {
    for (const entry of entries) {
      if (matchPath({ path: entry.from, end: true }, prev)) return h(Fragment, { key: 'intercept:' + entry.from }, entry.element);
    }
  }
  return children;
}

// ─── Factory for everything that needs app-specific data ─────────────────────

export interface BiniRuntimeOptions {
  /** [routePattern, paramName] for catch-all routes, most specific first. */
  catchalls: Array<[string, string]>;
  DefaultError: any;
  report: (error: unknown, componentStack: string | undefined, kind: 'caught' | 'uncaught') => void;
  /** Dev: subscribe to hot updates and return an unsubscribe function. */
  onHotUpdate: (callback: () => void) => (() => void) | undefined;
}

export function createBiniRuntime({ catchalls, DefaultError, report, onHotUpdate }: BiniRuntimeOptions) {
  /** React Router exposes a catch-all as '*'; also expose it under its declared name. */
  function nameParams(params: Record<string, string | undefined>, pathname: string) {
    if (params['*'] === undefined) return params;
    const hit = catchalls.find(([pattern]) => matchPath({ path: pattern, end: true }, pathname));
    return hit ? { ...params, [hit[1]]: params['*'] } : params;
  }
  function useBiniParams() {
    const params = useParams();
    const { pathname } = useLocation();
    return nameParams(params, pathname);
  }

  function WithParams({ layout: Layout, slots, children }: any) {
    const params = useBiniParams();
    return h(Layout, { params, ...(slots || {}) }, children);
  }
  function WithPageParams({ page: Page }: any) {
    return h(Page, { params: useBiniParams() });
  }
  const wrapPage = (Page: any) => function BiniPage() { return h(WithPageParams, { page: Page }); };
  const wrapLayout = (Layout: any, slots?: any) => function BiniLayout() {
    return h(WithParams, { layout: Layout, slots }, h(Outlet));
  };

  function PathBoundary({ FallbackComponent, children }: any) {
    const { pathname } = useLocation();
    const [hmrKey, setHmrKey] = useState(0);
    useEffect(() => onHotUpdate(() => setHmrKey((k) => k + 1)), []);
    return h(
      ErrorBoundary,
      { FallbackComponent, resetKeys: [pathname, hmrKey], onError: (error: unknown, info: any) => report(error, info?.componentStack, 'caught') },
      children,
    );
  }

  const bound = (Inner: any, Fallback: any, Pending: any) => function BiniRoute() {
    return h(Suspense, { fallback: h(Pending) }, h(PathBoundary, { FallbackComponent: Fallback }, h(Inner)));
  };

  const pending = (Inner: any, Pending: any) => function BiniPending() {
    return h(Suspense, { fallback: h(Pending) }, h(Inner));
  };

  function normalizeRouteError(e: any): Error {
    if (isRouteErrorResponse(e)) {
      const message = typeof e.data === 'string' && e.data ? e.data : e.statusText || 'Error ' + e.status;
      return Object.assign(new Error(message), { name: 'RouteErrorResponse', status: e.status, data: e.data });
    }
    return e instanceof Error ? e : new Error(String(e));
  }

  function RouteError({ fallback: Fallback, notFound: NotFound }: any) {
    const raw = useRouteError();
    const revalidator = useRevalidator();
    const is404 = isRouteErrorResponse(raw) && raw.status === 404;
    const error = useMemo(() => normalizeRouteError(raw), [raw]);
    useEffect(() => { if (!isRouteErrorResponse(raw)) report(error, '', 'caught'); }, [raw, error]);
    useEffect(() => onHotUpdate(() => revalidator.revalidate()), [revalidator]);
    const reset = () => revalidator.revalidate();
    if (is404 && NotFound) return h(Suspense, { fallback: null }, h(NotFound));
    if (Fallback) return h(Suspense, { fallback: null }, h(Fallback, { error, reset }));
    return h(DefaultError, { error, reset });
  }

  function SlotOutlet({ slot, entries, fallback }: any) {
    const { pathname } = useLocation();
    const { prev } = useContext(NavContext);
    for (const entry of entries) {
      const m = matchPath({ path: entry.path, end: true }, pathname);
      if (!m) continue;
      if (entry.from && (prev === null || !matchPath({ path: entry.from, end: true }, prev))) continue;
      return h(Fragment, { key: slot + ':' + entry.path }, entry.render(nameParams(m.params, pathname)));
    }
    return h(Suspense, { fallback: null }, fallback);
  }

  return { WithParams, WithPageParams, wrapPage, wrapLayout, PathBoundary, bound, pending, RouteError, SlotOutlet };
}