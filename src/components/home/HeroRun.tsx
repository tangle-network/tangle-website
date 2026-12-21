import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ChatComposer, ComposerControls, ComposerModelPicker, type ComposerChoice } from '@tangle-network/ui/chat';
import { Button } from '@tangle-network/ui/primitives';
import { RunFanout, type AgentRun, type RunTask } from '@tangle-network/ui/story';
import { TerminalSquare, X } from 'lucide-react';
import { CopySource } from '../code/SourcePane';

export type HeroAgent = { id: string; name: string; model: string; launchHref?: string };

// The task the page types for a visitor who has not started one. The repository and its benchmark are real
// (tangle-network/sandbox-demo, bench/parse.js); so are the two results below, read in each sandbox on 18 Dec 2026.
export const EXAMPLE = 'Make this parser 10x faster without breaking a single test';
const task: RunTask = { text: EXAMPLE, repo: { url: 'https://github.com/tangle-network/sandbox-demo', ref: 'main' } };

type Step = { at: number; line: string };
type Lane = { start: number; steps: Step[]; end?: { at: number; outcome: 'passed' | 'stopped'; result: string } };

// What each agent prints while it works, on the demo's clock. Claude Code's and OpenCode's endings are what they
// did on this task (1,330 ms to 224 ms; three benchmark runs and no change). The other agents have no recorded
// result on it, so they are shown working and never finishing.
const lanes: Record<string, Lane> = {
  'claude-code': { start: 0, steps: [
    { at: 0, line: 'Reading bench/parse.js' },
    { at: 2600, line: 'node bench/parse.js · 1,330 ms' },
    { at: 5600, line: 'npm test · 6 of 9 pass, as before' },
    { at: 8400, line: 'Edit bench/parse.js · +79 −8' },
    { at: 11800, line: 'node bench/parse.js · 224 ms' },
  ], end: { at: 14200, outcome: 'passed', result: '5.9× faster: 1,330 ms to 224 ms' } },
  codex: { start: 350, steps: [
    { at: 350, line: "rg -n 'split|JSON.parse' bench src" },
    { at: 3300, line: 'node --cpu-prof bench/parse.js' },
    { at: 6800, line: 'Reading the profile: 61% in split()' },
    { at: 10200, line: 'Edit bench/parse.js · one pass over the buffer' },
    { at: 13600, line: 'npm test' },
  ] },
  opencode: { start: 700, steps: [
    { at: 700, line: 'cat package.json' },
    { at: 3600, line: 'npm run bench' },
    { at: 7400, line: 'npm run bench' },
    { at: 11200, line: 'npm run bench' },
  ], end: { at: 15200, outcome: 'stopped', result: 'Ran the benchmark 3 times, no change' } },
  pi: { start: 1050, steps: [
    { at: 1050, line: 'ls bench src test' },
    { at: 4300, line: 'npm test' },
    { at: 8000, line: 'Writing a faster tokenizer' },
    { at: 12400, line: 'node bench/parse.js' },
  ] },
  hermes: { start: 1400, steps: [
    { at: 1400, line: 'Reading SPEC.md and bench/parse.js' },
    { at: 4900, line: 'Planning: measure, change one thing, measure' },
    { at: 9100, line: 'node bench/parse.js · 3 runs' },
    { at: 12900, line: 'Edit bench/parse.js' },
  ] },
};
const RUN_MS = 16_400;
const HOLD_MS = 3_200;
const IDLE_MS = 2_000;

const quote = (text: string) => "'" + text.replaceAll("'", "'\\''") + "'";
const maker = (model: string) => /^(opus|sonnet|claude)/i.test(model) ? 'anthropic' : /^gpt/i.test(model) ? 'openai' : /^glm/i.test(model) ? 'zai' : undefined;
const modelName = (model: string) => model.replace(/^glm-/i, 'GLM ');

function lastLine(lane: Lane, clock: number) {
  if (lane.end && clock >= lane.end.at) return lane.end.result;
  return lane.steps.filter(step => step.at <= clock).at(-1)?.line ?? 'Starting a sandbox';
}

