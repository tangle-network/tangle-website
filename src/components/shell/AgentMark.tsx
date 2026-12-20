export default function AgentMark({id}: {id: string}) {
  const extension = id === 'codex' ? 'png' : 'svg';
  return <img className="conductor-agent-mark" src={`/images/harness/${id}.${extension}`} alt="" width="20" height="20"/>;
}
