"""Turn one recorded agent job into the files /watch/<job>/ serves (public/recordings/watch/<job>/).

    python3 -I scripts/recordings/watch-job.py <run dir> <checkout of the repository at the recorded commit> <job>

<run dir> holds record.json (the run), attempt-*/ and check-before/ as described in record-watched-job.md. The checkout is
only read: each timed `git diff` in the record is applied to a copy of the files it names, so the page can show every
changed file as it was at any moment. The terminal keeps one screen for each second of the run and the recorder's
markers. Nothing is sped up here; the page does that and says so.
"""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slim_cast import Term, diff

run_dir, checkout, job = sys.argv[1:4]
out = os.path.join('public/recordings/watch', job)
os.makedirs(out, exist_ok=True)
record = json.load(open(os.path.join(run_dir, 'record.json'), encoding='utf-8'))
accepted = f"attempt-{record['attempt']}"

# Every changed file, whole, at each recorded state, and as it was before the run.
record['base'] = {}
for state in record['files']:
    state['contents'] = {}
    paths = re.findall(r'^diff --git a/(\S+) b/', state['patch'], re.M)
    if not paths:
        continue
    with tempfile.TemporaryDirectory() as tmp:
        for path in paths:
            if os.path.exists(os.path.join(checkout, path)):
                os.makedirs(os.path.dirname(os.path.join(tmp, path)), exist_ok=True)
                shutil.copy(os.path.join(checkout, path), os.path.join(tmp, path))
                record['base'][path] = open(os.path.join(checkout, path), encoding='utf-8').read()
        subprocess.run(['git', 'init', '-q'], cwd=tmp, check=True)
        subprocess.run(['git', 'apply', '--whitespace=nowarn'], cwd=tmp, input=state['patch'].encode(), check=True)
        for path in paths:
            state['contents'][path] = open(os.path.join(tmp, path), encoding='utf-8').read()

# The logs and the rejected run, under the names they are served by.
copies = {
    f'{accepted}/check/verify.log': 'check.log', 'check-before/before-tests.log': 'tests-before.log',
    f'{accepted}/check/after-tests.log': 'tests-after.log',
}
for source, name in copies.items():
    shutil.copy(os.path.join(run_dir, source), os.path.join(out, name))
record['terminal'] = 'terminal.cast'
record['checks']['log'] = 'check.log'
record['checks']['before']['log'] = 'tests-before.log'
record['checks']['after']['log'] = 'tests-after.log'
for attempt in record['attempts']:
    kept = attempt['run'] == record['attempt']
    name = 'run.json' if kept else f"rejected-run-{attempt['run']}.json"
    if not kept:
        rejected = json.load(open(os.path.join(run_dir, attempt['record']), encoding='utf-8'))
        for key in ('terminal', 'attempts'):
            rejected.pop(key, None)
        json.dump(rejected, open(os.path.join(out, name), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    attempt['record'] = name
json.dump(record, open(os.path.join(out, 'run.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
open(os.path.join(out, 'fix.patch'), 'w', encoding='utf-8').write(record['patch'])

# The terminal: the screen at each second it changed, and the markers at their own times.
lines = open(os.path.join(run_dir, accepted, 'terminal.cast'), encoding='utf-8').read().splitlines()
header, events = json.loads(lines[0]), [json.loads(line) for line in lines[1:] if line.strip()]
term, last, frames = Term(header["width"], header["height"]), None, []
for index, (at, kind, data) in enumerate(events):
    if kind != 'o':
        frames.append([at, kind, data])
        continue
    term.feed(data)
    following = next((e[0] for e in events[index + 1:] if e[1] == 'o'), None)
    if following is not None and int(following) == int(at):
        continue
    screen = term.snapshot()
    if screen != last:
        frames.append([at, 'o', diff(last, screen, header['height'])])
        last = screen
with open(os.path.join(out, 'terminal.cast'), 'w', encoding='utf-8') as file:
    file.write(json.dumps({'version': 2, 'width': header['width'], 'height': header['height'], 'env': {'TERM': 'xterm-256color'}}) + '\n')
    for frame in frames:
        file.write(json.dumps(frame, ensure_ascii=False) + '\n')
print(json.dumps({'frames': len(frames), **{name: os.path.getsize(os.path.join(out, name)) for name in sorted(os.listdir(out))}}, indent=1))
