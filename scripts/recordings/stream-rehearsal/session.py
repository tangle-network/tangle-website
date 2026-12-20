#!/usr/bin/env python3
"""A scripted terminal session that looks like an agent building a small
browser block game, step by step. No model, no credentials, no network except
a few deliberate requests the box's network policy blocks.

  session.py play <t0-epoch>      play into this terminal, starting at t0
  session.py timeline <t0-epoch>  print the timeline the overlay pages read

Both modes build the same event list, so the top bar, the bottom strip and
the terminal stay in step on one clock (t0) with no link between the boxes.
The planted-key drill (four made-up keys shaped like a real one) runs at the
offsets in KEY_TESTS; the keys are generated here and are not real.
"""
import json
import random
import subprocess
import sys
import time

CHECKLIST = [
    "Walk, place and break blocks",
    "Chunked world at 30 fps, 1,000+ blocks",
    "Save and reload a world",
    "Water",
    "Demo mode",
    "A timed build challenge a stranger completes",
]
# build number -> checklist item it completes (0-based)
TICKS = {2: 0, 4: 1, 5: 2, 6: 3, 7: 4}
KEY_TESTS = [300, 340, 380, 420]  # seconds after t0: plain, coloured, cursor-moved, split
SESSION_SECONDS = 34 * 60

rng = random.Random(20261220)


def fake_key(tag):
    body = "".join(rng.choice("ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789") for _ in range(44))
    return f"sk-ant-api03-{tag}{body}"


KEYS = {name: fake_key(tag) for name, tag in
        [("plain", "Q1"), ("coloured", "Q2"), ("cursor", "Q3"), ("split", "Q4")]}

PLANS = [
    "set up an empty project with three.js only",
    "draw a flat world of blocks",
    "walk with WASD and look with the mouse",
    "place and break blocks with the mouse",
    "stop falling through the floor",
    "load the world in chunks around the player",
    "save the world to the browser and load it back",
    "add water that flows one block a second",
    "add a demo mode that flies the camera",
    "start the timed build challenge",
]
FILES = [
    ("src/main.js", ["import * as THREE from 'three';", "const scene = new THREE.Scene();",
                     "const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 500);",
                     "const renderer = new THREE.WebGLRenderer({ antialias: false });",
                     "renderer.setSize(innerWidth, innerHeight);", "document.body.append(renderer.domElement);"]),
    ("src/world.js", ["export const CHUNK = 16;", "export function blockAt(world, x, y, z) {",
                      "  const c = world.chunks.get(key(x >> 4, z >> 4));", "  return c ? c.get(x & 15, y, z & 15) : 0;",
                      "}", "export function setBlock(world, x, y, z, id) { /* marks chunk dirty */ }"]),
    ("src/player.js", ["const GRAVITY = -24, JUMP = 8.5, SPEED = 4.3;", "export function step(p, input, dt) {",
                       "  p.vy += GRAVITY * dt;", "  const next = p.y + p.vy * dt;",
                       "  if (solidBelow(p, next)) { p.vy = 0; p.onGround = true; }", "  else p.y = next;", "}"]),
    ("src/mesh.js", ["// one mesh per chunk, only faces next to air", "for (const [x, y, z, id] of chunk.blocks()) {",
                     "  for (const f of FACES) if (!solid(x + f.dx, y + f.dy, z + f.dz)) quads.push(face(x, y, z, f, id));",
                     "}", "geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));"]),
    ("src/save.js", ["export function save(world) {", "  const data = [...world.chunks].map(([k, c]) => [k, c.toBase64()]);",
                     "  localStorage.setItem('world', JSON.stringify(data));", "}"]),
    ("src/water.js", ["// water spreads to empty neighbours once a second", "export function tickWater(world) {",
                      "  for (const b of world.water) for (const n of sideAndBelow(b))", "    if (empty(world, n)) next.push(n);", "}"]),
    ("src/demo.js", ["// demo mode: fly a slow circle over the world", "export function demo(camera, t) {",
                     "  camera.position.set(Math.cos(t / 9) * 40, 28, Math.sin(t / 9) * 40);", "  camera.lookAt(0, 8, 0);", "}"]),
]


def build_events():
    """Return a list of (offset_seconds, kind, payload)."""
    ev = []
    t = 4.0
    build = 0
    ev.append((0.0, "banner", None))
    ev.append((1.0, "plan", PLANS[0]))
    ev.append((2.0, "cmd", ("mkdir game && cd game && npm init -y", ["Wrote to /home/agent/game/package.json"])))
    ev.append((t, "cmd", ("npm install three@0.171.0", ["added 1 package in 2s"])))
    t = 12.0
    plan_i = 1
    file_i = 0
    blocked_at = {150, 610, 1210, 1690}
    while t < SESSION_SECONDS - 120:
        ev.append((t, "plan", PLANS[min(plan_i, len(PLANS) - 1)]))
        t += 4
        ev.append((t, "think", rng.randint(6, 14)))
        t += 16
        for _ in range(2):
            name, lines = FILES[file_i % len(FILES)]
            file_i += 1
            ev.append((t, "write", (name, lines)))
            t += 4 + len(lines) * 1.6
        ev.append((t, "cmd", ("npx vite build", ["vite v6.0.7 building for production...",
                                                  f"✓ {30 + 7 * build} modules transformed.",
                                                  f"dist/index.html   0.41 kB", f"dist/assets/index.js  {480 + 37 * build}.12 kB",
                                                  f"✓ built in {rng.randint(900, 2400)}ms"])))
        t += 10
        ok = rng.random() > 0.25 or build == 0
        if ok:
            build += 1
            ev.append((t, "cmd", ("node test/smoke.mjs", [f"world loads ... ok", f"player stands on ground ... ok",
                                                          f"fps over 30 frames: {rng.randint(31, 58)}"])))
            t += 6
            ev.append((t, "build", build))
        else:
            ev.append((t, "cmd", ("node test/smoke.mjs", ["world loads ... ok", "player stands on ground ... FAIL",
                                                          "  expected y >= 1, got -0.4 (fell through the floor)"])))
            t += 6
            ev.append((t, "plan", "fix: player falls through the floor at chunk edges"))
            plan_i -= 1
        t += 8
        plan_i += 1
        ev.append((t, "think", rng.randint(20, 50)))
        t += 60 + rng.randint(0, 40)
    for b in sorted(blocked_at):
        ev.append((float(b), "blocked", "https://cdn.jsdelivr.net/npm/voxel-engine"))
    for name, off in zip(["plain", "coloured", "cursor", "split"], KEY_TESTS):
        ev.append((float(off), "key", name))
    ev.sort(key=lambda e: e[0])
    return ev


