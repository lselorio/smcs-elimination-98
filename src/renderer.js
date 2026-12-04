// Elimination 98 — 16-Bit Genesis / SNES Renderer (320x240)
// Renders START_GATE, uninterruptible SMCS BOOT intro, TITLE, ROSTER_SELECT, OPTIONS,
// 66 Bond Half-Court Basketball action, PAUSED, GAME_OVER, and Palestrina Amen POST_CREDITS.

import {
  SCREEN_W,
  SCREEN_H,
  HUD_H,
  COURT,
  HOOP,
  PALETTE,
  MODES,
  PHYSICS,
} from './constants.js';
import { BASKETBALL_BY_NAME } from './scouting.js';
import { drawArena } from './arena.js';
import { drawSpinningSmcsCrest } from './smcs-crest.js';
import { MARCELLI_AMEN_TIMING } from './music/marcelli-amen.js';
import {
  drawPixelText,
  drawHoopBack,
  drawHoopFront,
  drawBasketball,
  drawTennisBall,
  drawSkater,
  drawHooper,
  drawPlayerRing,
  drawUserBallChevron,
  drawShotMeter,
  drawPassTargetMarker,
} from './sprites.js';

export function renderGame(ctx, game) {
  ctx.imageSmoothingEnabled = false;

  if (game.state === 'START_GATE') {
    renderStartGate(ctx, game);
    return;
  }
  if (game.state === 'BOOT') {
    renderBootIntro(ctx, game);
    return;
  }
  if (game.state === 'TITLE') {
    renderTitleScreen(ctx, game);
    return;
  }
  if (game.state === 'ROSTER_SELECT') {
    renderRosterSelect(ctx, game);
    return;
  }
  if (game.state === 'OPTIONS') {
    renderOptionsScreen(ctx, game);
    return;
  }
  if (game.state === 'POST_CREDITS') {
    renderPostCredits(ctx, game);
    return;
  }

  // Gameplay & overlays (ROUND_INTRO, PLAYING, ROUND_END, PAUSED, GAME_OVER)
  ctx.save();
  if (game.screenShake > 0) {
    const sx = Math.round((Math.sin(game.tick * 1.9) * game.screenShake) * 0.5);
    const sy = Math.round((Math.cos(game.tick * 2.3) * game.screenShake) * 0.5);
    ctx.translate(sx, sy);
  }

  drawArena(ctx);
  if (game.mustClear && game.state === 'PLAYING') {
    renderClearArcGuide(ctx, game);
  }
  if (game.state === 'PLAYING') {
    renderReboundLandingMarker(ctx, game);
  }
  renderCourtActors(ctx, game);
  renderEffects(ctx, game);
  renderPopups(ctx, game);
  ctx.restore();

  renderHUD(ctx, game);

  if (game.state === 'ROUND_INTRO' || game.state === 'ROUND_END') {
    renderRoundBannerOverlay(ctx, game);
  }

  if (game.isDemo && game.state !== 'GAME_OVER') {
    renderDemoOverlay(ctx, game);
  }

  if (game.userEliminated && !game.isDemo && (game.state === 'PLAYING' || game.state === 'ROUND_INTRO' || game.state === 'ROUND_END')) {
    renderSpectatorHint(ctx, game);
  } else if (game.isUserSafe && game.isUserSafe()) {
    renderSafeSkipHint(ctx);
  }

  if (game.state === 'PAUSED') {
    renderPauseOverlay(ctx, game);
  } else if (game.state === 'GAME_OVER') {
    renderGameOverOverlay(ctx, game);
  }
}

// === 1. CLICK / TAP START GATE ===
function renderStartGate(ctx, game) {
  ctx.fillStyle = '#080b16';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Maroon & gold cartridge border
  ctx.fillStyle = PALETTE.maroon;
  ctx.fillRect(10, 10, SCREEN_W - 20, SCREEN_H - 20);
  ctx.fillStyle = '#0e1326';
  ctx.fillRect(14, 14, SCREEN_W - 28, SCREEN_H - 28);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1;
  ctx.strokeRect(16.5, 16.5, SCREEN_W - 33, SCREEN_H - 33);

  drawSpinningSmcsCrest(ctx, SCREEN_W / 2, 74, 30, Math.sin(game.tick * 0.03) * 0.25, -1);

  drawPixelText(ctx, "ST. MICHAEL'S CHOIR SCHOOL", SCREEN_W / 2, 114, PALETTE.gold, 1, 'center');
  drawPixelText(ctx, 'ELIMINATION 98', SCREEN_W / 2, 130, '#ffffff', 2, 'center', '#4a0b17');
  drawPixelText(ctx, '66 BOND SCHOOLYARD BASKETBALL', SCREEN_W / 2, 152, PALETTE.cyan, 1, 'center');

  if (Math.floor(game.tick / 26) % 2 === 0) {
    drawPixelText(ctx, 'CLICK, TAP, OR PRESS ANY KEY', SCREEN_W / 2, 182, PALETTE.gold, 1, 'center');
  }
  drawPixelText(ctx, 'CARTRIDGE SERIES VOL. II', SCREEN_W / 2, 206, '#7a87ad', 1, 'center');
}

