import { useEffect, useMemo, useState } from 'react';
import Hub from './components/Hub.jsx';
import GameSetup from './components/GameSetup.jsx';
import Game from './components/Game.jsx';
import Duel from './components/Duel.jsx';
import Match from './components/Match.jsx';
import Bingo from './components/Bingo.jsx';
import TicTacToe from './components/TicTacToe.jsx';
import Sudoku from './games/sudoku/Sudoku.jsx';
import { track } from './lib/track.js';
import Runner from './games/runner/Runner.jsx';
import RunnerSetup from './games/runner/RunnerSetup.jsx';
import Splash from './components/Splash.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { OnlineHost, OnlineGuest, JoinForm } from './components/Online.jsx';
import { SECRET_GAMES } from './games/registry.js';
import { SettingsCtx } from './ctx.js';
import { load, save } from './lib/storage.js';
import { warmUp, setSound, setHaptics } from './lib/audio.js';
import { dailyTarget, todayKey, yesterdayKey } from './lib/timing.js';
import { cleanCode } from './lib/codes.js';

const HOME = { name: 'hub' };

// A challenge link looks like /?c=<course>.<score>.<metres>
function parseChallenge(search) {
  const c = new URLSearchParams(search).get('c');
  const m = /^([a-z0-9-]{3,12})\.(\d{1,7})\.(\d{1,6})$/i.exec(c || '');
  return m ? { name: 'runner', seedKey: m[1], random: false, challenge: { score: +m[2], meters: +m[3] } } : null;
}

// Transport for a single device: solo, or several players sharing one phone.
const localTransport = (mode, n) => ({
  mode, n, me: 0, isHost: true,
  names: mode === 'solo' ? ['You'] : Array.from({ length: n }, (_, i) => `Player ${i + 1}`),
  send() {}, broadcast() {}, subscribe: () => () => {},
});

