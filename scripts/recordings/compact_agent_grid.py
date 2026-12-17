"""Turn one recorded agent-grid run into the home page's data.

  python3 -I compact_agent_grid.py <run dir> <repo root>

<run dir> holds the recorder's manifest.json and one asciinema v2 cast per tile (record-agent-grid.md says how they
were made). This writes src/data/recordings/agent-grid.json and public/recordings/agent-grid/<tile>.cast.

Each cast is cut 3 s after its agent's last output (the manifest's agentDoneAtS): the recorder then waited 90 s of
unchanged screen before it detached, and nothing in that tail is the agent's work. Everything before the cut is the
recording as made. Tiles whose harness never started are left off the page and listed in the run's REPORT.md.
"""
import json
import pathlib
import sys

run, root = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
manifest = json.loads((run / 'manifest.json').read_text())
ORDER = ['claude-code-1', 'codex-1', 'claude-code-2', 'codex-2', 'kimi-code']
TAIL_S = 3.0
# Where the recorder's "last output" is not the agent's: claude-code-1 printed its summary and "Worked for 21s · done"
# at 25.11 s. Claude Code had drawn an "Install this LSP plugin?" prompt below the agent's work about 20 s in, and the
# prompt stayed until the recorder's Escape redrew the screen at 49.95 s. The tile ends when the agent finished, and the
# prompt stays in its last frame, as recorded.
DONE_AT_S = {'claude-code-1': 25.11}
SHORT_MODEL = {'claude-code': 'Sonnet 5.5', 'codex': 'GPT-6.3-Astra', 'kimi-code': 'kimi-for-coding'}

out_casts = root / 'public/recordings/agent-grid'
out_casts.mkdir(parents=True, exist_ok=True)
for old in out_casts.glob('*.cast'):
    old.unlink()

by_id = {h['id']: h for h in manifest['harnesses']}
tiles = []
for tile_id in ORDER:
    h = by_id[tile_id]
    assert h['status'] == 'completed' and h['outcome']['pass'] == h['outcome']['tests'], tile_id
    lines = (run / h['cast']).read_text().split('\n')
    header, events = lines[0], [json.loads(line) for line in lines[1:] if line.strip()]
    cut = DONE_AT_S.get(tile_id, h['agentDoneAtS']) + TAIL_S
    kept = [e for e in events if e[0] <= cut]
    (out_casts / f'{tile_id}.cast').write_text('\n'.join([header, *(json.dumps(e, ensure_ascii=False) for e in kept)]) + '\n')
    tiles.append({
        'id': tile_id, 'harness': h['harness'], 'name': h['name'], 'version': h['version'].replace(' (Claude Code)', ''),
        'model': SHORT_MODEL[h['harness']], 'credential': h['credential'], 'sandboxId': h['sandboxId'],
        'region': h['region'], 'startedAt': h['startedAt'], 'castStartOffsetMs': h['castStartOffsetMs'],
        'durationMs': round(cut * 1000), 'cast': f'{tile_id}.cast', 'status': h['status'], 'outcome': h['outcome'],
        'computeUsd': h['computeUsd'], 'modelUsd': h['modelUsd'],
    })

shown = {t['sandboxId'] for t in tiles}
data = {
    'recordedAt': manifest['recordedAt'],
    'task': manifest['task'],
    'harnesses': tiles,
    'totalUsd': round(sum(t['computeUsd'] + t['modelUsd'] for t in tiles), 6),
    'deleted': [{'sandboxId': d['sandboxId'], 'status': d['status']} for d in manifest['deleted'] if d['sandboxId'] in shown],
}
(root / 'src/data/recordings/agent-grid.json').write_text(json.dumps(data, indent=1, ensure_ascii=False) + '\n')
print(len(tiles), 'tiles;', sum((out_casts / t['cast']).stat().st_size for t in tiles), 'cast bytes')
