import { useEffect, useRef, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { Button, Dialog, DialogContent, DialogTitle } from '@tangle-network/ui/primitives';
import { ProgramEditor } from '@tangle-network/ui/story';
import typescript from '../../../scripts/examples-typecheck/agents/site-versions.mts?raw';
import python from '../../../scripts/examples-typecheck/agents/site-versions.py?raw';
import record from '../../data/midnight-broth.json';

function focus(source: string, marker: string) {
  const focusLine = source.split('\n').findIndex(line => line.includes(marker)) + 1;
  if (!focusLine) throw new Error('Missing the parallel loop in ' + marker);
  return { source, focusLine };
}

const programs = { typescript: focus(typescript, 'Promise.all('), python: focus(python, 'asyncio.gather(') };
const cents = (usd: number) => (usd * 100).toFixed(4) + '¢';
const total = record.runs.reduce((sum, run) => sum + run.machineUsd, 0);
const versions = record.runs.map((run, index) => ({
  ...run,
  label: 'Design ' + (index + 1),
  // The preview is static. Do not execute an agent's scripts in the visitor's browser.
  html: run.html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ''),
}));

export default function Batch() {
  const [selected, select] = useState(versions[0]);
  const [wide, expand] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [scale, size] = useState<number>();
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => size(entry.contentRect.width / 1200));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <section className="batch" id="site-versions" aria-labelledby="batch-title">
      <div className="wrap batch-layout">
        <div className="batch-explain">
          <h2 className="display" id="batch-title">Build four versions at once.</h2>
          <p className="lead">This loop starts a sandbox for each draft. All four run Claude Code on one Claude plan, with the same skill and brief.</p>
          <blockquote>{record.prompt}</blockquote>
          <div className="batch-code">{scale && <ProgramEditor programs={programs} />}</div>
        </div>
        <div className="batch-sheet" data-theme="website">
          <div className="batch-window" ref={box}>
            {scale && <iframe key={selected.id} title={'Midnight Broth · ' + selected.label}
              width="1200" height="744" sandbox="" tabIndex={-1} srcDoc={selected.html}
              style={{ transform: 'scale(' + scale + ')' }} />}
            <Button variant="outline" onClick={() => expand(true)} aria-label={'Open ' + selected.label}>
              <Maximize2 /> Open
            </Button>
          </div>
          <div className="batch-list" role="group" aria-label="View the page each sandbox made">
            {versions.map(run => (
              <button type="button" key={run.id} aria-pressed={selected === run} onClick={() => select(run)}>
                <b>{run.label}</b><span>{run.sandboxId}</span><i />{cents(run.machineUsd)}
              </button>
            ))}
          </div>
          <div className="job-subtotal">Compute <b>{(total * 100).toFixed(2)}¢</b></div>
        </div>
      </div>
      <Dialog open={wide} onOpenChange={expand}>
        <DialogContent className="batch-modal" aria-describedby={undefined}>
          <DialogTitle>Midnight Broth · {selected.label}</DialogTitle>
          <iframe title={'Full page · ' + selected.label} sandbox="" srcDoc={selected.html} />
        </DialogContent>
      </Dialog>
    </section>
  );
}
