import type { APIRoute } from 'astro';
export { sitePreviewPaths as getStaticPaths } from '../../../data/site-previews';

// The captured designs are self-contained. Leave out their scripts and live opening
// hours in both the product frame and the standalone static document.
const policy = "default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'";
const meta = '<meta http-equiv="Content-Security-Policy" content="' + policy + '"><meta name="robots" content="noindex,nofollow">';
const staticStyles = '<style>#status,#navPill,#clock,#stars{display:none!important}.rv,.reveal{opacity:1!important;transform:none!important}</style>';

export const GET: APIRoute = ({ props }) => {
  const document = props.html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<head>/i, '<head>' + meta).replace(/<\/head>/i, staticStyles + '</head>');
  return new Response(document, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
