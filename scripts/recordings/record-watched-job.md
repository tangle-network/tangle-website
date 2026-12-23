# /watch/<job>/: how a watched job is recorded

Each page shows one real job from the first message to the bill. `src/data/watch.ts` names the job's steps by recorded
command, so a time, price or result on the page can only come from the record, and the build stops when a command's
recorded output does not say what the page says it did.

## What a run directory holds

- `record.json`: the message, agent, sandbox, every command and its result, every state of the changed files, the bill, the checks and every attempt.
- `attempt-<n>/terminal.cast`: the terminal at 120x32, with `m` markers for key presses and gaps.
- `attempt-<n>/check/`: the check of the fix on a clean sandbox, by an agent that did not write it.
- `check-before/before-tests.log`: the repository's own tests before the change.

Turn it into the served files with `python3 scripts/recordings/watch-job.py <run dir> <checkout at the recorded commit> <job>`.
Before committing, search every file it writes for keys, email addresses, account ids, private links and internal hosts.
A rejected attempt stays published beside the accepted one.

## prettier-bootstrap, 23 Dec 2026

OpenCode 1.19.6 with Kimi K2.8 Preview on our Kimi Code plan, in a medium sandbox with a $0.60 limit and a one hour lifetime.
The computer's price is the billed seconds at the public rate card of that day. The first attempt was rejected because it moved every comment.
Before both, Claude Code rehearsed the job once with an earlier message; that rehearsal is not published.
The recorded screen runs 5 to 20 seconds behind the agent, up to a minute from 10:40 to 12:25, and up to 3 min 47 s from 23:46:
the message written at 28:24 shows at 32:11, and the new test's pass at 30:14 never reached the screen. The page shows the
agent's own log there, and offers the late screen as the second choice.
The connection to the terminal dropped 32:19 into the run. From 47:40 the screen was saved inside the sandbox, once a second.
