import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Button, SeriesSparkline, StatusPill } from '@tangle-network/ui/primitives';
import services from '../data/status-services.json';
import { DAY, answered, loadSnapshotHistory, loadStatusHistory, type Check, type Days, type History } from '../lib/status-history';
import './status-history.css';

type Service = (typeof services)[number];
const STATES = ['ok', 'partial', 'failed'] as const, TICK = 4, REFRESH = 5 * 60_000;
type Report = { at: number; rows: { id: string; label: string; detail: string }[] };
const NO_REPORT: Report = { at: 0, rows: [] };
const number = new Intl.NumberFormat('en-US');
const percent = (passed: number, count: number) => count ? `${+(100 * passed / count).toFixed(3)}%` : '—';
const stamp = (value: string) => value.replace('T', ' ').replace('Z', ' UTC');
const axisLabel = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });

// First sample at or after the time under the pointer or the edge of the scrollport.
function lowerBound(times: number[], time: number) {
  let lo = 0, hi = times.length;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (times[mid] < time) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

const LatencyLine = memo(function LatencyLine({ rows, name, start, end }: { rows: Check[]; name: string; start: number; end: number }) {
  if (!rows.length) return null;
  const points = rows.map(row => ({ at: Date.parse(row.checkedAt), value: row.latencyMs }));
  const first = points[0].at, last = points[points.length - 1].at;
  return <div className="status-latency" aria-label="Latency over the selected period">
    <div style={{ left: `${100 * (first - start) / (end - start)}%`, width: `${100 * (last - first) / (end - start)}%` }}>
      <SeriesSparkline points={points} label={`${name} latency in milliseconds`} />
    </div>
  </div>;
});

// What a service that reports on itself says beyond answering: since when one of its own checks has failed, and what works right now.
// Asked again with every refresh of the history. A report that cannot be fetched, or is older than one refresh, is not shown as "now".
function Within({ service, since, request }: { service: Service; since?: string; request: object }) {
  const [{ rows }, setReport] = useState<Report>(NO_REPORT);
  useEffect(() => {
    const controller = new AbortController();
    setReport(report => Date.now() - report.at > REFRESH + 60_000 ? NO_REPORT : report);
    fetch(service.statusUrl!, { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]) })
      .then(answer => answer.json())
      .then(({ services }) => setReport({ at: Date.now(), rows: services.filter((row: { id: string }) => row.id !== 'api') }))
      .catch(() => { if (!controller.signal.aborted) setReport(NO_REPORT); });
    return () => controller.abort();
  }, [service, request]);
  if (!since && !rows.length) return null;
  return <dl className="status-within">
    {since && <div><dt>Its own checks</dt><dd>{since.slice(0, 10) === service.failing?.since.slice(0, 10) ? `One has been off since ${axisLabel.format(Date.parse(since))}: ${service.failing!.why}.` : `One has failed since ${axisLabel.format(Date.parse(since))}.`}</dd></div>}
    {rows.map(row => <div key={row.id}><dt>{row.label} now</dt><dd>{row.detail}</dd></div>)}
  </dl>;
}

