"""Cut the homepage highlight of the long run from its full recording, never changing what the terminal printed.

The source is run.cast (5 h 33 min, 120x32): Claude Code given one prompt, a driver that ran the test262 sample between
passes, stopped the sandbox and resumed it. The highlight keeps, in order and unedited:
  1. the first 150 s (title, the prompt, Claude Code starting), played 5x;
  2. every "pass N done: a -> b" line with the header after it, each held 1.1 s, so the score climbs pass by pass;
  3. the stop and the resume after pass 6, played at real speed;
  4. the last line.
Between part 1 and part 2 the screen is cleared (an inserted clear, no text). Every other byte is the recording's own.
It writes the cut cast, and a JSON map from clip time to run time so the page can show the run's real clock and score.

usage: python3 -I cut_long_run.py <out dir>/run.cast <summary.json> <series.csv> <cast out> <json out> <bill-ledger-summary.json>
"""
import csv, json, re, sys

src, summary_path, series_path, cast_out, json_out, ledger_path = sys.argv[1:7]
f = open(src)
header = json.loads(f.readline())
events = [json.loads(line) for line in f]
summary = json.load(open(summary_path))
series = list(csv.DictReader(open(series_path)))
strip = lambda d: re.sub(r'\x1b\[[0-9;?]*[a-zA-Z]', '', d)

done_at = [t for t, k, d in events if re.search(r'pass \d+ done:', strip(d))]
stop_line = next(t for t, k, d in events if 'stopping the sandbox between passes' in strip(d))
same_files = next(t for t, k, d in events if 'same files: HEAD' in strip(d))
resume_call = next(t for t, k, d in events if strip(d).strip() == 'sandbox resume')
final = next(t for t, k, d in events if 'loop finished' in strip(d))

# (real from s, real to s, speed, hold after s)
windows = [(0.0, 150.0, 5.0, 0.6)]
for t in done_at:
    windows.append((t - 0.001, t + 0.05, 1.0, 1.1))
    if t < stop_line < t + 60:  # pass 6: the stop, the stopped sandbox, then the resume five minutes later
        windows.append((stop_line - 0.001, stop_line + 4.2, 1.0, 0.8))
        windows.append((resume_call - 0.001, resume_call + 2.6, 1.0, 0.6))
        windows.append((same_files - 0.001, same_files + 0.05, 1.0, 1.4))
windows.append((final - 0.001, final + 0.05, 1.0, 4.0))
windows.sort()

out, segments, clip = [], [], 0.0
CLEAR = '\x1b[0m\x1b[?1049l\x1b[2J\x1b[3J\x1b[H'
for i, (a, b, speed, hold) in enumerate(windows):
    if i == 1:
        out.append([round(clip, 3), 'o', CLEAR])
    start = clip
    for t, k, d in events:
        if a <= t < b and k == 'o':
            out.append([round(start + (t - a) / speed, 3), 'o', d])
    clip = start + (b - a) / speed
    segments.append({'clipFromMs': round(start * 1000), 'clipToMs': round(clip * 1000), 'runFromMs': round(a * 1000), 'runToMs': round(b * 1000)})
    clip += hold
    segments.append({'clipFromMs': round((clip - hold) * 1000), 'clipToMs': round(clip * 1000), 'runFromMs': round(b * 1000), 'runToMs': round(b * 1000)})

with open(cast_out, 'w') as w:
    w.write(json.dumps({'version': 2, 'width': header['width'], 'height': header['height']}) + '\n')
    for e in out:
        w.write(json.dumps(e, ensure_ascii=False) + '\n')

# The score: the test262 count after each pass, at the minute the pass ended. Before pass 1 nothing passed.
# On the recording's own clock, so the terminal's "pass N done" line and the score move together.
assert len(done_at) == len(series)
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
print('clip', round(clip, 1), 's;', len(out), 'events;', sum(len(e[2]) for e in out), 'bytes; windows', len(windows))
