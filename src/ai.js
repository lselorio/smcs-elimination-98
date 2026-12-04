// Elimination 98 — Basketball AI (Regular, Team Elimination & Pro-Wrestling Manager AI)

import { COURT, HOOP, PHYSICS, MODES } from './constants.js';

const DIFFICULTY_TUNING = {
  EASY:   { speedMul: 0.78, shotSkillMul: 0.84, reactionChance: 0.45, stealRate: 0.008, blockRate: 0.010 },
  NORMAL: { speedMul: 0.87, shotSkillMul: 0.94, reactionChance: 0.68, stealRate: 0.014, blockRate: 0.018 },
  HARD:   { speedMul: 0.99, shotSkillMul: 1.05, reactionChance: 0.90, stealRate: 0.028, blockRate: 0.030 },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function moveToward(p, tx, ty, speedMul = 1.0) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    return { mx: 0, my: 0, dist };
  }
  return {
    mx: (dx / dist) * speedMul,
    my: (dy / dist) * speedMul,
    dist,
  };
}

// Compute AI intent for a single active court player
export function computePlayerAI(p, game) {
  const tune = DIFFICULTY_TUNING[game.options.difficulty] || DIFFICULTY_TUNING.NORMAL;
  const ball = game.ball;
  const activePlayers = game.players.filter((pl) => pl.status === 'ACTIVE');
  const opponents = activePlayers.filter((pl) => pl.teamId !== p.teamId);
  const teammate =
    game.mode === MODES.TEAM
      ? activePlayers.find((pl) => pl.teamId === p.teamId && pl.id !== p.id) || null
      : null;

  const intent = {
    mx: 0,
    my: 0,
    shootHold: false,
    shootRelease: false,
    jumpTap: false,      // block / rebound jump (Button A)
    stealTap: false,     // steal swipe (Button B)
    secondaryTap: false, // pass / pump fake / jab
  };

  if (p.stunTimer > 0) return intent;

  // === CASE 1: THIS PLAYER HAS THE BALL ===
  if (ball.ownerId === p.id) {
    const distToHoop = Math.hypot(p.x - HOOP.x, p.y - HOOP.y);
    const nearestDef = findNearest(p, opponents);
    const defDist = nearestDef ? Math.hypot(nearestDef.x - p.x, nearestDef.y - p.y) : 999;

    // MUST CLEAR ARC AFTER A MADE BASKET: take it back past the 3-pt/clear line (or kick out to teammate outside!)
    if (game.mustClear && !game.isOutsideClearArc(p.x, p.y)) {
      if (teammate && p.aiPassCooldown <= 0 && game.isOutsideClearArc(teammate.x, teammate.y)) {
        intent.secondaryTap = true;
        p.aiPassCooldown = 45;
        return intent;
      }
      // Dribble directly away from the hoop cleanly past the clear arc!
      const dx = p.x - HOOP.x;
      const dy = p.y - HOOP.y;
      const mag = Math.max(1, Math.hypot(dx, dy));
      const clearDist = COURT.threeRadius + 16;
      const tx = clamp(HOOP.x + Math.max(0.55, dx / mag) * clearDist, COURT.left + 20, COURT.right - 14);
      const ty = clamp(HOOP.y + (dy / mag) * clearDist * 0.65, COURT.top + 16, COURT.bottom - 16);
      const mv = moveToward(p, tx, ty, tune.speedMul * 1.04);
      intent.mx = mv.mx;
      intent.my = mv.my;
      return intent;
    }

    // If already charging a jump shot, release near sweet spot!
    if (p.shotCharging) {
      const skill = p.bball.shooting * tune.shotSkillMul;
      const targetRatio = 0.74 + (p.aiShotError || 0) * (1.25 - skill);
      if (p.shotChargeRatio >= targetRatio || p.shotChargeRatio >= 0.94) {
        intent.shootRelease = true;
      } else {
        intent.shootHold = true;
      }
      return intent;
    }

    // Team Elimination: check if teammate is much closer / more open for a pass!
    if (teammate && p.aiPassCooldown <= 0 && game.rng() < 0.045) {
      const mateHoopDist = Math.hypot(teammate.x - HOOP.x, teammate.y - HOOP.y);
      const mateNearestDef = findNearest(teammate, opponents);
      const mateOpen = !mateNearestDef || Math.hypot(mateNearestDef.x - teammate.x, mateNearestDef.y - teammate.y) > 28;
      if ((defDist < 22 && mateOpen) || (mateHoopDist + 24 < distToHoop && mateOpen)) {
        intent.secondaryTap = true;
        p.aiPassCooldown = 55;
        return intent;
      }
    }

    // Regular Elimination: occasional pump fake or jab step when closely guarded!
    if (game.mode === MODES.REGULAR && defDist < 22 && p.fakeCooldown <= 0 && game.rng() < 0.035 * p.bball.handles) {
      intent.secondaryTap = true;
      return intent;
    }

    // Ideal shooting range depends on shooting vs finishing skill
    const prefersDrive = p.bball.finishing > p.bball.shooting + 0.04;
    const desiredDist = prefersDrive ? 36 : 56 + (1 - p.bball.shooting) * 18;
    const maxShootDist = 112 + p.bball.shooting * 34;

    // Pull the trigger when in range & either open or finished driving!
    const goodLook =
      distToHoop <= maxShootDist &&
      (distToHoop <= HOOP.layupDist + 4 ||
        (defDist > 22 && distToHoop <= desiredDist + 34) ||
        p.aiHoldFrames > 65);

    if (goodLook && game.rng() < 0.085 * tune.reactionChance + (distToHoop < 46 ? 0.14 : 0)) {
      // Layup triggers immediately; jumper starts charge
      p.aiShotError = (game.rng() - 0.5) * 0.22;
      intent.shootHold = true;
      return intent;
    }

    // Drive toward a lane spot near the left-wall hoop, weaving slightly around defenders
    const laneY = clamp(
      HOOP.y + Math.sin(game.tick * 0.03 + p.animOffset) * 34,
      COURT.top + 16,
      COURT.bottom - 16
    );
    let targetX = HOOP.x + Math.max(26, desiredDist * 0.72);
    let targetY = laneY;

    if (nearestDef && defDist < 34) {
      // Sidestep away from closest defender while advancing toward hoop
      const awayY = p.y >= nearestDef.y ? 26 : -26;
      targetY = clamp(p.y + awayY, COURT.top + 14, COURT.bottom - 14);
      targetX = clamp(p.x - 18, COURT.left + 14, COURT.right - 20);
    }

    const mv = moveToward(p, targetX, targetY, tune.speedMul);
    intent.mx = mv.mx;
    intent.my = mv.my;
    return intent;
  }

  // === CASE 2: LOOSE BALL OR SHOT IN FLIGHT (REBOUND / SCRAMBLE!) ===
  if (!ball.ownerId) {
    // Only the closest 2-3 CPUs crash directly onto the ball; others stay spaced so boards aren't a robotic dogpile!
    const activeByDist = activePlayers
      .slice()
      .sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
    const rebRank = activeByDist.findIndex((pl) => pl.id === p.id);

    // Slight human-like prediction lag (instead of clairvoyant landing-spot lock!)
    const predX = clamp(ball.x + ball.vx * 3.5, COURT.left + 10, COURT.right - 10);
    const predY = clamp(ball.y + ball.vy * 3.5, COURT.top + 10, COURT.bottom - 10);

    let targetX;
    let targetY;
    if (ball.inShot && ball.z > 16) {
      targetX = clamp(HOOP.x + 28 + (p.slotIndex % 3) * 14, COURT.left + 14, COURT.right - 20);
      targetY = clamp(HOOP.y + ((p.slotIndex % 2 === 0 ? -1 : 1) * 22), COURT.top + 14, COURT.bottom - 14);
    } else if (rebRank <= 2) {
      targetX = predX;
      targetY = predY;
    } else {
      // Secondary players box out / hover slightly wider
      targetX = clamp(predX + ((p.slotIndex % 2 === 0 ? 1 : -1) * 24), COURT.left + 16, COURT.right - 16);
      targetY = clamp(predY + ((p.slotIndex % 3) - 1) * 22, COURT.top + 14, COURT.bottom - 14);
    }

    const mv = moveToward(p, targetX, targetY, tune.speedMul * (rebRank <= 1 ? 0.94 : 0.80));
    intent.mx = mv.mx;
    intent.my = mv.my;

    // Jump to block a freshly released shot OR grab a descending rebound!
    const ballDist = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (
      ball.inShot &&
      ball.shotElapsed < 12 &&
      ball.lastTeamId !== p.teamId &&
      ballDist < PHYSICS.blockReach + 4 &&
      p.actionCooldown <= 0 &&
      game.rng() < tune.blockRate * 1.4 * (0.7 + p.bball.defense * 0.6)
    ) {
      intent.jumpTap = true;
    } else if (ball.z > 12 && ball.z < 36 && ball.vz < 0.8 && ballDist < PHYSICS.reboundReach + 4 && game.rng() < 0.11 * p.bball.rebounding) {
      intent.jumpTap = true;
    }
    return intent;
  }

  // === CASE 3: TEAMMATE HAS THE BALL (TEAM ELIMINATION OFF-BALL CUTTING!) ===
  const holder = game.getPlayerById(ball.ownerId);
  if (holder && holder.teamId === p.teamId) {
    // If team still needs to clear the arc, pop outside the arc as an instant outlet pass target!
    if (game.mustClear) {
      const outX = clamp(HOOP.x + COURT.threeRadius + 18, COURT.left + 30, COURT.right - 16);
      const outY = holder.y < HOOP.y ? clamp(HOOP.y + 34, COURT.top + 18, COURT.bottom - 18) : clamp(HOOP.y - 34, COURT.top + 18, COURT.bottom - 18);
      const mv = moveToward(p, outX, outY, tune.speedMul);
      intent.mx = mv.mx;
      intent.my = mv.my;
      return intent;
    }
    // Cut to the opposite wing / open lane spot so user or CPU can dish!
    const cutY = holder.y < HOOP.y ? clamp(HOOP.y + 38, COURT.top + 18, COURT.bottom - 18) : clamp(HOOP.y - 38, COURT.top + 18, COURT.bottom - 18);
    const cutX = clamp(HOOP.x + 42 + Math.sin(game.tick * 0.04 + p.animOffset) * 26, COURT.left + 22, COURT.right - 40);
    const mv = moveToward(p, cutX, cutY, tune.speedMul * 0.92);
    intent.mx = mv.mx;
    intent.my = mv.my;
    return intent;
  }

  // === CASE 4: OPPONENT HAS THE BALL (DEFENSE, STEAL, BLOCK!) ===
  if (holder) {
    // Rank defenders by distance to ball handler so only 1-2 pressure directly while others guard the rim/lanes!
    const defList = opponents
      .concat([p])
      .filter((d) => d.id !== holder.id)
      .sort((a, b) => Math.hypot(a.x - holder.x, a.y - holder.y) - Math.hypot(b.x - holder.x, b.y - holder.y));
    const rank = defList.findIndex((d) => d.id === p.id);

    let tx, ty;
    if (rank <= 1) {
      // Primary defender: give fair spacing so user can create separation with drives/fakes!
      const toHoopX = HOOP.x - holder.x;
      const toHoopY = HOOP.y - holder.y;
      const d = Math.max(1, Math.hypot(toHoopX, toHoopY));
      const guardOffset = rank === 0 ? 19 : 30;
      const sideSpread = rank === 0 ? 0 : (p.slotIndex % 2 === 0 ? 16 : -16);
      tx = clamp(holder.x + (toHoopX / d) * guardOffset, COURT.left + 12, COURT.right - 14);
      ty = clamp(holder.y + (toHoopY / d) * guardOffset + sideSpread, COURT.top + 12, COURT.bottom - 14);
    } else if (rank === 2) {
      // Rim protector / rebounder hovering near the paint!
      tx = HOOP.x + 26;
      ty = clamp(HOOP.y + (holder.y < HOOP.y ? 12 : -12), COURT.keyTop + 4, COURT.keyBottom - 4);
    } else {
      // Space out around the perimeter waiting for a rebound / loose ball
      const angle = ((p.slotIndex * 1.15) % (Math.PI * 0.9)) - Math.PI * 0.45;
      tx = clamp(HOOP.x + Math.cos(angle) * 84, COURT.left + 28, COURT.right - 22);
      ty = clamp(HOOP.y + Math.sin(angle) * 68, COURT.top + 16, COURT.bottom - 16);
    }

    const mv = moveToward(p, tx, ty, tune.speedMul * (rank <= 1 ? 0.98 : 0.84));
    intent.mx = mv.mx;
    intent.my = mv.my;

    const distToHolder = Math.hypot(holder.x - p.x, holder.y - p.y);
    // Leap to block/contest if holder is charging a shot or jumping!
    if ((holder.shotCharging || holder.z > 4) && distToHolder < PHYSICS.blockReach + 8) {
      if (game.rng() < tune.blockRate * (0.7 + p.bball.defense * 0.6)) {
        intent.jumpTap = true;
      }
    } else if (distToHolder < PHYSICS.stealReach + 2 && p.actionCooldown <= 0) {
      if (game.rng() < tune.stealRate * (0.65 + p.bball.defense * 0.7)) {
        intent.stealTap = true;
      }
    }
  }

  return intent;
}

