document.addEventListener('DOMContentLoaded', loadSettings);
document.getElementById('saveBtn').addEventListener('click', saveSettings);

function loadSettings() {
  chrome.storage.local.get(['mwApiKey', 'showFloatingIcon'], (result) => {
    const apiKey = result.mwApiKey || '';
    const showFloatingIcon = result.showFloatingIcon || false;

    document.getElementById('apiKey').value = apiKey;
    document.getElementById('showFloatingIcon').checked = showFloatingIcon;
  });
}

function saveSettings() {
  const apiKey = document.getElementById('apiKey').value.trim();
  const showFloatingIcon = document.getElementById('showFloatingIcon').checked;

  if (!apiKey) {
    showStatus('Please enter an API key.', 'error');
    return;
  }

  chrome.storage.local.set({
    mwApiKey: apiKey,
    showFloatingIcon: showFloatingIcon
  }, () => {
    showStatus('Saved!', 'success');
  });
}

function showStatus(message, type) {
  const statusEl = document.getElementById('status');
  statusEl.textContent = message;
  statusEl.className = `status-message status-${type}`;

  setTimeout(() => {
    statusEl.textContent = '';
    statusEl.className = 'status-message';
  }, 2000);
}
