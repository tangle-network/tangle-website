// The guides and compare tables write their copy once, with two inline marks: [label](url) and `code`.
// The HTML page and the .md copy both render from that one string, so the two can never say different things.
import { CONTACT_MAIL, ON_PREMISES_MAILTO } from './contact.mjs';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

// A tap writes the message. Without the markers Cloudflare hides the address from readers without JavaScript, agents among them.
const CONTACT_LINK = `<!--email_off--><a href="${ON_PREMISES_MAILTO}">${CONTACT_MAIL}</a><!--/email_off-->`;

export function inlineHtml(s: string): string {
  return s
    .split(/(`[^`]+`)/)
    .map((part) => (/^`[^`]+`$/.test(part) ? `<code>${esc(part.slice(1, -1))}</code>` : esc(part).replace(LINK, (_, label, url) => `<a href="${url}">${label}</a>`).replaceAll(CONTACT_MAIL, CONTACT_LINK)))
    .join('');
}

/** The same string with its marks removed: for meta descriptions and structured data. */
export const inlineText = (s: string) => s.replace(/`([^`]+)`/g, '$1').replace(LINK, '$1');

/** A Markdown table cell: pipes escaped, line breaks flattened. */
export const mdCell = (s: string) => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');

/** "e2b.dev/pricing" from a URL, for a source link's label. */
export const where = (src: string) => {
  const u = new URL(src, 'https://tangle.tools');
  return `${u.host.replace(/^www\./, '')}${u.pathname.replace(/\/$/, '')}${u.hash}`;
};
