// Anonymous play counter. Sends only: game name, mode. No cookie, no ID, no personal data.
// (The server adds the country and the date.) Does nothing in development.
const ALLOWED = ['timer', 'higherlower', 'digitcode', 'letterhunt', 'gemlock', 'bingo', 'tictactoe', 'sudoku', 'runner', 'room'];
export function track(game, mode) {
  if (!import.meta.env.PROD || !ALLOWED.includes(game)) return;
  try {
    const body = JSON.stringify({ game, mode: String(mode || '').slice(0, 8) });
    if (!navigator.sendBeacon?.('/api/hit', new Blob([body], { type: 'application/json' }))) {
      fetch('/api/hit', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'application/json' } }).catch(() => {});
    }
  } catch { /* analytics must never break the game */ }
}
