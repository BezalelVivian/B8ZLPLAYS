const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round' };

export function GameIcon({ id, size = 34 }) {
  const common = { width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': true, ...P };
  switch (id) {
    case 'timer':
      return (
        <svg {...common}>
          <circle cx="12" cy="13.5" r="7.5" />
          <path d="M12 9.5v4.3l2.8 1.7M9.5 2.5h5M12 2.5v3.5" />
        </svg>
      );
    case 'higherlower':
      return (
        <svg {...common}>
          <path d="M7.5 20V5M7.5 5 4 8.8M7.5 5l3.5 3.8" />
          <path d="M16.5 4v15M16.5 19l-3.5-3.8M16.5 19l3.5-3.8" />
        </svg>
      );
    case 'digitcode':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
          <path d="M8.5 8.5h.01M12 8.5h.01M15.5 8.5h.01M8.5 12h.01M12 12h.01M15.5 12h.01M8.5 15.5h.01M12 15.5h.01M15.5 15.5h.01" strokeWidth="2.6" />
        </svg>
      );
    case 'letterhunt':
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 5 5M8 13l2.5-6L13 13M8.9 11.2h3.2" />
        </svg>
      );
    case 'bingo':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
          <path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17" />
          <path d="m5.2 5.2 2.4 2.4M7.6 5.2 5.2 7.6M16.4 16.4l2.4 2.4M18.8 16.4l-2.4 2.4" />
        </svg>
      );
    case 'gemlock':
      return (
        <svg {...common}>
          <path d="M6.5 4h11l3.5 5-9 11L3 9l3.5-5Z" />
          <path d="M3 9h18M9.5 4 8 9l4 11 4-11-1.5-5" />
        </svg>
      );
    case 'tictactoe':
      return (
        <svg {...common}>
          <path d="M9 3.5v17M15 3.5v17M3.5 9h17M3.5 15h17" />
          <path d="m4.6 4.6 3 3M7.6 4.6l-3 3" strokeWidth="1.7" />
          <circle cx="12" cy="12" r="1.9" strokeWidth="1.7" />
        </svg>
      );
    case 'sudoku':
      return (
        <svg {...common}>
          <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
          <path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17" />
          <path d="M5.4 7.2h2M16.6 12.2h2M11 17.6h2" strokeWidth="2.4" />
        </svg>
      );
    case 'runner':
      return (
        <svg {...common}>
          <circle cx="8.5" cy="12" r="3.6" />
          <path d="M2.5 19.5h19M14 19.5l3.2-8 3.2 8M2.8 8.4h2M2 11.4h1.4" />
        </svg>
      );
    default:
      return null;
  }
}

export const Icon = {
  back: (
    <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="m15 5-7 7 7 7" /></svg>
  ),
  sound: (
    <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4ZM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /></svg>
  ),
  mute: (
    <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5H4ZM16 9.5l5 5M21 9.5l-5 5" /></svg>
  ),
  minus: (
    <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="M5 12h14" /></svg>
  ),
  plus: (
    <svg width="20" height="20" viewBox="0 0 24 24" {...P}><path d="M12 5v14M5 12h14" /></svg>
  ),
  lock: (
    <svg width="44" height="44" viewBox="0 0 24 24" {...P}><rect x="5" y="10.5" width="14" height="10" rx="3" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" /></svg>
  ),
  share: (
    <svg width="18" height="18" viewBox="0 0 24 24" {...P}><path d="M12 15V4M8 7.5 12 4l4 3.5M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" /></svg>
  ),
  user: (
    <svg width="16" height="16" viewBox="0 0 24 24" {...P}><circle cx="12" cy="8" r="3.8" /><path d="M4.5 20a7.5 7.5 0 0 1 15 0" /></svg>
  ),
};
