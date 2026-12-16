/* Guardiano di avvio CSP-safe: evita schermate bianche silenziose in caso di errori ES Modules o IndexedDB */
(function () {
  function showBootError(title, detail) {
    var box = document.getElementById('boot-error');
    if (!box) return;
    box.hidden = false;
    box.textContent = '';

    var h = document.createElement('strong');
    h.textContent = title;
    box.appendChild(h);

    var p = document.createElement('p');
    p.style.margin = '6px 0 10px';
    p.textContent = detail || 'Errore imprevisto durante il caricamento dell\'app.';
    box.appendChild(p);

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-sm btn-danger';
    btn.textContent = 'Ricarica applicazione';
    btn.addEventListener('click', function () {
      window.location.reload();
    });
    box.appendChild(btn);
  }

  window.addEventListener('error', function (e) {
    if (window.__IDROKIT_BOOTED__) return;
    showBootError('Errore di avvio IdroKit', e.message || String(e.error || ''));
  });

  window.addEventListener('unhandledrejection', function (e) {
    if (window.__IDROKIT_BOOTED__) return;
    var reason = e.reason && e.reason.message ? e.reason.message : String(e.reason || '');
    showBootError('Errore inizializzazione IdroKit', reason);
  });
})();
