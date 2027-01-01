import type { APIRoute } from 'astro';
import { normalizeSiteUrl } from '../data/mirage-facts';

export const GET: APIRoute = ({ site }) => {
  const siteUrl = normalizeSiteUrl(site);
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
