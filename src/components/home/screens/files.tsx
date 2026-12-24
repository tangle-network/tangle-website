import { useState } from 'react';
import { ChangesPane, type ChangedFile } from '@tangle-network/sandbox-ui/workbench';
import changes from './changes.json';

function Files() {
  const [path, setPath] = useState('index.html');
  return <ChangesPane className="h-full" branch="main" files={changes as ChangedFile[]} selectedPath={path} onSelectFile={setPath} />;
}

export default () => <Files />;