function ServiceStrip({ service, rows, start, end, request }: { service: Service; rows: Check[]; start: number; end: number; request: object }) {
  const latest = rows.at(-1);
  const times = useMemo(() => rows.map(row => Date.parse(row.checkedAt)), [rows]);
  const up = useMemo(() => rows.filter(answered).length, [rows]);
  const passed = useMemo(() => rows.filter(row => row.ok).length, [rows]);
  // When the current failure began. A failure older than the period is known only if the service's row in the data names it.
  const since = useMemo(() => {
    const lastOk = rows.findLastIndex(row => row.ok);
    return lastOk < 0 ? service.failing?.since : rows[lastOk + 1]?.checkedAt;
  }, [rows, service]);
  const peak = useMemo(() => rows.reduce((ms, row) => Math.max(ms, row.latencyMs), 0), [rows]);
  const [selectedTime, select] = useState<number | null>(null);
  const active = selectedTime === null ? rows.length - 1 : Math.min(lowerBound(times, selectedTime), rows.length - 1);
  const check = rows[active];
  const scroller = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ left: 0, width: 640 });
  const [expanded, setExpanded] = useState(false);
  // The whole period fits the card. Expanded, each check gets its own tick and the strip scrolls.
  const width = useMemo(() => {
    if (!expanded) return 0;
    const gaps = times.slice(1).map((t, i) => t - times[i]).filter(gap => gap > 0).sort((a, b) => a - b);
    return (end - start) / Math.max(1_000, gaps[Math.floor(gaps.length / 2)] ?? DAY) * 8;
  }, [times, start, end, expanded]);
  const plot = Math.max(width, view.width) - 12;
  const x = (time: number) => 6 + (time - start) / (end - start) * plot;
  const timeAt = (px: number) => start + (px - 6) / plot * (end - start);
  const leftIndex = lowerBound(times, timeAt(view.left - 12));
  const rightIndex = lowerBound(times, timeAt(view.left + view.width + 12));
  // Where checks stand closer than a tick is wide, one tick stands for all of them: the slowest one's height, the worst one's colour.
  const ticks = useMemo(() => {
    const drawn: { at: number; from: number; to: number; slowest: number; state: 'ok' | 'partial' | 'failed' }[] = [];
    for (let index = leftIndex; index < rightIndex; index++) {
      const row = rows[index], state = !answered(row) ? 'failed' : row.ok ? 'ok' : 'partial';
      const at = Math.floor(x(times[index]) / TICK) * TICK + TICK / 2, last = drawn.at(-1);
      if (last?.at !== at) drawn.push({ at, from: index, to: index, slowest: row.latencyMs, state });
      else Object.assign(last, { to: index, slowest: Math.max(last.slowest, row.latencyMs), state: STATES[Math.max(STATES.indexOf(last.state), STATES.indexOf(state))] });
    }
    return drawn;
  }, [rows, times, leftIndex, rightIndex, plot, start, end]);
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    // A feed refresh can move both edges. Keep a selected timestamp in view.
    const selected = selectedTime === null ? null : x(selectedTime);
    if (selected === null) node.scrollLeft = node.scrollWidth;
    else if (selected < node.scrollLeft || selected > node.scrollLeft + node.clientWidth) {
      node.scrollLeft = selected - node.clientWidth / 2;
    }
    const measure = () => setView({ left: node.scrollLeft, width: node.clientWidth });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [width, end]);
  function inspectAt(clientX: number) {
    const node = scroller.current;
    if (!node || !times.length) return;
    const time = timeAt(clientX - node.getBoundingClientRect().left + node.scrollLeft);
    const right = lowerBound(times, time);
    const index = right === times.length || (right > 0 && time - times[right - 1] < times[right] - time) ? right - 1 : right;
    select(times[index]);
  }
  function navigate(index: number) {
    const node = scroller.current;
    if (!node || !times.length) return;
    const next = Math.max(0, Math.min(index, times.length - 1));
    select(times[next]);
    const position = x(times[next]);
    if (position < node.scrollLeft + 6 || position > node.scrollLeft + node.clientWidth - 6) {
      node.scrollLeft = position - node.clientWidth / 2;
    }
  }
  const detail = check && `${stamp(check.checkedAt)} · ${check.ok ? 'Passed' : answered(check) ? 'Answered' : 'Failed'} · ${check.httpStatus === null ? 'No HTTP response' : 'HTTP ' + check.httpStatus} · ${number.format(check.latencyMs)} ms`;
  const reason = check?.reason ?? (check && !check.ok && service.jsonStatusField && check.httpStatus !== null && check.httpStatus >= 200 && check.httpStatus < 300 ? `${service.jsonStatusField} did not equal ${service.jsonStatusValue}` : '');
  const tickStep = [DAY / 288, DAY / 96, DAY / 24, DAY / 4, DAY / 2, DAY, 2 * DAY, 3 * DAY, 7 * DAY, 14 * DAY, 30 * DAY]
    .find(step => step / (end - start) * plot >= (step < DAY ? 100 : 72)) ?? 30 * DAY;
  const axis = [];
  for (let t = Math.ceil(timeAt(view.left) / tickStep) * tickStep; t <= Math.min(end, timeAt(view.left + view.width)); t += tickStep) {
    // A label that would run past the end of the period is left out: turned leftward it covers the one before it.
    if (plot - x(t) >= (tickStep < DAY ? 100 : 56)) axis.push(<span key={t} style={{ left: x(t) }}>{axisLabel.format(t)}{tickStep < DAY && ' ' + new Date(t).toISOString().slice(11, 16)}</span>);
  }
  return <article className="status-card" aria-labelledby={service.id}>
    <div className="status-card-head">
      <div>
        <h3 id={service.id}><a className="hover:text-brand-cool" href={service.href}>{service.name}</a></h3>
        <a className="status-domain" href={service.href} title={service.description}>{service.domain}</a>
      </div>
      <StatusPill tone={!latest ? 'neutral' : latest.ok ? 'success' : answered(latest) ? 'warning' : 'danger'}>{!latest ? 'Not checked' : latest.ok ? 'Operational' : answered(latest) ? 'Answering' : 'Not answering'}</StatusPill>
    </div>
    <div className="status-metrics">
      <div><strong>{percent(up, rows.length)}</strong><span>Answered · {number.format(rows.length)} checks</span></div>
      {service.jsonStatusField && <div><strong>{percent(passed, rows.length)}</strong><span>All its own checks passed</span></div>}
      <div><strong>{latest ? number.format(latest.latencyMs) : '—'} <small>ms</small></strong><span>Latest latency</span></div>
      <LatencyLine rows={rows} name={service.name} start={start} end={end} />
    </div>
    {service.statusUrl && <Within service={service} request={request} since={latest && !latest.ok && answered(latest) ? since : undefined} />}
    {rows.length > 0 && <div ref={scroller} className="status-scroll" role="slider" tabIndex={0}
      aria-label={`${service.name} checks, use arrow keys to inspect`} aria-valuemin={1} aria-valuemax={rows.length} aria-valuenow={active + 1} aria-valuetext={detail}
      onScroll={event => setView({ left: event.currentTarget.scrollLeft, width: event.currentTarget.clientWidth })}
      onPointerMove={event => { if (event.pointerType === 'mouse') inspectAt(event.clientX); }}
      onClick={event => inspectAt(event.clientX)} onKeyDown={event => {
        const keys: Record<string, number> = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: rows.length - 1 };
        if (event.key in keys) { event.preventDefault(); navigate(keys[event.key]); }
      }}>
      <div className="status-track" style={{ minWidth: width || undefined }}>
        {ticks.map(tick => <i key={tick.at} data-state={tick.state} className={active >= tick.from && active <= tick.to ? 'selected-check' : undefined}
          style={{ left: tick.at, height: 8 + 24 * tick.slowest / Math.max(1, peak) }} />)}
        <div className="status-axis" aria-hidden="true">{axis}</div>
      </div>
    </div>}
    <div className="status-inspector"><p className="status-detail">{detail ?? 'No checks recorded in this period.'}{reason && <span> · {reason}</span>}</p>
      {rows.length > 1 && <Button type="button" variant="link" size="sm" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? 'Fit period' : 'Show each check'}</Button>}
    </div>
  </article>;
}

