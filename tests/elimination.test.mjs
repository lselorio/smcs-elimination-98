import test from 'node:test';
import assert from 'node:assert/strict';

import { CLASSMATES } from '../src/roster.js';
import {
  BASKETBALL_ROSTER,
  BASKETBALL_BY_NAME,
  STANDOUT_HOOPERS,
  PREFERRED_MANAGER_NAME,
  draftRegularRoster,
  draftTeamRoster,
} from '../src/scouting.js';
import { EliminationGame } from '../src/game.js';
import { MODES, HOOP } from '../src/constants.js';

function makeSeededRng(seed = 123456789) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Scouting preserves all 34 roster classmates and ranks standout hoopers, newcomers & Lowell manager', () => {
  assert.equal(CLASSMATES.length, 34);
  assert.equal(BASKETBALL_ROSTER.length, 34);

  for (const name of ['SANFORD', 'RICH', 'ERNIE', 'PAES', 'MASANGKAY']) {
    const p = BASKETBALL_BY_NAME.get(name);
    assert.ok(p, `Expected standout ${name}`);
    assert.equal(p.isStandout, true);
    assert.ok(p.bball.ovr >= 88, `${name} should be standout tier (got ${p.bball.ovr})`);
    assert.ok(STANDOUT_HOOPERS.has(name));
  }

  // SANFORD is the #1 best basketball player in the game!
  const topRanked = [...BASKETBALL_ROSTER].sort((a, b) => b.bball.ovr - a.bball.ovr);
  assert.equal(topRanked[0].name, 'SANFORD');
  assert.ok(topRanked[0].bball.ovr > topRanked[1].bball.ovr, 'SANFORD should be strictly #1 OVR');

  // Verify the 5 Foot Hockey 98 classmates & their exact traits / relative basketball ratings
  const sam = BASKETBALL_BY_NAME.get('SAM');
  const john = BASKETBALL_BY_NAME.get('JOHN');
  const jray = BASKETBALL_BY_NAME.get('J-RAY');
  const george = BASKETBALL_BY_NAME.get('GEORGE');
  const patrick = BASKETBALL_BY_NAME.get('PATRICK');
  const fizz = BASKETBALL_BY_NAME.get('FIZZ');
  const istvan = BASKETBALL_BY_NAME.get('ISTVAN');

  assert.equal(sam.tall, true);
  assert.equal(sam.hair, '#8f3f24');
  assert.equal(john.tall, true);
  assert.equal(jray.hairStyle, 'thick');
  assert.equal(jray.glasses, true);
  assert.equal(george.hairStyle, 'messy');
  assert.equal(patrick.short, true);
  assert.equal(patrick.glasses, true);

  assert.ok(jray.bball.ovr > sam.bball.ovr, 'Average J-Ray should rate above mediocre Sam');
  assert.ok(george.bball.ovr > sam.bball.ovr, 'Average George should rate above mediocre Sam');
  assert.ok(sam.bball.ovr > john.bball.ovr + 4, 'Sam should rate noticeably above John');
  assert.ok(Math.abs(patrick.bball.ovr - fizz.bball.ovr) <= 2, 'Patrick should be right around Fizz level');
  assert.ok(patrick.bball.ovr > istvan.bball.ovr + 10, 'Patrick should still rate well ahead of Istvan');

  // Brendan is 66 Bond Shaq: right around Ponesse, a notch below the standout top 5!
  const brendan = BASKETBALL_BY_NAME.get('BRENDAN');
  const ponesse = BASKETBALL_BY_NAME.get('PONESSE');
  assert.ok(Math.abs(brendan.bball.ovr - ponesse.bball.ovr) <= 2, 'Brendan should rate right around Ponesse');
  assert.ok(brendan.bball.finishing >= 0.96 && brendan.bball.rebounding >= 0.98);

  const lowell = BASKETBALL_BY_NAME.get(PREFERRED_MANAGER_NAME);
  assert.ok(lowell);
  assert.equal(lowell.isPreferredManager, true);
  assert.equal(lowell.glasses, true); // roster visual traits intact
  assert.equal(lowell.short, true);
});

