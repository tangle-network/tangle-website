# Four versions of Midnight Broth

The homepage uses the four pages in [midnight-broth.json](../../src/data/midnight-broth.json).
The prompt requests one file. The TypeScript driver started four Claude Code sandboxes with
`Promise.all([1, 2, 3, 4].map(...))`. Each got the same prompt, Sonnet 5.5, the same pinned
be-ambitious skill, a $0.02 cap and a 900 s lifetime.

## The original run on 19 Dec 2026

The source was `versions5.ts` in the story recording project. Its `raw5/versions/summary.json`
has one origin for all times. The four sandboxes overlapped for 54,620 ms. All four were deleted.
Each HTML string in the website fixture matches its original file byte for byte.
The earlier Storybook example uses a separate recording.

| Page | Sandbox | Started (ms) | Finished (ms) | SHA-256 of the saved HTML |
|---|---|---:|---:|---|
| v1 | sandbox-us1-548959b19034 | 1,673 | 81,597 | 22756b4df126a9feca6db838a24df6b60dcd573fa553b654c6ccb27cd28f6b99 |
| v2 | sandbox-us1-bbd85deb7ba3 | 1,660 | 87,765 | da50286a9722241b118e51b5de726c727e45f3c8d91b5ac6dbf5d883f5b2e7a7 |
| v3 | sandbox-us1-e7476e4ded5c | 1,648 | 56,293 | 620087a1983c9e807e03fa756b7c8ab37e6238530e38095afc5c514768154c06 |
| v4 | sandbox-us1-8f485f741374 | 1,667 | 64,701 | 99c4ce48ac015a7b6196611a5bf16085180d84b784fe74610a97577b14b02186 |

[Workspace](../../src/components/one-wire/Workspace.tsx) shows one saved page at a time in the
Sandbox app viewer. The [static preview route](../../src/pages/recordings/midnight-broth/%5Bversion%5D.htm.ts)
removes scripts, reveals the menus and hides widgets that need a live clock. The original fixture stays intact.
The two PNGs in `public/recordings/midnight-broth/` are first frames of v2. To refresh them, capture only
the preview iframe in Chromium at 1440 and 390 px viewport widths with device scale factor 1.

## The programs shown on the page

The [TypeScript](../examples-typecheck/agents/site-versions.mts) program keeps the original
sandbox calls, parallel loop and file reads. It takes the Claude plan reference from the environment,
logs event types, saves each page and records the times. The original driver also archived the event
payloads and billing records. The [Python](../examples-typecheck/agents/site-versions.py)
program starts four tasks with `asyncio.gather`.

On 20 Dec both published source files ran again in us1 on a Claude plan. Both runs returned four
HTML files. A separate read of each sandbox after the programs finished returned `deleted`.

| Language | Time with all four running | SHA-256 of the program |
|---|---:|---|
| TypeScript | 53,697 ms | 27ddc440dc82920cfb5a67006c41c8817a569f2d3682dec05fe4384df2ed3feb |
| Python | 71,553 ms | a790cad38441badf35d12041201ecd2554ade13e6c5565dc83bc83f6368989f5 |
