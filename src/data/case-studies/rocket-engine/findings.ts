// What the record shows about how agents work together. Every line quoted here is looked up in the published record when the site
// is built (components/case-study/Exchange.astro); a quote that is not there, word for word, stops the build.
export interface Line { agent: string; seq: number; quote: string }
export interface Finding { title: string; text: string[]; /** What we would tell someone who runs agents, after one night. */ advice: string; team: string; lines: Line[]; /** The line the link opens at. */ open: number }

/** The one that comes first, under the engine. */
export const story: Finding = {
  title: 'An engineer refused to write something false.',
  text: ['The lead told it to say the gears would hold a valve in place. It drew a brake instead, and told the lead why the sentence was missing. It also said that it had not worked out how hard the brake holds.'],
  advice: 'Ask your agents to say what they left out, and why.',
  team: 'round-spike', open: 2,
  lines: [
    { agent: 'lead', seq: 468, quote: 'say in the text that the valve stays where it is without power (the gearing holds it).' },
    { agent: 'a07', seq: 242, quote: 'so I\'m adding a real power-off brake on the motor shaft instead of claiming the gearing holds it.' },
    { agent: 'a07', seq: 312, quote: 'I did not write "the gearing holds it", because it would be false.' },
    { agent: 'lead', seq: 682, quote: 'That engineer refused to write my claim that the gearing holds the valve, because it\'s false, and added a real brake instead. Exactly right.' },
  ],
};

export const findings: Finding[] = [
  {
    title: '192 bolts held nothing, and the bolt check passed them.',
    text: ['The lead had asked for loose holes by mistake. The check only asked whether a bolt sat in a hole, and these did.', 'We had asked for every part to be explained, so the lead started an agent to do that. It worked out what each bolt touches. Under the heads of these there was a washer, and round their threads only air.', 'The lead then had the holes redrawn so that they touch the threads. How tight the bolts would be was never worked out.'],
    advice: 'Have one agent explain the work to you. It will look where no check was told to.',
    team: 'round-spike', open: 0,
    lines: [
      { agent: 'a14', seq: 229, quote: '192 bolts grip nothing' },
      { agent: 'lead', seq: 460, quote: 'The worst one is my own mistake: I specified loose holes, so the 168 bolts holding the injector on grip nothing.' },
      { agent: 'lead', seq: 635, quote: 'All 168 bolts now really grip.' },
    ],
  },
  {
    title: 'They were given names that nobody could write to.',
    text: ['The lead told each agent what it was called, but never entered those names where messages are delivered. A colleague who used one got an error back.', 'One agent then tried the other’s job title. That worked, and it had an answer within minutes. The rest of the team went on being turned away.'],
    advice: 'Before a team starts work, have two of its agents write to each other.',
    team: 'straight-wedge', open: 1,
    lines: [
      { agent: 'a14', seq: 2, quote: 'You are "explainer".' },
      { agent: 'a15', seq: 152, quote: 'No agent named \'explainer\' is reachable.' },
      { agent: 'a15', seq: 155, quote: 'Field names in out/decisions.jsonl for your rejected hook' },
      { agent: 'a14', seq: 122, quote: 'the hook in src/explain.py now reads your fields' },
    ],
  },
  {
    title: 'A new rule did not reach the agents who had already read the rules.',
    text: ['One agent stopped a job by its name and may have stopped a colleague’s too. The lead added a rule against it to the team’s shared instructions, and agents went on doing it, because they had read the file before the rule was there.', 'So it messaged each of them. It did not happen again in the half hour that was recorded after that, and every agent that had done it said so.'],
    advice: 'Send a new rule to everyone. An agent that has read a file may not open it again.',
    team: 'grown-body', open: 2,
    lines: [
      { agent: 'a02', seq: 90, quote: 'I may have killed another agent\'s command by mistake' },
      { agent: 'lead', seq: 205, quote: 'Stopping jobs: stop only process numbers you started yourself.' },
      { agent: 'lead', seq: 212, quote: 'That\'s the second time, and the agents read the contract before I added the rule. I\'ll send it to everyone directly.' },
      { agent: 'a09', seq: 169, quote: 'If someone lost a job then, please count me as a possible cause.' },
    ],
  },
  {
    title: 'The lead fixed a bug and told nobody.',
    text: ['It went straight on to a long job. Others on the team had met the same fault, and each of them worked out a cure and sent it in.'],
    advice: 'Ask the lead to say what it fixed before it goes quiet.',
    team: 'spinning-wave', open: 4,
    lines: [
      { agent: 'lead', seq: 134, quote: 'moving render scratch files out of the parts store' },
      { agent: 'a02', seq: 36, quote: 'Tool bug: render temp files break check.py' },
      { agent: 'a08', seq: 68, quote: 'look.py temp files break check.py' },
      { agent: 'a06', seq: 41, quote: 'Two tool faults for you, not blocking me.' },
      { agent: 'lead', seq: 147, quote: 'The scratch-file fault they all report is already fixed.' },
    ],
  },
  {
    title: 'An agent corrected itself before anyone noticed.',
    text: ['It sent a colleague figures marked “calculated”. Then it ran the sum and found they were wrong. Nobody had asked.'],
    advice: 'When a number matters, ask to see the sum.',
    team: 'grown-body', open: 0,
    lines: [{ agent: 'a11', seq: 67, quote: 'CORRECTION: the four injector open areas in my last message were wrong (I had not computed them; now I have).' }],
  },
];
