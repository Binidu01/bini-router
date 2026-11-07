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
  ],
  format: ['esm'],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: false,
  treeshake: true,
  shims: false,
  target: 'node20',
  platform: 'node',
  outExtension() {
    return { js: '.js' };
  },
  external: [
    'vite',
    'react',
    'react-dom',
    'react-router-dom',
    'react-error-boundary',
    'hono',
    'hono/cors',
    'bini-env',
    'fs',
    'fs/promises',
    'path',
    'url',
    'http',
    'https',
    'os',
    'net',
    'stream',
    'stream/promises',
    'crypto',
    'buffer',
    'events',
    'util',
    'child_process',
  ],
  esbuildOptions(options) {
    options.platform = 'node';
    options.target = 'node20';
  },
});