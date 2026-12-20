# Painting and control room

## Where the pattern belongs

Keep the decisions that apply across products in the [brand design bible](https://github.com/tangle-network/brand/blob/main/docs/design-bible.md). Put controls, motion policies and usage examples in [UI stories](https://github.com/tangle-network/brand/tree/main/packages/ui/src/story). Keep this page’s wiring, artwork and rate inputs with [the website](https://github.com/tangle-network/tangle-website/tree/site11/b-painting/src/components/receipt). A project brief should identify the task, the end result someone can inspect and the rate owner. A second team can then follow the same review process without learning the history of this page.

## Art direction

Start with the reader’s action. Frame it with one physical location, drawn in gouache with deep blue shadows, warm task lighting and individually legible equipment. In the hero, keep the left two fifths low in contrast for the title and buttons. Keep the focal machine and a person of believable scale on the right. Preserve the dry brush marks in the shadows. Use a separate composition on phones so the lit machines survive the narrow crop. Review a full resolution still of every person, hand, reflection, cable endpoint and sprite before choosing a picture. Omit a figure if its anatomy is ambiguous.

A wide image, its mask and its SVG share a bounding box. The SVG viewBox is the painting’s native pixel grid. Trace each cable’s centre line from one physical connector to another. If the canvas changes aspect ratio, supply a separately traced path. The signal should stay inside the painted conductor throughout the trip. Reserve amber for the selected route. Give unselected routes a violet core with a dark outer stroke. On pale blueprint paper, use a darker travelling light. Keep the grid quieter than a line number.

Use Inter from the brand sans token for headings, body text, task labels and controls. Use the brand mono for exact prompts, output and amounts. Keep the playful details in the artwork and motion. Keep running prose out of the painting. The hero has room for the outcome, a short explanation, the primary action and a route to the object people want to try.

## What the wires mean

1. **Request.** Make the task legible before showing the available tools. The perforated paper holds the exact prompt. A small painting identifies the current task even after a fast switch.
2. **Assignment.** Measure both ends of each wire in the same coordinate system. On desktop distribute them across one row. On phones use the gutter between two columns. The wire and its labelled button perform the same action. Use the button for keyboard access.
3. **Work.** Keep the ticket, choices and output in one stable layout. Stack the alternative tickets in one grid area so the longest one sets the height. Prepare each recording before selection, retain its last frame, and advance visible sessions only. A change must preserve scroll position and the active button’s coordinates.
4. **Result.** A reader can inspect the exact terminal, the file change, or a measured score. Make the next action local to the object. Each code pane owns its language, agent, expansion, scroll and reset. Keep the focus line in view on expand. Copy what is visible. Link to the same revision of the complete file.
5. **Cost.** Use an editable receipt where the units are billed. Keep a stable number of lines. Price every provider with the same configuration, time interval and exclusions. A missing quote needs a reason. Show what happens when the preferred provider becomes more expensive. Carry the configuration into the detailed page.

## Run a design climb

Give independent sandboxes the same task, audience, real reference pages, data and acceptance criteria. Record the source revision and the exact prompt for every submission. Compare the first screen, one difficult interaction, and the end result at a laptop width and on a phone. Reject a broken flow before scoring polish. Judge the quality of the visual hierarchy, readable type, fidelity to the product, time to useful output and confidence in the bill. A comparison needs an actual reference at the same size. Keep the losing example alongside the winner until the next design demonstrably solves its problem.

Record what the reader tried, what they saw, what they expected and the smallest change that resolves the difference. Give the next sandbox the last score, best attempt, actionable feedback and unchanged test. Preserve missing submissions, report denominators and show regressions as well as gains. A simulation of traffic, audio or bakery output supports claims about those tasks only. It does not score website design.

## Adapt the same review to an app

| Product | First object | Action to keep in view | Proof of the result |
| --- | --- | --- | --- |
| Sandbox | A concrete task and working directory | Select the session or file without losing the task | Terminal, diff and machine cost |
| Router | A real request with its budget | Change the route while the request stays fixed | Response, latency and model charges |
| Intelligence | One request with an unexpected outcome | Follow a span while its parent request stays visible | Tool result and the event that explains the failure |

Use the restrained blueprint surface behind dense controls and inspection views. Reserve scenery for the entry or a transition between tasks. A product screen should keep its working area.

## Verification

At 1440 × 900 the sticky header, full task, all choices, terminal and action must fit. At 1024 check the terminal’s first readable line and all axis labels. At 390 verify tap targets, selected wiring, expanded code, first and last rows of the receipt, and the overflow of the longest provider and machine names. Repeat fast switches under reduced motion and normal playback. Watch a recording of the complete flow to catch temporary blank frames. Compare browser main-thread task duration and active animation count under the same viewport and duration. Retain the original measurement even if a later run is slower.
