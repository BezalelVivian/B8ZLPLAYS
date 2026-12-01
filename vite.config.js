import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Link previews (WhatsApp, Telegram, X) need an ABSOLUTE image URL.
// Set VITE_SITE_URL to your real domain; on Cloudflare Pages CF_PAGES_URL is used automatically.
const siteUrl = (process.env.VITE_SITE_URL || process.env.CF_PAGES_URL || '').replace(/\/$/, '');
const siteUrlPlugin = { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl) };

export default defineConfig({ plugins: [react(), siteUrlPlugin] });
