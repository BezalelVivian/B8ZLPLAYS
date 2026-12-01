import higherlower from './higherlower.jsx';
import digitcode from './digitcode.jsx';
import letterhunt from './letterhunt.jsx';
import gemlock from './gemlock.jsx';

export const SECRET_GAMES = { higherlower, digitcode, letterhunt, gemlock };

const ROUNDS = [
  'Each round has one KEEPER (who knows the secret). Everyone else is a GUESSER.',
  'After every round the keeper changes, in order. Play as many rounds as you like. Most points wins.',
];

export const TIMER = {
  id: 'timer',
  name: 'Blind Timer',
  tagline: 'Stop the hidden clock',
  accent: '#FFB020',
  goal: 'Stop the hidden clock as close to the target time as you can.',
};

// The rules, written once and shown everywhere (setup screen, "?" button, lobby).
export const HOWTO = {
  timer: {
    goal: 'Stop the hidden clock as close to the target time as you can.',
    steps: [
      'You see a target time, for example 5 seconds.',
      'Tap START. The clock is hidden, so count in your head.',
      'Tap STOP when you think the target time is up.',
      'The player closest to the target wins the round.',
    ],
    example: 'Target 5s. You stop at 5.120s. That is 0.120s late, so your rating is "Great".',
    scoring: [
      'Alone: you get a rating, from Perfect (within 10 ms) down to Missed.',
      'With friends: everyone plays the same target. The smallest error wins 1 point. A tie gives each tied player 1 point.',
      'Same phone: results stay hidden until everyone has played.',
    ],
    fair: ['If you leave the screen while the clock is running, that try is cancelled.', 'Fast Hands level: there is no target. Tap START then STOP as quickly as you can. The shortest time wins.'],
  },
  higherlower: {
    goal: 'Find the secret number that the keeper is hiding.',
    steps: [
      'The keeper secretly types a number and locks it in. They also choose the range: 1 to 100, 1000 or 10000.',
      'Guessers take turns. On your turn, type a number.',
      'You get a hint. HIGHER means the secret is bigger than your guess. LOWER means it is smaller.',
      'The first player to guess the exact number wins the round.',
    ],
    example: 'Secret is 930. You guess 1000: LOWER. You guess 500: HIGHER. You guess 930: Correct!',
    scoring: [
      'Cracking the secret = 1 point.',
      'If every guesser gives up, the keeper gets the point.',
      ...ROUNDS,
      'Alone: the computer is the keeper. Use as few guesses as you can.',
    ],
    fair: ['Keeper: do not tell anyone the number. It stays hidden on your phone until the round ends.'],
  },
  digitcode: {
    goal: 'Crack the secret 4-digit code that the keeper is hiding.',
    steps: [
      'The keeper secretly types a 4-digit code, like 4903. Digits can repeat.',
      'Guessers take turns. On your turn, type a 4-digit code.',
      'You get two hints. DIGITS RIGHT = how many of your digits are in the code, anywhere. IN PLACE = how many are in exactly the right spot.',
      'Get 4 in place to crack it. The first player to do that wins the round.',
    ],
    example: 'Secret 4903. You guess 4973: 3 digits right, 3 in place (the 7 is wrong). You guess 3094: 4 digits right, 0 in place.',
    scoring: [
      'Cracking the code = 1 point.',
      'If every guesser gives up, the keeper gets the point.',
      ...ROUNDS,
      'A digit counts only as many times as it appears in the secret.',
      'Alone: the computer is the keeper. Use as few guesses as you can.',
    ],
    fair: ['Keeper: do not tell anyone the code. It stays hidden on your phone until the round ends.'],
  },
  letterhunt: {
    goal: 'Find the secret word that the keeper is hiding.',
    steps: [
      'The keeper secretly types a word (3 to 10 letters). Guessers only see how many letters it has.',
      'Guessers take turns. On your turn, pick a letter. You hear PRESENT or NOT PRESENT. You never hear the position.',
      'You can pick as many wrong letters as you like. The game just counts them.',
      'On your turn you may guess the whole word instead. You get only ONE word try per round. A wrong word knocks you out of this round.',
      'The first player to guess the word wins the round.',
    ],
    example: 'Secret PILLOW. You pick P: Present. You pick Z: Not present (1 wrong letter). You guess "PILLOW": Correct!',
    scoring: [
      'Guessing the word = 1 point.',
      'If every guesser is knocked out or gives up, the keeper gets the point.',
      ...ROUNDS,
      'Alone: the computer picks the word.',
    ],
    fair: ['Keeper: do not tell anyone the word. It stays hidden on your phone until the round ends.'],
  },
  bingo: {
    goal: 'Be the first to complete 5 lines on your 5 by 5 board.',
    steps: [
      'Fill your board with the numbers 1 to 25 in any order. Nobody else sees it.',
      'Take turns calling a number: tap one on your board. It gets crossed on every board.',
      'A full row, column or diagonal is 1 line. Each line lights a letter of B-I-N-G-O.',
      'First to 5 lines wins. If two players get there on the same number, both win.',
    ],
    example: 'You call 17. It is crossed out for everyone. Your top row is now full: that is line 1, and the B lights up.',
    scoring: ['Winning a round = 1 point.', 'Alone: you play against the computer.'],
    fair: [],
  },
  gemlock: {
    goal: 'Put the gems in the secret order.',
    steps: [
      'The keeper picks 3, 5 or 7 gems, arranges them in a secret row and locks it in.',
      'Guessers take turns. Tap the gems in the order you think, then tap Check.',
      'You hear one number: how many gems are in the right place. Not which ones.',
      'Get every gem right to win. Use Notes to jot down what you work out.',
    ],
    example: 'With 5 gems you try Ruby, Sapphire, Emerald, Topaz, Amethyst and hear "2 right". Two spots are correct. Swap some and try again.',
    scoring: [
      'Cracking the order = 1 point. If everyone gives up, the keeper gets it.',
      'Alone: the computer is the keeper. Use as few tries as you can.',
    ],
    fair: [],
  },
};