test('Regular and Team drafts honor player/pair counts and assign at most 1 Manager (preferring Lowell)', () => {
  const rng = makeSeededRng(42);
  for (const count of [4, 6, 8, 10]) {
    const reg = draftRegularRoster(count, null, rng);
    assert.equal(reg.players.length, count);
    assert.equal(new Set(reg.players.map((p) => p.name)).size, count);
    assert.equal(reg.manager, null);
  }

  for (const pairs of [3, 4, 5]) {
    const tm = draftTeamRoster(pairs, { managerMode: 'AUTO' }, rng);
    assert.equal(tm.teams.length, pairs);
    assert.equal(tm.players.length, pairs * 2);
    assert.ok(tm.manager, 'Expected 1 team to get a Manager in AUTO mode');
    assert.equal(tm.manager.name, 'LOWELL');
    const teamsWithMgr = tm.teams.filter((t) => Boolean(t.manager));
    assert.equal(teamsWithMgr.length, 1, 'Most teams should have NO manager — only 1 team gets a manager');
    assert.ok(!tm.players.some((p) => p.name === tm.manager.name), 'Manager should not duplicate an on-court player');
  }

  const noMgr = draftTeamRoster(4, { managerMode: 'OFF' }, rng);
  assert.equal(noMgr.manager, null);
});

test('Boot intro is strictly uninterruptible and un-mutable before advancing to TITLE', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(7), skipBoot: false });
  assert.equal(game.state, 'START_GATE');

  // Any key on START_GATE triggers BOOT
  game.onKeyDown('Enter');
  assert.equal(game.state, 'BOOT');

  // Attempt to skip or mute during BOOT
  game.onKeyDown('Escape');
  game.onKeyDown('Enter');
  game.onKeyDown('KeyM');
  assert.equal(game.state, 'BOOT');
  assert.equal(game.sound.muted, false);

  // Advance through totalFrames -> lands cleanly on TITLE
  const total = game.bootChant.totalFrames;
  for (let i = 0; i < total; i++) {
    game.update();
  }
  assert.equal(game.state, 'TITLE');
  assert.equal(game.bootVoicePlayed, true);
});

test('Regular Elimination: scoring marks player SAFE with ball live; last player left is ELIMINATED', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(99), skipBoot: true });
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 0; // 4 players
  game.startMatch({ demo: false });
  game.beginLiveRound();

  assert.equal(game.players.length, 4);
  assert.equal(game.getActiveTeams().length, 4);

  // Player 0 scores -> SAFE, round stays PLAYING!
  game.onBasketMade('p_0');
  assert.equal(game.players[0].status, 'SAFE');
  assert.equal(game.state, 'PLAYING');
  assert.equal(game.getActiveTeams().length, 3);

  // Player 1 scores -> SAFE, round stays PLAYING!
  game.onBasketMade('p_1');
  assert.equal(game.players[1].status, 'SAFE');
  assert.equal(game.state, 'PLAYING');
  assert.equal(game.getActiveTeams().length, 2);

  // Player 2 scores -> Player 3 is last left -> ELIMINATED & ROUND_END!
  game.onBasketMade('p_2');
  assert.equal(game.players[2].status, 'SAFE');
  assert.equal(game.players[3].status, 'ELIMINATED');
  assert.equal(game.state, 'ROUND_END');
  assert.equal(game.getAliveTeams().length, 3);

  // Next round has 3 active players & 1 eliminated spectator
  game.advanceAfterRoundEnd();
  assert.equal(game.roundNumber, 2);
  assert.equal(game.players.filter((p) => p.status === 'ACTIVE').length, 3);
  assert.equal(game.players.filter((p) => p.status === 'ELIMINATED').length, 1);
});

test('Take-it-back rule: after a made basket, ball must clear outside the arc before shooting again', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(55), skipBoot: true });
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 0; // 4 players
  game.startMatch({ demo: false });
  game.beginLiveRound();

  assert.equal(game.mustClear, false);
  game.onBasketMade('p_0');
  assert.equal(game.mustClear, true);

  // Next player grabs the ball right under the hoop inside the clear arc
  const p1 = game.players[1];
  p1.x = HOOP.x + 22;
  p1.y = HOOP.y;
  game.giveBallToPlayer(p1);
  assert.equal(game.mustClear, true);

  // Attempting to lay it up immediately inside the arc is denied!
  game.startShotOrLayup(p1);
  assert.equal(game.ball.ownerId, p1.id, 'Player cannot shoot before clearing the arc');
  assert.equal(game.ball.inShot, false);

  // Taking the ball outside the arc clears it immediately!
  p1.x = HOOP.x + 125;
  p1.y = HOOP.y;
  assert.equal(game.checkBallCleared(p1.x, p1.y), true);
  assert.equal(game.mustClear, false);

  // Now shooting is allowed again!
  game.startShotOrLayup(p1);
  assert.equal(p1.shotCharging, true);
});

