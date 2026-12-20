"""Cut the homepage time-lapse of the long run from its full recording: Claude Code's own screen, pass by pass.

The source is run.cast (5 h 33 min, 120x32): Claude Code given one prompt in a tmux pane, with a driver that ran the
test262 sample between passes, stopped the sandbox and resumed it. The time-lapse keeps, in order:
  1. 2.5 s of the opening: the prompt and Claude Code's first action, at real speed;
  2. for each of the 20 passes, the busiest 16 s of Claude Code's screen in the middle of that pass, played 8x (2 s);
  3. the last pass's last frame, held 4 s.
The driver's own lines between passes (its score lines and the stop and resume after pass 6) are left out: the page
draws the score as a curve from the run's records and marks the stop on it.
Each window starts from a full redraw of the screen at that moment (slim_cast's terminal model), so nothing inside a
window is edited; the cuts between windows are the only change. The score is not printed in the terminal: the page draws
it as a curve from the run's records. It writes the cut cast, and a JSON map from clip time to run time, in which each
pass's 2 s sweeps the whole pass, so the curve under the terminal advances at a steady rate per pass.

usage: python3 -I cut_long_run.py <out dir>/run.cast <summary.json> <series.csv> <cast out> <json out> <bill-ledger-summary.json>
"""
import csv, datetime, json, os, re, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slim_cast import Term, diff  # noqa: E402

src, summary_path, series_path, cast_out, json_out, ledger_path = sys.argv[1:7]
f = open(src, encoding='utf-8')
header = json.loads(f.readline())
events = []
for line in f:
    if line.strip():
        t, k, d = json.loads(line)
        if k == 'o':
            events.append((t, d))
summary = json.load(open(summary_path))
series = list(csv.DictReader(open(series_path)))
strip = lambda d: re.sub(r'\x1b\[[0-9;?]*[a-zA-Z]', '', d)
at = lambda iso: datetime.datetime.fromisoformat(iso.replace('Z', '+00:00')).timestamp() - header['timestamp']

done_at = [t for t, d in events if re.search(r'pass \d+ done:', strip(d))]
assert len(done_at) == len(series)
first = next(t for t, d in events if t > 5 and "I'llstartbyfollowing" in strip(d).replace(' ', ''))

EXCERPT, SPEED = 16.0, 8.0


def busiest(a, b):
    """The start of the EXCERPT-second stretch of [a, b] in which Claude Code printed the most."""
    inside = [(t, len(d)) for t, d in events if a <= t <= b]
    best, best_at, j, total = -1, a, 0, 0
    for i, (t, n) in enumerate(inside):
        total += n
        while inside[j][0] < t - EXCERPT:
            total -= inside[j][1]
            j += 1
        if total > best and t - EXCERPT >= a:
            best, best_at = total, t - EXCERPT
    return best_at


# (real from, real to, speed, run from, run to): the window of the recording shown, and the stretch of the run it stands for.
windows = [(first - 0.6, first + 1.9, 1.0, 0.0, first + 1.9)]
prev = first + 1.9
for i, row in enumerate(series):
    start, end = at(row['start']), at(row['end'])
    a = busiest(start + 0.1 * (end - start), start + 0.9 * (end - start))
    windows.append((a, a + EXCERPT, SPEED, prev, done_at[i]))
    prev = done_at[i]
# The clip ends on Claude Code's last screen, held while the curve shows the final score.
HOLD = 4.0
FPS = 10.0

# One pass over the recording through the terminal model: each window starts with a full redraw of the screen as it was,
# then the frames that change, sampled every 1/FPS of clip time.
term, i, out, segments, clip = Term(header['width'], header['height']), 0, [], [], 0.0
for a, b, speed, run_a, run_b in windows:
    while i < len(events) and events[i][0] <= a:
        term.feed(events[i][1]); i += 1
    last, t, start = None, a, clip
    while t <= b:
        while i < len(events) and events[i][0] <= t:
            term.feed(events[i][1]); i += 1
        snap = term.snapshot()
        if snap != last:
            out.append([round(start + (t - a) / speed, 3), 'o', diff(last, snap, header['height'])])
            last = snap
        t += speed / FPS
    clip = start + (b - a) / speed
    segments.append({'clipFromMs': round(start * 1000), 'clipToMs': round(clip * 1000), 'runFromMs': round(run_a * 1000), 'runToMs': round(run_b * 1000)})
segments.append({'clipFromMs': round(clip * 1000), 'clipToMs': round((clip + HOLD) * 1000), 'runFromMs': segments[-1]['runToMs'], 'runToMs': segments[-1]['runToMs']})
clip += HOLD

with open(cast_out, 'w', encoding='utf-8') as w:
    w.write(json.dumps({'version': 2, 'width': header['width'], 'height': header['height']}) + '\n')
    for e in out:
        w.write(json.dumps(e, ensure_ascii=False) + '\n')

# The score: the test262 count after each pass, at the moment the driver printed it, on the recording's own clock.
points = [[0, summary['passedAtStart']]] + [[round(t * 1000), int(r['after'])] for t, r in zip(done_at, series)]
stop = summary['stopResume']
facts = {
    'sandboxId': summary['sandbox'],
    'prompt': 'Build me a JavaScript engine from scratch. /be-ambitious, make no mistakes.',
    'durationMs': round(summary['durationMin'] * 60_000),
    'passes': summary['passes'],
    'tests': summary['finalScore'],
    'resumeMs': next(e['resumeMs'] for e in stop if e['event'] == 'resumed'),
    'stoppedForMs': next(e['stoppedForMs'] for e in stop if e['event'] == 'resumed'),
    # What the account was charged for the sandbox, from the Platform ledger: the run and the minutes until its delete.
    'computeUsd': json.load(open(ledger_path))['runUsd'],
    'commits': summary['commits'],
}
json.dump({'clipMs': round(clip * 1000), 'segments': segments, 'score': points, 'facts': facts}, open(json_out, 'w'), indent=1)
print('clip', round(clip, 1), 's;', len(out), 'frames;', sum(len(e[2]) for e in out), 'bytes; windows', len(windows))
