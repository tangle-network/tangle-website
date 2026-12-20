import type { APIRoute } from 'astro';
export { sitePreviewPaths as getStaticPaths } from '../../../data/site-previews';

// Serve each saved page as an inert document, including when opened in another tab.
export const GET: APIRoute = ({ props }) => {
  const policy = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
  const meta = '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><meta name="robots" content="noindex,nofollow">';
  return new Response(props.html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<head>/i, '<head>' + meta),
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
