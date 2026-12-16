import art from '../../data/festival-art.json';

// Same HTML for the sandboxed preview and download. The name only enters text nodes.
// The exported page has no scripts, fonts, network requests or Tangle dependencies.
export function eventPage(title: string, cover: SVGSVGElement) {
  const page = document.implementation.createHTMLDocument(title);
  const charset = page.createElement('meta');
  charset.setAttribute('charset', 'utf-8');
  page.head.prepend(charset);
  page.documentElement.lang = 'en';
  const viewport = page.createElement('meta');
  viewport.name = 'viewport';
  viewport.content = 'width=device-width,initial-scale=1';
  const style = page.createElement('style');
  style.textContent = `
    * { box-sizing: border-box; }
    body { margin: 0; font: 1rem/1.5 system-ui, sans-serif; }
    ${Object.entries(art).map(([name, { paper, ink }]) => `body.${name} { background: ${paper}; color: ${ink}; }`).join('\n')}
    main { min-height: 100vh; display: grid; align-items: center; grid-template-columns: minmax(0,1.2fr) minmax(0,1fr); max-width: 88rem; margin-inline: auto; }
    svg { width: 100%; display: block; }
    article { padding: clamp(1.25rem,4vw,4rem); }
    h1 { margin: 0; font-size: clamp(2.5rem,5vw,5rem); line-height: 1; letter-spacing: -.055em; overflow-wrap: anywhere; }
    .dusk h1 { font-family: Georgia, serif; font-weight: 400; }
    .press h1 { text-transform: uppercase; }
    .pulse h1 { font-style: italic; }
    p { margin: 1rem 0 2rem; }
    details { border-top: 1px solid currentColor; }
    details:last-child { border-bottom: 1px solid currentColor; }
    summary { cursor: pointer; padding: 1rem 0; font-weight: 600; }
    ul { margin: 0; padding: 0 0 1rem; list-style: none; }
    li { display: flex; justify-content: space-between; padding: .25rem 0; }
    time { font-variant-numeric: tabular-nums; }
    @media (max-width: 715px) { main { display: block; } }
  `;
  page.head.append(viewport, style);
  page.body.className = cover.dataset.cover!;
  page.body.innerHTML = `
    <main>
      <article>
        <h1></h1>
        <p>Two days of live music in Willow Glen. Bring a blanket and stay until the last note.</p>
        <details open>
          <summary>June 13 · Meadow Stage</summary>
          <ul>
            <li>Alto Bay <time>16:30</time></li>
            <li>North Orchard <time>18:00</time></li>
            <li>Kite Season <time>20:00</time></li>
          </ul>
        </details>
        <details>
          <summary>June 14 · River Stage</summary>
          <ul>
            <li>Lake Index <time>15:00</time></li>
            <li>Low Arches <time>17:30</time></li>
            <li>Signal Pines <time>19:30</time></li>
          </ul>
        </details>
      </article>
    </main>`;
  page.querySelector('h1')!.textContent = title;
  page.querySelector('main')!.prepend(page.importNode(cover, true));
  return '<!doctype html>\n' + page.documentElement.outerHTML;
}
