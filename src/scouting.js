// Independent 66 Bond Basketball Scouting Report for Elimination 98
// Keeps src/roster.js classmate looks & traits completely intact while assigning
// dedicated basketball ratings, standout hoopers, and Lowell as marquee Manager!

import { CLASSMATES, JACKET_PALETTE } from './roster.js';
import { TEAM_PAIR_COLORS, REGULAR_RING_COLORS } from './constants.js';

// Standout hoopers on 66 Bond: RICH, ERNIE, SANFORD, PAES, MASANGKAY
export const STANDOUT_HOOPERS = new Set(['RICH', 'ERNIE', 'SANFORD', 'PAES', 'MASANGKAY']);
export const PREFERRED_MANAGER_NAME = 'LOWELL';

// Basketball skill profiles keyed by classmate name.
// shooting: jumper accuracy (0..1)
// finishing: layups / paint touch (0..1)
// handles: dribble security & jab/pump-fake effectiveness (0..1)
// speed: court movement speed (px/frame)
// defense: steals & shot contest (0..1)
// rebounding: box-out & board reach (0..1)
// strength: bump resistance & screen power (0..1)
const BASKETBALL_PROFILES = {
  SANFORD: {
    shooting: 0.98, finishing: 0.95, handles: 0.94, speed: 1.97, defense: 0.95, rebounding: 0.91, strength: 0.86,
    note: '66 BOND KING OF HOOPS',
  },
  RICH: {
    shooting: 0.94, finishing: 0.91, handles: 0.88, speed: 1.88, defense: 0.85, rebounding: 0.86, strength: 0.84,
    note: '66 BOND BUCKET GETTER',
  },
  ERNIE: {
    shooting: 0.92, finishing: 0.90, handles: 0.93, speed: 1.93, defense: 0.88, rebounding: 0.84, strength: 0.80,
    note: 'SILKY SMOOTH HOOPER',
  },
  PAES: {
    shooting: 0.90, finishing: 0.93, handles: 0.98, speed: 1.94, defense: 0.88, rebounding: 0.80, strength: 0.74,
    note: 'ANKLE-BREAKER HANDLES',
  },
  MASANGKAY: {
    shooting: 0.91, finishing: 0.90, handles: 0.91, speed: 1.96, defense: 0.93, rebounding: 0.85, strength: 0.76,
    note: 'QUICK-TRIGGER PEST',
  },

  // Strong athletic contributors
  AVERY: {
    shooting: 0.76, finishing: 0.86, handles: 0.85, speed: 2.04, defense: 0.88, rebounding: 0.80, strength: 0.78,
    note: 'BLAZING SLASHER',
  },
  PONESSE: {
    shooting: 0.74, finishing: 0.88, handles: 0.76, speed: 1.84, defense: 0.86, rebounding: 0.94, strength: 0.94,
    note: 'TALL PAINT FORCE',
  },
  BLAIR: {
    shooting: 0.80, finishing: 0.84, handles: 0.82, speed: 1.90, defense: 0.83, rebounding: 0.82, strength: 0.84,
    note: 'ATHLETIC ALL-AROUND',
  },
  'JOHNNY ZORRO': {
    shooting: 0.81, finishing: 0.84, handles: 0.84, speed: 1.92, defense: 0.82, rebounding: 0.80, strength: 0.82,
    note: 'FLASHY WING SCORER',
  },
  DANIEL: {
    shooting: 0.83, finishing: 0.82, handles: 0.83, speed: 1.76, defense: 0.77, rebounding: 0.76, strength: 0.78,
    note: 'CRAFTY MIDRANGE',
  },
  LOWELL: {
    shooting: 0.71, finishing: 0.72, handles: 0.75, speed: 1.80, defense: 0.79, rebounding: 0.69, strength: 0.70,
    note: 'MARQUEE WRESTLING MGR',
    managerCraft: 0.98,
  },

  // Solid schoolyard regulars & specialists
  STEVE: {
    shooting: 0.76, finishing: 0.77, handles: 0.76, speed: 1.80, defense: 0.78, rebounding: 0.78, strength: 0.80,
    note: 'FUNDAMENTAL REGULAR',
  },
  ADAM: {
    shooting: 0.75, finishing: 0.78, handles: 0.75, speed: 1.81, defense: 0.78, rebounding: 0.79, strength: 0.79,
    note: 'STEADY TWO-WAY',
  },
  KWONG: {
    shooting: 0.79, finishing: 0.76, handles: 0.82, speed: 1.86, defense: 0.78, rebounding: 0.72, strength: 0.70,
    note: 'SHIFTY PERIMETER GUARD',
  },
  SEAN: {
    shooting: 0.77, finishing: 0.76, handles: 0.79, speed: 1.83, defense: 0.79, rebounding: 0.75, strength: 0.75,
    note: 'SCRAPPY BALL HAWK',
  },
  DEREK: {
    shooting: 0.78, finishing: 0.76, handles: 0.79, speed: 1.82, defense: 0.78, rebounding: 0.75, strength: 0.76,
    note: 'SPOT-UP SHOOTER',
  },
  CHUNG: {
    shooting: 0.79, finishing: 0.76, handles: 0.80, speed: 1.84, defense: 0.79, rebounding: 0.74, strength: 0.74,
    note: 'SMART FLOOR SPACER',
  },
  JIMMY: {
    shooting: 0.77, finishing: 0.77, handles: 0.80, speed: 1.86, defense: 0.79, rebounding: 0.73, strength: 0.73,
    note: 'HUSTLE GUARD',
  },
  JAMIE: {
    shooting: 0.76, finishing: 0.77, handles: 0.77, speed: 1.81, defense: 0.78, rebounding: 0.77, strength: 0.78,
    note: 'RELIABLE TEAMMATE',
  },
  'J-RAY': {
    shooting: 0.76, finishing: 0.76, handles: 0.78, speed: 1.81, defense: 0.78, rebounding: 0.75, strength: 0.76,
    note: 'STEADY ALL-AROUND',
  },
  GEORGE: {
    shooting: 0.76, finishing: 0.77, handles: 0.76, speed: 1.80, defense: 0.77, rebounding: 0.77, strength: 0.78,
    note: 'SOLID REGULAR',
  },
  SAM: {
    shooting: 0.67, finishing: 0.71, handles: 0.67, speed: 1.70, defense: 0.70, rebounding: 0.80, strength: 0.74,
    note: 'TALL STEADY LENGTH',
  },
  JOHN: {
    shooting: 0.58, finishing: 0.64, handles: 0.58, speed: 1.56, defense: 0.64, rebounding: 0.76, strength: 0.70,
    note: 'TALL SLOW & RAW',
  },
  KEVIN: {
    shooting: 0.62, finishing: 0.76, handles: 0.72, speed: 2.10, defense: 0.78, rebounding: 0.74, strength: 0.68,
    note: 'PURE TRACK SPEED',
  },
  BRENDAN: {
    shooting: 0.62, finishing: 0.99, handles: 0.72, speed: 1.70, defense: 0.92, rebounding: 0.99, strength: 1.00,
    note: '66 BOND SHAQ - PAINT BEAST',
  },
  BAKER: {
    shooting: 0.66, finishing: 0.77, handles: 0.68, speed: 1.60, defense: 0.76, rebounding: 0.88, strength: 0.88,
    note: 'HUSKY BOARD BULLY',
  },
  ARPAD: {
    shooting: 0.71, finishing: 0.73, handles: 0.66, speed: 1.92, defense: 0.68, rebounding: 0.71, strength: 0.74,
    note: 'FAST CHUCKER',
  },
  TAYLOR: {
    shooting: 0.62, finishing: 0.72, handles: 0.64, speed: 1.66, defense: 0.76, rebounding: 0.86, strength: 0.74,
    note: 'TALL SHOT ALTERER',
  },
  BRINGAS: {
    shooting: 0.69, finishing: 0.70, handles: 0.70, speed: 1.72, defense: 0.70, rebounding: 0.71, strength: 0.74,
    note: 'STEADY VETERAN',
  },

  // Underdogs & comic relief
  FIZZ: {
    shooting: 0.63, finishing: 0.64, handles: 0.66, speed: 1.66, defense: 0.65, rebounding: 0.62, strength: 0.62,
    note: 'FEISTY UNDERDOG',
  },
  LEN: {
    shooting: 0.62, finishing: 0.63, handles: 0.65, speed: 1.68, defense: 0.64, rebounding: 0.64, strength: 0.65,
    note: 'QUIET LONGSHOT',
  },
  LOUIE: {
    shooting: 0.63, finishing: 0.64, handles: 0.66, speed: 1.66, defense: 0.65, rebounding: 0.61, strength: 0.62,
    note: 'SCRAPPY LONGSHOT',
  },
  PATRICK: {
    shooting: 0.62, finishing: 0.63, handles: 0.65, speed: 1.65, defense: 0.64, rebounding: 0.60, strength: 0.60,
    note: 'PLUCKY LONGSHOT',
  },
  ISTVAN: {
    shooting: 0.42, finishing: 0.48, handles: 0.44, speed: 1.32, defense: 0.42, rebounding: 0.56, strength: 0.72,
    note: 'PURE 66 BOND CHAOS',
  },
};