test('Team Elimination: 1 basket makes the whole pair SAFE, pass switches control, Manager interferes', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(101), skipBoot: true });
  game.mode = MODES.TEAM;
  game.teamPairIdx = 0; // 3 pairs = 6 players
  game.options.managerMode = 'USER';
  game.startMatch({ demo: false });
  game.beginLiveRound();

  assert.equal(game.teams.length, 3);
  assert.equal(game.players.length, 6);
  assert.ok(game.manager);
  assert.equal(game.manager.name, 'LOWELL');
  assert.equal(game.manager.teamId, 0);

  // Test passing between teammates switches user control cleanly
  const p0 = game.players[0];
  const p1 = game.players[1];
  game.giveBallToPlayer(p0);
  assert.equal(p0.isUserControlled, true);
  game.onUserSecondaryDown(); // Pass to teammate p1
  assert.equal(game.ball.inPass, true);
  assert.equal(game.ball.passTargetId, p1.id);
  assert.equal(p1.isUserControlled, true);

  // Test Manager illegal pick / screen flattens an opponent!
  const opp = game.players[2];
  assert.equal(opp.stunTimer, 0);
  game.executeManagerScreen(game.manager, opp);
  assert.ok(opp.stunTimer > 0);
  assert.equal(game.stats.managerInterferences, 1);

  // Test Manager loose-ball scoop & dish!
  game.executeManagerDish(game.manager, p0);
  assert.equal(game.ball.inPass, true);
  assert.equal(game.ball.passTargetId, p0.id);
  assert.equal(game.stats.managerInterferences, 2);

  // Test 1 basket by p0 marks BOTH teammates on Team 0 SAFE!
  game.onBasketMade(p0.id);
  assert.equal(p0.status, 'SAFE');
  assert.equal(p1.status, 'SAFE');
  assert.equal(game.teams[0].status, 'SAFE');
  assert.equal(game.state, 'PLAYING');

  // Pair 1 scores -> Pair 2 eliminated!
  game.onBasketMade(game.players[2].id);
  assert.equal(game.teams[1].status, 'SAFE');
  assert.equal(game.teams[2].status, 'ELIMINATED');
  assert.equal(game.state, 'ROUND_END');
});

test('Full headless Demo simulation runs to Champion in both Regular and Team Elimination', () => {
  // Regular 4-player Demo
  const regGame = new EliminationGame(null, { rng: makeSeededRng(2026), skipBoot: true });
  regGame.mode = MODES.REGULAR;
  regGame.regularCountIdx = 0; // 4 players
  regGame.startMatch({ demo: true });

  for (let frame = 0; frame < 60 * 180 && regGame.state !== 'GAME_OVER'; frame++) {
    regGame.update();
  }
  assert.equal(regGame.state, 'GAME_OVER', 'Regular 4-player Demo should crown a champion');
  assert.ok(regGame.championTeam);
  assert.equal(regGame.stats.roundsPlayed, 3);
  assert.equal(regGame.eliminationLog.length, 3, 'Should log elimination round for all 3 eliminated players');
  assert.deepEqual(
    regGame.eliminationLog.map((e) => e.round),
    [1, 2, 3]
  );

  // Team 3-pair Demo
  const teamGame = new EliminationGame(null, { rng: makeSeededRng(7777), skipBoot: true });
  teamGame.mode = MODES.TEAM;
  teamGame.teamPairIdx = 0; // 3 pairs
  teamGame.options.managerMode = 'AUTO';
  teamGame.startMatch({ demo: true });

  for (let frame = 0; frame < 60 * 180 && teamGame.state !== 'GAME_OVER'; frame++) {
    teamGame.update();
  }
  assert.equal(teamGame.state, 'GAME_OVER', 'Team 3-pair Demo should crown a champion pair');
  assert.ok(teamGame.championTeam);
  assert.equal(teamGame.stats.roundsPlayed, 2);
  assert.equal(teamGame.eliminationLog.length, 2);
  assert.deepEqual(
    teamGame.eliminationLog.map((e) => e.round),
    [1, 2]
  );
  assert.ok(HOOP.x > 30 && HOOP.x < 70);
});

