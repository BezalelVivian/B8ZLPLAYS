import { ALL } from '../games/registry.js';
import { APP_NAME } from '../config.js';
import { todayKey, fmtDiff } from '../lib/timing.js';
import { sfx } from '../lib/audio.js';
import Header from './Header.jsx';
import { GameIcon } from './Icons.jsx';
import AdSlot from './AdSlot.jsx';

// A tiny picture of the game for the featured tile: runner, spike, gems, lights going out.
function RunnerArt() {
  return (
    <svg className="rart" viewBox="0 0 200 96" aria-hidden="true">
      <defs>
        <linearGradient id="rfade" x1="0" x2="1">
          <stop offset="0" stopColor="#00e5ff" stopOpacity="0.9" />
          <stop offset="0.62" stopColor="#00e5ff" stopOpacity="0.5" />
          <stop offset="1" stopColor="#00e5ff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="rorb" cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#d9fbff" />
          <stop offset="0.5" stopColor="#00e5ff" />
          <stop offset="1" stopColor="#009bb0" />
        </radialGradient>
      </defs>
      <path d="M0 78h200" stroke="url(#rfade)" strokeWidth="2" />
      <path d="M92 78 100 52l8 26Z" fill="rgba(255,77,109,.16)" stroke="#ff4d6d" strokeWidth="2" strokeLinejoin="round" opacity="0.95" />
      <path d="M136 78 143 58l7 20Z" fill="rgba(255,77,109,.1)" stroke="#ff4d6d" strokeWidth="2" strokeLinejoin="round" opacity="0.4" />
      <path d="M170 78 176 62l6 16Z" fill="none" stroke="#ff4d6d" strokeWidth="2" strokeLinejoin="round" opacity="0.15" />
      <g fill="#ffc53d" stroke="rgba(0,0,0,.4)" strokeWidth="1">
        <path d="m100 24 7 7-7 7-7-7Z" />
      </g>
      <circle cx="44" cy="54" r="13" fill="url(#rorb)" style={{ filter: 'drop-shadow(0 0 8px rgba(0,229,255,.8))' }} />
      <circle cx="40" cy="52" r="2" fill="#001316" />
      <circle cx="48" cy="52" r="2" fill="#001316" />
      <circle cx="32" cy="63" r="8" fill="#00e5ff" opacity="0.14" />
      <circle cx="22" cy="68" r="5" fill="#00e5ff" opacity="0.08" />
    </svg>
  );
}

export default function Hub({ data, onOpen, onDaily, onJoin }) {
  const { daily } = data;
  const playedToday = daily.lastDate === todayKey();
  return (
    <section className="screen hubscreen">
      <Header title="" />
      <div className="hero">
        <img className="brandlogo" src="/logo.png" width="640" height="210" alt="B8ZL" decoding="async" />
        <h1 className="wordmark"><span className="sr">B8ZL </span><span>PLAYS</span></h1>
        <p className="sub">Quick games for 1 to 6 players. Play on one phone, or online with a room code.</p>
      </div>

      <button className="daily" onClick={() => { sfx.start(); onDaily(); }} disabled={playedToday}>
        <span>
          <strong>Daily challenge</strong>
          <small>
            {playedToday && daily.last?.voided
              ? 'Try used today (you left the app mid-run). Back tomorrow.'
              : playedToday && daily.last
              ? `Done today: ${fmtDiff(daily.last.diff).text} ${fmtDiff(daily.last.diff).label}`
              : 'Same target for everyone. One try a day.'}
          </small>
        </span>
        <em>{daily.streak > 0 ? `${daily.streak} day streak` : 'Start a streak'}</em>
      </button>

      <div className="tiles">
        {ALL.map((g) => (
          <button key={g.id} style={{ '--accent': g.accent }} className={`tile ${g.id === 'runner' ? 'feature' : ''}`} onClick={() => { sfx.select(); onOpen(g.id); }}>
            <span className="tile-ico"><GameIcon id={g.id} size={30} /></span>
            <strong>{g.name}</strong>
            <small>{g.tagline}</small>
            {g.id === 'runner' && (
              <>
                <RunnerArt />
                <em className="newpill">New</em>
              </>
            )}
          </button>
        ))}
      </div>

      <button className="btn ghost wide" onClick={() => { sfx.select(); onJoin(); }}>Join a friend's room</button>

      <AdSlot />
      <footer className="foot"><a href="/about.html">About</a> · <a href="/privacy.html">Privacy</a><br /><small>© {new Date().getFullYear()} {APP_NAME}</small></footer>
    </section>
  );
}