export default function HeroRun({ agents, children }: { agents: HeroAgent[]; children?: ReactNode }) {
  const shown = agents.filter(agent => lanes[agent.id]);
  const [draft, setDraft] = useState('');
  const [ready, setReady] = useState(false);
  const [clock, setClock] = useState(RUN_MS);
  const [sent, setSent] = useState(EXAMPLE);
  const [running, setRunning] = useState(false);
  const [harness, setHarness] = useState(shown[0]?.id ?? 'claude-code');
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const manual = useRef(false);
  const agent = shown.find(item => item.id === harness) ?? shown[0];

  // Safari accepts typing into server-rendered fields before React owns them. Enable editing once it can keep the draft.
  useEffect(() => setReady(true), []);

  // Play the task for a visitor who has done nothing for two seconds, and loop until they click or press a key.
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) return;
    let timer = 0;
    let frame = 0;
    let stopped = false;
    const field = () => root.current?.querySelector<HTMLTextAreaElement>('.tc-composer textarea');
    // A phone opens its keyboard for a focused field, so only a mouse or trackpad visitor sees the focus move.
    const fine = matchMedia('(pointer: fine)').matches;
    const wait = (ms: number, next: () => void) => { timer = window.setTimeout(() => { if (!stopped) next(); }, ms); };
    const run = () => {
      setRunning(true);
      setSent(EXAMPLE);
      setDraft('');
      field()?.blur();
      const began = performance.now();
      const tick = () => {
        if (stopped) return;
        const now = Math.min(RUN_MS, performance.now() - began);
        setClock(now);
        if (now < RUN_MS) frame = requestAnimationFrame(() => wait(220, tick));
        else { setRunning(false); wait(HOLD_MS, type); }
      };
      tick();
    };
    const type = () => {
      setClock(-1);
      if (fine) field()?.focus({ preventScroll: true });
      let typed = 0;
      const key = () => {
        typed += 1;
        setDraft(EXAMPLE.slice(0, typed));
        if (typed < EXAMPLE.length) wait(28 + Math.random() * 46, key);
        else wait(520, run);
      };
      wait(260, key);
    };
    const takeOver = () => {
      if (stopped) return;
      stopped = true;
      manual.current = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      setRunning(false);
      setClock(RUN_MS);
    };
    // A click or a key press hands the hero to the visitor. Scrolling past it does not.
    const events = ['click', 'keydown'] as const;
    events.forEach(name => window.addEventListener(name, takeOver, { capture: true, once: true }));
    wait(IDLE_MS, type);
    return () => {
      stopped = true;
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      events.forEach(name => window.removeEventListener(name, takeOver, { capture: true }));
    };
  }, []);

  const step = shown.map(item => lastLine(lanes[item.id], clock)).join('\n');
  const runs = useMemo<AgentRun[]>(() => shown.map(item => {
    const lane = lanes[item.id];
    return {
      id: item.id, sandboxId: 'example',
      agent: { id: item.id, name: item.name, model: { name: modelName(item.model) } },
      startMs: lane.start, endMs: lane.end?.at, outcome: lane.end?.outcome,
      lastLine: clock < 0 ? 'Waiting for the task' : lastLine(lane, clock),
      ...(clock < 0 ? { status: 'starting' as const } : {}),
    };
  // The step key changes only when a line does, so the wires are not redrawn on every tick.
  }), [step, clock < 0, shown.length, clock >= RUN_MS]);

  const choices: ComposerChoice[] = shown.map(item => ({ value: item.id, label: item.name }));
  const model = agent ? { value: agent.model, label: modelName(agent.model), provider: maker(agent.model) } : undefined;
  const command = 'tangle agent prompt --interactive --harness ' + (agent?.id ?? 'codex') + ' -- ' + quote(draft.trim() || EXAMPLE);
  const send = () => dialog.current?.showModal();

  return <div className="hero-run" ref={root}>
    <div className="hero-start">
      <fieldset disabled={!ready} aria-busy={!ready} aria-label="Give your agents a task">
        <ChatComposer value={draft} onValueChange={setDraft} onSend={send} actionLabel="Run this task"
          placeholder="What should your agents work on?"
          inputProps={{ 'aria-label': 'Your task', maxLength: 8000 }}
          running={running ? { status: `${shown.length} agents are working in ${shown.length} sandboxes`, onStop: () => {
            manual.current = true; setRunning(false); setClock(RUN_MS);
          } } : undefined}
          controls={agent && model && <ComposerControls agent={{ value: agent.id, label: agent.name }}
            modelLabel={model.label} modelProvider={model.provider}
            modelPicker={<ComposerModelPicker value={model.value} options={[model]} onChange={() => {}} />}
            harness={{ value: agent.id, options: choices, onChange: setHarness }} />} />
      </fieldset>
      {children}
    </div>
    <div className="hero-fan" role="group" aria-label={`${shown.length} coding agents, each in its own sandbox, on one task`}>
      <RunFanout task={{ ...task, text: sent }} runs={runs} clockMs={Math.max(0, clock)} clock={false} sandbox={false} />
    </div>
    <dialog className="hero-command" ref={dialog} aria-labelledby="hero-command-title">
      <div><TerminalSquare size={20} aria-hidden="true" /><h2 id="hero-command-title">Run {agent?.name} on Tangle</h2>
        <Button variant="ghost" size="icon" type="button" aria-label="Close" onClick={() => dialog.current?.close()}><X size={19} /></Button></div>
      <p>In a sandbox with {agent?.name} signed in, run this from the Tangle CLI. It starts the agent on your task and prints a link to its terminal.</p>
      <div className="code-command code-ink" data-code-scheme="dark" tabIndex={0}>
        <code className="code-command-text">{command}</code>
      </div>
      <footer><a href={agent?.launchHref ?? '/cli/'}>Set up {agent?.name} ↗</a><CopySource label="CLI command" text={command} /></footer>
    </dialog>
  </div>;
}
