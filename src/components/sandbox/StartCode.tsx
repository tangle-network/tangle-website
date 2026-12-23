import { ProgramEditor } from '@tangle-network/ui/story';
import '../site/program-tabs.css';
import ts from './start.mts?raw';
import py from './start.py?raw';

/** One sandbox with an agent on a repository, in both SDKs. */
export default function StartCode() {
  return <div className="start-code"><ProgramEditor programs={{ typescript: { source: ts, filename: 'start.mts' }, python: { source: py, filename: 'start.py' } }} /></div>;
}