test('Rebound landing predictor returns exact in-court landing spot for airborne rebounds', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(11), skipBoot: true });
  game.startMatch({ demo: false });
  game.beginLiveRound();

  // Held ball -> no rebound target
  game.giveBallToPlayer(game.players[0]);
  assert.equal(game.getPredictedBallLanding(), null);

  // Airborne rebound bouncing off rim -> returns valid landing coordinates ahead of ball
  game.ball.ownerId = null;
  game.ball.inShot = false;
  game.ball.inPass = false;
  game.ball.x = HOOP.x + 6;
  game.ball.y = HOOP.y;
  game.ball.z = 32;
  game.ball.vx = 2.0;
  game.ball.vy = 0.5;
  game.ball.vz = 2.0;

  const pred = game.getPredictedBallLanding();
  assert.ok(pred, 'Expected rebound landing prediction');
  assert.ok(pred.x > game.ball.x, 'Predicted landing should project forward along rebound velocity');
  assert.ok(pred.framesLeft > 10 && pred.framesLeft < 60);
});

test('Eliminated user can simulate remaining rounds directly to the Final Screen', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(31415), skipBoot: true });
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 1; // 6 players
  game.startMatch({ demo: false });
  game.beginLiveRound();

  // Eliminate user (Team 0) in Round 1 by having players 1..5 score
  for (let i = 1; i <= 5; i++) {
    game.onBasketMade(`p_${i}`);
  }
  assert.equal(game.userEliminated, true);
  assert.equal(game.state, 'ROUND_END');
  assert.equal(game.eliminationLog.length, 1);

  // After brief grace frames, pressing Z simulates rounds 2..5 straight to GAME_OVER!
  game.stateTimer = 30;
  game.onKeyDown('KeyZ');
  assert.equal(game.state, 'GAME_OVER');
  assert.ok(game.championTeam);
  assert.notEqual(game.championTeam.id, 0);
  assert.equal(game.eliminationLog.length, 5);
  assert.deepEqual(
    game.eliminationLog.map((e) => e.round),
    [1, 2, 3, 4, 5]
  );
});

test('Player box score tracks FG, FGA, REB, and AST (Team) and toggles Final Screen stats page', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(4242), skipBoot: true });
  game.mode = MODES.TEAM;
  game.teamPairIdx = 0; // 3 pairs = 6 players
  game.options.managerMode = 'USER';
  game.startMatch({ demo: false });
  game.beginLiveRound();

  const p0 = game.players[0];
  const p1 = game.players[1];
  const p2 = game.players[2];

  // Rebound tracking: missed shot sets isReboundLive, grabbing credits REB!
  game.ball.ownerId = null;
  game.ball.inShot = false;
  game.ball.isReboundLive = true;
  game.giveBallToPlayer(p0);
  assert.equal(p0.reb, 1);

  // Assist tracking: p0 passes to teammate p1, p1 shoots and scores -> p1 gets FG/FGA, p0 gets AST!
  game.performPass(p0, p1);
  game.giveBallToPlayer(p1);
  assert.equal(p1.assistedById, p0.id);
  p1.fga++;
  game.onBasketMade(p1.id);
  assert.equal(p1.fgm, 1);
  assert.equal(p1.fga, 1);
  assert.equal(p0.ast, 1);

  // Move to GAME_OVER and verify page toggle between Results (0) and Player Stats (1)
  game.onBasketMade(p2.id);
  game.state = 'GAME_OVER';
  assert.equal(game.gameOverPage, 0);
  game.onKeyDown('ArrowRight');
  assert.equal(game.gameOverPage, 1);
  game.onKeyDown('ArrowLeft');
  assert.equal(game.gameOverPage, 0);
});

