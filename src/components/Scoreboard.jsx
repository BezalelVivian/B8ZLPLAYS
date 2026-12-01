// Players, points, who keeps the secret and whose turn it is.
export default function Scoreboard({ names, wins, keeper = -1, turn = null, me = null, turnLabel = 'guessing' }) {
  return (
    <div className="pbar" role="list">
      {names.map((nm, i) => (
        <div
          key={i}
          role="listitem"
          className={`pchip ${turn === i ? 'turn' : ''} ${keeper === i ? 'keeper' : ''}`}
        >
          <span className="pname">{nm}{me === i ? ' (you)' : ''}</span>
          <b>{wins[i] ?? 0}</b>
          {keeper === i && <small>keeper</small>}
          {turn === i && <small>{turnLabel}</small>}
        </div>
      ))}
    </div>
  );
}
