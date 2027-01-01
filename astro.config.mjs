import { defineConfig } from 'astro/config';

const siteUrl = (process.env.SITE_URL || 'https://mirage-site.pages.dev').replace(/\/+$/, '');

export default defineConfig({
  site: siteUrl,
  output: 'static',
  trailingSlash: 'ignore',
  build: {
    inlineStylesheets: 'never',
  },
  vite: {
    build: {
      assetsInlineLimit: 0,
    },
  },
});