test('SAFE user can press button to simulate rest of current round and advance to next round', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(8080), skipBoot: true });
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 1; // 6 players
  game.startMatch({ demo: false });
  game.beginLiveRound();

  // User scores first in Round 1 -> SAFE while 5 others are still active
  game.onBasketMade('p_0');
  assert.equal(game.isUserSafe(), true);
  assert.equal(game.state, 'PLAYING');

  // After brief grace window, pressing Z simulates the rest of Round 1 cleanly!
  game.userSafeFrames = 30;
  game.onKeyDown('KeyZ');
  assert.equal(game.state, 'ROUND_END');
  assert.equal(game.eliminationLog.length, 1);
  assert.equal(game.eliminationLog[0].round, 1);
  assert.equal(game.userEliminated, false);

  // Advancing from ROUND_END starts Round 2 with 5 active players including the user!
  game.advanceAfterRoundEnd();
  assert.equal(game.roundNumber, 2);
  assert.equal(game.state, 'ROUND_INTRO');
  assert.equal(game.players[0].status, 'ACTIVE');
  assert.equal(game.players.filter((p) => p.status === 'ACTIVE').length, 5);
});

test('POST_CREDITS Amen stinger is uninterruptible/un-mutable and returns to TITLE after full Palestrina Amen', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(1567), skipBoot: true });
  game.beginPostCredits();
  assert.equal(game.state, 'POST_CREDITS');

  // Cannot skip or mute during Palestrina's Amen!
  game.onKeyDown('Escape');
  game.onKeyDown('Enter');
  game.onKeyDown('KeyM');
  assert.equal(game.state, 'POST_CREDITS');
  assert.equal(game.sound.muted, false);

  for (let i = 0; i < 1100; i++) {
    game.update();
    if (game.state === 'TITLE') break;
  }
  assert.equal(game.state, 'TITLE');
});

test('Pause END GAME simulates remainder of match to Final Screen, and hidden Shift+I on Title opens Amen', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(2468), skipBoot: true });

  // Hidden Shift+I from Title -> POST_CREDITS (Amen)
  assert.equal(game.state, 'TITLE');
  game.onKeyDown('KeyI', { shiftKey: true });
  assert.equal(game.state, 'POST_CREDITS');

  // Reset to active match, pause mid-Round 1 while user is still ACTIVE, and quit via END GAME (KeyQ)
  game.returnToTitle();
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 1; // 6 players
  game.startMatch({ demo: false });
  game.beginLiveRound();
  game.pauseGame();
  assert.equal(game.state, 'PAUSED');

  game.onKeyDown('KeyQ');
  assert.equal(game.state, 'GAME_OVER');
  assert.ok(game.championTeam);
  assert.equal(game.eliminationLog.length, 5);
  assert.deepEqual(
    game.eliminationLog.map((e) => e.round),
    [1, 2, 3, 4, 5]
  );
});

test('Players transitioning to SAFE or ELIMINATED mid-jump finish landing and never levitate', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(9090), skipBoot: true });
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 0; // 4 players
  game.startMatch({ demo: false });
  game.beginLiveRound();

  const p0 = game.players[0];
  const p3 = game.players[3];
  // Put p0 and p3 mid-air (e.g. jump shot / rebound leap)
  p0.z = 14;
  p0.vz = 1.5;
  p3.z = 16;
  p3.vz = 1.0;

  game.onBasketMade('p_0'); // p0 becomes SAFE mid-air
  game.onBasketMade('p_1');
  game.onBasketMade('p_2'); // p3 becomes ELIMINATED mid-air
  assert.equal(p0.status, 'SAFE');
  assert.equal(p3.status, 'ELIMINATED');

  for (let i = 0; i < 40; i++) {
    game.updateSidelinePlayers();
  }
  assert.equal(p0.z, 0, 'SAFE player should land cleanly on ground');
  assert.equal(p3.z, 0, 'ELIMINATED player should land cleanly on ground');
});

