import { CodeView, PreviewView } from '@tangle-network/sandbox-ui/workbench';

type Props = { id: string; html: string; code: boolean };

export default function SandboxPane({ id, html, code }: Props) {
  return code
    ? <CodeView path="site/index.html" filename="index.html" language="html" content={html} showTree={false} defaultWrap themeType="light" />
    : <PreviewView variant="embedded" title="Midnight Broth" url={location.origin + '/preview/broth/' + id + '/'} />;
}
