"""Compact a recorded fleet run (record-fleet-sites.mjs output) into the data the homepage plays.

  python3 -I scripts/recordings/compact_fleet_run.py <recording dir> <repo root>

Reads raw.jsonl, summary.json and <agent>.html from the recording dir. Writes
src/data/recordings/festival-sites.json and public/recordings/festival-sites/ (the three sites, and the
screenshots each agent took to check its own page, as small JPEGs). Every event keeps the time it was
observed; text keeps the lengths seen at each poll so the replay streams it as it streamed.
Credential-shaped fields were already dropped by the recorder; this drops account and key identifiers too.
"""
import base64, hashlib, io, json, os, re, sys
from PIL import Image

src, repo = sys.argv[1], sys.argv[2]
pub = os.path.join(repo, 'public/recordings/festival-sites')
os.makedirs(os.path.join(pub, 'checks'), exist_ok=True)
rows = [json.loads(line) for line in open(os.path.join(src, 'raw.jsonl'))]
summary = json.load(open(os.path.join(src, 'summary.json')))
start = next(r for r in rows if r['kind'] == 'start')
t0 = summary['startedAt']
from datetime import datetime
epoch0 = datetime.fromisoformat(t0.replace('Z', '+00:00')).timestamp() * 1000 - start['atMs']

DIRECTIONS = {a['agentId']: a for a in start['agents']}
LABELS = {'dusk': 'Twilight', 'press': 'Print', 'pulse': 'Frequency'}
STYLES = {'dusk': 'landscape illustration at dusk', 'press': 'Swiss International Style poster', 'pulse': 'electronic music flyer'}


def clip(text, n):
    text = text if isinstance(text, str) else json.dumps(text)
    return text if len(text) <= n else text[:n] + f'… ({len(text) - n} more characters)'


def command_text(cmd):
    lines = cmd.split('\n')
    m = re.search(r"<<\s*'?(\w+)'?", lines[0])
    if m and len(lines) > 6:  # a heredoc that writes a whole file: show the command, not the file
        end = next((i for i in range(len(lines) - 1, 0, -1) if lines[i].strip() == m.group(1)), None)
        body = (end or len(lines)) - 1
        rest = '\n'.join(lines[end + 1:]) if end else ''
        return lines[0] + f'\n  … {body} lines …\n' + m.group(1) + ('\n' + clip(rest, 900) if rest.strip() else '')
    return clip(cmd, 1400)


agents_out = []
finish = {r['event']['result']['agentId']: (r['atMs'], r['event']['result']) for r in rows
          if r['kind'] == 'fleet-event' and r['type'] == 'agent.finished'}
started = {r['event']['agentId']: r['atMs'] for r in rows if r['kind'] == 'fleet-event' and r['type'] == 'agent.started'}
created = next(r for r in rows if r['kind'] == 'created')
fleet_done = next(r for r in rows if r['kind'] == 'fleet-event' and r['type'] == 'fleet.finished')