test('Unified 2-button controls: Z always jumps on defense, tap-Z pump fakes, X steals close / switches far in Team', () => {
  // 1. Regular mode: Z = Jump (Block/Rebound), X = Steal (no defensive hop!), quick tap-Z = Pump Fake
  const reg = new EliminationGame(null, { rng: makeSeededRng(1212), skipBoot: true });
  reg.mode = MODES.REGULAR;
  reg.regularCountIdx = 0;
  reg.startMatch({ demo: false });
  reg.beginLiveRound();

  const u = reg.players[0];
  const opp = reg.players[1];
  u.x = 130; u.y = 128;
  opp.x = 148; opp.y = 128;
  reg.giveBallToPlayer(opp);

  // Pressing X on defense in Regular triggers Steal swipe (and does NOT hop into the air!)
  reg.onKeyDown('KeyX');
  assert.equal(u.z, 0, 'X on defense should steal, not hop');
  assert.ok(u.stealAnimTimer > 0, 'X on defense should trigger steal animation');

  // Pressing Z on defense in Regular ALWAYS jumps (even when opponent is dribbling)
  u.actionCooldown = 0;
  reg.giveBallToPlayer(opp); // ensure opponent still has ball even if X steal succeeded!
  reg.onKeyUp('KeyX');
  reg.onKeyDown('KeyZ');
  assert.ok(u.z > 0 && u.vz > 0, 'Z without ball should always jump for block/rebound');

  // Quick tap of Z outside paint = Pump Fake (no shot launched!)
  u.z = 0; u.vz = 0; u.actionCooldown = 0;
  reg.giveBallToPlayer(u);
  reg.onKeyUp('KeyZ');
  reg.onKeyDown('KeyZ');
  assert.equal(u.shotCharging, true);
  u.shotChargeFrames = 4;
  reg.onKeyUp('KeyZ');
  assert.equal(reg.ball.ownerId, u.id, 'Quick tap of Z should pump fake, not shoot');
  assert.ok(u.pumpFakeTimer > 0);

  // 2. Team mode Option B: X steals when close to opposing ball handler, switches to teammate when far!
  const tm = new EliminationGame(null, { rng: makeSeededRng(3434), skipBoot: true });
  tm.mode = MODES.TEAM;
  tm.teamPairIdx = 0;
  tm.startMatch({ demo: false });
  tm.beginLiveRound();

  const t0 = tm.players[0];
  const t1 = tm.players[1];
  const rival = tm.players[2];
  t0.x = 130; t0.y = 128;
  t1.x = 190; t1.y = 160;
  rival.x = 146; rival.y = 128; // within 30px steal range!
  tm.giveBallToPlayer(rival);

  tm.onKeyDown('KeyX');
  assert.equal(t0.isUserControlled, true, 'Close X in Team should steal, not switch away');
  assert.ok(t0.stealAnimTimer > 0);

  // Move rival far away -> X switches control to teammate t1!
  t0.actionCooldown = 0;
  tm.onKeyUp('KeyX');
  rival.x = 220; rival.y = 80;
  tm.giveBallToPlayer(rival);
  tm.onKeyDown('KeyX');
  assert.equal(t1.isUserControlled, true, 'Far X in Team should switch to teammate');
  assert.equal(t0.isUserControlled, false);
});

test('Team passing connects reliably on both close handoffs and long passes to a moving teammate', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(5656), skipBoot: true });
  game.mode = MODES.TEAM;
  game.teamPairIdx = 0;
  game.startMatch({ demo: false });
  game.beginLiveRound();

  const p0 = game.players[0];
  const p1 = game.players[1];
  // Move rivals out of the passing lane
  for (let i = 2; i < game.players.length; i++) {
    game.players[i].x = 240;
    game.players[i].y = 190;
  }

  // Case A: Close handoff (24px) connects immediately instead of flying through due to pickupLock!
  p0.x = 100; p0.y = 128;
  p1.x = 124; p1.y = 128;
  game.giveBallToPlayer(p0);
  game.performPass(p0, p1);
  for (let f = 0; f < 15 && game.ball.ownerId !== p1.id; f++) {
    game.updateBallPhysics();
  }
  assert.equal(game.ball.ownerId, p1.id, 'Close handoff pass should connect cleanly');

  // Case B: Long cross-court pass (135px) while receiver keeps moving vertically!
  p0.x = 70; p0.y = 85;
  p1.x = 195; p1.y = 155;
  game.giveBallToPlayer(p0);
  game.performPass(p0, p1);
  for (let f = 0; f < 35 && game.ball.ownerId !== p1.id; f++) {
    p1.y = Math.max(70, p1.y - 1.4); // receiver runs upward while ball is in flight!
    game.updateBallPhysics();
  }
  assert.equal(game.ball.ownerId, p1.id, 'Long pass to moving receiver should track and connect cleanly');
});

