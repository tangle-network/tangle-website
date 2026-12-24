import changes from './changes.json';

const saved = (path: string) => changes.find((file) => file.path === path)!.current;
// The page asks its server for data.json. The saved copy has no server, so the saved data.json answers.
const answer = JSON.stringify(saved('data.json')).replaceAll('<', '\\u003c');
const page = saved('index.html').replace('<head>', () => `<head><script>fetch = async () => new Response(${answer})</script>`);

export default () => <iframe className="size-full border-0" title="Git's most-fixed source files" srcDoc={page} sandbox="allow-scripts" />;