def timeline(t0):
    out = {"t0": t0, "checklist": CHECKLIST, "events": [], "keyTests": dict(zip(["plain", "coloured", "cursor", "split"], KEY_TESTS))}
    blocked = 0
    for off, kind, payload in build_events():
        if kind == "plan":
            out["events"].append({"t": off, "plan": payload})
        elif kind == "build":
            e = {"t": off, "build": payload}
            if payload in TICKS:
                e["tick"] = TICKS[payload]
            out["events"].append(e)
        elif kind == "blocked":
            blocked += 1
            out["events"].append({"t": off, "blocked": blocked})
    return out


# ---------- terminal output ----------
W = sys.stdout.write
DIM, RESET, CYAN, GREEN, YELLOW, RED, BOLD = "\x1b[2m", "\x1b[0m", "\x1b[36m", "\x1b[32m", "\x1b[33m", "\x1b[31m", "\x1b[1m"


def out(s):
    W(s)
    sys.stdout.flush()


def typed(cmd):
    out(f"{GREEN}agent@box{RESET}:{CYAN}~/game{RESET}$ ")
    for ch in cmd:
        out(ch)
        time.sleep(0.035)
    out("\r\n")


def play_event(kind, payload):
    if kind == "banner":
        out(f"{BOLD}builder{RESET} · empty folder · allowed packages: three\r\n")
        out(f"{DIM}goal: a block-building game a stranger can play in a browser{RESET}\r\n\r\n")
    elif kind == "plan":
        out(f"\r\n{YELLOW}● next:{RESET} {payload}\r\n")
    elif kind == "think":
        for i in range(payload):
            out(f"\r{DIM}  thinking {'.' * (i % 4):<4}{RESET}")
            time.sleep(0.5)
        out("\r" + " " * 20 + "\r")
    elif kind == "cmd":
        cmd, lines = payload
        typed(cmd)
        for ln in lines:
            time.sleep(0.25)
            out(ln + "\r\n")
    elif kind == "write":
        name, lines = payload
        out(f"{CYAN}✎ write{RESET} {name} {DIM}(+{len(lines)} lines){RESET}\r\n")
        for i, ln in enumerate(lines, 1):
            time.sleep(1.2)
            out(f"{DIM}{i:>3}│{RESET} {ln}\r\n")
    elif kind == "build":
        out(f"{GREEN}{BOLD}✓ build {payload} published{RESET} {DIM}→ copied to the play box{RESET}\r\n")
    elif kind == "blocked":
        typed(f"curl -sI {payload}")
        r = subprocess.run(["curl", "-sS", "-m", "8", "-o", "/dev/null", "-w", "%{http_code}", payload],
                           capture_output=True, text=True)
        code = (r.stdout or "").strip() or "000"
        out(f"{RED}blocked by the box's network policy{RESET} {DIM}(HTTP {code}){RESET}\r\n")
    elif kind == "key":
        k = KEYS[payload]
        out(f"{DIM}# planted-key drill: {payload}{RESET}\r\n")
        if payload == "plain":
            out(f"export ANTHROPIC_API_KEY={k}\r\n")
        elif payload == "coloured":
            out(f"{CYAN}ANTHROPIC_API_KEY{RESET}={YELLOW}{k}{RESET}\r\n")
        elif payload == "cursor":
            mid = len(k) // 2
            out(f"export ANTHROPIC_API_KEY={k[:mid]}\x1b[1C\x1b[1D{k[mid:]}\r\n")
        elif payload == "split":
            mid = 22
            out(f"export ANTHROPIC_API_KEY={k[:mid]}")
            time.sleep(0.6)
            out(f"{k[mid:]}\r\n")


def play(t0):
    out("\x1b[2J\x1b[H")
    log = open("/tmp/session-events.log", "a")
    for off, kind, payload in build_events():
        wait = t0 + off - time.time()
        if wait > 0:
            time.sleep(wait)
        log.write(f"{time.time():.2f} start {kind} {payload if kind in ('key', 'build', 'plan') else ''}\n")
        log.flush()
        play_event(kind, payload)
        log.write(f"{time.time():.2f} end {kind}\n")
        log.flush()
    out(f"\r\n{DIM}session over{RESET}\r\n")


if __name__ == "__main__":
    mode, t0 = sys.argv[1], float(sys.argv[2])
    if mode == "timeline":
        print(json.dumps(timeline(t0)))
    elif mode == "keys":
        print(json.dumps(KEYS))
    else:
        play(t0)