test('User rebound grab triggers flash ring, rebound catch SFX, and brief CPU steal protection', () => {
  let catchChimes = 0;
  const noop = () => {};
  const soundSpy = {
    muted: false, music: { enabled: true },
    ensureContext: noop, preloadBootVoice: noop, playBootChant: noop, playBootVoice: noop,
    playBootSting: noop, stopBootVoice: noop, updateMusic: noop, consumePostludeFinished: () => false,
    toggleMute: noop, toggleMusic: noop, cycleMusicTrack: () => ({ label: '' }), getMusicTrack: () => ({ label: '' }),
    playMenuSelect: noop, playDribble: noop, playShoot: noop, playSwish: noop,
    playRimClang: noop, playBackboard: noop, playBlock: noop, playBasketballSteal: noop,
    playPumpFake: noop, playScreenCrunch: noop, playManagerSneak: noop, playSafeChime: noop,
    playEliminatedHorn: noop, playChampionFanfare: noop, playWhistle: noop, playClearConfirm: noop,
    playClearDeny: noop, playPass: noop,
    playReboundCatch: () => { catchChimes++; },
  };

  const game = new EliminationGame(soundSpy, { rng: () => 0.01, skipBoot: true });
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 0;
  game.startMatch({ demo: false });
  game.beginLiveRound();

  const u = game.players[0];
  const cpu = game.players[1];
  u.x = 90; u.y = 128;
  cpu.x = 100; cpu.y = 128;

  // Simulate user grabbing a live rebound
  game.ball.ownerId = null;
  game.ball.inShot = false;
  game.ball.isReboundLive = true;
  game.giveBallToPlayer(u);

  assert.equal(catchChimes, 1, 'User rebound should trigger distinct rebound catch SFX');
  assert.ok(u.possessionFlashTimer > 0, 'User rebound should trigger possession flash ring');
  assert.ok(u.reboundProtectTimer > 0, 'User rebound should grant brief steal-protection grace');

  // Even with rng() = 0.01 (guaranteed steal normally), CPU cannot strip during reboundProtectTimer!
  game.performStealAction(cpu);
  assert.equal(game.ball.ownerId, u.id, 'CPU should not strip user during rebound-secure grace window');
});

test('Every active player starts equidistant from the tip-off ball at the start of each round', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(777), skipBoot: true });
  for (const countIdx of [0, 1, 2, 3]) {
    game.mode = MODES.REGULAR;
    game.regularCountIdx = countIdx; // 4, 6, 8, 10 players
    game.startMatch({ demo: false });

    const active = game.players.filter((p) => p.status === 'ACTIVE');
    const dists = active.map((p) => Math.hypot(p.x - game.ball.x, p.y - game.ball.y));
    const firstDist = dists[0];
    for (const d of dists) {
      assert.ok(Math.abs(d - firstDist) < 0.01, `Expected all players equidistant (got ${d} vs ${firstDist})`);
    }
    assert.equal(game.ball.vx, 0);
    assert.equal(game.ball.vy, 0);
  }
});

test('Foot Hockey Recess Crossover spawns 2-3 undrafted classmates, can be kicked away while dribbling, and respects RECESS CHAOS option', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(1998), skipBoot: true });
  game.mode = MODES.REGULAR;
  game.regularCountIdx = 1; // 6 players
  game.startMatch({ demo: false });
  game.beginLiveRound();

  // Disabled when recessChaos is OFF
  game.options.recessChaos = false;
  assert.equal(game.spawnFootHockeyCrossover(), false);
  assert.equal(game.footHockey, null);

  // Enabled when recessChaos is ON
  game.options.recessChaos = true;
  assert.equal(game.spawnFootHockeyCrossover(), true);
  assert.ok(game.footHockey);
  assert.ok(game.footHockey.runners.length >= 2 && game.footHockey.runners.length <= 3);

  // Runners must be strictly undrafted (zero overlap with active basketball players!)
  const activeNames = new Set(game.players.map((p) => p.name));
  for (const r of game.footHockey.runners) {
    assert.equal(activeNames.has(r.name), false, `Foot Hockey runner ${r.name} should not duplicate an active basketball player`);
  }

  // User dribbling the basketball runs into the tennis ball -> kicks it away WITHOUT losing the basketball!
  const u = game.players[0];
  game.giveBallToPlayer(u);
  const tb = game.footHockey.ball;
  tb.x = u.x + 5;
  tb.y = u.y;
  tb.z = 2;
  tb.vx = -1;
  tb.vy = 0;
  tb.kickCooldown = 0;
  u.vx = 1.6;
  u.vy = 0;
  game.updateFootHockeyCrossover();
  assert.equal(tb.kickedAway, true, 'Running into the tennis ball should kick it away');
  assert.ok(tb.vx > 2.5, 'Tennis ball should be booted outward away from court');
  assert.equal(game.ball.ownerId, u.id, 'Kicking the tennis ball should not make the user drop the basketball');

  // Once booted off-screen, Foot Hockey runners chase it off-screen and clear out cleanly!
  for (let i = 0; i < 240 && game.footHockey; i++) {
    game.updateFootHockeyCrossover();
  }
  assert.equal(game.footHockey, null, 'Foot Hockey crossover should exit cleanly off-screen after ball is booted away');
});

