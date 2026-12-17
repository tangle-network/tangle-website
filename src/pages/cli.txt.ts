import { help } from '../data/cli-help.json';

export function GET() {
  return new Response(help[''], { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
