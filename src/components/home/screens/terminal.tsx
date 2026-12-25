import { TerminalView, type TerminalSession } from '@tangle-network/sandbox-ui/terminal';

const ignore = async () => {};

/** The shared terminal scrolls by wheel only, so a finger's travel is passed on as one. At either end the page scrolls instead. */
function followFinger(terminal: HTMLElement | null) {
  let last = 0;
  terminal?.addEventListener('touchstart', (event) => { last = event.touches[0].clientY; }, { passive: true });
  terminal?.addEventListener('touchmove', (event) => {
    const { clientY } = event.touches[0], wheel = new WheelEvent('wheel', { deltaY: (last - clientY) * 2, bubbles: true, cancelable: true });
    last = clientY;
    if (!event.target!.dispatchEvent(wheel) && event.cancelable) event.preventDefault();
  }, { passive: false });
}

/** The whole session as OpenCode drew it, at the width that fits. It is a record: it scrolls and copies, and typing does nothing. */
export default async function terminal(view: HTMLElement) {
  const wide = view.clientWidth > 620;
  const { default: text } = await (wide ? import('./terminal-76.txt?raw') : import('./terminal-40.txt?raw'));
  const session: TerminalSession = {
    isConnected: true, error: null, sendCommand: ignore, resizeTerminal: ignore, reconnect() {},
    subscribeData(show) { show(text.replaceAll('\n', '\r\n')); return () => {}; }, // the recording ends its lines with \n only; a terminal needs both
  };
  // A live shell needs Tab and Control-C. Here Tab moves on through the page and Control-C copies.
  return <div ref={followFinger} className="h-full p-2" style={{ background: '#0a0a0a' }}
    onKeyDownCapture={(event) => { if (event.key === 'Tab' || (event.ctrlKey && event.key === 'c')) event.stopPropagation(); }}>
    <TerminalView session={session} apiUrl="" token="" fontSize={wide ? 13 : 12} theme={{ background: '#0a0a0a' }} />
  </div>;
}
