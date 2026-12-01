const KEY = 'blindtimer:v1';
const soloDefault = { best: null, played: 0, wins: 0 };
const defaults = {
  settings: { sound: true, vibration: true, name: '', cue: true },
  bests: {},
  history: [],
  daily: { lastDate: null, streak: 0, last: null },
  rulesSeen: {},
  runner: { best: 0, played: 0, daily: { key: null, best: 0 } },
  solo: { higherlower: soloDefault, digitcode: soloDefault, letterhunt: soloDefault, gemlock: soloDefault, bingo: soloDefault },
};

export function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      ...defaults,
      ...saved,
      settings: { ...defaults.settings, ...saved.settings },
      daily: { ...defaults.daily, ...saved.daily },
      solo: { ...defaults.solo, ...saved.solo },
      runner: { ...defaults.runner, ...saved.runner, daily: { ...defaults.runner.daily, ...saved.runner?.daily } },
      rulesSeen: { ...saved.rulesSeen },
    };
  } catch {
    return defaults;
  }
}

export function save(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* storage unavailable, ignore */
  }
}

export const cleanName = (s) => (s || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 12);