function computeOverall(b) {
  const speedNorm = Math.min(1, Math.max(0.35, (b.speed - 1.2) / 0.92));
  const primaryScore = Math.max(b.shooting, b.finishing);
  const secondaryScore = Math.min(b.shooting, b.finishing);
  const weighted =
    primaryScore * 0.28 +
    secondaryScore * 0.18 +
    b.handles * 0.16 +
    speedNorm * 0.14 +
    b.defense * 0.12 +
    b.rebounding * 0.08 +
    b.strength * 0.04;
  return Math.round(Math.min(99, Math.max(45, weighted * 100)));
}

export function getBasketballProfile(mate) {
  const raw = BASKETBALL_PROFILES[mate.name] || {
    shooting: 0.72,
    finishing: 0.72,
    handles: 0.72,
    speed: 1.78,
    defense: 0.72,
    rebounding: 0.72,
    strength: 0.72,
    note: '66 BOND HOOPER',
  };
  const bball = {
    shooting: raw.shooting,
    finishing: raw.finishing,
    handles: raw.handles,
    speed: raw.speed,
    defense: raw.defense,
    rebounding: raw.rebounding,
    strength: raw.strength,
    managerCraft: raw.managerCraft || 0.80,
    ovr: computeOverall(raw),
  };
  return {
    ...mate,
    bball,
    isStandout: STANDOUT_HOOPERS.has(mate.name),
    isPreferredManager: mate.name === PREFERRED_MANAGER_NAME,
    scoutingNote: raw.note,
  };
}

