// Lantern Wardens: static game data. Classes, terrain and the three missions.

export const COLS = 12;
export const ROWS = 9;

export const TERRAIN = {
  '.': { name: 'Meadow', move: 1, cover: 0, glyph: '', tint: '#3d6b35' },
  f: { name: 'Pinewood', move: 2, cover: 25, glyph: '♣', tint: '#2c5230' },
  h: { name: 'High ground', move: 2, cover: 10, glyph: '▲', tint: '#7a6a42' },
  r: { name: 'Ruin wall', move: 99, cover: 40, glyph: '▦', tint: '#5d5a66' },
  w: { name: 'River', move: 99, cover: 0, glyph: '≈', tint: '#2e5f7a' },
  b: { name: 'Bridge', move: 1, cover: 0, glyph: '=', tint: '#8a6b48' },
  s: { name: 'Shrine', move: 1, cover: 15, glyph: '✦', tint: '#6b5a8a' },
};

export const CLASSES = {
  warden: {
    name: 'Warden', role: 'Shield line', hp: 34, move: 4, range: 1, dmg: 9,
    hit: 90, speed: 6, glyph: 'W', color: '#f2c14e',
    ability: 'Guard Wall', abilityText: 'Adjacent allies take 3 less damage.',
  },
  archer: {
    name: 'Archer', role: 'Long bow', hp: 22, move: 4, range: 4, dmg: 8,
    hit: 85, speed: 8, glyph: 'A', color: '#7fd08a',
    ability: 'High Shot', abilityText: '+2 damage and +10 hit from high ground.',
  },
  mage: {
    name: 'Ember Mage', role: 'Area fire', hp: 20, move: 3, range: 3, dmg: 7,
    hit: 80, speed: 5, glyph: 'M', color: '#ff8a5c',
    ability: 'Cinder Burst', abilityText: 'Hits the target tile and every tile beside it.',
  },
  cleric: {
    name: 'Cleric', role: 'Lantern healer', hp: 24, move: 4, range: 2, dmg: 5,
    hit: 85, speed: 7, glyph: 'C', color: '#ffe9a8',
    ability: 'Mend', abilityText: 'Heal an ally for 10 instead of attacking.',
  },
  lancer: {
    name: 'Lancer', role: 'Charge rider', hp: 28, move: 6, range: 1, dmg: 8,
    hit: 88, speed: 9, glyph: 'L', color: '#6ec3ff',
    ability: 'Full Charge', abilityText: '+1 damage per tile moved this turn, up to +5.',
  },
  husk: {
    name: 'Ash Husk', role: 'Melee brute', hp: 26, move: 4, range: 1, dmg: 8,
    hit: 82, speed: 5, glyph: 'H', color: '#c65b5b',
    ability: 'Relentless', abilityText: 'Chases the nearest warden.',
  },
  spitter: {
    name: 'Cinder Spitter', role: 'Ranged', hp: 18, move: 3, range: 3, dmg: 7,
    hit: 78, speed: 6, glyph: 'S', color: '#b06ec9',
    ability: 'Spitfire', abilityText: 'Keeps its distance and shoots.',
  },
  wraith: {
    name: 'Pale Wraith', role: 'Fast flanker', hp: 20, move: 6, range: 1, dmg: 9,
    hit: 86, speed: 10, glyph: 'V', color: '#d8d8e8',
    ability: 'Flank', abilityText: 'Hunts your weakest unit.',
  },
  golem: {
    name: 'Ruin Golem', role: 'Boss', hp: 58, move: 3, range: 1, dmg: 13,
    hit: 80, speed: 4, glyph: 'G', color: '#e05c7a',
    ability: 'Slam', abilityText: 'Huge health, crushing blows.',
  },
};

function squad(list) {
  return list.map(([cls, x, y, name]) => ({ cls, x, y, name }));
}

export const MISSIONS = [
  {
    id: 'ford',
    title: 'Mission 1 · The Lantern Ford',
    brief: 'Cross the river and drive the ash husks from the bridge. Pinewood gives 25 cover.',
    objective: 'Defeat every enemy.',
    map: [
      '....ff..f...',
      '.f....ww..f.',
      '...h..ww....',
      '..f...ww.f..',
      '......bb....',
      '.f....ww..h.',
      '....f.ww....',
      '..h...ww.f..',
      '....ff..f...',
    ],
    heroes: squad([
      ['warden', 1, 4, 'Bram'],
      ['archer', 0, 2, 'Sella'],
      ['cleric', 0, 6, 'Noor'],
      ['lancer', 1, 7, 'Piotr'],
    ]),
    foes: squad([
      ['husk', 8, 4, 'Husk'],
      ['husk', 9, 2, 'Husk'],
      ['spitter', 10, 5, 'Spitter'],
      ['husk', 9, 7, 'Husk'],
    ]),
  },
  {
    id: 'ruins',
    title: 'Mission 2 · Ruins of the Ninth Bell',
    brief: 'Wraiths slip between the broken walls. Ruins block movement and give 40 cover.',
    objective: 'Defeat every enemy. Keep Noor alive.',
    map: [
      '.f..r....f..',
      '....r..h....',
      '..h....rr.f.',
      '.f..s.......',
      '....rr..f...',
      '..f....h..r.',
      '.....r......',
      '.h..f...rr..',
      '....f....f..',
    ],
    heroes: squad([
      ['warden', 1, 4, 'Bram'],
      ['archer', 0, 1, 'Sella'],
      ['mage', 1, 7, 'Ilya'],
      ['cleric', 0, 5, 'Noor'],
      ['lancer', 2, 8, 'Piotr'],
    ]),
    foes: squad([
      ['wraith', 9, 1, 'Wraith'],
      ['husk', 8, 4, 'Husk'],
      ['spitter', 10, 3, 'Spitter'],
      ['wraith', 7, 7, 'Wraith'],
      ['husk', 10, 6, 'Husk'],
      ['spitter', 11, 8, 'Spitter'],
    ]),
  },
  {
    id: 'shrine',
    title: 'Mission 3 · The Golem at the Shrine',
    brief: 'Hold the shrine ring. The golem shrugs off small hits, so combine charge, fire and arrows.',
    objective: 'Destroy the Ruin Golem and its pack.',
    map: [
      'f...h....f..',
      '..f......h..',
      '....rr......',
      '.h..ss...f..',
      '....ss......',
      '..f....rr.h.',
      '.....h......',
      '.f......f...',
      '...h....f...',
    ],
    heroes: squad([
      ['warden', 2, 4, 'Bram'],
      ['archer', 1, 1, 'Sella'],
      ['mage', 1, 7, 'Ilya'],
      ['cleric', 0, 4, 'Noor'],
      ['lancer', 2, 8, 'Piotr'],
    ]),
    foes: squad([
      ['golem', 8, 4, 'Ruin Golem'],
      ['wraith', 9, 1, 'Wraith'],
      ['spitter', 10, 6, 'Spitter'],
      ['husk', 9, 7, 'Husk'],
      ['husk', 7, 2, 'Husk'],
      ['wraith', 10, 3, 'Wraith'],
    ]),
  },
];

export const DIFFICULTIES = {
  story: { name: 'Story', foeHp: 0.8, foeDmg: 0.75, label: 'gentler foes' },
  warden: { name: 'Warden', foeHp: 1, foeDmg: 1, label: 'the intended fight' },
  nightmare: { name: 'Nightmare', foeHp: 1.2, foeDmg: 1.15, label: 'brutal foes' },
};
