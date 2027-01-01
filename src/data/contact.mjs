// Where somebody writes who wants Tangle on their own servers: the one person's address check-public.mjs accepts.
export const CONTACT_MAIL = 'drew@tangle.tools';
/** A link that opens a message with its subject filled in. @param {string} subject */
export const mailto = (subject) => `mailto:${CONTACT_MAIL}?subject=${encodeURIComponent(subject)}`;
export const ON_PREMISES_MAILTO = mailto('On-premises');
