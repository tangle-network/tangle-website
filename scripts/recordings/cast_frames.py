"""Render an asciinema v2 recording's screen at chosen times, as text. Needs `pip install pyte`.

    python3 scripts/recordings/cast_frames.py <path-or-url> [--every SECONDS | SECONDS ...]

With times, prints the screen at each. With --every, prints a one-line summary per step (how many rows have text and the
last one), which is how the home page's start and end times for each recording were chosen: the replay opens where the
agent's screen first has content and ends where the agent has printed its result.
"""
import json
import sys
import urllib.request

import pyte


def load(source):
    if source.startswith('http'):
        text = urllib.request.urlopen(source).read().decode('utf-8')
    else:
        text = open(source, encoding='utf-8').read()
    lines = [line for line in text.splitlines() if line.strip()]
    header = json.loads(lines[0])
    events = [json.loads(line) for line in lines[1:]]
    return header, [(t, data) for t, kind, data in events if kind == 'o']


class Screen(pyte.Screen):
    # pyte passes `private` to a few queries it does not answer; there is no terminal to reply to here.
    def report_device_status(self, *args, **kwargs):
        pass


def screen_at(header, events, until):
    screen = Screen(header.get('width', 120), header.get('height', 32))
    stream = pyte.Stream(screen)
    for t, data in events:
        if t > until:
            break
        try:
            stream.feed(data)
        except TypeError:
            pass  # a control sequence pyte does not implement; the rest of the event is dropped
    return [row.rstrip() for row in screen.display]


def main():
    source, rest = sys.argv[1], sys.argv[2:]
    header, events = load(source)
    end = events[-1][0]
    if rest and rest[0] == '--every':
        step = float(rest[1]) if len(rest) > 1 else 1.0
        t = 0.0
        while t <= end + step:
            rows = [row for row in screen_at(header, events, t) if row.strip()]
            print(f'{t:7.1f}s rows={len(rows):2d} last={rows[-1][:90]!r}' if rows else f'{t:7.1f}s empty')
            t += step
        return
    for t in map(float, rest):
        print(f'--- {source.rsplit("/", 1)[-1]} at {t}s')
        print('\n'.join(row for row in screen_at(header, events, t)).rstrip())


main()
