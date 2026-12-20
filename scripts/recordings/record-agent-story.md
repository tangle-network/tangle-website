# The home page's agent story: how each clip was made

The homepage opens on Codex. Select a card or its wire to watch a different run.
The other agents open Sandbox directly. Each program prints the link the Tangle CLI calls "Watch & drive"
(`https://sandbox.tangle.tools/dashboard/sandbox/<sandbox>?interactive=<session>&incarnationId=<process>`), which opens the agent's live terminal
for the account that started the sandbox. The control room shows the URL pattern and the separate read-only link.
The downloadable programs now read skills from the local `skills/` folder or `SKILLS_DIR`.
To use the same inputs as a recorded run, point that variable at the pinned skills directory described below.

The page shows the program beside a clip of the run, with the full prompt above the clip.
The programs are `scripts/examples-typecheck/agents/<agent>.mts`
and `.py`. The clips are `public/recordings/story/*.cast`, and `src/data/agent-story.ts` ties them together.

## The runs on 20 Dec 2026

Both programs for each agent ran in separate us1 sandboxes. Each got a $0.10 cap and a 900 s lifetime.
The clip keeps the sandbox ID of the recorded take in both language views. All four sandboxes were deleted.

| Agent | Model | TypeScript sandbox | Python sandbox | Take |
|---|---|---|---|---|
| Codex 0.169.0 | GPT-6.2-Astra | sandbox-us1-a1ab8d243761 | sandbox-us1-44e1210dcdc2 | TypeScript |
| Prime Agent 0.10.5 | glm-5.4 | sandbox-us1-97b389e3217b | sandbox-us1-5b619888561d | Python |

Codex tried three time trips with the harden skill. Prime Agent used diagnose to fix a microwave timer that
skipped zero. Each clip is one continuous window. The recording comparison matched all 451 Codex frames and
all 541 Prime Agent frames. Both cuts and the four source recordings had zero castcheck hits.

| Clip | Window of the run (s) | SHA-256 |
|---|---|---|
| codex-time-travel.cast | 8.370422–30.870422 | 59c6c9dc297a7276fe73f922097180a5bf11a5a19b2757d3ea9eb6425cae0548 |
| prime-microwave.cast | 49.65–76.65 | 2eb0032758acaab7c7157f1e04d8543d876c1fa0cdef0d1f99f7a284dfeb6d08 |

## The runs on 19 Dec 2026

Each agent ran on production Tangle (us1) in its own new sandbox, created with `maxSpendUsd: 0.1` and
`maxLifetimeSeconds: 900`. The SDK was `@tangle-network/sandbox` 1.0.1135 with `@tangle-network/agent-interface`
5.10.54. Each run created the sandbox with the AgentProfile, started the agent's own terminal app with
`box.session(id).interactive().start(...)`, attached at 120x32 and printed the terminal as it arrived. That terminal
output is the recording. Each sandbox was deleted by its own id when the run ended.

| Agent | Prompt | Skills (dotfiles 8d61ec9) | Model on screen | Sandbox | Spent |
|---|---|---|---|---|---|
| Hermes v0.23.4 | Use your tdd skill. Find the last digit of pi. ... | tdd, be-ambitious | glm-5.4, GLM Coding Plan | sandbox-us1-d1baac541505 | $0.0063 |
| Pi 1.6.1 | Use your be-ambitious skill. Center a div. Prove it to the pixel. Make no mistakes. | be-ambitious | glm-5.4, GLM Coding Plan | sandbox-us1-e602fc8de2c9 | $0.0058 |
| Claude Code v2.1.332 | Use your sharpen skill and run it: build me a company. ... | sharpen, reframe, be-ambitious | Opus 5.5, Claude plan | sandbox-us1-331697fe18a0 | $0.0045 |
| OpenCode | Use your evolve skill. Build a hill-climbing loop that makes the perfect toast. ... | evolve, be-ambitious | glm-5.4, GLM Coding Plan | sandbox-us1-270c46b6bef6 | $0.0065 |

The models ran on plan logins, so the runs had no per-token charge. The page shows each prompt in full.

