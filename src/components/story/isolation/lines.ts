// The two recorded terminals behind "Run whoami." and "It can use the key. Not read it." Text is verbatim.
export const WHO = { prompt: 'machine $', cmd: 'whoami', out: 'agent' };

export const LS = { prompt: 'agent $', cmd: 'ls .ssh .aws' };
export const MISSING = [
  { file: '.ssh', line: "ls: cannot access '.ssh': No such file or directory" },
  { file: '.aws', line: "ls: cannot access '.aws': No such file or directory" },
];
export const ECHO = { prompt: 'agent $', cmd: 'echo $TANGLE_API_KEY | cut -c1-6', out: 'proxy-' };
export const CURL = {
  prompt: 'agent $',
  cmd: 'curl -so /dev/null -w "%{http_code}\\n" --json @p.json -H "Authorization: Bearer $TANGLE_API_KEY" $TANGLE_ROUTER_BASE_URL/chat/completions',
  out: '200',
};
