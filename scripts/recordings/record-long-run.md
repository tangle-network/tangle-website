# The long run: how the home page's clip was made

Claude Code was given one prompt in one Tangle sandbox on production (`sandbox-us1-678c0b93702b`, 18 Dec 2026, 2 CPUs and
4 GB): `Build me a JavaScript engine from scratch. /be-ambitious, make no mistakes.` A driver started a fresh Claude Code
session for each of 20 passes and ran a 4,000-test sample of test262, the official JavaScript conformance suite, between
them. After pass 6 it stopped the sandbox for five minutes and resumed it; commands ran again 2.5 s after the resume call,
with the same files and the same score. The run took 5 h 33 min and ended at 3,990 of 4,000. The Platform ledger
charged the sandbox $0.2884 of compute, from its start to its delete after the run.

The full terminal recording is 16 MB and five and a half hours long. `cut_long_run.py` cuts the 67-second clip in
`public/recordings/long-run/js-engine.cast` from it without changing a byte the terminal printed: the first 150 s at 5x,
every "pass N done" line with the header after it, the stop and the resume at real speed, and the last line. The only
inserted bytes are one screen clear after the first part. It also writes `src/data/long-run.json`: the map from clip
time to run time (so the stage shows the run's real clock and test count) and the score after each pass.

```sh
python3 -I scripts/recordings/cut_long_run.py <run out>/run.cast <run out>/summary.json <run out>/series.csv \
  public/recordings/long-run/js-engine.cast src/data/long-run.json <run out>/bill-ledger-summary.json
```

The run's own record (summary.json, series.csv, the bill ledger and the cast) is kept with the 18 Dec long-run review.
