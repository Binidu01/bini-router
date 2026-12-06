import { defineConfig } from 'tsup';

export default defineConfig({
  entry: [
    'src/index.ts',
    'src/client.ts',
    'src/defaults.ts',
    'src/Spinner.tsx',
    'src/Default404.tsx',
    'src/DefaultError.tsx',
    'src/DefaultSlotFallback.tsx',
    // Must stay a separate entry: the plugin finds dist/runtime.js by filename (resolveSiblingModule).
    'src/runtime.ts',
  ],
  format: ['esm'],
  dts: true,
  // Run `npm run clean` first (prepublishOnly does) so stale files never ship.
  clean: false,
  // Sourcemaps point at src/, which is not published.
  sourcemap: false,
  // Shared chunks avoid duplicating runtime/defaults code. The sibling entries
  // (Spinner.js, Default404.js, DefaultError.js, DefaultSlotFallback.js, runtime.js) are still emitted.
  splitting: true,
  treeshake: true,
  shims: false,
  // Node >=22 is required; es2022 keeps browser-facing files (client, defaults) at a safe syntax level.
  target: 'es2022',
  platform: 'node',
  outExtension() {
    return { js: '.js' };
  },
  // tsup already externalizes dependencies and peerDependencies, and Node built-ins on platform 'node'.
  external: [
    'vite',
    'react',
    'react-dom',
    'hono',
    'hono/cors',
    'bini-env',
    /^node:/,
  ],
});