// === PRO-WRESTLING MANAGER AI (TEAM ELIMINATION) ===
// Lingers on the bottom sideline pacing and cheering their team.
// 1. ZERO-COOLDOWN OPPORTUNISTIC SCOOP & DISH: Whenever a loose ball bounces near the Manager
//    (or into the lower court outside the paint), they immediately dart in without waiting for
//    cooldown, scoop it, and whip a pass straight to their managed pair!
// 2. ILLEGAL PICK / SCREEN: Periodically sneaks onto the wings/perimeter to flatten an opposing
//    defender or ball handler with stun stars, then scurries back to the bottom sideline!
// Always stays out of the restricted paint directly under the hoop/net.
function isUnderHoopZone(x, y) {
  // Restricted area directly under the hoop / deep paint (keeps Manager on wings, elbows & perimeter!)
  return x < 88 && y > 100 && y < 156;
}

function clampManagerOutOfPaint(mgr) {
  if (!isUnderHoopZone(mgr.x, mgr.y)) return;
  const distRight = 88 - mgr.x;
  const distBottom = 156 - mgr.y;
  const distTop = mgr.y - 100;
  if (distBottom <= distRight && distBottom <= distTop) {
    mgr.y = 156;
  } else if (distRight <= distTop) {
    mgr.x = 88;
  } else {
    mgr.y = 100;
  }
}

