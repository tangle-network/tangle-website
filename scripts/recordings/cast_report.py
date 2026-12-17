"""Print every second's screen of each recording the home page replays, so a replay window can be chosen from evidence.

    python3 scripts/recordings/cast_report.py [cast ...]      # needs `pip install pyte`

With no arguments it reads every .cast under public/recordings/agent-grid and public/recordings/harnesses. For each, it
prints one block per second whose screen differs from the last one printed: the time, the first and last row with text,
and the rows themselves. Pipe it to a file and read it.
"""
import glob
import json
import sys

import pyte


class Screen(pyte.Screen):
    # pyte passes `private` to a few queries it does not answer; there is no terminal to reply to here.
    def report_device_status(self, *args, **kwargs):
        pass


def load(path):
    lines = [line for line in open(path, encoding='utf-8').read().splitlines() if line.strip()]
    header = json.loads(lines[0])
    events = [json.loads(line) for line in lines[1:]]
    return header, [(t, data) for t, kind, data in events if kind == 'o']


def report(path):
    header, events = load(path)
    screen = Screen(header.get('width', 120), header.get('height', 32))
    stream = pyte.Stream(screen)
    end = events[-1][0]
    print(f'##### {path} {header.get("width")}x{header.get("height")} {len(events)} events, last output at {end:.1f}s')
    previous = None
    index = 0
    t = 0.0
    while t <= end + 1:
        while index < len(events) and events[index][0] <= t:
            try:
                stream.feed(events[index][1])
            except TypeError:
                pass
            index += 1
        rows = [row.rstrip() for row in screen.display]
        if rows != previous:
            filled = [i for i, row in enumerate(rows) if row.strip()]
            span = f'rows {filled[0]}-{filled[-1]} ({len(filled)} with text)' if filled else 'empty'
            print(f'=== {path.rsplit("/", 1)[-1]} {t:.1f}s {span}')
            for i in filled:
                print(f'{i:2d}| {rows[i][:118]}')
            previous = rows
        t += 1.0


for source in sys.argv[1:] or sorted(glob.glob('public/recordings/agent-grid/*.cast') + glob.glob('public/recordings/harnesses/*.cast')):
    report(source)
