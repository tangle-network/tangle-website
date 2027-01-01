// Every Runloop call and what replaces it on Tangle. The page /compare/runloop/, its Markdown copy and the script
// /compare/runloop/scan.mjs are all made from this one list.
//
// Runloop's side: @runloop/api-client 3.0.0 (npm) and runloop-api-client 3.0.0 (PyPI), its last releases, plus the calls
// 3.0.0 removed. Tangle's side: @tangle-network/sandbox 1.0.1140 and tangle-sandbox 0.2.1.

export const CHECKED = '2027-01-01';
export const NOTICE = 'https://docs.runloop.ai/docs/transitions/overview';
const DOCS = 'https://docs.tangle.tools/sandbox';

/**
 * @typedef {object} Move
 * @property {string} id
 * @property {string} label
 * @property {[string, string]} ts Runloop's TypeScript and Tangle's
 * @property {[string, string]} py Runloop's Python and Tangle's
 * @property {string} [note] what behaves differently
 * @property {string} docs
 * @property {string[]} find what the script looks for, as regular expressions, in files that mention Runloop or a devbox
 */

/** @type {{ title: string, moves: Move[] }[]} */
export const GROUPS = [
  {
    title: 'Start and stop',
    moves: [
      {
        id: 'client', label: 'Client and key',
        ts: ['new RunloopSDK()', 'new Sandbox()'],
        py: ['RunloopSDK()\nAsyncRunloopSDK()', 'Sandbox()\nAsyncSandbox()'],
        note: 'Set `TANGLE_API_KEY` in place of `RUNLOOP_API_KEY`. Install `@tangle-network/sandbox` or `tangle-sandbox`.',
        docs: `${DOCS}/quickstart`,
        find: ['@runloop/api-client', 'runloop[-_]api[-_]client', '\\b(?:Async)?RunloopSDK\\b', '\\b(?:Async)?Runloop\\(', 'RUNLOOP_(?:API_KEY|BASE_URL)', 'api\\.runloop\\.(?:ai|pro)'],
      },
      {
        id: 'create', label: 'Create a machine',
        ts: ['await runloop.devbox.create()', 'await client.create()'],
        py: ['runloop.devbox.create()', 'box = client.create()\nbox.wait_for(SandboxStatus.RUNNING)'],
        note: 'A Tangle sandbox comes with a coding agent. Pass `agent: false` for a plain machine. Files start in `/home/agent`, not `/home/user`.',
        docs: `${DOCS}/lifecycle`,
        find: ['\\bdevbox(?:es)?\\.create(?:_and_await_running|AndAwaitRunning)?\\(', '/home/user\\b'],
      },
      {
        id: 'from-id', label: 'Find a machine again',
        ts: ['runloop.devbox.fromId(id)\nawait runloop.devbox.list()', 'await client.get(id)\nawait client.list()'],
        py: ['runloop.devbox.from_id(id)\nrunloop.devbox.list()', 'client.get(id)\nclient.list()'],
        docs: `${DOCS}/sdk-typescript/client`,
        find: ['\\bdevbox(?:es)?\\.(?:fromId|from_id|list|retrieve)\\(', '\\.(?:getInfo|get_info)\\('],
      },
      {
        id: 'size', label: 'Machine size',
        ts: ['launch_parameters: {\n  resource_size_request: "MEDIUM",\n}', 'resources: {\n  cpuCores: 2, memoryMB: 4096, diskGB: 8,\n}'],
        py: ['launch_parameters={\n  "resource_size_request": "MEDIUM",\n}', 'resources=SandboxResources(\n  cpu_cores=2, memory_mb=4096, disk_gb=8,\n)'],
        docs: `${DOCS}/concepts#sandbox-sizes`,
        find: ['\\bresource_size_request\\b', '\\bcustom_(?:cpu_cores|gb_memory|disk_size)\\b'],
      },
      {
        id: 'lifetime', label: 'Longest life',
        ts: ['launch_parameters: {\n  keep_alive_time_seconds: 1800,\n}', 'maxLifetimeSeconds: 1800,\ndeleteAfterStoppedSeconds: 300'],
        py: ['launch_parameters={\n  "keep_alive_time_seconds": 1800,\n}', 'max_lifetime_seconds=1800,\ndelete_after_stopped_seconds=300'],
        note: 'Runloop shut a devbox down when its time ended. Tangle stops the sandbox and keeps its files, so add the second line if you want it gone.',
        docs: `${DOCS}/lifecycle#timers-that-stop-or-delete-a-sandbox`,
        find: ['\\bkeep_alive_time_seconds\\b', '\\.(?:keepAlive|keep_alive)\\('],
      },
      {
        id: 'idle', label: 'Stop when idle',
        ts: ['lifecycle: { after_idle: {\n  idle_time_seconds: 900,\n  on_idle: "suspend",\n} }', 'idleTimeoutSeconds: 900'],
        py: ['"lifecycle": {"after_idle": {\n  "idle_time_seconds": 900,\n  "on_idle": "suspend",\n}}', 'idle_timeout_seconds=900'],
        note: 'Runloop left an idle devbox running until its time ended. Tangle stops a sandbox after at most 30 minutes without activity, even if you set nothing.',
        docs: `${DOCS}/concepts#what-counts-as-activity`,
        find: ['\\bafter_idle\\b', '\\bidle_time_seconds\\b', '\\bon_idle\\b'],
      },
      {
        id: 'suspend', label: 'Pause and continue',
        ts: ['await devbox.suspend()\nawait devbox.resume()', 'await box.stop()\nawait box.resume()'],
        py: ['devbox.suspend()\ndevbox.resume()', 'box.stop()\nbox.resume()'],
        note: 'Both keep your files and end running programs. Start your servers again after the resume.',
        docs: `${DOCS}/concepts#what-survives-a-stop`,
        find: ['\\.(?:suspend|awaitSuspended|await_suspended|awaitRunning|await_running|resumeAsync|resume_async)\\(', '\\.resume\\('],
      },
      {
        id: 'shutdown', label: 'Delete a machine',
        ts: ['await devbox.shutdown()', 'await box.delete()'],
        py: ['devbox.shutdown()', 'box.delete()'],
        docs: `${DOCS}/lifecycle`,
        find: ['\\.shutdown\\('],
      },
      {
        id: 'metadata', label: 'Your own labels',
        ts: ['metadata: { project: "checkout" }', 'metadata: { project: "checkout" }'],
        py: ['metadata={"project": "checkout"}', 'metadata={"project": "checkout"}'],
        docs: `${DOCS}/lifecycle`,
        find: [],
      },
    ],
  },
  {
    title: 'Commands',
    moves: [
      {
        id: 'exec', label: 'Run a command',
        ts: ['const r = await devbox.cmd.exec("npm test");\nr.exitCode; await r.stdout()', 'const r = await box.exec("npm test");\nr.exitCode; r.stdout'],
        py: ['r = devbox.cmd.exec("npm test")\nr.exit_code, r.stdout()', 'r = box.exec("npm test")\nr.exit_code, r.stdout'],
        note: '`stdout` is text here, not a call. A command gets 30 seconds unless you pass `timeoutMs`, and 10 minutes at most. Python puts error output into `stdout` too.',
        docs: `${DOCS}/commands`,
        find: ['\\bcmd\\.exec\\(', '\\b(?:executeSync|execute_sync|executeAndAwaitCompletion|execute_and_await_completion)\\('],
      },
      {
        id: 'exec-async', label: 'Run something long and read along',
        ts: ['const run = await devbox.cmd.execAsync(\n  "npm start", { stdout: print });\nawait run.kill()', 'const run = await box.process.spawn("npm start");\nfor await (const text of run.stdout())\n  console.log(text);\nawait run.kill()'],
        py: ['run = devbox.cmd.exec_async(\n  "npm start", stdout=print)\nrun.kill()', 'run = box.process.spawn("npm start")\nfor text in run.stdout(): print(text)\nrun.kill()'],
        docs: `${DOCS}/commands#run-a-long-running-process`,
        find: ['\\bcmd\\.(?:execAsync|exec_async)\\(', '\\b(?:executeAsync|execute_async)\\('],
      },
      {
        id: 'logs', label: 'Read old output',
        ts: ['await devbox.logs()', 'for await (const entry of run.logs())\n  console.log(entry)'],
        py: ['devbox.logs()', 'for entry in run.logs(): print(entry)'],
        note: 'For programs you started with `box.process.spawn()`. `box.trace()` lists what happened to the sandbox itself.',
        docs: `${DOCS}/commands#run-a-long-running-process`,
        find: ['\\bdevbox\\.logs\\('],
      },
      {
        id: 'stdin', label: 'Type into a running program',
        ts: ['await run.sendStdIn("yes\\n")', 'const t = await box.terminals\n  .attach("main");\nt.write("yes\\n")'],
        py: ['run.send_std_in("yes\\n")', 't = box.terminals.attach("main")\nt.write("yes\\n")'],
        note: 'To hand a program its whole input at once, use `box.process.spawnExact(program, args, { stdin })`. In Python, terminals need `tangle-sandbox[gateway]`.',
        docs: `${DOCS}/terminals`,
        find: ['\\.(?:sendStdIn|send_std_in|closeStdIn|close_std_in)\\('],
      },
      {
        id: 'shell', label: 'Named shells',
        ts: ['const sh = devbox.shell("build");\nawait sh.exec("cd app");\nawait sh.exec("npm test")', 'await box.exec("npm test", {\n  cwd: "/home/agent/app",\n})'],
        py: ['sh = devbox.shell("build")\nsh.exec("cd app")\nsh.exec("npm test")', 'box.exec("npm test", ExecOptions(\n  cwd="/home/agent/app"))'],
        note: 'Runloop dropped named shells in its version 3.0.0. On Tangle each command starts fresh, so pass the folder and variables with it, or open a terminal.',
        docs: `${DOCS}/commands`,
        find: ['\\bdevbox\\.shell\\(', '\\bshell_name\\b'],
      },
      {
        id: 'pty', label: 'Terminal in the browser',
        ts: ['await runloop.api.pty.connect("main")', 'await box.terminals.attach("main")'],
        py: ['runloop.api.pty.connect(session_name="main")', 'box.terminals.attach("main")'],
        docs: `${DOCS}/terminals`,
        find: ['\\bpty\\.(?:connect|control|create)\\('],
      },
    ],
  },
  {
    title: 'Files and code',
    moves: [
      {
        id: 'text', label: 'Write and read text',
        ts: ['await devbox.file.write({\n  file_path: "a.txt", contents: "hi" });\nawait devbox.file.read({ file_path: "a.txt" })', 'await box.write("a.txt", "hi");\nawait box.read("a.txt")'],
        py: ['devbox.file.write(\n  file_path="a.txt", contents="hi")\ndevbox.file.read(file_path="a.txt")', 'box.write("a.txt", "hi")\nbox.read("a.txt")'],
        docs: `${DOCS}/files`,
        find: ['\\bfile\\.(?:write|read)\\(', '\\bdevboxes\\.(?:writeFileContents|write_file_contents|readFileContents|read_file_contents)\\('],
      },
      {
        id: 'binary', label: 'Upload and download',
        ts: ['await devbox.file.upload({ path, file });\nawait devbox.file.download({ path })', 'await box.fs.upload(localPath, path);\nawait box.fs.download(path, localPath)'],
        py: ['devbox.file.upload(path=path, file=data)\ndevbox.file.download(path=path)', 'box.fs.upload_data(path, data)\nbox.fs.download(path)'],
        docs: `${DOCS}/files`,
        find: ['\\bfile\\.(?:upload|download)\\(', '\\bdevboxes\\.(?:uploadFile|upload_file|downloadFile|download_file)\\('],
      },
      {
        id: 'code-mount', label: 'Start with a repository',
        ts: ['mounts: [{\n  type: "code_mount", token,\n  repo_owner: "acme", repo_name: "app",\n}]', 'git: {\n  url: "https://github.com/acme/app",\n  auth: { token },\n}'],
        py: ['mounts=[{\n  "type": "code_mount",\n  "repo_owner": "acme", "repo_name": "app",\n  "token": token,\n}]', 'git=GitConfig(\n  url="https://github.com/acme/app",\n  auth=GitAuth(token=token))'],
        note: 'Commands start inside the repository, not in the folder above it.',
        docs: `${DOCS}/git`,
        find: ['\\bcode_mounts?\\b', '\\brepo_owner\\b'],
      },
      {
        id: 'file-mount', label: 'Start with files in place',
        ts: ['file_mounts: { "/home/user/a.txt": "hi" }', 'await box.fs.writeMany([\n  { path: "a.txt", content: "hi" },\n])'],
        py: ['file_mounts={"/home/user/a.txt": "hi"}', 'box.write("a.txt", "hi")'],
        note: 'Write them right after the create.',
        docs: `${DOCS}/files`,
        find: ['\\bfile_mounts?\\b'],
      },
      {
        id: 'launch', label: 'Commands at the start',
        ts: ['launch_parameters: {\n  launch_commands: ["npm ci"],\n}', 'await box.exec("npm ci", {\n  timeoutMs: 300_000 })'],
        py: ['launch_parameters={\n  "launch_commands": ["npm ci"],\n}', 'box.exec("npm ci", ExecOptions(\n  timeout_ms=300_000))'],
        note: 'For setup that every sandbox needs, save a startup script on your account once.',
        docs: `${DOCS}/startup-scripts`,
        find: ['\\blaunch_commands\\b'],
      },
    ],
  },
  {
    title: 'Saved machines',
    moves: [
      {
        id: 'snapshot', label: 'Save and start copies',
        ts: ['const s = await devbox.snapshotDisk();\nconst copy = await s.createDevbox()', 'const s = await box.snapshot();\nconst copy = await client.create({\n  fromSnapshot: s.snapshotId,\n  fromSandboxId: box.id,\n})'],
        py: ['s = devbox.snapshot_disk()\ncopy = s.create_devbox()', 's = box.snapshot()\ncopy = client.create(\n  from_snapshot=s.snapshot_id,\n  from_sandbox_id=box.id)'],
        note: 'You need both ids, so store the sandbox’s id with the snapshot’s. To copy a running sandbox without a snapshot, call `box.branch(4)`.',
        docs: `${DOCS}/snapshots`,
        find: ['\\b(?:snapshotDisk|snapshot_disk)(?:Async|_async)?\\(', '\\b(?:createDevbox|create_devbox)\\(', '\\b(?:createFromSnapshot|create_from_snapshot)\\(', '\\bsnapshot_id\\b', '\\bsnapshot\\.(?:fromId|from_id|list|delete)\\('],
      },
      {
        id: 'blueprint', label: 'Your own image',
        ts: ['const b = await runloop.blueprint.create({\n  name: "tools", dockerfile });\nawait b.createDevbox()', 'const image = await Image\n  .fromDockerfile(dockerfile)\n  .build({ client: config, tag, registry });\nawait client.create({\n  environment: image.id,\n  runtime: "docker" })'],
        py: ['b = runloop.blueprint.create(\n  name="tools", dockerfile=dockerfile)\nb.create_devbox()', '# after docker build and docker push\nclient.create(\n  environment="registry.example.com/tools",\n  runtime="docker")'],
        note: 'The image goes to a registry you own. An image that is already in one needs no build: pass its address as `environment`.',
        docs: `${DOCS}/templates-gallery#build-an-image-from-a-dockerfile`,
        find: ['\\bblueprints?\\.(?:create|fromId|from_id|list|list_public|listPublic)', '\\bblueprint_(?:id|name)\\b', '\\b(?:createFromBlueprint|create_from_blueprint)', 'runloop:runloop/', '["\']runloop/[\\w.-]+["\']'],
      },
    ],
  },
  {
    title: 'Network, keys and access',
    moves: [
      {
        id: 'tunnel', label: 'Open a port to the web',
        ts: ['await devbox.net.enableTunnel({\n  auth_mode: "open" });\nawait devbox.getTunnelUrl(3000)', 'const link = await box.previewLinks\n  .create(3000);\nlink.url'],
        py: ['devbox.net.enable_tunnel(auth_mode="open")\ndevbox.get_tunnel_url(3000)', 'link = box.preview_links.create(3000)\nlink.url'],
        note: 'Your server must listen on `0.0.0.0`, and port 8080 is taken. The link is public, so an app with `auth_mode: "authenticated"` needs its own login first.',
        docs: `${DOCS}/ports-previews`,
        find: ['\\b(?:enableTunnel|enable_tunnel|removeTunnel|remove_tunnel|createTunnel|create_tunnel)\\(', '\\b(?:getTunnelUrl|get_tunnel_url|getTunnel|get_tunnel)\\(', '\\.tunnel\\.runloop\\.ai', '\\bwake_on_http\\b'],
      },
      {
        id: 'network', label: 'Limit what it can reach',
        ts: ['const p = await runloop.networkPolicy.create({\n  name: "npm", allow_all: false,\n  allowed_hostnames: [\n    "registry.npmjs.org"] })', 'egressPolicy: {\n  mode: "strict",\n  allowDomains: ["registry.npmjs.org"],\n}'],
        py: ['p = runloop.network_policy.create(\n  name="npm", allow_all=False,\n  allowed_hostnames=["registry.npmjs.org"])', 'egress_policy=EgressPolicy(\n  mode="strict",\n  allow_domains=["registry.npmjs.org"])'],
        note: 'The rule is part of each create, not a saved object with an id. `mode: "blocked"` lets nothing out.',
        docs: `${DOCS}/egress`,
        find: ['\\b(?:networkPolicy|networkPolicies|network_policy|network_policies)\\.', '\\bnetwork_policy_id\\b', '\\ballowed_hostnames\\b'],
      },
      {
        id: 'secret', label: 'Stored keys',
        ts: ['await runloop.secret.create({\n  name: "DB_URL", value });\n// create: secrets: { DB_URL: "DB_URL" }', 'await client.secrets\n  .create("DB_URL", value);\n// create: secrets: ["DB_URL"]'],
        py: ['runloop.secret.create(\n  name="DB_URL", value=value)\n# create: secrets={"DB_URL": "DB_URL"}', 'client.secrets.create("DB_URL", value)\n# create: secrets=["DB_URL"]'],
        note: 'The program sees the key under the name you stored it with.',
        docs: `${DOCS}/secrets`,
        find: ['\\brunloop(?:\\.api)?\\.secrets?\\.'],
      },
      {
        id: 'gateway', label: 'Keys the agent never sees',
        ts: ['gateways: { ANTHROPIC: {\n  gateway: gateway.id,\n  secret: "ANTHROPIC_KEY",\n} }', 'await client.secrets.create(\n  "ANTHROPIC_API_KEY", key, {\n    hosts: ["api.anthropic.com"],\n    header: "x-api-key" });\n// create: secrets: ["ANTHROPIC_API_KEY"]'],
        py: ['gateways={"ANTHROPIC": {\n  "gateway": gateway.id,\n  "secret": "ANTHROPIC_KEY",\n}}', 'client.secrets.create(\n  "ANTHROPIC_API_KEY", key, {\n    "hosts": ["api.anthropic.com"],\n    "header": "x-api-key"})\n# create: secrets=["ANTHROPIC_API_KEY"]'],
        note: 'Point your program back at the provider’s own address. It holds a placeholder, and the real key is put in on the way out.',
        docs: `${DOCS}/secrets`,
        find: ['\\bgateways\\b', '\\b(?:gatewayConfig|gateway_config)s?\\.'],
      },
      {
        id: 'env', label: 'Environment variables',
        ts: ['environment_variables: { CI: "true" }', 'env: { CI: "true" }'],
        py: ['environment_variables={"CI": "true"}', 'env={"CI": "true"}'],
        docs: `${DOCS}/sdk-typescript/client`,
        find: ['\\benvironment_variables\\b'],
      },
      {
        id: 'ssh', label: 'SSH',
        ts: ['await devbox.net.createSSHKey()', '// create: sshEnabled: true,\n//   sshPublicKeys: [key]\nawait box.ssh()'],
        py: ['devbox.net.create_ssh_key()', '# create: ssh_enabled=True,\n#   ssh_public_keys=[key]\nbox.ssh()'],
        note: 'You bring your own public key. Runloop made one for each devbox.',
        docs: `${DOCS}/terminals`,
        find: ['\\b(?:createSSHKey|create_ssh_key)\\(', '\\.ssh\\.runloop\\.ai', '\\brli devbox ssh\\b'],
      },
      {
        id: 'agent', label: 'A coding agent inside',
        ts: ['mounts: [{ type: "agent_mount", agent_name }]', 'const box = await client.create({\n  backend: { type: "claude-code" } });\nawait box.prompt("Fix the failing test")'],
        py: ['mounts=[{"type": "agent_mount", ...}]', 'box = client.create(\n  backend=BackendConfig(type="claude-code"))\nbox.prompt("Fix the failing test")'],
        note: 'Runloop removed agent mounts in 3.0.0. Here the agent is installed, and its model calls are paid from your Tangle balance.',
        docs: `${DOCS}/cloud-agents`,
        find: ['\\bagent_mount\\b', '\\brunloop\\.agents?\\.'],
      },
    ],
  },
];

