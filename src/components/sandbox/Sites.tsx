import { useState } from 'react';
import './sites.css';

export type Site = { id: string; style: string; seconds: number };
const time = (s: number) => `${Math.floor(s / 60)} min ${s % 60} s`;

/** One brief went to three sandboxes. Each page is the file its agent wrote (src/data/recordings/festival-sites.json). */
export default function Sites({ sites, brief }: { sites: Site[]; brief: string }) {
  const [open, setOpen] = useState(sites[0].id);
  const now = sites.find((s) => s.id === open)!;
  return (
    <div className="sites">
      <div className="sites-choose">
        <p><b>The brief</b>{brief}</p>
        <div role="group" aria-label="Site">
          {sites.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === open} onClick={() => setOpen(s.id)}>
              <b>{s.style}</b><span>Built in {time(s.seconds)}</span>
            </button>
          ))}
        </div>
      </div>
      <a className="sites-page" href={`/recordings/festival-sites/${open}.html`} target="_blank" rel="noopener">
        <picture>
          <source media="(max-width: 860px)" srcSet={`/recordings/festival-sites/${open}-390.webp`} width="780" height="1688" />
          <img src={`/recordings/festival-sites/${open}-1440.webp`} alt={`The festival site, drawn as ${now.style.toLowerCase()}`} width="1440" height="900" loading="lazy" />
        </picture>
        <span>Open this page <span aria-hidden="true">↗</span></span>
      </a>
    </div>
  );
}