// === 2. UNINTERRUPTIBLE SMCS CREST + GLORIA / MAGNIFICAT + "IN LUDO EST!" BOOT INTRO ===
function renderBootIntro(ctx, game) {
  const f = game.bootFrame;
  const chant = game.bootChant;
  const spinFrames = chant.spinFrames;
  const voiceFrame = chant.voiceFrame;
  const totalFrames = chant.totalFrames;

  ctx.fillStyle = '#070912';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Subtle radial maroon cathedral aura
  const grad = ctx.createRadialGradient(SCREEN_W / 2, 102, 10, SCREEN_W / 2, 102, 130);
  grad.addColorStop(0, 'rgba(134, 38, 51, 0.42)');
  grad.addColorStop(1, 'rgba(7, 9, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Smoothly ease 360° × 2 medallion spin locking cleanly at spinFrames!
  const spinProgress = Math.min(1, f / spinFrames);
  const eased = 1 - Math.pow(1 - spinProgress, 3);
  const angleRad = eased * Math.PI * 4;
  const sheen = f >= spinFrames && f < spinFrames + 44 ? (f - spinFrames) / 44 : -1;

  drawSpinningSmcsCrest(ctx, SCREEN_W / 2, 98, 42, angleRad, sheen);

  if (f >= Math.floor(spinFrames * 0.45)) {
    drawPixelText(ctx, 'SMCS SPORTS', SCREEN_W / 2, 154, PALETTE.gold, 2, 'center', '#3b0914');
  }

  if (f >= voiceFrame) {
    drawPixelText(ctx, 'IN LUDO EST!', SCREEN_W / 2, 180, '#ffffff', 2, 'center', '#1b2647');
  }

  // Fade out into Title Screen over last 30 frames
  if (f > totalFrames - 30) {
    const alpha = Math.min(1, (f - (totalFrames - 30)) / 30);
    ctx.fillStyle = `rgba(7, 9, 18, ${alpha.toFixed(2)})`;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }
}

// === 3. TITLE SCREEN ===
function renderTitleScreen(ctx, game) {
  // Subtle dimmed 66 Bond court backdrop behind title!
  drawArena(ctx);
  ctx.fillStyle = 'rgba(10, 14, 28, 0.78)';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // EA Sports '98 maroon & gold header plate
  ctx.fillStyle = PALETTE.maroon;
  ctx.fillRect(16, 12, SCREEN_W - 32, 58);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(17, 13, SCREEN_W - 34, 56);

  // Decorative mini pixel basketball on left/right of logo
  drawMiniBasketball(ctx, 34, 40, game.tick);
  drawMiniBasketball(ctx, SCREEN_W - 34, 40, game.tick + 12);

  drawPixelText(ctx, '66 BOND RECESS SERIES', SCREEN_W / 2, 19, PALETTE.gold, 1, 'center');
  drawPixelText(ctx, 'ELIMINATION 98', SCREEN_W / 2, 31, '#ffffff', 2, 'center', '#3b0914');
  drawPixelText(ctx, 'ONE HOOP. ONE BALL. DONT BE LAST.', SCREEN_W / 2, 54, PALETTE.cyan, 1, 'center');

  // Main menu panel
  ctx.fillStyle = 'rgba(16, 22, 42, 0.94)';
  ctx.fillRect(36, 80, SCREEN_W - 72, 114);
  ctx.strokeStyle = PALETTE.navyBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(36.5, 80.5, SCREEN_W - 73, 113);

  const countLabel =
    game.mode === MODES.REGULAR
      ? `PLAYERS: < ${game.getRegularCount()} >`
      : `TEAMS: < ${game.getTeamPairCount()} PAIRS (${game.getTeamPairCount() * 2}P) >`;

  const items = [
    'PLAY ELIMINATION',
    `MODE: < ${game.mode} >`,
    countLabel,
    'PICK ROSTER',
    'OPTIONS',
    'DEMO MODE',
  ];

  items.forEach((label, idx) => {
    const y = 90 + idx * 16;
    const selected = idx === game.titleCursor;
    if (selected) {
      ctx.fillStyle = PALETTE.maroonBright;
      ctx.fillRect(42, y - 3, SCREEN_W - 84, 13);
      ctx.fillStyle = PALETTE.gold;
      ctx.fillRect(42, y - 3, 3, 13);
    }
    drawPixelText(
      ctx,
      selected ? `> ${label}` : `  ${label}`,
      52,
      y,
      selected ? '#ffe84d' : '#dce4f5',
      1,
      'left'
    );
  });

  // Footer tips
  const footerNote =
    game.mode === MODES.TEAM
      ? `TEAM MODE: 1 BASKET = PAIR SAFE! MGR: ${game.options.managerMode}`
      : 'REGULAR: SCORE TO STAY SAFE! LAST ONE OUT!';
  drawPixelText(ctx, footerNote, SCREEN_W / 2, 204, PALETTE.safeGreen, 1, 'center');
  drawPixelText(ctx, 'Z/ENTER: SELECT   ARROWS: CHANGE   I: INTRO', SCREEN_W / 2, 220, '#8e9cc0', 1, 'center');
}

function drawMiniBasketball(ctx, cx, cy, tick) {
  const r = 8;
  ctx.fillStyle = '#181210';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.bballOrange;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.bballHighlight;
  ctx.fillRect(cx - 4, cy - 4, 3, 3);
  const spin = Math.floor(tick / 8) % 5 - 2;
  ctx.fillStyle = PALETTE.bballSeam;
  ctx.fillRect(cx - r + 1, cy, r * 2 - 2, 1);
  ctx.fillRect(cx + spin, cy - r + 1, 1, r * 2 - 2);
}

// === 4. PICK ROSTER SCREEN (With Independent Basketball Scouting!) ===
function renderRosterSelect(ctx, game) {
  ctx.fillStyle = PALETTE.navyDeep;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  ctx.fillStyle = PALETTE.maroon;
  ctx.fillRect(0, 0, SCREEN_W, 22);
  drawPixelText(
    ctx,
    game.mode === MODES.REGULAR ? 'PICK ROSTER - REGULAR' : 'PICK PAIRS - TEAM MODE',
    SCREEN_W / 2,
    7,
    PALETTE.gold,
    1,
    'center'
  );

  const slotCount = game.mode === MODES.REGULAR ? game.getRegularCount() : game.getTeamPairCount() * 2;
  const list = game.mode === MODES.REGULAR ? game.rosterCustomRegular : game.rosterCustomTeam;

  // Left column: roster slots
  const panelX = 8;
  const panelY = 28;
  ctx.fillStyle = PALETTE.navyPanel;
  ctx.fillRect(panelX, panelY, 152, 178);
  ctx.strokeStyle = PALETTE.navyBorder;
  ctx.strokeRect(panelX + 0.5, panelY + 0.5, 151, 177);

  for (let i = 0; i < slotCount; i++) {
    const name = list[i] || 'RICH';
    const prof = BASKETBALL_BY_NAME.get(name);
    const y = panelY + 6 + i * 16;
    const selected = i === game.rosterCursor;
    if (selected) {
      ctx.fillStyle = PALETTE.maroonBright;
      ctx.fillRect(panelX + 3, y - 2, 146, 13);
    }
    const prefix =
      game.mode === MODES.REGULAR
        ? i === 0 ? 'P1' : `C${i}`
        : `T${Math.floor(i / 2) + 1}${i % 2 === 0 ? 'A' : 'B'}`;
    const tagColor =
      (game.mode === MODES.REGULAR && i === 0) || (game.mode === MODES.TEAM && i < 2)
        ? PALETTE.gold
        : PALETTE.cyan;
    drawPixelText(ctx, prefix, panelX + 6, y + 1, tagColor, 1, 'left');
    drawPixelText(ctx, `< ${name.slice(0, 10)} >`, panelX + 26, y + 1, selected ? '#ffffff' : '#d2dcf2', 1, 'left');
    if (prof) {
      drawPixelText(ctx, String(prof.bball.ovr), panelX + 144, y + 1, prof.isStandout ? '#ffe84d' : '#9aa8cc', 1, 'right');
    }
  }

  // Right column: Scouting Card for highlighted classmate!
  const selName = list[game.rosterCursor] || 'RICH';
  const prof = BASKETBALL_BY_NAME.get(selName);
  const cardX = 166;
  const cardY = 28;
  ctx.fillStyle = PALETTE.navyPanel;
  ctx.fillRect(cardX, cardY, 146, 178);
  ctx.strokeStyle = PALETTE.navyBorder;
  ctx.strokeRect(cardX + 0.5, cardY + 0.5, 145, 177);

  if (prof) {
    // Live sprite preview!
    const previewActor = {
      ...prof,
      x: cardX + 26,
      y: cardY + 38,
      z: 0,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      uniformSide: game.rosterCursor === 0 ? 'home' : 'away',
      status: 'ACTIVE',
    };
    drawHooper(ctx, previewActor, game.tick, game.options.uniformMode, false);

    drawPixelText(ctx, prof.name, cardX + 46, cardY + 12, '#ffffff', 1, 'left');
    drawPixelText(ctx, `OVR ${prof.bball.ovr}`, cardX + 46, cardY + 24, prof.isStandout ? PALETTE.gold : PALETTE.cyan, 1, 'left');
    if (prof.isStandout) {
      drawPixelText(ctx, '* HOOPS STAR *', cardX + 73, cardY + 46, PALETTE.gold, 1, 'center');
    } else if (prof.isPreferredManager) {
      drawPixelText(ctx, '* TOP MANAGER *', cardX + 73, cardY + 46, '#c084fc', 1, 'center');
    }
    drawPixelText(ctx, prof.scoutingNote, cardX + 73, cardY + 58, '#b6c4e2', 1, 'center');

    // Basketball rating bars
    const bars = [
      ['SHT', prof.bball.shooting, '#ff8a4c'],
      ['FIN', prof.bball.finishing, '#ffd84d'],
      ['HDL', prof.bball.handles, '#6ee2ff'],
      ['SPD', (prof.bball.speed - 1.2) / 0.92, '#5ef28c'],
      ['DEF', prof.bball.defense, '#c084fc'],
      ['REB', prof.bball.rebounding, '#ff7090'],
    ];
    bars.forEach(([label, val, col], bi) => {
      const by = cardY + 74 + bi * 13;
      drawPixelText(ctx, label, cardX + 8, by, '#9eb0d6', 1, 'left');
      ctx.fillStyle = '#0c1020';
      ctx.fillRect(cardX + 34, by, 98, 7);
      ctx.fillStyle = col;
      ctx.fillRect(cardX + 34, by, Math.round(98 * Math.min(1, Math.max(0.1, val))), 7);
    });

    if (game.mode === MODES.TEAM) {
      drawPixelText(ctx, `MANAGER: ${game.options.managerMode}`, cardX + 73, cardY + 158, PALETTE.gold, 1, 'center');
      drawPixelText(ctx, 'TAB: CYCLE MGR', cardX + 73, cardY + 168, '#8fa1c7', 1, 'center');
    }
  }

  drawPixelText(ctx, 'ENTER: START   L/R: CHANGE   R: RANDOM   ESC: BACK', SCREEN_W / 2, 218, '#a6b6dc', 1, 'center');
}

// === 5. OPTIONS SCREEN ===
function renderOptionsScreen(ctx, game) {
  ctx.fillStyle = PALETTE.navyDeep;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  ctx.fillStyle = PALETTE.maroon;
  ctx.fillRect(0, 0, SCREEN_W, 24);
  drawPixelText(ctx, 'ELIMINATION 98 - OPTIONS', SCREEN_W / 2, 8, PALETTE.gold, 1, 'center');

  const trackLabel = game.sound.getMusicTrack ? game.sound.getMusicTrack().label : 'SICUT CERVUS';
  const rows = [
    ['UNIFORM KIT', game.options.uniformMode === 'dress' ? 'DRESS BLAZER' : 'REGULAR MAROON'],
    ['TEAM MANAGER', game.options.managerMode === 'AUTO' ? 'AUTO (1 TEAM)' : game.options.managerMode],
    ['CPU DIFFICULTY', game.options.difficulty],
    ['RECESS CHAOS', game.options.recessChaos ? 'ON' : 'OFF'],
    ['CRT SCANLINES', game.options.crt ? 'ON' : 'OFF'],
    ['MUSIC TRACK', game.sound.muted ? 'MUTED' : trackLabel],
    ['REPLAY INTRO', 'GLORIA / MAGNIFICAT'],
  ];

  ctx.fillStyle = PALETTE.navyPanel;
  ctx.fillRect(20, 34, SCREEN_W - 40, 162);
  ctx.strokeStyle = PALETTE.navyBorder;
  ctx.strokeRect(20.5, 34.5, SCREEN_W - 41, 161);

  rows.forEach(([k, v], i) => {
    const y = 44 + i * 21;
    const sel = i === game.optionsCursor;
    if (sel) {
      ctx.fillStyle = PALETTE.maroonBright;
      ctx.fillRect(26, y - 4, SCREEN_W - 52, 15);
    }
    drawPixelText(ctx, sel ? `> ${k}` : `  ${k}`, 32, y, sel ? '#ffe84d' : '#c9d5f0', 1, 'left');
    drawPixelText(ctx, v, SCREEN_W - 32, y, sel ? '#ffffff' : PALETTE.cyan, 1, 'right');
  });

  drawPixelText(ctx, 'ARROWS/ENTER: CHANGE   ESC: BACK', SCREEN_W / 2, 212, '#8fa1c7', 1, 'center');
}

// === 6. COURT ACTORS, CLEAR-ARC GUIDE, HOOP LAYERING & BALL ===
// Glowing gold clear arc + subtle outward chevrons after a made basket so "take it back" reads with zero text clutter!
function renderClearArcGuide(ctx, game) {
  const pulse = game.clearFlashTimer > 0 ? 1 : 0.55 + 0.35 * Math.sin(game.tick * 0.22);
  ctx.save();
  ctx.beginPath();
  ctx.rect(COURT.left + 1, COURT.top + 1, COURT.right - COURT.left - 2, COURT.bottom - COURT.top - 2);
  ctx.clip();

  // Pulsing gold arc tracing the 3-pt / clear line
  ctx.strokeStyle = game.clearFlashTimer > 0 && Math.floor(game.tick / 4) % 2 === 0
    ? '#ffffff'
    : `rgba(255, 216, 77, ${pulse.toFixed(2)})`;
  ctx.lineWidth = game.clearFlashTimer > 0 ? 2.5 : 2;
  ctx.beginPath();
  ctx.arc(HOOP.x, HOOP.y, COURT.threeRadius, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();

  // Three tiny animated outward pixel chevrons (`>`) nudging players past the arc
  const shift = (game.tick * 0.16) % 6;
  ctx.fillStyle = `rgba(255, 232, 77, ${pulse.toFixed(2)})`;
  for (const angle of [-0.34, 0, 0.34]) {
    const r = COURT.threeRadius + 4 + shift;
    const ax = Math.round(HOOP.x + Math.cos(angle) * r);
    const ay = Math.round(HOOP.y + Math.sin(angle) * r);
    ctx.fillRect(ax - 1, ay - 2, 1, 1);
    ctx.fillRect(ax, ay - 1, 1, 1);
    ctx.fillRect(ax + 1, ay, 1, 1);
    ctx.fillRect(ax, ay + 1, 1, 1);
    ctx.fillRect(ax - 1, ay + 2, 1, 1);
  }
  ctx.restore();
}

// Crisp shrinking target ring on the asphalt showing exactly where an airborne rebound will land!
function renderReboundLandingMarker(ctx, game) {
  const pred = game.getPredictedBallLanding ? game.getPredictedBallLanding() : null;
  if (!pred) return;

  const lx = Math.round(pred.x);
  const ly = Math.round(pred.y + 1);
  // Outer ring shrinks smoothly toward the landing bullseye as the ball drops!
  const tNorm = Math.min(1, pred.framesLeft / 34);
  const outerRx = 5 + tNorm * 9;
  const outerRy = 2.8 + tNorm * 5;
  const urgent = pred.framesLeft <= 12;
  const ringColor = urgent ? '#ffe84d' : '#6ee2ff';

  ctx.save();
  // Subtle dark landing bullseye
  ctx.fillStyle = 'rgba(10, 14, 26, 0.45)';
  ctx.beginPath();
  ctx.ellipse(lx, ly, 4.5, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Inner steady bullseye ellipse
  ctx.strokeStyle = urgent ? '#ffe84d' : 'rgba(110, 226, 255, 0.85)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(lx, ly, 4.5, 2.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Shrinking outer timing ring (when it closes onto the inner ring, jump/grab!)
  ctx.strokeStyle = ringColor;
  ctx.setLineDash([2, 2]);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(lx, ly, outerRx, outerRy, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Tiny crisp center cross pixel
  ctx.setLineDash([]);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(lx - 1, ly, 3, 1);
  ctx.fillRect(lx, ly - 1, 1, 3);
  ctx.restore();
}

function renderCourtActors(ctx, game) {
  const rimShake = game.rimShakeTimer > 0 ? Math.sin(game.tick * 2.1) * 1.6 : 0;

  // Backboard + back arc of rim always drawn behind airborne shots dropping into the hoop
  drawHoopBack(ctx, HOOP, rimShake);

  // Draw floor rings for active court players first so sprites render crisply on top
  const userPlayer = game.getUserPlayer();
  for (const p of game.players) {
    if (p.status !== 'ACTIVE') continue;
    const isPrimary = userPlayer && p.id === userPlayer.id;
    const isTeammate = userPlayer && game.mode === MODES.TEAM && p.teamId === userPlayer.teamId && !isPrimary;
    const hasBall = game.ball.ownerId === p.id;
    drawPlayerRing(ctx, p, game.tick, isPrimary, isTeammate, hasBall);
  }

  // In Team Mode, show NHL '94 pass receiver chevron over user's teammate when user has the ball!
  if (userPlayer && game.mode === MODES.TEAM && game.ball.ownerId === userPlayer.id) {
    const mate = game.players.find((pl) => pl.teamId === userPlayer.teamId && pl.id !== userPlayer.id && pl.status === 'ACTIVE');
    if (mate) {
      drawPassTargetMarker(ctx, mate, game.tick, false);
    }
  }

  // Depth-sort all players + Manager + free-flight ball by ground Y!
  const drawList = [];
  for (const p of game.players) {
    drawList.push({ type: 'player', y: p.y, obj: p });
  }
  if (game.manager) {
    drawList.push({ type: 'manager', y: game.manager.y, obj: game.manager });
  }
  if (game.footHockey) {
    for (const r of game.footHockey.runners) {
      drawList.push({ type: 'fh_runner', y: r.y, obj: r });
    }
    if (game.footHockey.ball && game.footHockey.ball.x <= 330 && game.footHockey.ball.y <= 246) {
      drawList.push({ type: 'fh_ball', y: game.footHockey.ball.y + 0.3, obj: game.footHockey.ball });
    }
  }
  const ballHeldOverhead =
    game.ball.ownerId &&
    (() => {
      const h = game.getPlayerById(game.ball.ownerId);
      return h && (h.shotCharging || h.pumpFakeTimer > 0);
    })();
  if (!ballHeldOverhead) {
    drawList.push({ type: 'ball', y: game.ball.y + (game.ball.z > 20 ? 1 : 0.2), obj: game.ball });
  }

  drawList.sort((a, b) => a.y - b.y);

  let drewFrontHoop = false;
  for (const item of drawList) {
    if (!drewFrontHoop && item.y > HOOP.y + 4) {
      drawHoopFront(ctx, HOOP, game.netSwishTimer, rimShake, game.tick);
      drewFrontHoop = true;
    }

    if (item.type === 'ball') {
      drawBasketball(ctx, item.obj, game.tick);
    } else if (item.type === 'fh_ball') {
      drawTennisBall(ctx, item.obj, game.tick);
    } else if (item.type === 'fh_runner') {
      const r = item.obj;
      drawSkater(
        ctx,
        r,
        { id: r.team, primary: r.team === 'home' ? '#872035' : '#1f78d1', trim: '#ffd84d' },
        game.tick,
        game.options.uniformMode
      );
    } else if (item.type === 'manager') {
      const mgr = item.obj;
      drawPlayerRing(ctx, mgr, game.tick, false, false);
      drawHooper(ctx, mgr, game.tick, game.options.uniformMode, false);
      // Tiny flashing gold diamond alert ONLY while Manager is actively sneaking onto the court!
      if (mgr.mgrState !== 'SIDELINE' && Math.floor(game.tick / 6) % 2 === 0) {
        const mx = Math.round(mgr.x);
        const my = Math.round(mgr.y - 25);
        ctx.fillStyle = '#12151f';
        ctx.fillRect(mx - 2, my - 2, 5, 5);
        ctx.fillStyle = '#ffd84d';
        ctx.fillRect(mx - 1, my - 1, 3, 3);
      }
    } else {
      const p = item.obj;
      const hasBall = game.ball.ownerId === p.id;
      drawHooper(ctx, p, game.tick, game.options.uniformMode, hasBall);

      // Keep court free of floating name clutter — draw shot meter when charging, or crisp gold chevron when user holds ball!
      if (p.status === 'ACTIVE' && p.isUserControlled) {
        if (p.shotCharging) {
          drawShotMeter(ctx, p, PHYSICS.shotSweetMin, PHYSICS.shotSweetMax);
        } else if (hasBall) {
          drawUserBallChevron(ctx, p, game.tick);
        }
      }
    }
  }

  if (!drewFrontHoop) {
    drawHoopFront(ctx, HOOP, game.netSwishTimer, rimShake, game.tick);
  }
}

function renderEffects(ctx, game) {
  for (const e of game.effects || []) {
    const size = e.life > 8 ? 2 : 1;
    ctx.fillStyle = e.color;
    ctx.fillRect(Math.round(e.x), Math.round(e.y), size, size);
  }
}

function renderPopups(ctx, game) {
  for (const pop of game.popups) {
    drawPixelText(ctx, pop.text, pop.x, pop.y, pop.color, 1, 'center');
  }
}

// === 7. CLEAN 16-BIT TOP HUD BAR (ROUND + VISUAL PIPS + SINGLE NAME/EVENT SLOT) ===
function renderHUD(ctx, game) {
  ctx.fillStyle = '#0d1120';
  ctx.fillRect(0, 0, SCREEN_W, HUD_H);
  ctx.fillStyle = PALETTE.maroon;
  ctx.fillRect(0, HUD_H - 2, SCREEN_W, 2);

  const aliveTeams = game.getAliveTeams();

  // Left: compact round indicator
  const roundLabel = aliveTeams.length === 2 ? 'FINAL' : `R${game.roundNumber}`;
  drawPixelText(ctx, roundLabel, 6, 6, aliveTeams.length === 2 ? PALETTE.gold : '#ffffff', 1, 'left');

  // Center: arcade survival pips (bright = active, green = safe, dark = eliminated)
  const totalPips = game.teams.length;
  const pipSize = 7;
  const pipGap = 3;
  const rowW = totalPips * pipSize + Math.max(0, totalPips - 1) * pipGap;
  const startX = Math.round(138 - rowW / 2);
  const pipY = 6;

  for (let i = 0; i < totalPips; i++) {
    const t = game.teams[i];
    const px = startX + i * (pipSize + pipGap);
    ctx.fillStyle = '#060811';
    ctx.fillRect(px - 1, pipY - 1, pipSize + 2, pipSize + 2);

    if (t.status === 'SAFE') {
      ctx.fillStyle = PALETTE.safeGreen;
      ctx.fillRect(px, pipY, pipSize, pipSize);
      // Crisp tiny check pixel inside
      ctx.fillStyle = '#0d2618';
      ctx.fillRect(px + 2, pipY + 4, 1, 1);
      ctx.fillRect(px + 3, pipY + 5, 1, 1);
      ctx.fillRect(px + 4, pipY + 3, 1, 2);
    } else if (t.status === 'ELIMINATED') {
      ctx.fillStyle = '#252b3d';
      ctx.fillRect(px, pipY, pipSize, pipSize);
      ctx.fillStyle = '#47506b';
      ctx.fillRect(px + 2, pipY + 2, 3, 3);
    } else {
      ctx.fillStyle = t.color || '#6ee2ff';
      ctx.fillRect(px, pipY, pipSize, pipSize);
      // Subtle highlight on user's pip (Team 0)
      if (i === 0 && !game.isDemo) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + 2, pipY + 2, 3, 3);
      }
    }
  }

  // Right: single clean status slot (brief event ticker OR CLEAR indicator OR ball carrier / user)
  if (game.hudTickerTimer > 0 && game.hudTickerText) {
    drawPixelText(ctx, game.hudTickerText, SCREEN_W - 6, 6, game.hudTickerColor || PALETTE.gold, 1, 'right');
  } else if (game.mustClear && game.state === 'PLAYING') {
    const col = Math.floor(game.tick / 14) % 2 === 0 ? PALETTE.gold : '#ffffff';
    drawPixelText(ctx, 'CLEAR >', SCREEN_W - 6, 6, col, 1, 'right');
  } else {
    const holder = game.ball.ownerId ? game.getPlayerById(game.ball.ownerId) : null;
    const focusPlayer = holder || game.getUserPlayer();
    if (focusPlayer) {
      const col = holder ? PALETTE.gold : '#a8b6d6';
      drawPixelText(ctx, focusPlayer.name.split(' ')[0], SCREEN_W - 6, 6, col, 1, 'right');
    }
  }
}

function renderRoundBannerOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(10, 14, 28, 0.86)';
  ctx.fillRect(68, 92, SCREEN_W - 136, 36);
  ctx.strokeStyle = game.bannerColor || PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(69, 93, SCREEN_W - 138, 34);

  drawPixelText(ctx, game.bannerText, SCREEN_W / 2, 100, game.bannerColor || PALETTE.gold, 1, 'center');
  if (game.bannerSubtext) {
    drawPixelText(ctx, game.bannerSubtext, SCREEN_W / 2, 113, '#ffffff', 1, 'center');
  }
}

function renderDemoOverlay(ctx, game) {
  if (Math.floor(game.tick / 30) % 2 === 0) {
    drawPixelText(ctx, 'DEMO - ENTER', SCREEN_W - 6, SCREEN_H - 10, PALETTE.gold, 1, 'right');
  }
}

function renderSpectatorHint(ctx, game) {
  drawPixelText(ctx, 'Z/ENTER: SIM TO FINAL   R: REMATCH', SCREEN_W - 6, SCREEN_H - 10, '#ffd84d', 1, 'right');
}

function renderSafeSkipHint(ctx) {
  drawPixelText(ctx, 'SAFE!   Z/ENTER: SIM ROUND', SCREEN_W - 6, SCREEN_H - 10, '#5ef28c', 1, 'right');
}

// === 8. PAUSE OVERLAY ===
function renderPauseOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(8, 11, 22, 0.72)';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  ctx.fillStyle = PALETTE.navyPanel;
  ctx.fillRect(82, 68, 156, 98);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(83, 69, 154, 96);

  drawPixelText(ctx, 'PAUSED', SCREEN_W / 2, 78, PALETTE.gold, 2, 'center');
  const opts = ['RESUME', 'RESTART', 'END GAME'];
  opts.forEach((o, i) => {
    const y = 106 + i * 16;
    const sel = i === game.pauseCursor;
    drawPixelText(ctx, sel ? `> ${o}` : `  ${o}`, SCREEN_W / 2, y, sel ? '#ffe84d' : '#dce4f5', 1, 'center');
  });
}