export const BASKETBALL_ROSTER = CLASSMATES.map(getBasketballProfile);
export const BASKETBALL_BY_NAME = new Map(BASKETBALL_ROSTER.map((p) => [p.name, p]));

function shuffled(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Draft players for Regular Elimination (4 / 6 / 8 / 10 players, default 6)
// Ensures standout hoopers show up prominently in random drafts so 66 Bond feels authentic!
export function draftRegularRoster(count = 6, customNames = null, rng = Math.random) {
  const targetCount = Math.max(2, Math.min(10, count));
  const picked = [];
  const used = new Set();

  if (Array.isArray(customNames) && customNames.length > 0) {
    for (const name of customNames) {
      if (picked.length >= targetCount) break;
      const found = BASKETBALL_BY_NAME.get(name);
      if (found && !used.has(found.name)) {
        used.add(found.name);
        picked.push(found);
      }
    }
  }

  // Auto-fill remaining slots with at least 2 standout hoopers if available
  const remainingStandouts = shuffled(
    BASKETBALL_ROSTER.filter((p) => p.isStandout && !used.has(p.name)),
    rng
  );
  const remainingOthers = shuffled(
    BASKETBALL_ROSTER.filter((p) => !p.isStandout && !used.has(p.name)),
    rng
  );

  const standoutsNeeded = Math.min(
    remainingStandouts.length,
    Math.max(0, Math.min(3, Math.ceil(targetCount / 2)) - picked.filter((p) => p.isStandout).length)
  );
  for (let i = 0; i < standoutsNeeded && picked.length < targetCount; i++) {
    const p = remainingStandouts[i];
    used.add(p.name);
    picked.push(p);
  }

  const fillPool = shuffled([...remainingStandouts.slice(standoutsNeeded), ...remainingOthers], rng);
  for (const p of fillPool) {
    if (picked.length >= targetCount) break;
    if (!used.has(p.name)) {
      used.add(p.name);
      picked.push(p);
    }
  }

  const jackets = shuffled(JACKET_PALETTE, rng);

  const players = picked.map((prof, idx) => {
    // User (idx 0) wears St. Mike's uniform kit; CPU #1 wears contrasting St. Mike's uniform;
    // additional CPU hoopers wear vibrant 80s/90s recess jackets over their uniform so everyone pops!
    const wearsJacket = idx >= 2;
    const j = jackets[(idx - 2 + jackets.length) % jackets.length];
    return {
      ...prof,
      slotIndex: idx,
      teamId: idx, // In Regular Elimination, every player is their own team!
      isUserControlled: idx === 0,
      uniformSide: idx === 0 ? 'home' : 'away',
      wearsJacket,
      coatColor: wearsJacket ? j.color : null,
      coatTrim: wearsJacket ? j.trim : null,
      ringColor: REGULAR_RING_COLORS[idx % REGULAR_RING_COLORS.length],
    };
  });

  const undrafted = BASKETBALL_ROSTER.filter((p) => !used.has(p.name));
  return { players, teams: players.map((p) => ({ id: p.teamId, name: p.name, color: p.ringColor, members: [p.name], manager: null })), manager: null, undrafted };
}

// Draft pairs + Pro-Wrestling Manager for Team Elimination (3 / 4 / 5 pairs, default 4 pairs = 8 players)
// Most teams have NO manager — by default exactly 1 team gets a sideline Manager, with LOWELL as marquee preferred Manager!
export function draftTeamRoster(
  pairCount = 4,
  {
    customNames = null,
    managerMode = 'AUTO', // 'AUTO' | 'USER' | 'OFF'
    managerTeamIndex = null,
    managerName = null,
  } = {},
  rng = Math.random
) {
  const pairs = Math.max(2, Math.min(5, pairCount));
  const totalPlayers = pairs * 2;
  const picked = [];
  const used = new Set();

  if (Array.isArray(customNames) && customNames.length > 0) {
    for (const name of customNames) {
      if (picked.length >= totalPlayers) break;
      const found = BASKETBALL_BY_NAME.get(name);
      if (found && !used.has(found.name)) {
        used.add(found.name);
        picked.push(found);
      }
    }
  }

  // Reserve Lowell for the Manager slot during auto-fill whenever Manager is enabled!
  const reserveLowell =
    managerMode !== 'OFF' &&
    (!managerName || managerName === PREFERRED_MANAGER_NAME) &&
    !used.has(PREFERRED_MANAGER_NAME);

  const standouts = shuffled(
    BASKETBALL_ROSTER.filter((p) => p.isStandout && !used.has(p.name)),
    rng
  );
  const others = shuffled(
    BASKETBALL_ROSTER.filter(
      (p) => !p.isStandout && !used.has(p.name) && (!reserveLowell || p.name !== PREFERRED_MANAGER_NAME)
    ),
    rng
  );

  // Include several standout hoopers in auto-drafted Team Elimination
  const standoutTarget = Math.min(standouts.length, Math.max(2, pairs));
  for (let i = 0; i < standoutTarget && picked.length < totalPlayers; i++) {
    used.add(standouts[i].name);
    picked.push(standouts[i]);
  }
  const restPool = shuffled([...standouts.slice(standoutTarget), ...others], rng);
  for (const p of restPool) {
    if (picked.length >= totalPlayers) break;
    if (!used.has(p.name)) {
      used.add(p.name);
      picked.push(p);
    }
  }

  // Assemble pairs
  const teams = [];
  const players = [];
  for (let t = 0; t < pairs; t++) {
    const pairMeta = TEAM_PAIR_COLORS[t % TEAM_PAIR_COLORS.length];
    const pA = picked[t * 2];
    const pB = picked[t * 2 + 1];
    const teamMembers = [pA, pB].filter(Boolean);
    teams.push({
      id: t,
      name: `${pA.name.split(' ')[0]}/${pB.name.split(' ')[0]}`,
      color: pairMeta.ring,
      accent: pairMeta.accent,
      members: teamMembers.map((m) => m.name),
      manager: null,
    });

    teamMembers.forEach((prof, mIdx) => {
      // Pair 0 (USER) wears St. Mike's home kit; Pair 1 wears contrasting dress/default uniform;
      // Pairs 2..4 wear matching pair-colored 80s/90s schoolyard jackets!
      const wearsJacket = t >= 2;
      players.push({
        ...prof,
        slotIndex: t * 2 + mIdx,
        teamId: t,
        pairSlot: mIdx,
        isUserControlled: t === 0 && mIdx === 0,
        uniformSide: t === 0 ? 'home' : 'away',
        wearsJacket,
        coatColor: wearsJacket ? pairMeta.jacket : null,
        coatTrim: wearsJacket ? pairMeta.trim : null,
        ringColor: pairMeta.ring,
      });
    });
  }

  // Assign Pro-Wrestling Manager to ONLY 1 team (most teams have NO manager!)
  let manager = null;
  if (managerMode !== 'OFF') {
    let targetTeamIdx = 0;
    if (typeof managerTeamIndex === 'number' && managerTeamIndex >= 0 && managerTeamIndex < pairs) {
      targetTeamIdx = managerTeamIndex;
    } else if (managerMode === 'USER') {
      targetTeamIdx = 0;
    } else {
      // AUTO: assign 1 team a Manager (usually an exciting Heel CPU pair, or occasionally the User's pair!)
      // ~35% chance user's pair gets Lowell, ~65% a rival pair gets Lowell as classic wrestling heel manager
      targetTeamIdx = rng() < 0.35 ? 0 : 1 + Math.floor(rng() * (pairs - 1));
    }

    let mgrProfile = null;
    if (managerName && BASKETBALL_BY_NAME.has(managerName) && !used.has(managerName)) {
      mgrProfile = BASKETBALL_BY_NAME.get(managerName);
    } else if (!used.has(PREFERRED_MANAGER_NAME)) {
      mgrProfile = BASKETBALL_BY_NAME.get(PREFERRED_MANAGER_NAME);
    } else {
      const undraftedPool = shuffled(
        BASKETBALL_ROSTER.filter((p) => !used.has(p.name)),
        rng
      );
      mgrProfile = undraftedPool[0] || null;
    }

    if (mgrProfile) {
      used.add(mgrProfile.name);
      const pairMeta = TEAM_PAIR_COLORS[targetTeamIdx % TEAM_PAIR_COLORS.length];
      manager = {
        ...mgrProfile,
        teamId: targetTeamIdx,
        isManager: true,
        uniformSide: targetTeamIdx === 0 ? 'home' : 'away',
        wearsJacket: targetTeamIdx >= 2,
        coatColor: targetTeamIdx >= 2 ? pairMeta.jacket : null,
        coatTrim: targetTeamIdx >= 2 ? pairMeta.trim : null,
        ringColor: pairMeta.ring,
      };
      teams[targetTeamIdx].manager = mgrProfile.name;
    }
  }

  const undrafted = BASKETBALL_ROSTER.filter((p) => !used.has(p.name));
  return { players, teams, manager, undrafted };
}
