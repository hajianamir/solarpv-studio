import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function buildServiceWorkerPrecache(): Plugin {
  let outDir = path.resolve(process.cwd(), 'dist');
  return {
    name: 'solarpv-service-worker-precache',
    apply: 'build',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const manifestPath = path.join(outDir, 'manifest.web.json');
      const swPath = path.join(outDir, 'sw.js');
      const manifestText = readFileSync(manifestPath, 'utf8');
      const manifest = JSON.parse(manifestText) as Record<string, {
        file: string; css?: string[]; assets?: string[];
      }>;
      const assets = new Set<string>(['/', '/index.html', '/manifest.json', '/manifest.web.json', '/favicon.ico', '/icon.svg']);
      for (const entry of Object.values(manifest)) {
        for (const file of [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]) {
          if (file && !file.endsWith('.map')) assets.add(`/${file}`);
        }
      }
      // Vite emits dedicated Worker chunks outside manifest entries. Cache them for offline jobs.
      for (const file of readdirSync(path.join(outDir, 'assets'))) {
        if (/\.worker-[\w-]+\.js$/.test(file)) assets.add(`/assets/${file}`);
      }
      const sortedAssets = [...assets].sort();
      const source = readFileSync(swPath, 'utf8');
      const version = createHash('sha256')
        .update(manifestText)
        .update(source)
        .update(JSON.stringify(sortedAssets))
        .digest('hex')
        .slice(0, 16);
      const staticAssetsStart = source.indexOf('const STATIC_ASSETS = ');
      const staticAssetsEnd = source.indexOf('];', staticAssetsStart);
      if (staticAssetsStart < 0 || staticAssetsEnd < 0) throw new Error('dist/sw.js is missing the STATIC_ASSETS placeholder.');
      const staticAssetsDeclaration = source.slice(staticAssetsStart, staticAssetsEnd + 2);
      const versionedSource = source
        .replace(/const CACHE_NAME = '[^']+';/, `const CACHE_NAME = 'solarpv-studio-${version}';`)
        .replace(staticAssetsDeclaration, `const STATIC_ASSETS = ${JSON.stringify(sortedAssets)};`);
      if (versionedSource === source) throw new Error('Failed to inject generated versioned precache into dist/sw.js.');
      writeFileSync(swPath, versionedSource, 'utf8');
    },
  };
}

function uqSourceIdentity() {
  const files: Record<string,string> = {};
  const visit = (dir: string) => {
    for (const entry of readdirSync(dir, {withFileTypes:true})) {
      const file = `${dir}/${entry.name}`;
      if (entry.isDirectory()) visit(file);
      else if (/\.(?:ts|tsx|json|css)$/.test(file)) files[file] = createHash('sha256').update(readFileSync(file)).digest('hex');
    }
  };
  visit('src');
  for (const file of ['package.json','package-lock.json','vite.config.ts','tsconfig.json','tsconfig.node.json']) files[file] = createHash('sha256').update(readFileSync(file)).digest('hex');
  const sorted = Object.fromEntries(Object.entries(files).sort(([a],[b])=>a<b?-1:a>b?1:0));
  return {files:sorted,bundleSha256:createHash('sha256').update(JSON.stringify(sorted)).digest('hex')};
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const realInternet =
    env.VITE_REAL_INTERNET ??
    env.REAL_INTERNET ??
    process.env.VITE_REAL_INTERNET ??
    process.env.REAL_INTERNET ??
    'true';

  return {
    plugins: [react(), buildServiceWorkerPrecache()],
    define: {
      'import.meta.env.VITE_REAL_INTERNET': JSON.stringify(realInternet),
      __SOLARPV_PRODUCTION__: JSON.stringify(mode === 'production'),
      // HMR changes source after config evaluation; do not claim a stable identity for dev builds.
      __SOLARPV_UQ_SOURCE__: mode === 'production' ? JSON.stringify(uqSourceIdentity()) : 'null',
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true,
    },
    optimizeDeps: {
      // React's client entry is dynamically referenced by the browser bootstrap.
      // Force a fresh, explicit prebundle on desktop launches to avoid Vite
      // serving a stale/missing react-dom_client.js cache entry after npm install,
      // observed with the Windows Node 22 desktop launcher.
      include: ['react-dom/client'],
      force: true,
    },
    build: {
      manifest: 'manifest.web.json',
      chunkSizeWarningLimit: 1000,
      modulePreload: {
        filter(url) {
          // Only preload essential runtime vendors needed for initial shell.
          // Heavy 3D and mapping engines are on-demand and should not be preloaded on initial page load.
          if (
            url.includes('vendor-three') ||
            url.includes('vendor-leaflet') ||
            url.includes('ThreeJsViewer') ||
            url.includes('SiteLocationMap')
          ) {
            return false;
          }
          return true;
        },
      },
      rollupOptions: {
        output: {
          manualChunks: {
            // Keep the bilingual guidebook in the offline precache without folding
            // its page text into the main application chunk.
            'contextual-help': ['./src/helpContent.ts'],
            'research-forcing': ['./docs/reference-data/pvlib/forcing.json'],
            // Shared pure reference kernels; preserve the existing per-file bundle
            // budget without claiming fewer total startup bytes or lazy execution.
            'engineering-reference': ['./src/engine/reference/annualReferenceLosses.ts'],
            // Share the pure simulation boundary as its own deterministic chunk.
            // This preserves the existing per-file budget; it does not claim a
            // reduction in total download size or defer synchronous validation.
            'simulation-input-contract': ['./src/contracts/simulation24hInput.ts'],
            'vendor-three': ['three'],
            'vendor-leaflet': ['leaflet'],
            'vendor-react': ['react', 'react-dom'],
            'vendor-lucide': ['lucide-react'],
            'vendor-pdf-font': ['@pdf-lib/fontkit'],
            'vendor-pdf': ['pdf-lib'],
            'vendor-spreadsheet': ['exceljs'],
            'vendor-docx': ['docx'],
            'vendor-validation': ['zod'],
          },
        },
      },
    },
  };
});