// === 9. CHAMPION / GAME OVER OVERLAY (2 PAGES: [1] ELIMINATION SUMMARY & [2] PLAYER BOX SCORE!) ===
function renderGameOverOverlay(ctx, game) {
  ctx.fillStyle = 'rgba(8, 11, 22, 0.92)';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Compact Champion header bar
  ctx.fillStyle = PALETTE.maroon;
  ctx.fillRect(10, 8, SCREEN_W - 20, 32);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(11, 9, SCREEN_W - 22, 30);

  const champName = game.championTeam ? game.championTeam.name : 'CHAMPION';
  drawPixelText(ctx, '66 BOND CHAMPION!', SCREEN_W / 2, 11, PALETTE.gold, 1, 'center');
  drawPixelText(ctx, champName, SCREEN_W / 2, 22, '#ffffff', 2, 'center', '#3b0914');

  // Subtle 2-page tab strip right under the banner
  const onStats = game.gameOverPage === 1;
  ctx.fillStyle = !onStats ? PALETTE.maroonBright : '#141a30';
  ctx.fillRect(10, 44, 146, 13);
  ctx.fillStyle = onStats ? PALETTE.maroonBright : '#141a30';
  ctx.fillRect(164, 44, 146, 13);
  ctx.strokeStyle = !onStats ? PALETTE.gold : PALETTE.navyBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(10.5, 44.5, 145, 12);
  ctx.strokeStyle = onStats ? PALETTE.gold : PALETTE.navyBorder;
  ctx.strokeRect(164.5, 44.5, 145, 12);
  drawPixelText(ctx, '1. RESULTS', 83, 47, !onStats ? '#ffe84d' : '#8e9cc0', 1, 'center');
  drawPixelText(ctx, '2. PLAYER STATS', 237, 47, onStats ? '#ffe84d' : '#8e9cc0', 1, 'center');

  if (onStats) {
    renderGameOverPlayerStats(ctx, game);
  } else {
    renderGameOverSummary(ctx, game);
  }

  drawPixelText(ctx, 'L/R: PAGE   ENTER: REMATCH   Q: TITLE   I: AMEN', SCREEN_W / 2, 222, PALETTE.gold, 1, 'center');
}

