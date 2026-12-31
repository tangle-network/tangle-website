for (const button of document.querySelectorAll<HTMLButtonElement>('[data-mcp-copy]')) {
  const code = document.getElementById(button.dataset.mcpCopy!)!;
  const label = button.querySelector('span')!;
  const original = label.textContent;
  button.hidden = false;
  let timer: number;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent ?? '');
      label.textContent = 'Copied';
    } catch {
      window.getSelection()?.selectAllChildren(code);
      label.textContent = 'Copy selection';
    }
    window.clearTimeout(timer);
    timer = window.setTimeout(() => label.textContent = original, 2400);
  });
}
