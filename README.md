# bini-router

File-based routing for Vite and React. Put files in `src/app` and they become routes, with nested layouts, dynamic URLs, page metadata, data loading, error pages and API routes.

Most code examples below come from the bini-router test app and are code that app runs.

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [Options](#options)
- [Routes and URLs](#routes-and-urls)
- [Layouts](#layouts)
- [Adding functions to a layout](#adding-functions-to-a-layout)
- [Page title and metadata](#page-title-and-metadata)
- [Static pages or SPA pages](#static-pages-or-spa-pages)
- [Loading data and forms](#loading-data-and-forms)
- [Loading, error and not-found pages](#loading-error-and-not-found-pages)
- [Parallel routes](#parallel-routes)
- [Intercepting routes](#intercepting-routes)
- [API routes](#api-routes)
- [Build and deploy](#build-and-deploy)

## Install

```bash
npm install bini-router react react-dom
```

Requires Node.js 22.22 or newer, Vite 8 or newer and React 19. `bini-router` is ESM only: use `import { biniroute } from 'bini-router'`. There is no CommonJS build. React Router is included, so import router helpers (`Link`, `useLocation`, `useParams`, `useLoaderData`, `Form`, `redirect` and the rest) from `bini-router/client`.

## Quick start

**1. Add the plugin** in `vite.config.ts`:

```ts
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { biniroute } from 'bini-router'

export default defineConfig({
  plugins: [react(), biniroute()],
})
```

**2. Start the app** in `src/main.tsx`. Pre-rendered pages are hydrated, so they appear instantly with no flash. Everything else is rendered on the client:

```tsx
import { createRoot, hydrateRoot } from 'react-dom/client'
import { canonUrl } from 'bini-router/runtime'
import App, {
  resolveRoutes,
  basename,
  rootOptions,
  reportBiniError,
} from 'virtual:bini-app'

const rootElement = document.getElementById('root')

/** Pathname without the router basename, for comparison with data-bini-url. */
function pathWithoutBase(pathname: string): string {
  const base = basename === '/' ? '' : basename.replace(/\/+$/, '')
  if (!base) return pathname || '/'
  if (pathname === base || pathname === base + '/') return '/'
  if (pathname.startsWith(base + '/')) return pathname.slice(base.length) || '/'
  return pathname || '/'
}

async function start(root: HTMLElement): Promise<void> {
  const tree = <App />

  // Prerendered pages are stamped with their URL (no base). SPA shells are not.
  const renderedFor = root.getAttribute('data-bini-url')

  // No stamp (SPA shell) or a stamp for another URL: client render only.
  if (
    renderedFor === null ||
    canonUrl(renderedFor) !== canonUrl(pathWithoutBase(location.pathname))
  ) {
    createRoot(root, rootOptions).render(tree)
    return
  }

  // Prerendered for this exact URL: load the matched route modules, then hydrate.
  try {
    await resolveRoutes(location.pathname)
  } catch (err) {
    reportBiniError(err, '', 'uncaught')
    createRoot(root, rootOptions).render(tree)
    return
  }

  hydrateRoot(root, tree, rootOptions)
}

if (rootElement) {
  start(rootElement).catch((err: unknown) => reportBiniError(err, '', 'uncaught'))
}
```

**3. Add a page** at `src/app/page.tsx`:

```tsx
export default function Home() {
  return <h1>Hello</h1>
}
```

Keep `<div id="root"></div>` in `index.html`.

## Options

`biniroute()` takes an optional object. Every option can be left out.

```ts
biniroute({ bodySizeLimit: 5 * 1024 * 1024, trustProxy: true, autoImport: false })
```

| Option | Default | Description |
| --- | --- | --- |
| `bodySizeLimit` | `1048576` (1 MB) | Largest request body an API route accepts, in bytes. Larger requests get a `413` response. `false` removes the limit. |
| `trustProxy` | `false` | Use the `X-Forwarded-Host` and `X-Forwarded-Proto` headers when the app runs behind a reverse proxy. |
| `autoImport` | `true` | Import React and the router helpers (`Link`, `useNavigate`, `useParams` and so on) automatically. Set `false` to import them yourself. |

## Routes and URLs

Every file in `src/app` becomes a route. Folders with `page.tsx` and flat files both work.

| File | URL |
| --- | --- |
| `page.tsx` | `/` |
| `about/page.tsx` | `/about` |
| `contact.tsx` | `/contact` |
| `blog/index.tsx` | `/blog` |
| `(marketing)/pricing/page.tsx` | `/pricing` (the `(marketing)` group adds no URL segment) |
| `users/[id]/page.tsx` | `/users/42` |
| `users/new/page.tsx` | `/users/new` (a static route wins over `[id]`) |
| `shop/[category]/[item]/page.tsx` | `/shop/shoes/nike` |
| `docs/[...slug]/page.tsx` | `/docs/a/b` (one or more segments; `/docs` alone is a 404) |
| `wiki/[[...path]]/page.tsx` | `/wiki` and `/wiki/a/b` (zero or more segments) |

Files and folders starting with `_` (like `_private/`) are ignored, and so are files ending in `.test`, `.spec`, `.stories`, `.d` or `.server`. Keep components, hooks and utilities in `src/`, outside `src/app`, so they never become routes.

A page receives its dynamic values as a `params` prop:

```tsx
import { Link, useLocation } from 'bini-router/client'

export default function BlogPost({ params }: any) {
  const location = useLocation()
  return (
    <section>
      <h1>blog/[slug]</h1>
      <p>URL: <code>{location.pathname}</code></p>
      <pre>{JSON.stringify(params ?? {}, null, 2)}</pre>
      <p><Link to="/blog">← blog index</Link></p>
    </section>
  )
}
```

## Layouts

A `layout.tsx` wraps every page in its folder and below. Render the page with `{children}`:

```tsx
// src/app/dashboard/layout.tsx
import { Link } from 'bini-router/client'

export default function DashboardLayout({ children }: any) {
  return (
    <div style={{ border: '2px solid steelblue', padding: 12 }}>
      <strong>[dashboard layout]</strong>{' '}
      <Link to="/dashboard">overview</Link> | <Link to="/dashboard/settings">settings</Link>
      {children}
    </div>
  )
}
```

Layouts nest: `dashboard/settings/layout.tsx` sits inside `dashboard/layout.tsx`. A route group can have its own layout too, such as `(marketing)/layout.tsx`.

A `template.tsx` in a folder wraps the pages in that folder.

## Adding functions to a layout

A layout is a normal React component, so you can use hooks, effects and router helpers inside it. This is a real root layout that reads the current URL, reports each navigation to an API route, and renders a sidebar:

```tsx
// src/app/layout.tsx
import { useEffect } from 'react'
import { Link, useLocation } from 'bini-router/client'

const BASE = (((import.meta as any).env?.BASE_URL as string) || '/').replace(/[/]$/, '')

export default function AppLayout({ children }: any) {
  const { pathname } = useLocation()

  useEffect(() => {
    fetch(BASE + '/api/log', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ msg: 'navigated → ' + pathname }),
    }).catch(() => {})
  }, [pathname])

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <nav style={{ width: 300, padding: 12, borderRight: '1px solid #ccc' }}>
        <Link to="/" style={{ fontWeight: pathname === '/' ? 700 : 400 }}>Hub</Link>
        <Link to="/about" style={{ fontWeight: pathname === '/about' ? 700 : 400 }}>about</Link>
      </nav>
      <main style={{ flex: 1, padding: 24 }}>{children}</main>
    </div>
  )
}
```

The layout's content, including the sidebar with the active link already styled, is rendered into the static HTML.

To give every page a default title and metadata from the layout, call `useHead` inside it (next section).

## Page title and metadata

There are three ways to set the title and `<meta>` tags. All three are written into the HTML.

### 1. `export const head`

```tsx
import { Link } from 'bini-router/client'

export const head = { title: 'static head export' }

export default function HeadStatic() {
  return (
    <section>
      <h1>export const head</h1>
      <Link to="/">hub</Link>
    </section>
  )
}
```

### 2. `generateHead` for dynamic pages

```tsx
import { Link, useLocation } from 'bini-router/client'

export function generateStaticParams() {
  return [{ id: '7' }, { id: '42' }]
}

export function generateHead({ params }: any) {
  return { title: 'generateHead id=' + params.id }
}

export default function HeadPage({ params }: any) {
  const location = useLocation()
  return (
    <section>
      <h1>generateHead</h1>
      <p>URL: <code>{location.pathname}</code></p>
      <pre>{JSON.stringify(params, null, 2)}</pre>
      <Link to="/">hub</Link>
    </section>
  )
}
```

### 3. `useHead()` in any component, including a layout

```tsx
import { Link, useHead } from 'bini-router/client'

export default function HeadHook() {
  useHead({ title: 'useHead() title' })
  return (
    <section>
      <h1>useHead() title</h1>
      <Link to="/">hub</Link>
    </section>
  )
}
```

In a layout it can set a site-wide title template, a title and meta tags:

```tsx
import { useLocation, useHead } from 'bini-router/client'

export default function AppLayout({ children }: any) {
  const { pathname } = useLocation()

  useHead({
    titleTemplate: '%s | bini-router tests',
    title: 'bini-router manual tests',
    meta: [
      { name: 'description', content: 'Manual test hub for bini-router' },
      { property: 'og:site_name', content: 'bini-router tests' },
    ],
  })

  return <main>{children}</main>
}
```

With that layout, the built HTML contains:

```html
<title>bini-router manual tests | bini-router tests</title>
<meta name="description" content="Manual test hub for bini-router">
<meta property="og:site_name" content="bini-router tests">
```

## Static pages or SPA pages

You choose per route, with no configuration.

| Route | Result |
| --- | --- |
| Static page such as `about/page.tsx` | Pre-rendered to HTML at build time |
| Dynamic page that exports `generateStaticParams` | Pre-rendered for each value it returns |
| Dynamic page without it | Client-rendered SPA page |
| Page that exports `prerender = false` | Client-rendered SPA page |

List the URLs to pre-render with `generateStaticParams` (`staticParams` also works):

```tsx
// src/app/blog/[slug]/page.tsx
export function generateStaticParams() {
  return [{ slug: 'hello-world' }, { slug: 'second-post' }]
}
```

`/blog/hello-world` and `/blog/second-post` are built as real HTML files. A `/blog/` URL that is not listed loads the SPA shell and renders in the browser.

To keep a page out of pre-rendering, export `prerender = false`:

```tsx
import { Link } from 'bini-router/client'

export const prerender = false

export default function Legacy() {
  return (
    <section>
      <h1>prerender = false</h1>
      <Link to="/">hub</Link>
    </section>
  )
}
```

A dashboard where every user id is unknown works the same way: leave `generateStaticParams` out of `dashboard/[userId]/page.tsx` and it renders on the client, while your other pages stay static.

## Loading data and forms

Pages and layouts can export `clientLoader`, `clientAction`, `HydrateFallback`, `ErrorBoundary` and `handle`. They run in the browser.

### Load data

```tsx
import { useLoaderData, Link } from 'bini-router/client'

export async function clientLoader() {
  await new Promise((r) => setTimeout(r, 200))
  return { message: 'loaded on client', at: new Date().toISOString() }
}

export function HydrateFallback() {
  return <p>HydrateFallback…</p>
}

export const handle = { breadcrumb: 'data' }

export default function DataPage() {
  const data = useLoaderData() as { message: string; at: string }
  return (
    <section>
      <h1>clientLoader</h1>
      <pre>{JSON.stringify(data, null, 2)}</pre>
      <Link to="/">hub</Link>
    </section>
  )
}
```

### Handle a form

```tsx
import { Form, useActionData, Link } from 'bini-router/client'

export async function clientAction({ request }: any) {
  const fd = await request.formData()
  return { name: String(fd.get('name') || '') }
}

export default function FormPage() {
  const data = useActionData() as { name?: string } | undefined
  return (
    <section>
      <h1>clientAction + Form</h1>
      <Form method="post">
        <input name="name" placeholder="name" />
        <button type="submit">save</button>
      </Form>
      {data && <pre>{JSON.stringify(data, null, 2)}</pre>}
      <Link to="/">hub</Link>
    </section>
  )
}
```

### Redirect from a loader

```tsx
import { redirect } from 'bini-router/client'

export async function clientLoader() {
  throw redirect('/')
}

export default function RedirectMe() {
  return <p>redirecting…</p>
}
```

### Show an error when a loader fails

```tsx
export async function clientLoader() {
  throw new Response('loader failed', { status: 500 })
}

export function ErrorBoundary() {
  return <section><h1>ErrorBoundary</h1><p>clientLoader threw.</p></section>
}

export default function DataErrorPage() {
  return <p>should not render</p>
}
```

## Loading, error and not-found pages

Special files apply to their folder and below.

**`loading.tsx`** shows while a page's loader is running:

```tsx
// src/app/slow/loading.tsx
export default function SlowLoading() { return <p>loading.tsx…</p> }
```

**`error.tsx`** catches errors thrown while rendering:

```tsx
// src/app/crash/error.tsx
import { Link } from 'bini-router/client'

export default function CrashError({ error, reset }: any) {
  return (
    <section>
      <h1>error.tsx</h1>
      <pre>{String(error?.message || error)}</pre>
      <button type="button" onClick={() => reset?.()}>reset</button>
      <p><Link to="/">hub</Link></p>
    </section>
  )
}
```

**`not-found.tsx`** handles unmatched URLs under its folder:

```tsx
// src/app/admin/not-found.tsx
import { Link } from 'bini-router/client'

export default function AdminNotFound() {
  return (
    <section>
      <h1>admin not-found.tsx</h1>
      <Link to="/admin">admin</Link>
    </section>
  )
}
```

With this file, `/admin/nope` shows the admin not-found page. A `src/app/not-found.tsx` covers the rest of the site.

## Parallel routes

A folder starting with `@` is a slot. The layout in the same folder receives each slot as a prop named after it:

```tsx
// src/app/parallel/layout.tsx
export default function ParallelLayout({ children, team, analytics }: any) {
  return (
    <div>
      <strong>[parallel layout]</strong>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 8 }}>
        <div>{team}</div>
        <div>{analytics}</div>
      </div>
      {children}
    </div>
  )
}
```

```text
src/app/parallel/
  layout.tsx
  page.tsx
  @team/page.tsx
  @analytics/page.tsx
  @analytics/default.tsx     shown when no @analytics page matches the URL
  settings/page.tsx          /parallel/settings, @analytics shows its default.tsx
```

```tsx
// src/app/parallel/@team/page.tsx
export default function Team() { return <p>@team slot</p> }
```

## Intercepting routes

A folder prefixed with `(.)`, `(..)` or `(...)` shows alternative content when you navigate to a URL from a matching page. Opening the URL directly, or reloading, shows the real page.

| Prefix | Meaning |
| --- | --- |
| `(.)` | same level |
| `(..)` | one level up |
| `(...)` | from the app root |

```tsx
// src/app/gallery/(..)photo/[id]/page.tsx
// Clicking /photo/1 from /gallery shows this. Opening /photo/1 directly shows photo/[id].
import { Link, useParams } from 'bini-router/client'

export default function InterceptedPhoto() {
  const { id } = useParams()
  return (
    <section style={{ border: '3px solid gold', padding: 16 }}>
      <h1>Intercepted photo/{id}</h1>
      <Link to="/gallery">close</Link>
    </section>
  )
}
```

**A modal with a slot.** Combine a slot with an interceptor and render the slot in the layout:

```tsx
// src/app/modal-demo/layout.tsx
export default function ModalDemoLayout({ children, modal }: any) {
  return (
    <div>
      {children}
      {modal}
    </div>
  )
}
```

```tsx
// src/app/modal-demo/@modal/(.)item/[id]/page.tsx
import { Link, useParams } from 'bini-router/client'

export default function ModalItem() {
  const { id } = useParams()
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', display: 'grid', placeItems: 'center' }}>
      <div style={{ background: '#fff', padding: 24, borderRadius: 8 }}>
        <h2>Modal item {id}</h2>
        <Link to="/modal-demo">close</Link>
      </div>
    </div>
  )
}
```

```tsx
// src/app/modal-demo/@modal/default.tsx
export default function ModalDefault() { return null }
```

## API routes

Put files in `src/app/api/`. Handlers use the standard `Request` and `Response`. The second argument has `params`.

```ts
// src/app/api/users/route.ts  ->  /api/users
const users = [{ id: '1', name: 'Ada' }, { id: '2', name: 'Linus' }]

export async function GET() {
  return Response.json({ users })
}

export async function POST(request: Request) {
  let body: any
  try { body = await request.json() } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  return Response.json({ created: { id: String(users.length + 1), ...body } }, { status: 201 })
}
```

```ts
// src/app/api/users/[id].ts  ->  /api/users/1
export async function GET(_request: Request, ctx: any) {
  return Response.json({ id: ctx.params.id })
}

export async function PUT(request: Request, ctx: any) {
  const body = await request.json().catch(() => ({}))
  return Response.json({ updated: ctx.params.id, body })
}

export async function DELETE() {
  return new Response(null, { status: 204 })
}
```

```ts
// src/app/api/users/[id]/posts/[postId].ts  ->  /api/users/1/posts/9
export async function GET(_request: Request, ctx: any) {
  return Response.json(ctx.params)
}
```

```ts
// src/app/api/search.ts  ->  /api/search?q=hi&tag=a&tag=b
export function GET(request: Request) {
  const params = new URL(request.url).searchParams
  return Response.json({ q: params.get('q'), tags: params.getAll('tag') })
}
```

```ts
// src/app/api/files/[...path].ts  ->  /api/files/a/b
export async function GET(_request: Request, ctx: any) {
  return Response.json({ path: ctx.params.path, segments: String(ctx.params.path).split('/') })
}
```

```ts
// src/app/api/docs/[[...slug]].ts  ->  /api/docs/x (and /api/docs/ with index.ts)
export async function GET(_request: Request, ctx: any) {
  return Response.json({ kind: 'optional-catchall', slug: ctx.params.slug })
}
```

```ts
// src/app/api/(v1)/ping.ts  ->  /api/ping  (the group name is not part of the URL)
export function GET() {
  return new Response('pong', { headers: { 'content-type': 'text/plain' } })
}
```

You can also export an object with a `fetch` method:

```ts
// src/app/api/fetch-style.ts
export default {
  async fetch(request: Request) {
    return Response.json({ style: 'default-fetch', method: request.method })
  },
}
```

If a file exports both named method handlers and a default `fetch`, the named method (such as `GET`) wins for that method.

### Using a Hono app

A file only matches its own path. `src/app/api/memberships.ts` is `/api/memberships` and nothing below it, so a request to `/api/memberships/plans` gets a `404` before your app runs. To serve a whole subtree from one Hono app, make the file a catch-all. `[[...path]]` matches the bare path and everything below it, while `[...path]` needs at least one more segment.

The app receives the full URL, including `/api` and the Vite `base`, so give it a `basePath` with the same prefix:

```ts
// src/app/api/memberships/[[...path]].ts  ->  /api/memberships and everything below it
import { Hono } from 'hono'

const app = new Hono().basePath('/api/memberships')

app.get('/', (c) => c.json({ ok: true }))                          // GET   /api/memberships
app.get('/plans', (c) => c.json({ plans: [] }))                    // GET   /api/memberships/plans
app.patch('/plans/:id', (c) => c.json({ id: c.req.param('id') }))  // PATCH /api/memberships/plans/:id

export default app
```

If your Vite `base` is not `/`, include it: `basePath('/myapp/api/memberships')`. Install `hono` yourself when you use it.

### CORS

Add `src/app/api/_cors.ts` and every API route is wrapped with Hono's `cors()` middleware. Export the options as the default export:

```ts
// src/app/api/_cors.ts
export default {
  origin: 'https://example.com',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
}
```

This needs `hono` installed. When `src/app/api` exists, `bini-router` also turns off Vite's own dev-server CORS handling, unless you set `server.cors` yourself, so preflight requests reach your API.

`ctx.waitUntil` is available when the host provides it:

```ts
export function GET(_request: Request, ctx: any) {
  ctx.waitUntil?.(new Promise<void>((resolve) => setTimeout(resolve, 300)))
  return Response.json({ scheduled: typeof ctx.waitUntil === 'function' })
}
```

Files starting with `_` (such as `api/_private.ts`) are not routes.

## Build and deploy

`vite build` produces the app and the API (`dist/api`). Static pre-rendering is done by the companion plugin `bini-ssg`, which writes the pre-rendered `index.html` files plus a `200.html` SPA shell and a `404.html`. See the `bini-ssg` documentation for how to add it.

No host-specific file such as `_redirects` is generated. Pre-rendered pages are plain files and work on any static host. For client-rendered routes, set your host's single-page-app fallback so that a URL with no matching file serves `200.html`. Without it, reloading a client-rendered URL such as `/users/42` returns the host's own 404 page.

`vite preview` serves a pre-rendered page when one exists and `200.html` otherwise, so you can test this behavior locally before deploying.

A built pre-rendered page, for example `/about`, contains the full sidebar and page content, the title and meta tags in `<head>`, and `data-bini-url="/about"` on `#root`, which `main.tsx` uses to hydrate it.