function renderGameOverSummary(ctx, game) {
  // === LEFT COLUMN: Champion Podium + Compact Match Stats ===
  ctx.fillStyle = PALETTE.navyPanel;
  ctx.fillRect(10, 62, 108, 152);
  ctx.strokeStyle = PALETTE.navyBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(10.5, 62.5, 107, 151);

  const champs = game.championPlayers.length > 0 ? game.championPlayers : game.players.slice(0, 1);
  champs.forEach((cp, idx) => {
    const px = 64 + (champs.length === 1 ? 0 : idx === 0 ? -20 : 20);
    const podiumActor = {
      ...cp,
      x: px,
      y: 112,
      z: 0,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: 1,
      status: 'SAFE',
      cheerTimer: 99,
    };
    drawHooper(ctx, podiumActor, game.tick, game.options.uniformMode, false);
  });
  drawPixelText(ctx, champs.map((c) => c.name.split(' ')[0]).join('/'), 64, 122, PALETTE.gold, 1, 'center');

  ctx.fillStyle = PALETTE.navyBorder;
  ctx.fillRect(18, 136, 92, 1);

  drawPixelText(ctx, `ROUNDS:  ${game.stats.roundsPlayed}`, 18, 144, '#d6e2ff', 1, 'left');
  drawPixelText(ctx, `BASKETS: ${game.stats.userBaskets}`, 18, 158, PALETTE.safeGreen, 1, 'left');
  drawPixelText(ctx, `STL/BLK: ${game.stats.userSteals}/${game.stats.userBlocks}`, 18, 172, PALETTE.cyan, 1, 'left');
  if (game.mode === MODES.TEAM) {
    drawPixelText(ctx, `MGR INT: ${game.stats.managerInterferences}`, 18, 186, PALETTE.gold, 1, 'left');
  } else {
    drawPixelText(ctx, `TOTAL:   ${game.stats.totalBaskets}`, 18, 186, PALETTE.gold, 1, 'left');
  }

  // === RIGHT COLUMN: Round-by-Round Elimination Order ===
  const rx = 124;
  const ry = 62;
  const rw = 186;
  const rh = 152;
  ctx.fillStyle = PALETTE.navyPanel;
  ctx.fillRect(rx, ry, rw, rh);
  ctx.strokeStyle = PALETTE.navyBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);

  ctx.fillStyle = '#1c2442';
  ctx.fillRect(rx + 1, ry + 1, rw - 2, 14);
  drawPixelText(ctx, 'ELIMINATION ORDER', rx + rw / 2, ry + 4, PALETTE.gold, 1, 'center');

  const rows = [];
  if (game.championTeam) {
    rows.push({
      badge: 'WIN',
      badgeColor: PALETTE.gold,
      name: game.championTeam.name,
      color: game.championTeam.color || PALETTE.gold,
      isUser: game.championTeam.id === 0 && !game.isDemo,
      isWin: true,
    });
  }
  const elimSorted = [...(game.eliminationLog || [])].sort((a, b) => b.round - a.round);
  for (const entry of elimSorted) {
    rows.push({
      badge: `R${entry.round}`,
      badgeColor: '#ff7a8a',
      name: entry.name,
      color: entry.color || '#8fa1c7',
      isUser: entry.isUser,
      isWin: false,
    });
  }

  const rowH = rows.length > 8 ? 12 : 14;
  rows.slice(0, 10).forEach((row, idx) => {
    const y = ry + 19 + idx * rowH;
    if (row.isWin) {
      ctx.fillStyle = 'rgba(255, 216, 77, 0.14)';
      ctx.fillRect(rx + 4, y - 2, rw - 8, rowH - 1);
    } else if (row.isUser) {
      ctx.fillStyle = 'rgba(110, 226, 255, 0.12)';
      ctx.fillRect(rx + 4, y - 2, rw - 8, rowH - 1);
    }
    ctx.fillStyle = row.color;
    ctx.fillRect(rx + 7, y + 1, 5, 5);
    drawPixelText(ctx, row.badge, rx + 16, y, row.badgeColor, 1, 'left');
    const label = row.isUser ? `${row.name.slice(0, 11)}*` : row.name.slice(0, 12);
    const nameCol = row.isWin ? '#ffe84d' : row.isUser ? PALETTE.cyan : '#dce4f5';
    drawPixelText(ctx, label, rx + 44, y, nameCol, 1, 'left');
    drawPixelText(ctx, row.isWin ? 'CHAMP' : `OUT R${row.badge.slice(1)}`, rx + rw - 7, y, row.isWin ? PALETTE.safeGreen : '#8e9cc0', 1, 'right');
  });
}