function canOpportunisticScoop(mgr, ball, game, maxDist) {
  if (game.roundTimer < 40) return false; // Don't steal the opening tip-off!
  if ((mgr.scoopCooldown || 0) > 0) return false;
  if (ball.ownerId || ball.inShot || ball.inPass) return false;
  if (ball.z >= 26) return false;
  if (ball.x < COURT.left + 8 || ball.x > COURT.right - 2 || ball.y < COURT.top + 4 || ball.y > COURT.bottom + 14) {
    return false;
  }
  if (isUnderHoopZone(ball.x, ball.y)) return false;

  const d = Math.hypot(ball.x - mgr.x, ball.y - mgr.y);
  if (d <= maxDist) return true;
  // Also pounce on any loose ball in the lower wing / bottom third of the court!
  return ball.y > 142 && ball.x > 64 && ball.x < 262 && d < 130;
}

export function updateManagerAI(mgr, game) {
  if (!mgr || game.mode !== MODES.TEAM) return;

  const teamMembers = game.players.filter((pl) => pl.teamId === mgr.teamId && pl.status === 'ACTIVE');
  const teamSafe = game.players.some((pl) => pl.teamId === mgr.teamId && pl.status === 'SAFE');
  const teamEliminated = game.players.every((pl) => pl.teamId !== mgr.teamId || pl.status === 'ELIMINATED');

  // If managed team is already SAFE or ELIMINATED, chill on sideline cheering/sulking!
  if (teamSafe || teamEliminated || teamMembers.length === 0) {
    mgr.mgrState = 'SIDELINE';
    const homeX = teamSafe ? 250 : 120;
    const mv = moveToward(mgr, homeX, COURT.managerY, 0.85);
    mgr.vx = mv.mx * 1.4;
    mgr.vy = mv.my * 1.4;
    mgr.x += mgr.vx;
    mgr.y += mgr.vy;
    mgr.facingX = 0;
    mgr.facingY = -1;
    return;
  }

  if (mgr.mgrCooldown > 0) mgr.mgrCooldown--;
  if (mgr.scoopCooldown > 0) mgr.scoopCooldown--;
  if (mgr.pokeCooldown > 0) mgr.pokeCooldown--;
  if (mgr.stealAnimTimer > 0) mgr.stealAnimTimer--;
  if (mgr.actionTimer > 0) mgr.actionTimer--;

  const ball = game.ball;
  const screenSpeed = 2.55;
  const scoopSpeed = 2.8;

  // Sideline Poke (NO COOLDOWN NEEDED!): If an opposing ball handler dribbles too close to the
  // Manager along the sideline, the Manager reaches in and tries to poke the ball loose!
  const trySidelinePoke = () => {
    if ((mgr.pokeCooldown || 0) > 0) return false;
    if (!ball.ownerId || mgr.y < COURT.bottom - 10) return false;
    const owner = game.getPlayerById(ball.ownerId);
    if (
      !owner ||
      owner.status !== 'ACTIVE' ||
      owner.teamId === mgr.teamId ||
      owner.stunTimer > 0 ||
      (owner.reboundProtectTimer || 0) > 0
    ) {
      return false;
    }
    const distToOwner = Math.hypot(owner.x - mgr.x, owner.y - mgr.y);
    if (distToOwner <= 30) {
      game.attemptManagerSidelinePoke(mgr, owner);
      return true;
    }
    return false;
  };

  if (mgr.mgrState === 'SIDELINE') {
    // Pace energetically along the bottom sideline shadowing the ball & managed pair
    const leadMate = teamMembers[0];
    const focusX = ball.x * 0.65 + leadMate.x * 0.35;
    const paceX = clamp(focusX + Math.sin(game.tick * 0.06) * 18, COURT.managerXMin, COURT.managerXMax);
    const mv = moveToward(mgr, paceX, COURT.managerY, 1);
    mgr.vx = mv.mx * 1.75;
    mgr.vy = mv.my * 1.75;
    mgr.x += mgr.vx;
    mgr.y += mgr.vy;
    mgr.facingX = Math.abs(mgr.vx) > 0.2 ? Math.sign(mgr.vx) : 0;
    mgr.facingY = -1;

    // Priority 0 (NO COOLDOWN!): Opponent dribbles too close to the Manager on the sideline -> try to poke it loose!
    if (trySidelinePoke()) {
      return;
    }

    // Priority A (NO COOLDOWN NEEDED!): If a loose ball is near the Manager, immediately pounce & dish!
    if (canOpportunisticScoop(mgr, ball, game, 96)) {
      mgr.mgrState = 'SCOOP';
      mgr.mgrTimer = 115;
      game.onManagerSneak(mgr, 'SCOOP');
      return;
    }

    // Priority B: Sneak onto the wings/perimeter to plant an ILLEGAL PICK / SCREEN on an opponent!
    if (mgr.mgrCooldown <= 0) {
      const ballOwner = ball.ownerId ? game.getPlayerById(ball.ownerId) : null;
      const opponents = game.players.filter(
        (pl) => pl.status === 'ACTIVE' && pl.teamId !== mgr.teamId && pl.stunTimer <= 0 && !isUnderHoopZone(pl.x, pl.y)
      );
      if (opponents.length > 0 && game.rng() < 0.095) {
        let targetOpp = null;
        if (ballOwner && ballOwner.teamId === mgr.teamId) {
          // Pick off the defender closest to their ball handler!
          targetOpp = findNearest(ballOwner, opponents);
        } else if (ballOwner && ballOwner.teamId !== mgr.teamId && !isUnderHoopZone(ballOwner.x, ballOwner.y) && ballOwner.y > 76) {
          // Ambush an opposing ball handler operating on the wings/perimeter!
          targetOpp = ballOwner;
        } else {
          // Pick off the opponent closest to the lower court!
          targetOpp = opponents.reduce((best, o) => (!best || o.y > best.y ? o : best), null);
        }
        if (targetOpp && targetOpp.y > 74) {
          mgr.mgrState = 'SCREEN';
          mgr.mgrTargetId = targetOpp.id;
          mgr.mgrTimer = 155;
          game.onManagerSneak(mgr, 'SCREEN');
          return;
        }
      }
    }
    return;
  }

  // Timeout safety: always scurry back to sideline so Manager doesn't camp on court!
  mgr.mgrTimer--;
  if (mgr.mgrTimer <= 0 && mgr.mgrState !== 'RETREAT') {
    mgr.mgrState = 'RETREAT';
  }

  if (mgr.mgrState === 'SCOOP') {
    if (ball.ownerId || ball.inShot || ball.inPass || isUnderHoopZone(ball.x, ball.y)) {
      mgr.mgrState = 'RETREAT';
      return;
    }
    const mv = moveToward(mgr, ball.x, ball.y, 1);
    mgr.vx = mv.mx * scoopSpeed;
    mgr.vy = mv.my * scoopSpeed;
    mgr.x += mgr.vx;
    mgr.y += mgr.vy;
    clampManagerOutOfPaint(mgr);
    if (Math.hypot(mgr.vx, mgr.vy) > 0.1) {
      mgr.facingX = mv.mx;
      mgr.facingY = mv.my;
    }
    if (mv.dist < 20 && ball.z < 24) {
      // Scoop the loose ball and whip a slick dish right to the best-positioned teammate!
      const receiver = game.mustClear
        ? teamMembers.reduce((best, m) =>
            !best || Math.hypot(m.x - HOOP.x, m.y - HOOP.y) > Math.hypot(best.x - HOOP.x, best.y - HOOP.y) ? m : best,
            null
          )
        : teamMembers.reduce((best, m) =>
            !best || Math.hypot(m.x - HOOP.x, m.y - HOOP.y) < Math.hypot(best.x - HOOP.x, best.y - HOOP.y) ? m : best,
            null
          );
      if (receiver) {
        game.executeManagerDish(mgr, receiver);
      }
      mgr.mgrState = 'RETREAT';
      mgr.scoopCooldown = 55;
      mgr.mgrCooldown = Math.max(mgr.mgrCooldown, 110);
    }
    return;
  }

  if (mgr.mgrState === 'SCREEN') {
    // If a loose ball suddenly pops right next to Lowell while he's already on court, pivot and scoop it!
    if (canOpportunisticScoop(mgr, ball, game, 56)) {
      mgr.mgrState = 'SCOOP';
      mgr.mgrTimer = 95;
      return;
    }

    let target = game.getPlayerById(mgr.mgrTargetId);
    if (!target || target.status !== 'ACTIVE' || target.stunTimer > 0 || isUnderHoopZone(target.x, target.y)) {
      // Target ducked under the hoop or went SAFE — dynamically switch to another nearby opponent outside the paint!
      const altOpps = game.players.filter(
        (pl) => pl.status === 'ACTIVE' && pl.teamId !== mgr.teamId && pl.stunTimer <= 0 && !isUnderHoopZone(pl.x, pl.y)
      );
      target = findNearest(mgr, altOpps);
      if (!target) {
        mgr.mgrState = 'RETREAT';
        return;
      }
      mgr.mgrTargetId = target.id;
    }
    const mv = moveToward(mgr, target.x, target.y, 1);
    mgr.vx = mv.mx * screenSpeed;
    mgr.vy = mv.my * screenSpeed;
    mgr.x += mgr.vx;
    mgr.y += mgr.vy;
    clampManagerOutOfPaint(mgr);
    if (Math.hypot(mgr.vx, mgr.vy) > 0.1) {
      mgr.facingX = mv.mx;
      mgr.facingY = mv.my;
    }
    if (mv.dist < PHYSICS.screenReach + 3) {
      game.executeManagerScreen(mgr, target);
      mgr.mgrState = 'RETREAT';
      mgr.mgrCooldown = 190 + Math.floor(game.rng() * 130);
    }
    return;
  }

  // RETREAT: Scurry quickly back to the bottom sideline — unless an opponent dribbles right past him or a loose ball bounces at his feet!
  if (trySidelinePoke()) {
    return;
  }
  if (canOpportunisticScoop(mgr, ball, game, 62)) {
    mgr.mgrState = 'SCOOP';
    mgr.mgrTimer = 95;
    game.onManagerSneak(mgr, 'SCOOP');
    return;
  }

  const retreatX = clamp(mgr.x, COURT.managerXMin, COURT.managerXMax);
  const mv = moveToward(mgr, retreatX, COURT.managerY, 1);
  mgr.vx = mv.mx * (screenSpeed * 1.05);
  mgr.vy = mv.my * (screenSpeed * 1.05);
  mgr.x += mgr.vx;
  mgr.y += mgr.vy;
  clampManagerOutOfPaint(mgr);
  mgr.facingX = mv.mx;
  mgr.facingY = mv.my;
  if (mv.dist < 6 || mgr.y >= COURT.managerY - 2) {
    mgr.y = COURT.managerY;
    mgr.vx = 0;
    mgr.vy = 0;
    mgr.mgrState = 'SIDELINE';
    // Short recovery only if a sneak aborted early without completing a stunt
    if (mgr.mgrCooldown < 50) mgr.mgrCooldown = 55 + Math.floor(game.rng() * 45);
  }
}

function findNearest(origin, list) {
  let best = null;
  let bestDist = Infinity;
  for (const item of list) {
    const d = Math.hypot(item.x - origin.x, item.y - origin.y);
    if (d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}
