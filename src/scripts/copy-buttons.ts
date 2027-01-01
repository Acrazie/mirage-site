export function initCopyButtons(scope: ParentNode = document): void {
  const copyButtons = Array.from(scope.querySelectorAll<HTMLButtonElement>('[data-copy-btn]'));
  for (const button of copyButtons) {
    let resetTimer: number | undefined;
    button.addEventListener('click', async () => {
      const text = button.dataset.copyText ?? '';
      const group = button.closest('.cmd-group');
      const status = group?.querySelector<HTMLElement>('[data-copy-status]');

      if (resetTimer !== undefined) {
        window.clearTimeout(resetTimer);
      }

      try {
        if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
          throw new Error('Clipboard API unavailable');
        }
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied';
        if (status) {
          status.textContent = 'Copied to clipboard.';
        }
        resetTimer = window.setTimeout(() => {
          button.textContent = 'Copy';
          if (status) status.textContent = '';
        }, 2000);
      } catch {
        button.textContent = 'Copy manually';
        if (status) {
          status.textContent = 'Clipboard unavailable or blocked. Select the text above and copy it manually.';
        }
        resetTimer = window.setTimeout(() => {
          button.textContent = 'Copy';
        }, 3500);
      }
    });
  }
}
