import { useSettings } from '../ctx.js';
import { Icon } from './Icons.jsx';
import { sfx } from '../lib/audio.js';

export default function Header({ title, onBack, right }) {
  const { settings, toggle } = useSettings();
  return (
    <header className="top">
      {onBack ? (
        <button className="iconbtn" aria-label="Back" onClick={() => { sfx.back(); onBack(); }}>{Icon.back}</button>
      ) : (
        <span />
      )}
      <h1 className="ttl">{title}</h1>
      <div className="topright">
        {right}
        <button
          className="iconbtn"
          aria-label={settings.sound ? 'Mute sounds' : 'Unmute sounds'}
          onClick={() => toggle('sound')}
        >
          {settings.sound ? Icon.sound : Icon.mute}
        </button>
      </div>
    </header>
  );
}