export default function StatusHistory({ initial }: { initial: History }) {
  const [history, setHistory] = useState(initial);
  const [days, setDays] = useState<Days>(7);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [request, setRequest] = useState({ days: 7 as Days, refresh: 0 });
  const seen = useRef(new Map<Days, History>([[7, initial]]));

  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) setRequest(current => ({ ...current, refresh: current.refresh + 1 }));
    };
    const timer = window.setInterval(refresh, REFRESH);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    // Bound a stalled upstream read and keep the last complete window on screen.
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]);
    const next = request.days;
    async function update() {
      setBusy(true);
      setError('');
      let message = '';
      let result: History;
      try {
        const live = await loadStatusHistory(next, initial, signal);
        result = live;
        if (Date.now() - Date.parse(live.feedAt) > 15 * 60_000) {
          message = 'The latest scheduled check is more than 15 minutes old.';
        }
      } catch {
        if (controller.signal.aborted) return;
        const previous = seen.current.get(next);
        if (previous) {
          result = previous;
          message = 'The five-minute feed is unavailable. Showing the last loaded checks.';
        } else {
          try {
            result = await loadSnapshotHistory(next, AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]));
            message = 'The five-minute feed is unavailable. Showing the six-hour snapshot.';
          } catch {
            if (!controller.signal.aborted) {
              setError('Could not load this period. Select the period to retry.');
              setBusy(false);
            }
            return;
          }
        }
      }
      if (controller.signal.aborted) return;
      seen.current.set(next, result);
      setHistory(result);
      setDays(next);
      setError(message);
      setBusy(false);
    }
    void update();
    return () => controller.abort();
  }, [initial, request]);
  const end = Date.parse(history.generatedAt), start = end - days * DAY;
  const all = Object.values(history.samples).flat();
  const operational = services.filter(s => history.samples[s.id]?.at(-1)?.ok).length;
  const passed = all.filter(answered).length;
  const retired = Object.entries(history.samples).some(([id, rows]) => rows.length > 0 && !services.some(s => s.id === id));
  const gap = Math.max(0, ...Object.values(history.samples).map(rows => rows.reduce((most, row, i) => Math.max(most, i ? Date.parse(row.checkedAt) - Date.parse(rows[i - 1].checkedAt) : 0), 0))) / 3_600_000;
  return <>
    {all.length > 0 && <p className="mt-2 text-sm text-fg-muted">Last checked <time dateTime={history.generatedAt}>{stamp(history.generatedAt)}</time></p>}
    <div className="status-summary">
      <div><strong>{all.length ? operational : '—'}<small> / {services.length}</small></strong><span>Services fully operational</span></div>
      <div><strong>{percent(passed, all.length)}</strong><span>Checks answered · {days} days</span></div>
      <div><strong>{all.length ? number.format(all.length - passed) : '—'}</strong><span>No answer, of {number.format(all.length)}</span></div>
    </div>
    <div className="status-controls">
      <div role="group" aria-label="Check history period">
        {([7, 90] as const).map(n => <Button key={n} type="button" variant={days === n ? 'secondary' : 'ghost'}
          size="sm" aria-pressed={days === n} disabled={busy && request.days === n}
          onClick={() => setRequest(current => ({ days: n, refresh: current.refresh + 1 }))}>{n} days</Button>)}
      </div>
      <p>Taller ticks took longer. {gap >= 1 && `The longest time without a check was ${Math.round(gap)} ${Math.round(gap) === 1 ? 'hour' : 'hours'}.`}</p>
    </div>
    {busy && <p role="status">Loading check history…</p>}
    {error && <p role="alert">{error}</p>}
    {['Products', 'Other Tangle apps'].map(group => <section key={group} className="mt-8">
      <h2 className="mb-3 text-xl font-semibold">{group}</h2>
      <div className="status-cards">{services.filter(s => s.group === group).map(s =>
        <ServiceStrip key={s.id + days} service={s} rows={history.samples[s.id] ?? []} start={start} end={end} request={request} />)}</div>
    </section>)}
    {retired && <p className="mt-4 text-sm text-(--text-secondary)">The totals at the top also count checks of apps we have since retired.</p>}
  </>;
}
