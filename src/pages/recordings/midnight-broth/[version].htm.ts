import type { APIRoute, GetStaticPaths } from 'astro';
import record from '../../../data/midnight-broth.json';

const midnightBrothPaths: GetStaticPaths = () =>
  record.runs.map(({ id, html }) => ({ params: { version: id }, props: { html } }));

export { midnightBrothPaths as getStaticPaths };

// The recorded pages are independent, inert artifacts. Keep their CSS and inline illustrations.
export const GET: APIRoute = ({ props }) => {
  const csp = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
  const policy = `<meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="robots" content="noindex">`;
  // These four recordings use scroll observers to reveal sections and scripts to calculate local time.
  // Keep the actual designs and menus readable when opened alone, without stale time or loading widgets.
  const still = `<style>
    .rv, .reveal { opacity: 1 !important; transform: none !important; }
    #status, #navPill, #countdown, .clock, table:has(#hoursTable:empty),
    #hours:has(#clock) :is(.timeline, .ticks, .note, .sub) { display: none !important; }
    #hours .wrap:has(> .clock) { grid-template-columns: 1fr !important; }
  </style>`;
  const html = props.html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace('<head>', '<head>' + policy + still);
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
};