export default function App() {
  const [data, setData] = useState(load);
  const [view, setView] = useState(() => {
    const j = new URLSearchParams(location.search).get('join');
    return j ? { name: 'joinform', code: cleanCode(j) } : parseChallenge(location.search) || HOME;
  });

  useEffect(() => save(data), [data]);
  useEffect(() => {
    if (view.name === 'solo') track('timer', 'solo');
    else if (view.name === 'runner') track('runner', 'solo');
    else if (view.name === 'play') track(view.gameId, view.mode);
    else if (view.name === 'host') track(view.gameId, 'online');
    else if (view.name === 'join') track('room', 'join');
  }, [view]);
  useEffect(() => { setSound(data.settings.sound); setHaptics(data.settings.vibration); }, [data.settings]);

  const home = () => {
    if (location.search) history.replaceState(null, '', location.pathname);
    setView(HOME);
  };
  const go = (v) => { warmUp(); setView(v); };
  const toggle = (key) => setData((d) => ({ ...d, settings: { ...d.settings, [key]: !d.settings[key] } }));
  const ctx = useMemo(() => ({ settings: data.settings, toggle }), [data.settings]);
  const markSeen = (id) => setData((d) => (d.rulesSeen[id] ? d : { ...d, rulesSeen: { ...d.rulesSeen, [id]: true } }));
  const rememberName = (name) => name && setData((d) => ({ ...d, settings: { ...d.settings, name } }));

  const recordTimer = (target, err, elapsed, tier) =>
    setData((d) => {
      const key = target.toFixed(2);
      const bests = { ...d.bests };
      if (bests[key] === undefined || err < bests[key]) bests[key] = err;
      const history = [{ target, err, elapsed, tier, t: Date.now() }, ...d.history].slice(0, 50);
      let daily = d.daily;
      if (view.daily && d.daily.lastDate !== todayKey()) {
        const streak = d.daily.lastDate === yesterdayKey() ? d.daily.streak + 1 : 1;
        daily = { lastDate: todayKey(), streak, last: { err, elapsed, diff: elapsed - target } };
      }
      return { ...d, bests, history, daily };
    });

  const recordDailyVoid = () =>
    setData((d) => (d.daily.lastDate === todayKey() ? d : { ...d, daily: { ...d.daily, lastDate: todayKey(), last: { voided: true } } }));

  const recordRunner = (sc, key, daily) =>
    setData((d) => {
      const r = d.runner;
      const next = { ...r, played: r.played + 1, best: Math.max(r.best, sc) };
      if (daily) next.daily = { key, best: r.daily.key === key ? Math.max(r.daily.best, sc) : sc };
      return { ...d, runner: next };
    });

  const recordSolo = (id, { won, guesses }) =>
    setData((d) => {
      const cur = d.solo[id] || { best: null, played: 0, wins: 0 };
      return {
        ...d,
        solo: {
          ...d.solo,
          [id]: {
            played: cur.played + 1,
            wins: cur.wins + (won ? 1 : 0),
            best: won && (cur.best === null || guesses < cur.best) ? guesses : cur.best,
          },
        },
      };
    });

  const tp = useMemo(() => (view.name === 'play' ? localTransport(view.mode, view.n) : null), [view]);
  const { name } = view;

  return (
    <SettingsCtx.Provider value={ctx}>
      <Splash />
      <main className="app">
        <ErrorBoundary resetKey={view} onHome={home}>
        {name === 'hub' && (
          <Hub
            data={data}
            onOpen={(id) => go({ name: 'setup', gameId: id })}
            onDaily={() => go({ name: 'solo', target: dailyTarget(), isRandom: false, daily: true })}
            onJoin={() => go({ name: 'joinform', code: '' })}
          />
        )}

        {name === 'setup' && view.gameId === 'runner' && (
          <RunnerSetup data={data} onSeen={markSeen} onBack={home} onStart={(o) => go({ name: 'runner', ...o })} />
        )}

        {name === 'setup' && view.gameId !== 'runner' && (
          <GameSetup
            gameId={view.gameId}
            data={data}
            onSeen={markSeen}
            onBack={home}
            onStart={(o) => {
              if (o.mode === 'solo' && view.gameId === 'timer') go({ name: 'solo', target: o.target, isRandom: o.isRandom });
              else go({ name: 'play', gameId: view.gameId, ...o });
            }}
            onHost={(o) => { rememberName(o.playerName); go({ name: 'host', gameId: view.gameId, ...o }); }}
            onJoin={(code, nm) => { rememberName(nm); go({ name: 'join', code, nm }); }}
          />
        )}

        {name === 'runner' && (
          <Runner key={`${view.seedKey}-${view.random}`} seedKey={view.seedKey} random={view.random} challenge={view.challenge} data={data} onRecord={recordRunner} onExit={home} />
        )}

        {name === 'solo' && (
          <Game
            key={`${view.target}-${view.isRandom}`}
            initialTarget={view.target}
            isRandom={view.isRandom}
            daily={view.daily}
            data={data}
            onRecord={recordTimer}
            onVoid={recordDailyVoid}
            onExit={home}
          />
        )}

        {name === 'play' && view.gameId === 'timer' && (
          <Duel tp={tp} initialTarget={view.target} isRandom={view.isRandom} onExit={home} />
        )}
        {name === 'play' && view.gameId === 'bingo' && <Bingo tp={tp} onSoloResult={recordSolo} onExit={home} />}
        {name === 'play' && view.gameId === 'tictactoe' && <TicTacToe tp={tp} level={view.soloOpts?.level} onSoloResult={recordSolo} onExit={home} />}
        {name === 'play' && view.gameId === 'sudoku' && <Sudoku level={view.soloOpts?.level || 'easy'} onSoloResult={recordSolo} onExit={home} />}
        {name === 'play' && !['timer', 'bingo', 'tictactoe', 'sudoku'].includes(view.gameId) && (
          <Match def={SECRET_GAMES[view.gameId]} tp={tp} soloOpts={view.soloOpts} onSoloResult={recordSolo} onExit={home} />
        )}

        {name === 'host' && (
          <OnlineHost gameId={view.gameId} max={view.max} name={view.playerName} target={view.target} isRandom={view.isRandom} onExit={home} />
        )}

        {name === 'joinform' && (
          <JoinForm initialCode={view.code} initialName={data.settings.name} onBack={home} onSubmit={(code, nm) => { rememberName(nm); go({ name: 'join', code, nm }); }} />
        )}
        {name === 'join' && <OnlineGuest code={view.code} name={view.nm || data.settings.name} onExit={home} />}
        </ErrorBoundary>
      </main>
    </SettingsCtx.Provider>
  );
}
