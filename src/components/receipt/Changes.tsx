import { ChangesPane } from '@tangle-network/sandbox-ui/workbench';

type File = {
  path: string;
  additions: number;
  deletions: number;
  baseline: string;
  current: string;
};

export default function Changes({ branch, file }: { branch: string; file: File }) {
  return <ChangesPane branch={branch} files={[{ ...file, status: 'modified' }]} selectedPath={file.path} />;
}
