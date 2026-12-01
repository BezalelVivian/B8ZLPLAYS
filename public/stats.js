const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function table(title, rows, label) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return `<h2>${title}</h2><table>${rows.map((r) => `<tr><td>${esc(r[label])}</td><td>${r.n}</td><td style="width:40%"><div class="bar" style="width:${(r.n / max) * 100}%"></div></td></tr>`).join('')}</table>`;
}
async function load() {
  const key = $('k').value || sessionStorage.getItem('sk') || '';
  $('msg').textContent = 'Loading…';
  const r = await fetch('/api/stats', { headers: { 'x-stats-key': key } });
  if (!r.ok) { $('msg').textContent = r.status === 403 ? 'Wrong key.' : 'Not set up yet: see the README (analytics).'; return; }
  sessionStorage.setItem('sk', key);
  const d = await r.json();
  const total = d.byDay.reduce((a, x) => a + x.n, 0);
  $('msg').textContent = `${total} game starts since ${d.since}`;
  $('out').innerHTML = table('By day', d.byDay, 'day') + table('By game', d.byGame, 'game') + table('By mode', d.byMode, 'mode') + table('By country', d.byCountry, 'country');
}
$('go').onclick = load;
if (sessionStorage.getItem('sk')) load();
