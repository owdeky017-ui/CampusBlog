function renderTabFromHash() {
  const target = document.getElementById('tab-content');
  if (!target) {
    return;
  }
  const tab = decodeURIComponent(location.hash.replace('#', '')) || 'overview';
  // Mitigates DOM-based XSS: textContent inserts plain text instead of parsing HTML
  target.textContent = 'Showing: ' + tab;
}

window.addEventListener('DOMContentLoaded', renderTabFromHash);
window.addEventListener('hashchange', renderTabFromHash);