/**
 * What Runloop had and Tangle doesn't, with what to do instead. Each one can cost a reader a day if they find it late.
 * @param {{ memoryGB: number, snapshots: string }} limits
 */
export const missing = ({ memoryGB, snapshots }) => [
  { id: 'import', label: 'Import of old devboxes', text: 'Runloop’s snapshots, blueprints and ids mean nothing here. Rebuild from your repository and Dockerfile.', find: [] },
  { id: 'axon', label: 'Axons and Broker', text: 'There is no shared event log, no SQL inside one and no delivery of its events to an agent. Keep that log in your own database. If you only used it to follow an agent, [sessions](https://docs.tangle.tools/sandbox/sessions) stream each turn and can be read again later.', find: ['\\baxons?\\.', '\\baxon_(?:id|event)\\b', '\\bbroker_mount\\b'] },
  { id: 'objects', label: 'Storage objects', text: 'No file store with download links that expire. Use your own S3, GCS or R2 bucket for those.', find: ['\\b(?:storageObject|storage_object)s?\\.', '\\bobject_mount\\b', '\\b(?:getDownloadUrl|get_download_url)\\('] },
  { id: 'private-link', label: 'Private links', text: 'Every preview link is open to anyone who has it. Runloop could ask for a token.', find: ['auth_mode["\']?\\s*[:=]\\s*["\']authenticated'] },
  { id: 'wake', label: 'Waking on a visit', text: 'A visit doesn’t start a stopped sandbox. Call `box.resume()` from your own server.', find: ['\\bwake_on_http\\b', '\\bresume_triggers\\b'] },
  { id: 'system', label: 'System packages after a save', text: 'Runloop saved the whole disk. Tangle saves the home folder, `/home/agent`, so build `apt` packages into an image.', find: ['\\bapt(?:-get)?\\s+install\\b'] },
  { id: 'snapshots', label: 'Snapshots without an end', text: `Runloop kept them until you deleted them. Here a sandbox holds ${snapshots}, and they go 30 days after you delete it. To keep them, [save to your own bucket](https://docs.tangle.tools/sandbox/snapshots#keep-data-after-delete-or-share-it-between-sandboxes).`, find: [] },
  { id: 'memory', label: `More than ${memoryGB} GiB of memory`, text: `Runloop offered 64 GiB. A Tangle sandbox stops at ${memoryGB}.`, find: [] },
  { id: 'arm', label: 'Arm processors', text: 'You can’t choose one.', find: ['\\barm64\\b'] },
  { id: 'evict', label: 'A call before it ends', text: 'No `onEvict()` and no commands that run just before a stop. Save your work as you go, or snapshot it.', find: ['\\b(?:onEvict|on_evict)\\(', '\\bsuspend_commands\\b'] },
  { id: 'mcp-hub', label: 'MCP Hub', text: 'No general relay for any MCP server. [Connections](https://docs.tangle.tools/sandbox/connections) give an agent your GitHub, Slack and other accounts as MCP tools.', find: ['\\b(?:mcpConfig|mcp_config)s?\\b'] },
  { id: 'benchmarks', label: 'Benchmarks and scenarios', text: 'Runloop had ended them already. It names [Harbor](https://docs.harborframework.com) as the place to go on.', find: ['\\b(?:scenarios?|benchmarks?|scorers?)\\.(?:create|start|start_run|startRun|list)\\('] },
];

