declare module 'virtual:bini-app' {
  const App: import('react').ComponentType
  export default App

  export const basename: string
  export const routes: import('react-router').RouteObject[]

  export function AppRoutes(): import('react').ReactElement | null
  export function getRouter(): ReturnType<typeof import('react-router').createBrowserRouter>

  /** Resolve matched lazy route modules before hydrate/SSR. Does not run clientLoaders. */
  export function resolveRoutes(pathname: string): Promise<void>

  /** Prefetch route component modules (e.g. on link hover). */
  export function preloadRoute(pathname: string): Promise<unknown>

  export function resetNavState(): void

  export function reportBiniError(
    error: unknown,
    componentStack: string | null | undefined,
    kind: 'caught' | 'uncaught',
  ): void

  export const rootOptions: {
    onCaughtError: (error: unknown, info: { componentStack?: string | null }) => void
    onUncaughtError: (error: unknown, info: { componentStack?: string | null }) => void
    onRecoverableError: (error: unknown, info: { componentStack?: string | null }) => void
  }

  /** Server-only tables (empty objects in the client build). */
  export const __staticParams: Record<string, () => Promise<unknown>>
  export const __prerenderOptOut: Record<string, true>
  export const __headModules: Record<
    string,
    {
      catchall: string | null
      files: string[]
      load: () => Promise<Array<Record<string, unknown>>>
    }
  >
}

declare module 'virtual:bini-routes' {
  type RouteInfo = {
    dynamic: boolean
    catchallParamName?: string
    clientLoader?: true
    clientAction?: true
    shouldRevalidate?: true
    errorBoundary?: true
    hydrateFallback?: true
    handle?: true
  }

  export const staticRoutes: string[]
  export const dynamicRoutes: string[]
  export const allRoutes: string[]
  export const routeMetadata: Record<string, RouteInfo>

  const manifest: {
    static: string[]
    dynamic: string[]
    all: string[]
    metadata: Record<string, RouteInfo>
  }
  export default manifest
}

declare module 'virtual:bini-defaults' {
  export function Spinner(): import('react').ReactElement | null

  export interface Default404Props {
    basename?: string
  }
  export function Default404(props?: Default404Props): import('react').ReactElement

  export interface DefaultErrorProps {
    error?: Error
    reset?: () => void
    basename?: string
  }
  export function DefaultError(props?: DefaultErrorProps): import('react').ReactElement | null

  export function DefaultSlotFallback(): null
}