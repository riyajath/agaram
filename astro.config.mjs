import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import keystatic from '@keystatic/astro';
import tailwindcss from '@tailwindcss/vite';

// Astro's `command === 'dev'` attaches @astrojs/cloudflare's Node prerender plugin,
// which gives `astro dev` a different Vite configHash than `astro check`/`astro build`.
// Sharing `node_modules/.vite` triggers a workerd dep-optimizer race (`browserHash` /
// `module is not defined`), so isolate the dev cache directory.
const isolateDevCache = {
  name: 'isolate-dev-vite-cache',
  hooks: {
    'astro:config:setup': ({ command, updateConfig }) => {
      if (command === 'dev') {
        updateConfig({
          vite: {
            cacheDir: 'node_modules/.vite-dev',
          },
        });
      }
    },
  },
};

export default defineConfig({
  output: 'static',
  site: 'https://agaramambulance.com',
  adapter: cloudflare({ prerenderEnvironment: 'node' }),
  integrations: [react(), keystatic(), isolateDevCache],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      include: [
        'react',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-dom',
        'react-dom/server',
      ],
      exclude: ['virtual:keystatic-config'],
    },
  },
});
