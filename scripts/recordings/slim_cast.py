"""Rewrite a redraw-heavy asciinema v2 cast as screen diffs, keeping colours.

    python3 -I slim_cast.py <in.cast> <out.cast> [--fps 10] [--from S] [--to S]

The input is replayed through a small colour-aware terminal model. Every 1/fps seconds the screen is compared with the
last emitted one; a frame that changes nothing is dropped, a scroll is sent as one scroll command, and only changed rows
are redrawn. With --from/--to the output is that window, starting from a full redraw of the screen at --from, with
times shifted to start at 0. Built because Pi repaints its whole TUI on every spinner tick (45-52 MB casts).
"""
import json
import re
import sys
import unicodedata

DEC = {'j': '┘', 'k': '┐', 'l': '┌', 'm': '└', 'n': '┼', 'q': '─', 't': '├', 'u': '┤', 'v': '┴', 'w': '┬', 'x': '│'}
TOKEN = re.compile(r'\x1b\[([?>=]?)([0-9;:]*)([ -/]*)([@-~])|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|\x1b([()])(.)|\x1b(.)|([\x00-\x1f\x7f])|([^\x00-\x1f\x7f\x1b]+)', re.S)
BLANK = (' ', ())


def width(ch):
    if unicodedata.combining(ch):
        return 0
    return 2 if unicodedata.east_asian_width(ch) in 'WF' else 1


