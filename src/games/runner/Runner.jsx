import { useEffect, useRef, useState } from 'react';
import Header from '../../components/Header.jsx';
import Confetti from '../../components/Confetti.jsx';
import AdSlot from '../../components/AdSlot.jsx';
import { RulesButton } from '../../components/RulesSheet.jsx';
import { Gem } from '../gemlock.jsx';
import { APP_NAME } from '../../config.js';
import { useSettings } from '../../ctx.js';
import { sfx, haptic } from '../../lib/audio.js';
import { shareLink } from '../../lib/share.js';
import { todayKey } from '../../lib/timing.js';
import { newRun, step, score, meters, visAt, hashSeed, randomKey, STEP, F_JUMP, F_GEM, F_DGEM, F_DEAD, F_BEAT } from './engine.js';
import { draw, updateFx, newFx, crash, pop, W } from './draw.js';

const rankFor = (s) => (s < 250 ? 'Warm-up' : s < 700 ? 'Nice run' : s < 1500 ? 'In the zone' : 'Blind master');

// Blind Runner. `seedKey` decides the course: the same key is always the same course.
export default function Runner({ seedKey, random, challenge, data, onRecord, onExit }) {
  const { settings } = useSettings();
  const [key, setKey] = useState(seedKey);
  const [phase, setPhaseState] = useState('ready'); // ready | play | paused | count | over
  const [res, setRes] = useState(null);
  const [note, setNote] = useState('');

  const phaseRef = useRef('ready');
  const runRef = useRef(null);
  const runKey = useRef(null);
  const fxRef = useRef(newFx());
  const jumpRef = useRef(false);
  const cvsRef = useRef(null);
  const wrapRef = useRef(null);
  const sizeRef = useRef({ ppu: 1, h: 480 });
  const scoreEl = useRef(null);
  const gemEl = useRef(null);
  const hud = useRef({ s: -1, g: -1 });
  const timer = useRef(0);
  const reduce = useRef(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const props = useRef({});

  const daily = key === todayKey();
  props.current = { data, key, daily, challenge, cue: settings.cue !== false, onRecord };

  if (runKey.current !== key) {
    runKey.current = key;
    runRef.current = newRun(hashSeed(key));
    fxRef.current = newFx();
    hud.current = { s: -1, g: -1 };
  }

  const setPhase = (p) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  // ---- input ----
  const press = () => {
    const p = phaseRef.current;
    if (p === 'play') jumpRef.current = true;
    else if (p === 'ready') {
      setPhase('play');
      sfx.start();
      haptic(12);
    }
  };
  const pause = () => {
    if (phaseRef.current === 'play' || phaseRef.current === 'count') {
      clearTimeout(timer.current);
      setPhase('paused');
    }
  };
  const resume = () => {
    sfx.select();
    setPhase('count');
    timer.current = setTimeout(() => phaseRef.current === 'count' && setPhase('play'), 1200);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (!e.repeat) press();
      } else if (e.code === 'Escape' || e.code === 'KeyP') pause();
    };
    const onHide = () => document.hidden && pause();
    window.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('blur', pause);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('blur', pause);
      clearTimeout(timer.current);
    };
  }, []);

  // ---- canvas size follows the screen (phones in any shape, rotation, browser bars) ----
  useEffect(() => {
    const wrap = wrapRef.current;
    const cv = cvsRef.current;
    const fit = () => {
      const cw = wrap.clientWidth;
      const ch = wrap.clientHeight;
      if (!cw || !ch) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      cv.width = Math.round(cw * dpr);
      cv.height = Math.round(ch * dpr);
      const ppu = cv.width / W;
      sizeRef.current = { ppu, h: cv.height / ppu };
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // ---- game loop: fixed 60 steps a second, drawn every screen frame ----
  useEffect(() => {
    const ctx = cvsRef.current.getContext('2d', { alpha: false });
    let raf = 0;
    let last = 0;
    let acc = 0;
    let wasDark = false;
    const t0 = performance.now();

    const die = (run) => {
      const P = props.current;
      setPhase('over');
      sfx.crash();
      haptic([40, 30, 70]);
      crash(fxRef.current, run.h, reduce.current);
      const sc = score(run);
      const prev = P.data.runner.best;
      setNote('');
      setRes({ score: sc, meters: meters(run), gems: run.gems, dgems: run.dgems, isBest: sc > prev });
      P.onRecord(sc, P.key, P.daily);
    };

    const frame = (ts) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, last ? (ts - last) / 1000 : 0.016);
      last = ts;
      const run = runRef.current;
      const fx = fxRef.current;
      const P = props.current;
      const playing = phaseRef.current === 'play';

      if (playing) {
        acc += dt;
        while (acc >= STEP && !run.dead) {
          acc -= STEP;
          const f = step(run, jumpRef.current);
          jumpRef.current = false;
          if (f & F_JUMP) {
            sfx.jump();
            haptic(6);
          }
          if (f & F_GEM) {
            sfx.gem();
            pop(fx, run.h, '+10', false);
          }
          if (f & F_DGEM) {
            sfx.gem2();
            haptic(12);
            pop(fx, run.h, '+25', true);
          }
          const dark = visAt(run.course, run.dist) < 0.3;
          if (dark !== wasDark) {
            wasDark = dark;
            if (dark) sfx.pass();
            else sfx.turn();
          }
          if (f & F_BEAT && dark && P.cue) sfx.tick();
          if (f & F_DEAD) {
            die(run);
            break;
          }
        }
      } else acc = 0;

      updateFx(fx, dt);
      const sz = sizeRef.current;
      draw(ctx, {
        run,
        fx,
        h: sz.h,
        ppu: sz.ppu,
        a: playing ? Math.min(1, acc / STEP) : 1,
        t: (performance.now() - t0) / 1000,
        challenge: P.challenge,
        dead: run.dead,
        live: phaseRef.current !== 'ready' && !run.dead,
        reduce: reduce.current,
      });

      const hd = hud.current;
      const sc = score(run);
      if (sc !== hd.s && scoreEl.current) {
        hd.s = sc;
        scoreEl.current.textContent = sc;
      }
      if (run.gems !== hd.g && gemEl.current) {
        hd.g = run.gems;
        gemEl.current.textContent = run.gems;
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  function again() {
    sfx.start();
    clearTimeout(timer.current);
    const k = random ? randomKey() : key;
    runKey.current = k;
    runRef.current = newRun(hashSeed(k));
    fxRef.current = newFx();
    hud.current = { s: -1, g: -1 };
    jumpRef.current = false;
    setKey(k);
    setRes(null);
    setNote('');
    setPhase('ready');
  }

  async function share() {
    const url = `${location.origin}/?c=${key}.${res.score}.${res.meters}`;
    const r = await shareLink(`I scored ${res.score} in ${APP_NAME} (Blind Runner). Run the same course and beat me!`, url);
    setNote(r === 'copied' ? 'Link copied. Send it to a friend.' : r === 'failed' ? 'Could not share' : '');
  }

  const stop = (e) => e.stopPropagation();
  const best = data.runner.best;
  const title = challenge ? 'Challenge' : daily ? 'Daily course' : 'Blind Runner';

  return (
    <section className="screen runscreen" style={{ '--accent': '#00E5FF' }}>
      <Header
        title={title}
        onBack={phase === 'play' || phase === 'count' ? null : onExit}
        right={
          phase === 'play' || phase === 'count' ? (
            <button className="iconbtn" aria-label="Pause" onClick={() => { sfx.select(); pause(); }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M9 6v12M15 6v12" /></svg>
            </button>
          ) : (
            <RulesButton gameId="runner" />
          )
        }
      />

      <div className="runhud" aria-live="off">
        <div>
          <small>Score</small>
          <b ref={scoreEl}>0</b>
        </div>
        <div className="rgems" aria-label="Gems collected">
          <Gem i={3} size={20} />
          <b ref={gemEl}>0</b>
        </div>
        <div className="right">
          <small>Best</small>
          <b>{best}</b>
        </div>
      </div>

      <div className="runwrap" ref={wrapRef} onPointerDown={(e) => { e.preventDefault(); press(); }} onContextMenu={(e) => e.preventDefault()}>
        <canvas ref={cvsRef} className="runcanvas" role="img" aria-label="Blind Runner game. Tap to jump." />

        {phase === 'ready' && (
          <div className="runover ready">
            <span className="readyorb" aria-hidden="true" />
            <strong>Tap to start</strong>
            <p>Tap to jump. Grab gems. When the lights go out, keep the beat.</p>
            {challenge && <span className="badge">Beat {challenge.score} to win</span>}
          </div>
        )}

        {phase === 'paused' && (
          <div className="runover dim" onPointerDown={stop}>
            <h2 className="bigtxt">Paused</h2>
            <div className="actions">
              <button className="btn" onClick={resume}>Resume</button>
              <button className="btn ghost" onClick={onExit}>Quit</button>
            </div>
          </div>
        )}

        {phase === 'count' && (
          <div className="runover">
            <span className="readyorb go" aria-hidden="true" />
            <strong>Get ready</strong>
          </div>
        )}

        {phase === 'over' && res?.isBest && <Confetti />}
        {phase === 'over' && res && (
          <div className="runover dim late" onPointerDown={stop}>
            <div className="rbody">
              <h2 className="bigtxt">{res.isBest ? 'New best' : rankFor(res.score)}</h2>
              <div className="reveal">{res.score}</div>
              <div className="rstats">
                <div><b>{res.meters}</b><small>metres</small></div>
                <div><b>{res.gems}</b><small>gems</small></div>
                <div><b>{res.dgems}</b><small>in the dark</small></div>
              </div>
              {challenge && (
                <p className="hint">
                  {res.score > challenge.score ? <>You beat their <strong>{challenge.score}</strong>.</> : <>You are <strong>{challenge.score - res.score}</strong> short of their {challenge.score}.</>}
                </p>
              )}
              <div className="actions">
                <button className="btn" onClick={again}>{challenge || !random ? 'Run again' : 'New course'}</button>
                <button className="btn ghost" onClick={share}>Challenge a friend</button>
                <button className="btn ghost" onClick={onExit}>Home</button>
              </div>
              {note && <p className="hint">{note}</p>}
              <AdSlot />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
