// Names and icons share the Hub catalog. These are project briefs, not ready-made workflows.
export const projects = [
  {
    id: 'releases',
    name: 'Draft release notes for Slack',
    apps: ['github', 'slack'],
    task: 'Build a release notes bot. Ask which GitHub repo to use. Summarize merged pull requests since the last release, link each change and show me the Slack draft. Wait for my approval before posting.',
  },
  {
    id: 'feedback',
    name: 'Turn design feedback into tickets',
    apps: ['figma', 'linear'],
    task: 'Build a design feedback inbox. Group unresolved Figma comments by frame. Check Linear for duplicates, then preview the proposed issues with links to the original comments. Ask before creating any issue.',
  },
  {
    id: 'invoices',
    name: 'Match invoices to orders',
    apps: ['stripe', 'google-sheets'],
    task: 'Build a read-only invoice checker. Match Stripe invoices to orders in Google Sheets by order ID. Give me a CSV of missing invoices and mismatched amounts. Keep the original records unchanged.',
  },
] as const;
