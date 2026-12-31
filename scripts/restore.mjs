// Puts tangle.tools back on an earlier publish through Cloudflare's own rollback, so nothing is built.
//
//   node scripts/restore.mjs [commit]      default: the publish before the one the site serves now
//
// It uses the publish's CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID. ONLY_SAY_WHICH=true names the version and stops.
const site = 'https://tangle.tools';
const project = `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/pages/projects/tangle-website`;
const wanted = process.argv[2];

async function cloudflare(path, method = 'GET') {
  const response = await fetch(project + path, {
    method, headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` }, signal: AbortSignal.timeout(20000),
  });
  const { success, errors, result } = await response.json();
  if (!success) throw new Error(`Cloudflare answered ${response.status}: ${errors.map(error => error.message).join('; ')}`);
  return result;
}
const commit = publish => publish.deployment_trigger.metadata.commit_hash;
const name = publish => `${commit(publish).slice(0, 8)}, published ${publish.created_on.slice(0, 16)}Z (${publish.deployment_trigger.metadata.commit_message.split('\n')[0]})`;

const { canonical_deployment: serving } = await cloudflare('');
const earlier = (await cloudflare('/deployments?env=production'))
  .filter(publish => publish.latest_stage.name === 'deploy' && publish.latest_stage.status === 'success' && commit(publish) !== commit(serving))
  .sort((a, b) => b.created_on.localeCompare(a.created_on));
const target = earlier.find(publish => wanted ? commit(publish).startsWith(wanted) : publish.created_on < serving.created_on);
if (!target) throw new Error(`No earlier publish ${wanted ?? ''} to put back`);
console.log(`Now:  ${name(serving)}\nBack: ${name(target)}`);
if (process.env.ONLY_SAY_WHICH === 'true') process.exit();

await cloudflare(`/deployments/${target.id}/rollback`, 'POST');
for (const end = Date.now() + 150000; ; await new Promise(resolve => setTimeout(resolve, 3000))) {
  const html = await fetch(site, { cache: 'no-store', signal: AbortSignal.timeout(10000) }).then(response => response.text(), () => '');
  if (html.includes(`data-build-revision="${commit(target)}"`)) break;
  if (Date.now() > end) throw new Error(`Cloudflare accepted the rollback, but ${site} does not serve ${commit(target)} yet`);
}
console.log(`${site} serves ${commit(target).slice(0, 8)} again. The next merge publishes master, so revert the fault there too.`);
