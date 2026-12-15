import type { APIRoute } from 'astro';
import { presentedRuns } from '../../data/examples';

// Each example's run record as the editor replays it (src/data/examples.ts presents it). The home page's editor
// and sandbox.tangle.tools (through examples.json) fetch these, so neither replays a raw machine id.
export { exampleRunPaths as getStaticPaths } from '../../data/examples';

export const GET: APIRoute = ({ params }) => Response.json(presentedRuns[params.run!]);