HOWTO.runner = {
  goal: 'Run as far as you can and collect gems. When the screen goes dark, keep going by memory and rhythm.',
  steps: [
    'Tap anywhere to jump. Tap just before you land and you jump again straight away.',
    'Jump over the red spikes. One hit ends the run.',
    'The marks on the ground are the beat. Every spike sits on a beat.',
    'Every so often the lights go out. The spikes are still there, you just cannot see them.',
    'In the dark the spikes repeat the last two gaps you saw. Count the beat and jump.',
  ],
  example: 'You see a gap of 4 beats, then a gap of 5. The lights go out. Expect a gap of 4 beats, then 5, then 4 again.',
  scoring: [
    '1 point for every 10 metres you run.',
    'Gems are worth 10 points. Gems you grab in the dark are worth 25.',
    'The daily course is the same for everyone today. Run it as often as you like.',
    'Send a challenge link: your friend runs your exact course and sees a flag where you ended.',
  ],
  fair: ['The game pauses if you switch apps.', 'Turn the ticks off on the start screen for a real test of rhythm.'],
};

export const BINGO = {
  id: 'bingo',
  name: 'Cross Out',
  tagline: 'Be first to 5 lines',
  accent: '#C6F432',
  goal: 'Be the first to complete 5 lines on your 5 by 5 board.',
};

export const RUNNER = {
  id: 'runner',
  name: 'Blind Runner',
  tagline: 'Run, grab gems, then lights out',
  accent: '#00E5FF',
  goal: 'Run as far as you can. When the screen goes dark, jump by memory and rhythm.',
};

export const TICTACTOE = {
  id: 'tictactoe',
  name: 'Tic Tac Toe',
  tagline: 'Three in a row',
  accent: '#FF6B4A',
  goal: 'Get three of your marks in a row before your opponent does.',
  soloOptions: { key: 'level', label: 'Computer level', choices: ['easy', 'hard'], fmt: (v) => (v === 'easy' ? 'Easy' : 'Unbeatable'), def: 'easy' },
};

export const SUDOKU = {
  id: 'sudoku',
  name: 'Sudoku',
  tagline: 'Fill the grid with 1 to 9',
  accent: '#F5D76E',
  goal: 'Fill every row, column and 3 by 3 box with the digits 1 to 9, no repeats.',
  statKey: (lv) => `sudoku-${lv}`,
  soloOptions: { key: 'level', label: 'Difficulty', choices: ['easy', 'medium', 'hard', 'daily'], fmt: (v) => (v === 'daily' ? 'Daily' : v[0].toUpperCase() + v.slice(1)), def: 'easy' },
};

HOWTO.tictactoe = {
  goal: 'Get three of your marks in a row: across, down or diagonally.',
  steps: [
    'Players take turns. X always goes first, and who plays X swaps every round.',
    'Tap an empty square to place your mark.',
    'Three in a row wins the round. A full board with no line is a draw.',
  ],
  example: 'You hold the top-left and top-middle squares. Take top-right and you win.',
  scoring: ['Winning a round = 1 point. A draw gives nobody a point.', 'Alone: play the computer, Easy or Unbeatable (it never loses, so a draw is a good result).'],
  fair: [],
};
HOWTO.sudoku = {
  goal: 'Fill the 9 by 9 grid so every row, column and 3 by 3 box holds 1 to 9 once.',
  steps: [
    'Tap an empty square, then tap a number below. Tap the same number again to clear it.',
    'Turn on Notes to jot small pencil marks instead of a number.',
    'A wrong number turns red and counts as a mistake. There is no game over.',
    'Stuck? A hint fills a square, and adds 30 seconds to your time.',
  ],
  example: 'If a row already has 1 to 8, the last square must be 9.',
  scoring: ['Your time is your score. Every puzzle has exactly one solution.', 'Daily: the same puzzle for everyone today.'],
  fair: ['The clock pauses if you leave the app.'],
};

export const ALL = [TIMER, higherlower, digitcode, letterhunt, gemlock, BINGO, TICTACTOE, SUDOKU, RUNNER];
export const byId = (id) => ALL.find((g) => g.id === id);