for agent in created['agents']:
    aid = agent['agentId']
    snaps = {}
    for r in rows:
        if r['kind'] == 'part' and r['agentId'] == aid:
            snaps.setdefault((r['message'], r['index']), []).append(r)
    events = []
    shot = 0
    for key in sorted(snaps, key=lambda k: (snaps[k][0]['atMs'], k)):
        seq = snaps[key]
        last = seq[-1]['part']
        kind = last.get('type')
        first_seen = seq[0]['atMs']
        if kind in ('text', 'reasoning'):
            role = seq[-1]['role']
            text = last.get('text', '')
            stream, prev = [], -1
            for r in seq:
                n = len(r['part'].get('text', ''))
                if n != prev:
                    stream.append([r['atMs'], n])
                    prev = n
            events.append({'t': first_seen, 'kind': 'task' if role == 'user' else ('think' if kind == 'reasoning' else 'say'),
                           'text': text, 'stream': stream})
        elif kind == 'tool':
            tool = last.get('tool')
            state, times, statuses = {}, {}, []
            for r in seq:  # a later snapshot can drop fields an earlier one had (times, output)
                st = r['part'].get('state') or {}
                for k, v in st.items():
                    if v is not None:
                        state[k] = v
                tm = st.get('time') or {}
                for k in ('start', 'end'):
                    if tm.get(k):
                        times[k] = tm[k]
                statuses.append([r['atMs'], st.get('status')])
            inp = state.get('input') or {}
            ev = {'t': round(times['start'] - epoch0) if 'start' in times else first_seen,
                  'end': round(times['end'] - epoch0) if 'end' in times else None,
                  'kind': 'tool', 'tool': tool, 'status': state.get('status')}
            if 'command' in inp:
                ev['command'] = command_text(inp['command'])
            if 'file_path' in inp:
                ev['path'] = inp['file_path']
            if 'content' in inp:
                ev['bytes'] = len(inp['content'].encode())
            out = state.get('output')
            if isinstance(out, list) and out and isinstance(out[0], dict) and out[0].get('type') == 'image':
                raw = base64.b64decode(out[0]['source']['data'])
                img = Image.open(io.BytesIO(raw)).convert('RGB')
                shot += 1
                w = 320
                h = round(img.height * w / img.width)
                thumb = img.resize((w, h), Image.LANCZOS).crop((0, 0, w, min(h, 400)))
                name = f'checks/{aid}-{shot}.jpg'
                thumb.save(os.path.join(pub, name), quality=72, optimize=True)
                ev['image'] = {'src': '/recordings/festival-sites/' + name, 'width': img.width, 'height': img.height,
                               'shown': [thumb.width, thumb.height]}
            elif out is not None:
                ev['output'] = clip(out, 1200)
            events.append(ev)
        elif kind == 'file':
            events.append({'t': first_seen, 'kind': 'file', 'name': last.get('filename'), 'url': last.get('url')})
    events.sort(key=lambda e: e['t'])
    at, res = finish[aid]
    # The last poll can land just after the turn returned; nothing is shown after its agent finished.
    for e in events:
        e['t'] = min(e['t'], at)
        if e.get('end'):
            e['end'] = min(e['end'], at)
        for point in e.get('stream', []):
            point[0] = min(point[0], at)
    html = open(os.path.join(src, aid + '.html'), 'rb').read()
    with open(os.path.join(pub, aid + '.html'), 'wb') as fh:
        fh.write(html)
    result = res.get('result') or {}
    agents_out.append({
        'agentId': aid, 'label': LABELS[aid], 'direction': STYLES[aid], 'task': DIRECTIONS[aid]['task'],
        'sandboxId': agent['sandboxId'], 'machineId': agent['machineId'],
        'harness': 'claude-code', 'model': summary['model'],
        'startedAtMs': started[aid], 'finishedAtMs': at, 'durationMs': res['durationMs'], 'status': res['status'],
        'machineCostUsd': summary['charges'][aid], 'modelCostUsd': result.get('costUsd'),
        'usage': result.get('usage'), 'reply': result.get('response'),
        'site': {'path': '/home/agent/site/index.html', 'bytes': len(html), 'sha256': hashlib.sha256(html).hexdigest(),
                 'href': f'/recordings/festival-sites/{aid}.html'},
        'events': events,
    })

deleted = [{'sandboxId': r['sandboxId'], 'status': r.get('status')} for r in rows if r['kind'] == 'confirm']
spend = summary['spend']
record = {
    'recordedWith': 'scripts/recordings/record-fleet-sites.mjs, compacted by scripts/recordings/compact_fleet_run.py',
    'run': {
        'fleetId': summary['ids']['fleetId'], 'startedAt': summary['startedAt'], 'endedAt': summary['endedAt'],
        'createdAtMs': created['atMs'], 'finishedAtMs': fleet_done['atMs'], 'runDurationMs': fleet_done['event']['durationMs'],
        'sdk': '@tangle-network/sandbox ' + summary['sdk'], 'baseUrl': 'https://sandbox.tangle.tools', 'placement': 'dedicated',
        'harness': 'claude-code', 'model': summary['model'],
        'credential': 'A Claude subscription seat, stored as a sandbox secret and passed by name with cliAuth; no per-token model billing',
        'budgetUsd': spend['capUsd'], 'spentUsd': spend['spentUsd'], 'charges': summary['charges'],
        'deleted': deleted,
    },
    'brief': re.search(r'Brief: (.*)$', start['agents'][0]['task']).group(1),
    'agents': agents_out,
}
os.makedirs(os.path.join(repo, 'src/data/recordings'), exist_ok=True)
with open(os.path.join(repo, 'src/data/recordings/festival-sites.json'), 'w') as fh:
    json.dump(record, fh, indent=1, ensure_ascii=False)
    fh.write('\n')
print(json.dumps({a['agentId']: [len(a['events']), a['status'], a['durationMs'], a['machineCostUsd']] for a in agents_out}))
