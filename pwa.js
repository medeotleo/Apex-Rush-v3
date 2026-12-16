/* Installazione come app + salvataggi.
   1) service worker (sw.js): dopo il primo avvio il gioco funziona anche senza rete; si registra solo su https/localhost e fuori da iframe.
   2) navigator.storage.persist(): chiede al browser di non cancellare i dati del gioco (localStorage, chiavi apex.*) quando c'è poco spazio.
   3) Backup: Impostazioni → «Backup / restore» mostra tutti i dati salvati come testo da copiare (ad esempio nelle Note) e li rimette a posto incollandolo. */
(() => {
  const $ = id => document.getElementById(id);
  const secure = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if ('serviceWorker' in navigator && secure && window.top === window.self) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {}

  function dump() {
    const data = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('apex.') === 0) data[k] = localStorage.getItem(k); } } catch (e) {}
    return JSON.stringify({ app: 'apex-rush', v: 1, saved: new Date().toISOString(), data });
  }
  function restore(text) {
    let o; try { o = JSON.parse(text); } catch (e) { return 'This is not a valid backup (the text is incomplete or was changed).'; }
    if (!o || o.app !== 'apex-rush' || !o.data || typeof o.data !== 'object') return 'This is not an Apex Rush backup.';
    const keys = Object.keys(o.data).filter(k => k.indexOf('apex.') === 0 && typeof o.data[k] === 'string');
    if (!keys.length) return 'The backup is empty.';
    try { keys.forEach(k => localStorage.setItem(k, o.data[k])); } catch (e) { return 'Could not write the data on this device.'; }
    return null;
  }
  const open = on => { const s = $('backup'); if (s) s.classList.toggle('hidden', !on); };
  const msg = t => { const m = $('bkMsg'); if (m) m.textContent = t || ''; };
  document.addEventListener('DOMContentLoaded', () => {
    const b = $('btnBackup'); if (!b) return;
    b.addEventListener('click', () => { $('bkText').value = dump(); msg('Backup ready: tap Copy and keep the text somewhere safe (for example in Notes).'); open(true); });
    $('bkClose').addEventListener('click', () => open(false));
    $('bkCopy').addEventListener('click', () => {
      const t = $('bkText'); t.value = dump(); t.focus(); t.select(); t.setSelectionRange(0, t.value.length);
      let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
      if (!ok && navigator.clipboard) navigator.clipboard.writeText(t.value).then(() => msg('Copied.'), () => msg('Select the text and copy it by hand.'));
      else msg(ok ? 'Copied.' : 'Select the text and copy it by hand.');
    });
    $('bkLoad').addEventListener('click', () => {
      const err = restore($('bkText').value.trim());
      if (err) { msg(err); return; }
      msg('Restored. Reloading…'); setTimeout(() => location.reload(), 500);
    });
  });
})();
