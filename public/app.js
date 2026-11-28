function renderTabFromHash() {
  const target = document.getElementById('tab-content');
  if (!target) {
    return;
  }
  const tab = decodeURIComponent(location.hash.replace('#', '')) || 'overview';
  // Deliberate DOM-based XSS: untrusted URL hash written directly into innerHTML
  target.innerHTML = 'Showing: ' + tab;
}

window.addEventListener('DOMContentLoaded', renderTabFromHash);
window.addEventListener('hashchange', renderTabFromHash);