/** Runloop's named sizes and what it charged an hour: https://docs.runloop.ai/docs/devboxes/configuration/sizes */
export const SIZES_SRC = 'https://docs.runloop.ai/docs/devboxes/configuration/sizes';
export const SIZES = [
  { name: 'X_SMALL', was: '0.5 CPU, 1 GB, 4 GB disk', usd: 0.0806, cpu: 1, memoryGB: 1, diskGB: 4 },
  { name: 'SMALL', was: '1 CPU, 2 GB, 4 GB disk', usd: 0.1598, cpu: 1, memoryGB: 2, diskGB: 4 },
  { name: 'MEDIUM', was: '2 CPU, 4 GB, 8 GB disk', usd: 0.3195, cpu: 2, memoryGB: 4, diskGB: 8 },
  { name: 'LARGE', was: '2 CPU, 8 GB, 16 GB disk', usd: 0.4231, cpu: 2, memoryGB: 8, diskGB: 16 },
  { name: 'X_LARGE', was: '4 CPU, 16 GB, 16 GB disk', usd: 0.8407, cpu: 4, memoryGB: 16, diskGB: 16 },
  { name: 'XX_LARGE', was: '8 CPU, 32 GB, 16 GB disk', usd: 1.676, cpu: 8, memoryGB: 32, diskGB: 16 },
];
