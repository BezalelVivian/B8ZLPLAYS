import { ALL } from '../games/registry.js';

export default function GameMenu({ gameId, onBack, onSolo, onLocal, onOnline }) {
  const game = ALL.find((g) => g.id === gameId);
  const isTimer = gameId === 'timer';
  return (
    <section className="screen">
      <header className="top">
        <button className="chip" onClick={onBack}>Back</button>
        <h1 className="logo small">{game.name}</h1>
      </header>
      <div className="gicon big">{game.icon}</div>
      <p className="sub">{game.rules}</p>
      <div className="stack">
        {isTimer && <button className="card wide" onClick={onSolo}>Solo practice</button>}
        <button className="card wide" onClick={onLocal}>
          {isTimer ? 'Duel on this phone' : 'Play on this phone'}
        </button>
        <button className="card wide" onClick={onOnline}>
          {isTimer ? 'Duel online (room code)' : 'Play online (room code)'}
        </button>
      </div>
      <p className="hint">Online rooms are private: you share a code, no strangers.</p>
    </section>
  );
}
