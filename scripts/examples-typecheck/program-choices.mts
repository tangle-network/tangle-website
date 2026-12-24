// Every combination of the choices beside the home page's programs.
import { readFileSync } from 'node:fs';
import { DEMO, accepts, compose, profiles, programs, type LoopId, type Profile, type Repo } from '../../src/components/home/programs/compose.ts';

/** The agents the site can list (src/data/harnesses.ts); ACP connects agents and is not one. */
export const agents = [.../harnessLogoFiles[^{]*\{([\s\S]*?)\n\};/.exec(readFileSync(new URL('../../src/data/harnesses.ts', import.meta.url), 'utf8'))![1]
  .matchAll(/['"]?([a-z][a-z-]*)['"]?: '/g)].map((match) => match[1]).filter((id) => id !== 'acp');

/** What a reader may type: quotes, a template, a comment, line ends and a script tag. */
export const HOSTILE = 'Say "hi" and \'bye\' `${process.exit(1)}` \\ */ // </script>\r\nnext\u2028line — ünï 🚀 ' + 'x'.repeat(200);
const own: { id: string; profile: Profile }[] = [
  { id: 'own', profile: { instructions: HOSTILE } },
  { id: 'own-skill', profile: { skill: { repository: 'anthropics/skills', path: 'skills/webapp-testing', ref: 'main' } } },
  { id: 'own-both', profile: { instructions: HOSTILE, skill: { repository: 'anthropics/skills', path: 'skills/webapp-testing' } } },
];
export const everyProfile: { id: string; profile?: Profile }[] = [...profiles, ...own];
const repos: { id: string; repo?: Repo }[] = [
  { id: 'none' }, { id: 'demo', repo: DEMO }, { id: 'folders', repo: { name: 'excalidraw/excalidraw', folder: 'packages/', packages: ['common', 'element', 'excalidraw', 'fractional-indexing', 'math'] } }, { id: 'plain', repo: { name: 'sindresorhus/ky' } },
];

export function* every() {
  for (const { id, prompts, loops, needsRepo } of programs)
    for (const agent of agents)
      for (const { id: who, profile } of everyProfile.filter((p) => accepts(agent, p.profile)))
        for (const { id: where, repo } of repos.filter((r) => r.repo || !needsRepo))
          for (const prompt of [...prompts, { id: 'own', text: HOSTILE }])
            for (const loop of (loops ? ['once', 'three', 'pass'] : ['once']) as LoopId[])
              yield { file: [id, agent, who, where, prompt.id, loop].join('_'), id, loop, agent, source: compose(id, { agent, profile, repo, prompt: prompt.text, loop }) };
}
