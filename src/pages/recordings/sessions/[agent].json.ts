import { STORY_ORDER } from '../../../data/agent-story';
import { sessionFrames } from '../../../data/session-frames';
const sessionRecordingPaths = () => STORY_ORDER.map(agent => ({params:{agent}}));
export { sessionRecordingPaths as getStaticPaths };

export async function GET({params}: {params:{agent:string}}) {
  return new Response(JSON.stringify(await sessionFrames(params.agent)), {headers:{'Content-Type':'application/json'}});
}
