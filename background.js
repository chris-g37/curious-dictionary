chrome.commands.onCommand.addListener((command) => {
  if (command === 'open-search') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]?.id) return;
      try {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'openSearch' }, () => {
          void chrome.runtime.lastError;
        });
      } catch (e) {
        // Silently ignore — tab doesn't support content scripts
      }
    });
  }
});