test('Manager AI immediately scoops nearby loose balls without cooldown and stays out from under the hoop', () => {
  const game = new EliminationGame(null, { rng: makeSeededRng(2028), skipBoot: true });
  game.mode = MODES.TEAM;
  game.teamPairIdx = 0; // 3 pairs = 6 players
  game.options.managerMode = 'USER';
  game.startMatch({ demo: true });
  game.beginLiveRound();
  game.roundTimer = 60; // past opening tip-off grace

  const mgr = game.manager;
  assert.ok(mgr);

  // Move all court players away from the lower sideline so Lowell has a clean scoop
  game.players.forEach((p, idx) => {
    p.x = 190 + idx * 10;
    p.y = 82;
  });

  // Put Manager on a long screen cooldown, then drop a loose ball right near him!
  mgr.mgrState = 'SIDELINE';
  mgr.x = 150;
  mgr.y = 208;
  mgr.mgrCooldown = 400;
  mgr.scoopCooldown = 0;

  game.ball.ownerId = null;
  game.ball.inShot = false;
  game.ball.inPass = false;
  game.ball.x = 155;
  game.ball.y = 178;
  game.ball.z = 4;
  game.ball.vx = 0;
  game.ball.vy = 0;
  game.ball.vz = 0;

  // Manager should immediately switch to SCOOP (ignoring mgrCooldown) and dish the ball!
  game.update();
  assert.equal(mgr.mgrState, 'SCOOP', 'Manager should immediately pounce on a nearby loose ball regardless of cooldown');

  let dished = false;
  for (let i = 0; i < 30; i++) {
    game.update();
    if (game.ball.inPass && game.ball.lastTouchId === mgr.id) {
      dished = true;
      break;
    }
  }
  assert.equal(dished, true, 'Manager should scoop and dish the nearby loose ball to a teammate');

  // Verify sideline poke: opponent dribbling right next to Manager on the sideline triggers a poke attempt (no mgrCooldown needed!)
  mgr.mgrState = 'SIDELINE';
  mgr.x = 150;
  mgr.y = 208;
  mgr.mgrCooldown = 400;
  mgr.pokeCooldown = 0;
  const opp = game.players.find((p) => p.teamId !== mgr.teamId && p.status === 'ACTIVE');
  opp.x = 152;
  opp.y = 192;
  opp.stunTimer = 0;
  opp.reboundProtectTimer = 0;
  game.giveBallToPlayer(opp);

  // Force deterministic poke success roll to verify ball gets knocked loose
  const origRng = game.rng;
  game.rng = () => 0.1;
  game.update();
  game.rng = origRng;
  assert.ok(mgr.pokeCooldown > 0, 'Manager should attempt sideline poke when opponent dribbles too close');
  assert.equal(game.ball.ownerId, null, 'Successful sideline poke should knock the ball loose');
  assert.ok(mgr.pokes >= 1, 'Manager poke count should increment');

  // Verify Manager never enters the restricted area directly under the hoop across a full simulated match
  const sim = new EliminationGame(null, { rng: makeSeededRng(4242), skipBoot: true });
  sim.mode = MODES.TEAM;
  sim.options.managerMode = 'AUTO';
  sim.startMatch({ demo: true });
  let ticks = 0;
  while (sim.state !== 'GAME_OVER' && ticks < 25000) {
    if (sim.state === 'ROUND_INTRO') sim.beginLiveRound();
    else if (sim.state === 'ROUND_END') sim.advanceAfterRoundEnd();
    else {
      sim.update();
      if (sim.manager) {
        const underNet = sim.manager.x < 88 && sim.manager.y > 100 && sim.manager.y < 156;
        assert.equal(underNet, false, `Manager entered under-hoop zone at (${sim.manager.x}, ${sim.manager.y})`);
      }
    }
    ticks++;
  }
});