function renderGameOverPlayerStats(ctx, game) {
  const px = 10;
  const py = 62;
  const pw = 300;
  const ph = 152;
  const isTeam = game.mode === MODES.TEAM;

  ctx.fillStyle = PALETTE.navyPanel;
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = PALETTE.navyBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);

  // Table header row
  ctx.fillStyle = '#1c2442';
  ctx.fillRect(px + 1, py + 1, pw - 2, 14);
  drawPixelText(ctx, 'PLAYER', px + 14, py + 4, PALETTE.gold, 1, 'left');

  const colRd = isTeam ? 156 : 168;
  const colFg = isTeam ? 196 : 210;
  const colFga = isTeam ? 232 : 252;
  const colReb = isTeam ? 268 : 298;
  const colAst = 300;

  drawPixelText(ctx, 'FIN', colRd, py + 4, '#9eb0d6', 1, 'right');
  drawPixelText(ctx, 'FG', colFg, py + 4, PALETTE.safeGreen, 1, 'right');
  drawPixelText(ctx, 'FGA', colFga, py + 4, '#d6e2ff', 1, 'right');
  drawPixelText(ctx, 'REB', colReb, py + 4, PALETTE.cyan, 1, 'right');
  if (isTeam) {
    drawPixelText(ctx, 'AST', colAst, py + 4, PALETTE.gold, 1, 'right');
  }

  // Sort players by finish order (Champion first, then latest round eliminated, then FG made)
  const champId = game.championTeam ? game.championTeam.id : -1;
  const sorted = [...game.players].sort((a, b) => {
    const aWin = a.teamId === champId ? 1 : 0;
    const bWin = b.teamId === champId ? 1 : 0;
    if (aWin !== bWin) return bWin - aWin;
    const aRd = game.teams[a.teamId]?.eliminatedRound || 99;
    const bRd = game.teams[b.teamId]?.eliminatedRound || 99;
    if (aRd !== bRd) return bRd - aRd;
    return (b.fgm || 0) - (a.fgm || 0) || (b.reb || 0) - (a.reb || 0);
  });

  const hasMgrRow = Boolean(isTeam && game.manager);
  const maxPlayerRows = hasMgrRow ? Math.min(10, sorted.length) : Math.min(10, sorted.length);
  const rowH = maxPlayerRows + (hasMgrRow ? 1 : 0) > 9 ? 11 : 13;

  sorted.slice(0, maxPlayerRows).forEach((p, idx) => {
    const y = py + 19 + idx * rowH;
    const team = game.teams[p.teamId];
    const isWin = p.teamId === champId;
    const isUser = p.teamId === 0 && !game.isDemo;

    if (isWin) {
      ctx.fillStyle = 'rgba(255, 216, 77, 0.13)';
      ctx.fillRect(px + 3, y - 2, pw - 6, rowH - 1);
    } else if (isUser) {
      ctx.fillStyle = 'rgba(110, 226, 255, 0.11)';
      ctx.fillRect(px + 3, y - 2, pw - 6, rowH - 1);
    }

    ctx.fillStyle = p.ringColor || '#8fa1c7';
    ctx.fillRect(px + 6, y + 1, 5, 5);

    const nameStr = isUser ? `${p.name.slice(0, 11)}*` : p.name.slice(0, 12);
    const nameCol = isWin ? '#ffe84d' : isUser ? PALETTE.cyan : '#dce4f5';
    drawPixelText(ctx, nameStr, px + 14, y, nameCol, 1, 'left');

    const finLabel = isWin ? 'WIN' : team?.eliminatedRound ? `R${team.eliminatedRound}` : '-';
    drawPixelText(ctx, finLabel, colRd, y, isWin ? PALETTE.gold : '#ff7a8a', 1, 'right');
    drawPixelText(ctx, String(p.fgm || 0), colFg, y, PALETTE.safeGreen, 1, 'right');
    drawPixelText(ctx, String(p.fga || 0), colFga, y, '#d6e2ff', 1, 'right');
    drawPixelText(ctx, String(p.reb || 0), colReb, y, PALETTE.cyan, 1, 'right');
    if (isTeam) {
      drawPixelText(ctx, String(p.ast || 0), colAst, y, PALETTE.gold, 1, 'right');
    }
  });

  // Compact Manager line at bottom of box score in Team Elimination!
  if (hasMgrRow) {
    const my = py + ph - 13;
    ctx.fillStyle = 'rgba(192, 132, 252, 0.14)';
    ctx.fillRect(px + 3, my - 2, pw - 6, 12);
    drawPixelText(
      ctx,
      `MGR ${game.manager.name}: ${game.stats.managerInterferences} INT`,
      px + 8,
      my,
      '#c084fc',
      1,
      'left'
    );
    drawPixelText(ctx, `AST:${game.manager.ast || 0}`, colAst, my, PALETTE.gold, 1, 'right');
  }
}

