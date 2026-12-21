const shapes = {
  check:'<path d="m5 12 4 4 10-10" stroke-width="2.8"/>',
  plus:'<path d="M12 5v14M5 12h14" stroke-width="2.5"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  restart:'<path d="M4 4v6h6M4 10a8.3 8.3 0 1 1 .8 6"/>',
  mountain:'<path d="m3 19 7-11 5 7 3-4 4 8H3Z"/><circle cx="17.5" cy="5.5" r="2"/>',
  flower:'<path d="M12 12C3 10 5 3 9 5c1-5 8-4 7 1 5-1 6 6 1 8 3 5-3 9-6 4-5 3-9-3-5-6 1-1 3-1 6 0Z"/><circle cx="12" cy="11.5" r="1"/>',
  play:'<path fill="currentColor" stroke="none" d="M8 5a1 1 0 0 0-1 1v12a1 1 0 0 0 1.53.85l10-6a1 1 0 0 0 0-1.7l-10-6A1 1 0 0 0 8 5Z"/>',
  sound:'<path d="M3 9h4l4-4v14l-4-4H3zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>',
  mute:'<path d="M3 9h4l4-4v14l-4-4H3zm12 0 6 6m0-6-6 6"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 4.1 1.9c-1.1.8-1.6 1.3-1.6 2.6m0 3h.01"/>',
  touch:'<path d="M9 13V5a1.5 1.5 0 1 1 3 0v5l5 1a3 3 0 0 1 2.5 3.5L19 20H9l-4-5a1.5 1.5 0 0 1 2.2-2L9 15"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m15.6 8.4-2 5.2-5.2 2 2-5.2 5.2-2Z"/>',
  star:'<path fill="currentColor" stroke="none" d="m12 2 3.04 6.16 6.8.99-4.92 4.8 1.16 6.78L12 17.53l-6.08 3.2 1.16-6.78L2.16 9.15l6.8-.99L12 2Z"/>',
  map:'<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15"/>',
  home:'<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  pause:'<path d="M9 5v14m6-14v14" stroke-width="3"/>',
  move:'<path d="M12 2v3m0 14v3M2 12h3m14 0h3"/><circle cx="12" cy="12" r="3"/>',
  jump:'<path d="M3 18h18M6 14l6-9 6 9m-6-9v9"/>',
  rainbow:'<path d="M3 17v-2a9 9 0 0 1 18 0v2" stroke="#f88589"/><path d="M6 17v-2a6 6 0 0 1 12 0v2" stroke="#ffd484"/><path d="M9 17v-2a3 3 0 0 1 6 0v2" stroke="#a9edd3"/>',
  heart:'<path d="M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6l-8 8Z"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  crystal:'<path d="m12 2 6 6v8l-6 6-6-6V8l6-6zM6 8l6 3 6-3m-6 3v11"/>',
  pearl:'<circle cx="12" cy="12" r="7"/><path d="M8 11a4 4 0 0 1 4-3"/>',
  shoe:'<path d="M7 4 4 5v7a8 8 0 1 0 16 0V5l-3-1v8a5 5 0 1 1-10 0V4Z"/>',
  chest:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 11h18m-9 0v3"/>'
};
window.icon = (name) => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + shapes[name] + '</svg>';
document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = window.icon(el.dataset.icon); });