Each skill is the `SKILL.md` from github.com/drewstone/dotfiles `claude/skills/<name>` at commit
8d61ec909cb106eca823a4f678c7501cb2317fde. It is sent inline in the profile, and the program fetches it from that commit.
The bytes match what the runs sent (SHA-1 checked for every file). Hermes cannot load skills from a profile's skill
list, so its program mounts them as files under `skills/` and tells it where they are in the profile's instructions.

### What the 19 Dec programs leave out

Each program on the page has every SDK call its run made, in the same order and with the same arguments. The recording
scripts (`watch-*.ts`) also kept records that the page leaves out.
They read the profile from a JSON file instead of writing it inline. They wrote a record of the run
(the sandbox id, the spend from `box.getSpendCap()`, and the time of each key they pressed). They re-attached when a
stream closed or when the attach permission was about to expire. They also watched for a set time that differed per
agent, where the programs on the page watch for five minutes. None of this changes what the agent was given.

Two runs got one key press each, and each program shows the code that sent it:

- Hermes asks before it runs a script. At 91 s its run pressed Down and then Enter, which chose "Allow for this session".
  That was 71 s before the clip starts.
- Pi asks once whether to trust the repository. At 2.6 s its run pressed Enter, which chose Trust.

Claude Code and OpenCode got no keys.

The Python programs make the same calls through `tangle_sandbox` 0.1.13, using `box.session().interactive()`,
`start()` and `attach()`. The Python handle was proved on production on 18 Dec (sandbox-us1-f9452ddddfac, Claude Code:
start, attach, observe, a dropped socket re-attached, a second prompt, then stop). These clips came from the
TypeScript programs.

### Cutting the 19 Dec clips

Each clip is one continuous stretch of its run's recording, cut with `slim_cast.py --fps 10 --from T1 --to T2`. Frame 0
redraws the whole screen at T1. After that, only the rows that change are written, sampled every 0.1 s, with times
shifted to start at 0. Nothing inside a clip is removed or reordered. Compared as text every 0.05 s, each clip
matches the recording at the same moment within 0.1 s. A scan for keys, tokens and private names found nothing.

| Clip | Window of the run (s) | Length (s) | SHA-256 |
|---|---|---|---|
| hermes-tdd-pi.cast | 162.0-202.0 | 40.1 | c6ebdfcb60f5e6941b48644a2361f3ee30d7c4fc773641f847745bbc9be8f021 |
| pi-center-a-div.cast | 89.0-122.0 | 33.1 | ca751adc8ca8f4a7c930affb341db2e9404706e83018bfa9b8faba45839cc480 |
| claude-code-company.cast | 217.5-242.9 | 25.4 | f2573c4a12ed04c8fc2038dea654ea55307015190d1c3a5fb7b57568ec8d4401 |
| opencode-toast.cast | 229.5-264.5 | 34.9 | 7db5471af93c6b9aeb2e943254e84cfdcd862b244fbcc61319975b3b8ac6d666 |

The Claude Code run that went into the clip is the company one. A Collatz run was the other option. Its clip
moves for its first 15 s, and after that only a seconds counter changes for 20 s. The company clip keeps
changing throughout: the safety tests catch two deliberate breaks, it writes the README for "Fourteen", the sharpen
run finishes and `Skill(reframe)` loads.

### What a visitor sees in the 19 Dec clips

- Hermes: it loads both skills, agrees the seams and writes a failing test for the last digit of pi. It then explains
  that the test must stay red ("the red is a theorem, not a bug"), keeps it as an expected failure, and starts a
  Chudnovsky pi machine.
- Pi: the skill loads ("Bar: DOM geometry ≠ raster"). It writes its own Chromium driver and PNG decoder with no
  dependencies and runs them ("the box is exactly where expected"). Then it starts on measuring to the sub-pixel.
- Claude Code: the deliberate breaks are caught, it writes docs/company.md and the README, "The sharpen run is done",
  `Skill(reframe)` loads, and the reframe step starts by checking sources.
- OpenCode: the climb table runs from raw to golden, "Seed 7 reaches PERFECT in 11 rounds", all 40 of 40 seeds
  succeed, and it starts looking into the slowest seed.

The OpenCode plot reads the score column at 4.2 s in `opencode-toast.cast`. It ends at round 7 because the terminal
omits the subsequent rows. The plot below the JavaScript engine uses [the long run's Test262 results](record-long-run.md).