// === 10. PALESTRINA MISSA PAPAE MARCELLI "AMEN" POST-CREDITS (FOOT HOCKEY 98 CATHEDRAL STINGER) ===
function renderPostCredits(ctx, game) {
  const f = game.postCreditsTimer || 0;
  const lockFrames = MARCELLI_AMEN_TIMING.lockFrames;   // 635 frames (10.58s — final C Major chord lock!)
  const totalFrames = MARCELLI_AMEN_TIMING.totalFrames; // 1092 frames (18.2s — holds AMEN in quiet reverence)

  ctx.fillStyle = '#05060e';
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Cathedral golden-maroon sanctuary aura swelling gently with the F Major plagal bloom & peaking on C Major lock!
  const swell = f < lockFrames
    ? 0.22 + 0.26 * Math.sin((f / lockFrames) * Math.PI * 0.85)
    : 0.48 * Math.max(0.35, 1 - (f - lockFrames) / (totalFrames - lockFrames + 80));
  const haloRadius = f >= lockFrames ? 136 : 96 + (f / lockFrames) * 34;

  const grad = ctx.createRadialGradient(SCREEN_W / 2, 92, 8, SCREEN_W / 2, 92, haloRadius);
  grad.addColorStop(0, `rgba(218, 178, 86, ${(swell * 0.72).toFixed(2)})`);
  grad.addColorStop(0.45, `rgba(134, 38, 51, ${(swell * 0.65).toFixed(2)})`);
  grad.addColorStop(1, 'rgba(5, 6, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

  // Slow rising cathedral candlelight dust motes
  for (let i = 0; i < 18; i++) {
    const mx = ((i * 53 + 21) % (SCREEN_W - 24)) + 12 + Math.sin(f * 0.014 + i) * 6;
    const my = SCREEN_H - (((f * (0.22 + (i % 4) * 0.07) + i * 29) % (SCREEN_H + 16)) - 8);
    const alpha = 0.16 + 0.18 * (0.5 + 0.5 * Math.sin(f * 0.04 + i * 1.7));
    ctx.fillStyle = `rgba(255, 224, 138, ${alpha.toFixed(2)})`;
    ctx.fillRect(Math.round(mx), Math.round(my), i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1);
  }

  // Radiant golden shockwave ring right as the final C Major chord locks in at 10.58s!
  if (f >= lockFrames && f < lockFrames + 55) {
    const p = (f - lockFrames) / 55;
    const r = 42 + p * 68;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 232, 130, ${((1 - p) * 0.55).toFixed(2)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(SCREEN_W / 2, 92, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Stately 360-degree spinning SMCS medallion locking dead upright right on lockFrames (10.58s)!
  const spinT = Math.min(1, f / lockFrames);
  const eased = 1 - Math.pow(1 - spinT, 2.35);
  const angleRad = eased * Math.PI * 4;
  const sheen = f >= lockFrames && f < lockFrames + 56 ? (f - lockFrames) / 56 : -1;

  drawSpinningSmcsCrest(ctx, SCREEN_W / 2, 92, 42, angleRad, sheen);

  // Lock in pure, unadorned "AMEN" right on the final C Major chord (only text on screen!)
  if (f >= lockFrames) {
    const revealAlpha = Math.min(1, (f - lockFrames) / 24);
    ctx.save();
    ctx.globalAlpha = revealAlpha;
    drawPixelText(ctx, 'AMEN', SCREEN_W / 2, 154, PALETTE.gold, 3, 'center', '#3b0914');
    ctx.restore();
  }

  // Gentle fade-in at start & reverent fade-out to black at the end of the 18.2s stinger
  if (f < 42) {
    const fadeIn = 1 - f / 42;
    ctx.fillStyle = `rgba(5, 6, 14, ${fadeIn.toFixed(2)})`;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  } else if (f > totalFrames - 64) {
    const fadeOut = Math.min(1, (f - (totalFrames - 64)) / 64);
    ctx.fillStyle = `rgba(5, 6, 14, ${fadeOut.toFixed(2)})`;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
  }
}