class Term:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.main, self.alt = self.blank(), self.blank()
        self.g = self.main
        self.x = self.y = 0
        self.top, self.bot = 0, h - 1
        self.dec = False
        self.saved = (0, 0)
        self.sgr = {}

    def blank(self):
        return [[BLANK] * self.w for _ in range(self.h)]

    def attr(self):
        return tuple(sorted(self.sgr.items()))

    def set_sgr(self, params):
        ps = params.replace(':', ';').split(';') if params else ['0']
        i = 0
        while i < len(ps):
            p = int(ps[i]) if ps[i].isdigit() else 0
            if p == 0:
                self.sgr = {}
            elif p in (38, 48, 58):
                key = {38: 'fg', 48: 'bg', 58: 'ul'}[p]
                if i + 1 < len(ps) and ps[i + 1] == '5':
                    self.sgr[key] = f'{p};5;{ps[i + 2] if i + 2 < len(ps) else 0}'
                    i += 2
                elif i + 1 < len(ps) and ps[i + 1] == '2':
                    self.sgr[key] = f'{p};2;' + ';'.join(ps[i + 2:i + 5])
                    i += 4
            elif 30 <= p <= 37 or 90 <= p <= 97:
                self.sgr['fg'] = str(p)
            elif p == 39:
                self.sgr.pop('fg', None)
            elif 40 <= p <= 47 or 100 <= p <= 107:
                self.sgr['bg'] = str(p)
            elif p == 49:
                self.sgr.pop('bg', None)
            elif p in (1, 2, 3, 4, 5, 7, 8, 9):
                self.sgr[f'a{p}'] = str(p)
            elif p == 22:
                self.sgr.pop('a1', None); self.sgr.pop('a2', None)
            elif p in (23, 24, 25, 27, 28, 29):
                self.sgr.pop(f'a{p - 20}', None)
            i += 1

    def scroll_up(self, n=1):
        for _ in range(n):
            del self.g[self.top]
            self.g.insert(self.bot, [BLANK] * self.w)

    def scroll_down(self, n=1):
        for _ in range(n):
            del self.g[self.bot]
            self.g.insert(self.top, [BLANK] * self.w)

    def lf(self):
        if self.y == self.bot:
            self.scroll_up()
        elif self.y < self.h - 1:
            self.y += 1

    def put(self, text):
        a = self.attr()
        for ch in text:
            if self.dec and ch in DEC:
                ch = DEC[ch]
            cw = width(ch)
            if cw == 0:
                continue
            if self.x + cw > self.w:
                self.x = 0
                self.lf()
            row = self.g[self.y]
            row[self.x] = (ch, a)
            if cw == 2 and self.x + 1 < self.w:
                row[self.x + 1] = ('', a)
            self.x += cw

    def erase(self, row, rng):
        r = self.g[row]
        bg = tuple(kv for kv in self.attr() if kv[0] == 'bg')
        for i in rng:
            r[i] = (' ', bg)

    def csi(self, priv, params, final):
        ps = [int(p) if p.isdigit() else 0 for p in params.replace(':', ';').split(';')] if params else []
        a = ps[0] if ps else 0
        n = a or 1
        if priv == '?':
            if final in 'hl' and any(p in (1049, 1047, 47) for p in ps):
                if final == 'h':
                    self.saved = (self.x, self.y)
                    self.alt = self.blank()
                    self.g = self.alt
                else:
                    self.g = self.main
                    self.x, self.y = self.saved
            return
        if priv:
            return
        if final == 'm':
            self.set_sgr(params)
        elif final in 'Hf':
            self.y = min(max((ps[0] if ps else 1) or 1, 1), self.h) - 1
            self.x = min(max((ps[1] if len(ps) > 1 else 1) or 1, 1), self.w) - 1
        elif final == 'A':
            self.y = max(self.y - n, 0)
        elif final == 'B':
            self.y = min(self.y + n, self.h - 1)
        elif final == 'C':
            self.x = min(self.x + n, self.w - 1)
        elif final == 'D':
            self.x = max(self.x - n, 0)
        elif final == 'G':
            self.x = min(n, self.w) - 1
        elif final == 'd':
            self.y = min(n, self.h) - 1
        elif final == 'E':
            self.x = 0; self.y = min(self.y + n, self.h - 1)
        elif final == 'F':
            self.x = 0; self.y = max(self.y - n, 0)
        elif final == 'K':
            self.erase(self.y, range(self.x, self.w) if a == 0 else range(0, self.x + 1) if a == 1 else range(self.w))
        elif final == 'J':
            if a == 0:
                self.erase(self.y, range(self.x, self.w))
                for r in range(self.y + 1, self.h):
                    self.erase(r, range(self.w))
            elif a == 1:
                for r in range(0, self.y):
                    self.erase(r, range(self.w))
                self.erase(self.y, range(0, self.x + 1))
            else:
                for r in range(self.h):
                    self.erase(r, range(self.w))
        elif final == 'X':
            self.erase(self.y, range(self.x, min(self.x + n, self.w)))
        elif final == 'P':
            row = self.g[self.y]
            del row[self.x:self.x + n]
            row.extend([BLANK] * (self.w - len(row)))
        elif final == '@':
            row = self.g[self.y]
            for _ in range(n):
                row.insert(self.x, BLANK)
            del row[self.w:]
        elif final == 'r':
            self.top = (ps[0] if ps and ps[0] else 1) - 1
            self.bot = (ps[1] if len(ps) > 1 and ps[1] else self.h) - 1
            self.x = self.y = 0
        elif final == 'S':
            self.scroll_up(n)
        elif final == 'T':
            self.scroll_down(n)
        elif final == 'L':
            if self.top <= self.y <= self.bot:
                for _ in range(n):
                    del self.g[self.bot]
                    self.g.insert(self.y, [BLANK] * self.w)
        elif final == 'M':
            if self.top <= self.y <= self.bot:
                for _ in range(n):
                    del self.g[self.y]
                    self.g.insert(self.bot, [BLANK] * self.w)

    def feed(self, data):
        for m in TOKEN.finditer(data):
            if m.group(4):
                if not m.group(3):
                    self.csi(m.group(1), m.group(2), m.group(4))
            elif m.group(5):
                if m.group(5) == '(':
                    self.dec = m.group(6) == '0'
            elif m.group(7):
                e = m.group(7)
                if e == 'M':
                    if self.y == self.top:
                        self.scroll_down()
                    else:
                        self.y = max(self.y - 1, 0)
                elif e == 'D':
                    self.lf()
                elif e == 'E':
                    self.x = 0
                    self.lf()
                elif e == '7':
                    self.saved = (self.x, self.y)
                elif e == '8':
                    self.x, self.y = self.saved
                elif e == 'c':
                    self.__init__(self.w, self.h)
            elif m.group(8):
                c = m.group(8)
                if c == '\r':
                    self.x = 0
                elif c in '\n\x0b\x0c':
                    self.lf()
                elif c == '\b':
                    self.x = max(self.x - 1, 0)
                elif c == '\t':
                    self.x = min((self.x // 8 + 1) * 8, self.w - 1)
                elif c == '\x0e':
                    self.dec = True
                elif c == '\x0f':
                    self.dec = False
            elif m.group(9):
                self.put(m.group(9))

    def snapshot(self):
        return [tuple(r) for r in self.g]


def render_row(row):
    out, cur = [], None
    # trim trailing default blanks
    end = len(row)
    while end and row[end - 1] == BLANK:
        end -= 1
    for ch, a in row[:end]:
        if a != cur:
            codes = ';'.join(v for _, v in a)
            out.append('\x1b[0m' + (f'\x1b[{codes}m' if codes else ''))
            cur = a
        out.append(ch)
    return ''.join(out) + '\x1b[0m\x1b[K'


def diff(old, new, h):
    """Escape string turning screen `old` into `new` (None for a full redraw)."""
    parts = []
    if old is None:
        parts.append('\x1b[?25l\x1b[0m\x1b[2J')
        old = [None] * h
    else:
        same = sum(1 for i in range(h) if old[i] == new[i])
        best_s, best = 0, same
        for s in range(1, h // 2):
            m = sum(1 for i in range(h - s) if new[i] == old[i + s] and new[i] != old[i])
            m += sum(1 for i in range(h) if i >= h - s and new[i] == old[i])
            if m > best + 3:
                best_s, best = s, m
        if best_s:
            parts.append(f'\x1b[0m\x1b[{best_s}S')
            old = list(old[best_s:]) + [None] * best_s
    for i in range(h):
        if old[i] != new[i]:
            parts.append(f'\x1b[{i + 1};1H' + render_row(new[i]))
    return ''.join(parts)


def main():
    a = sys.argv[1:]
    src, dst = a[0], a[1]
    opt = {a[i]: float(a[i + 1]) for i in range(2, len(a) - 1, 2)}
    fps = opt.get('--fps', 10.0)
    t_from, t_to = opt.get('--from', 0.0), opt.get('--to', 1e9)
    lines = open(src, encoding='utf-8').read().splitlines()
    header = json.loads(lines[0])
    w, h = header.get('width', 120), header.get('height', 32)
    term = Term(w, h)
    events = []
    for l in lines[1:]:
        if l.strip():
            t, k, d = json.loads(l)
            if k == 'o':
                events.append((t, d))
    out, last, i, step = [], None, 0, 1.0 / fps
    t = t_from
    while i < len(events) and events[i][0] <= t_from:
        term.feed(events[i][1]); i += 1
    end = min(events[-1][0], t_to)
    while t <= end + step:
        while i < len(events) and events[i][0] <= t:
            term.feed(events[i][1]); i += 1
        snap = term.snapshot()
        if snap != last:
            out.append([round(t - t_from, 3), 'o', diff(last, snap, h)])
            last = snap
        t += step
    header = {'version': 2, 'width': w, 'height': h, 'timestamp': header.get('timestamp'), 'env': header.get('env', {})}
    with open(dst, 'w', encoding='utf-8') as f:
        f.write(json.dumps(header) + '\n')
        for e in out:
            f.write(json.dumps(e, ensure_ascii=False) + '\n')
    print(json.dumps({'frames': len(out), 'seconds': round(end - t_from, 1)}))


if __name__ == '__main__':
    main()
