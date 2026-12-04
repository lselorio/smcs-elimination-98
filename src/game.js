// Elimination 98 — Core 16-Bit 66 Bond Half-Court Elimination Game Engine
// Headless-compatible (runs cleanly in both browser and Node unit/simulation tests).

import {
  COURT,
  HOOP,
  PHYSICS,
  MODES,
  REGULAR_COUNTS,
  TEAM_PAIR_COUNTS,
  DIFFICULTIES,
  MANAGER_MODES,
  UNIFORM_MODES,
} from './constants.js';
import {
  BASKETBALL_ROSTER,
  BASKETBALL_BY_NAME,
  PREFERRED_MANAGER_NAME,
  draftRegularRoster,
  draftTeamRoster,
} from './scouting.js';
import { computePlayerAI, updateManagerAI } from './ai.js';
import { BOOT_CHANTS, pickBootChant } from './audio.js';
import { MARCELLI_AMEN_TIMING } from './music/marcelli-amen.js';

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

// Default silent audio adapter for headless Node testing
const NULL_SOUND = {
  muted: false,
  music: { enabled: true },
  ensureContext() {},
  preloadBootVoice() {},
  playBootChant() {},
  playBootVoice() {},
  playBootSting() {},
  stopBootVoice() {},
  updateMusic() {},
  consumePostludeFinished() { return false; },
  toggleMute() { this.muted = !this.muted; return this.muted; },
  toggleMusic() { this.music.enabled = !this.music.enabled; return this.music.enabled; },
  cycleMusicTrack() { return { label: 'SICUT CERVUS' }; },
  getMusicTrack() { return { label: 'SICUT CERVUS' }; },
  playMenuSelect() {},
  playDribble() {},
  playShoot() {},
  playSwish() {},
  playRimClang() {},
  playBackboard() {},
  playBlock() {},
  playBasketballSteal() {},
  playPumpFake() {},
  playScreenCrunch() {},
  playManagerSneak() {},
  playSafeChime() {},
  playEliminatedHorn() {},
  playChampionFanfare() {},
  playWhistle() {},
  playClearConfirm() {},
  playClearDeny() {},
  playReboundCatch() {},
  playBounce() {},
  playKick() {},
  playPowerKick() {},
  playPass() {},
};

export class EliminationGame {
  constructor(sound = NULL_SOUND, { rng = Math.random, skipBoot = false } = {}) {
    this.sound = sound || NULL_SOUND;
    this.rng = rng;

    this.state = skipBoot ? 'TITLE' : 'START_GATE';
    this.tick = 0;
    this.isDemo = false;
    this.simulating = false;

    // Cartridge boot intro state (Gloria / Magnificat + "IN LUDO EST!")
    this.bootFrame = 0;
    this.bootChant = BOOT_CHANTS[0];
    this.bootVoicePlayed = false;
    this.bootChantStarted = false;
    this.lastBootChantId = null;

    // Match configuration & persistent options
    this.mode = MODES.REGULAR;
    this.regularCountIdx = 1; // default 6 players (4 / 6 / 8 / 10)
    this.teamPairIdx = 1;     // default 4 pairs = 8 players (3 / 4 / 5)

    this.options = {
      uniformMode: 'default', // 'default' | 'dress'
      managerMode: 'AUTO',    // 'AUTO' | 'USER' | 'OFF'
      difficulty: 'NORMAL',   // 'EASY' | 'NORMAL' | 'HARD'
      recessChaos: true,      // Foot Hockey recess crossovers (& future BEE! chaos)
      crt: true,
    };

    // Menu cursors
    this.titleCursor = 0;
    this.titleIdleTicks = 0;
    this.optionsCursor = 0;
    this.pauseCursor = 0;
    this.gameOverPage = 0; // 0 = Elimination Summary, 1 = Player Box Score (FG, FGA, REB, AST)
    this.rosterCursor = 0;
    this.rosterCustomRegular = [];
    this.rosterCustomTeam = [];
    this.rosterManagerTeamIdx = 0; // 0..pairCount-1 when manually choosing manager target
    this.rosterManagerAuto = true;

    // Input state
    this.keys = new Set();
    this.touchMove = { x: 0, y: 0 };
    this.userShootHeld = false;

    // Active match entities
    this.players = [];
    this.teams = [];
    this.manager = null;
    this.undrafted = [];
    this.footHockey = null;
    this.footHockeyCooldown = 0;
    this.ball = this.createBall();
    this.roundNumber = 1;
    this.roundTimer = 0;
    this.stateTimer = 0;
    this.bannerText = '';
    this.bannerSubtext = '';
    this.bannerColor = '#ffd84d';
    this.bannerTimer = 0;
    this.lastEliminatedLabel = '';
    this.eliminationLog = [];
    this.championTeam = null;
    this.championPlayers = [];
    this.userEliminated = false;
    this.userSafeFrames = 0;

    // Hoop visual feedback & compact HUD ticker
    this.netSwishTimer = 0;
    this.rimShakeTimer = 0;
    this.screenShake = 0;
    this.mustClear = false;
    this.clearFlashTimer = 0;
    this.hudTickerText = '';
    this.hudTickerColor = '#ffd84d';
    this.hudTickerTimer = 0;

    // Minimal major-event popups (max 2) + crisp 16-bit pixel spark/dust bursts
    this.popups = [];
    this.effects = [];

    // Match stats
    this.stats = this.createEmptyStats();

    // Post-credits state
    this.postCreditsTimer = 0;

    // Pre-seed custom roster drafts so ROSTER_SELECT starts populated
    this.seedDefaultCustomRosters();
  }

  createEmptyStats() {
    return {
      roundsPlayed: 0,
      userBaskets: 0,
      userSteals: 0,
      userBlocks: 0,
      totalBaskets: 0,
      managerInterferences: 0,
      userSurvivedRounds: 0,
    };
  }

  createBall() {
    return {
      x: COURT.ftX + 18,
      y: COURT.centerY,
      z: 10,
      vx: 0,
      vy: 0,
      vz: 0,
      ownerId: null,
      lastTouchId: null,
      lastTeamId: null,
      inShot: false,
      inPass: false,
      passTargetId: null,
      passElapsed: 0,
      shotWillScore: false,
      shotType: 'JUMPER', // 'LAYUP' | 'JUMPER' | 'BANK'
      shotTargetX: HOOP.x,
      shotTargetY: HOOP.y,
      shotArcFrames: 0,
      shotElapsed: 0,
      isPerfectShot: false,
      scoredThisFlight: false,
      isReboundLive: false,
      pickupLock: 0,
      dribblePhase: 0,
      trail: [],
    };
  }

  getRegularCount() {
    return REGULAR_COUNTS[this.regularCountIdx] || 6;
  }

  getTeamPairCount() {
    return TEAM_PAIR_COUNTS[this.teamPairIdx] || 4;
  }

  seedDefaultCustomRosters() {
    const reg = draftRegularRoster(10, null, this.rng);
    this.rosterCustomRegular = reg.players.map((p) => p.name);
    const tm = draftTeamRoster(5, { managerMode: 'AUTO' }, this.rng);
    this.rosterCustomTeam = tm.players.map((p) => p.name);
  }

  setTouchMove(x, y) {
    this.touchMove.x = clamp(x || 0, -1, 1);
    this.touchMove.y = clamp(y || 0, -1, 1);
  }

  // === BOOT FLOW (Uninterruptible & Un-mutable Gloria/Magnificat + "IN LUDO EST!") ===
  beginBoot() {
    this.sound.ensureContext(true);
    this.sound.preloadBootVoice();
    this.state = 'BOOT';
    this.bootFrame = 0;
    this.bootVoicePlayed = false;
    this.bootChant = pickBootChant(this.lastBootChantId);
    this.lastBootChantId = this.bootChant.id;
    this.bootChantStarted = Boolean(this.sound.playBootChant(this.bootChant.id));
  }

  // === KEYBOARD / GAMEPAD / TOUCH DISPATCH ===
  onKeyDown(code, { shiftKey = false } = {}) {
    if (this.state === 'START_GATE') {
      this.beginBoot();
      return;
    }

    // Boot intro is strictly uninterruptible & un-mutable (Foot Hockey 98 cartridge rule!)
    if (this.state === 'BOOT') {
      return;
    }

    // Post-credits Palestrina Amen is reverent, un-mutable & uninterruptible (auto-returns to Title at totalFrames!)
    if (this.state === 'POST_CREDITS') {
      return;
    }

    const wasDown = this.keys.has(code);
    this.keys.add(code);
    if (wasDown) return;

    const isShift = Boolean(shiftKey || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'));

    // Global utility shortcuts (except BOOT / POST_CREDITS)
    if (code === 'KeyM') {
      this.sound.toggleMute();
      return;
    }
    if (code === 'KeyN') {
      this.sound.cycleMusicTrack();
      return;
    }
    if (code === 'KeyC') {
      this.options.crt = !this.options.crt;
      return;
    }

    // Demo mode: Enter/Space/Z starts 1P immediately; Escape returns to Title
    if (this.isDemo && (this.state === 'PLAYING' || this.state === 'ROUND_INTRO' || this.state === 'ROUND_END')) {
      if (code === 'Escape' || code === 'KeyQ') {
        this.returnToTitle();
        return;
      }
      if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') {
        this.isDemo = false;
        this.startMatch({ demo: false });
        return;
      }
    }

    if (this.state === 'TITLE') {
      this.handleTitleInput(code, isShift);
    } else if (this.state === 'ROSTER_SELECT') {
      this.handleRosterInput(code);
    } else if (this.state === 'OPTIONS') {
      this.handleOptionsInput(code);
    } else if (this.state === 'PAUSED') {
      this.handlePauseInput(code);
    } else if (this.state === 'GAME_OVER') {
      this.handleGameOverInput(code);
    } else if (this.state === 'ROUND_INTRO') {
      if (this.userEliminated && !this.isDemo) {
        if (code === 'KeyP' || code === 'Escape') {
          this.pauseGame();
        } else if (code === 'KeyR') {
          this.startMatch({ demo: false });
        } else if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ' || code === 'KeyQ') {
          this.simToFinal();
        }
      } else if ((code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') && this.stateTimer > 28) {
        this.beginLiveRound();
      } else if (code === 'KeyP' || code === 'Escape') {
        this.pauseGame();
      }
    } else if (this.state === 'ROUND_END') {
      if (code === 'KeyP' || code === 'Escape') {
        this.pauseGame();
      } else if (this.userEliminated && !this.isDemo) {
        if (code === 'KeyR') {
          this.startMatch({ demo: false });
        } else if (
          (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ' || code === 'KeyQ') &&
          this.stateTimer > 25
        ) {
          this.simToFinal();
        }
      } else if ((code === 'KeyZ' || code === 'KeyJ' || code === 'Space') && this.stateTimer > 35) {
        this.advanceAfterRoundEnd();
      }
    } else if (this.state === 'PLAYING') {
      if (code === 'KeyP' || code === 'Escape') {
        this.pauseGame();
        return;
      }
      if (this.userEliminated) {
        if (code === 'KeyR') {
          this.startMatch({ demo: false });
        } else if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ' || code === 'KeyQ') {
          this.simToFinal();
        }
        return;
      }
      if (this.isUserSafe()) {
        if (
          (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') &&
          this.userSafeFrames > 25
        ) {
          this.simRestOfRound();
        }
        return;
      }
      if (code === 'KeyZ' || code === 'KeyJ' || code === 'Space') {
        this.onUserPrimaryDown();
      } else if (code === 'KeyX' || code === 'KeyK') {
        this.onUserSecondaryDown();
      }
    }
  }

  onKeyUp(code) {
    this.keys.delete(code);
    if (this.state === 'PLAYING' && !this.isDemo && !this.userEliminated) {
      if (code === 'KeyZ' || code === 'KeyJ' || code === 'Space') {
        this.onUserPrimaryUp();
      }
    }
  }

  // === TITLE SCREEN INPUT ===
  // 0: PLAY ELIMINATION
  // 1: MODE (REGULAR / TEAM)
  // 2: SIZE (4/6/8/10P or 3/4/5 PAIRS)
  // 3: PICK ROSTER
  // 4: OPTIONS
  // 5: DEMO MODE
  handleTitleInput(code, isShift = false) {
    this.titleIdleTicks = 0;
    const itemCount = 6;
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.titleCursor = (this.titleCursor + itemCount - 1) % itemCount;
      this.sound.playMenuSelect();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.titleCursor = (this.titleCursor + 1) % itemCount;
      this.sound.playMenuSelect();
    } else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
      const dir = code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1;
      if (this.titleCursor === 1) {
        this.mode = this.mode === MODES.REGULAR ? MODES.TEAM : MODES.REGULAR;
        this.sound.playMenuSelect();
      } else if (this.titleCursor === 2) {
        if (this.mode === MODES.REGULAR) {
          this.regularCountIdx = (this.regularCountIdx + dir + REGULAR_COUNTS.length) % REGULAR_COUNTS.length;
        } else {
          this.teamPairIdx = (this.teamPairIdx + dir + TEAM_PAIR_COUNTS.length) % TEAM_PAIR_COUNTS.length;
        }
        this.sound.playMenuSelect();
      } else if (code === 'KeyD') {
        this.startMatch({ demo: true });
      }
    } else if (code === 'KeyL') {
      this.openRosterSelect();
    } else if (code === 'KeyO') {
      this.state = 'OPTIONS';
      this.optionsCursor = 0;
      this.sound.playMenuSelect();
    } else if (code === 'KeyI') {
      if (isShift) {
        // Hidden cartridge shortcut: Shift+I jumps directly to the Palestrina Amen screen!
        this.beginPostCredits();
      } else {
        this.beginBoot();
      }
    } else if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') {
      this.sound.playMenuSelect();
      if (this.titleCursor === 0) {
        this.startMatch({ demo: false });
      } else if (this.titleCursor === 1) {
        this.mode = this.mode === MODES.REGULAR ? MODES.TEAM : MODES.REGULAR;
      } else if (this.titleCursor === 2) {
        if (this.mode === MODES.REGULAR) {
          this.regularCountIdx = (this.regularCountIdx + 1) % REGULAR_COUNTS.length;
        } else {
          this.teamPairIdx = (this.teamPairIdx + 1) % TEAM_PAIR_COUNTS.length;
        }
      } else if (this.titleCursor === 3) {
        this.openRosterSelect();
      } else if (this.titleCursor === 4) {
        this.state = 'OPTIONS';
        this.optionsCursor = 0;
      } else if (this.titleCursor === 5) {
        this.startMatch({ demo: true });
      }
    }
  }

  openRosterSelect() {
    this.state = 'ROSTER_SELECT';
    this.rosterCursor = 0;
    this.sound.playMenuSelect();
  }

  handleRosterInput(code) {
    const slotCount = this.mode === MODES.REGULAR ? this.getRegularCount() : this.getTeamPairCount() * 2;
    const list = this.mode === MODES.REGULAR ? this.rosterCustomRegular : this.rosterCustomTeam;

    if (code === 'Escape') {
      this.state = 'TITLE';
      this.sound.playMenuSelect();
      return;
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.rosterCursor = (this.rosterCursor + slotCount - 1) % slotCount;
      this.sound.playMenuSelect();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.rosterCursor = (this.rosterCursor + 1) % slotCount;
      this.sound.playMenuSelect();
    } else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
      const dir = code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1;
      const usedOthers = new Set(list.slice(0, slotCount).filter((_, i) => i !== this.rosterCursor));
      const allNames = BASKETBALL_ROSTER.map((p) => p.name);
      let idx = allNames.indexOf(list[this.rosterCursor]);
      if (idx < 0) idx = 0;
      for (let step = 0; step < allNames.length; step++) {
        idx = (idx + dir + allNames.length) % allNames.length;
        if (!usedOthers.has(allNames[idx])) {
          list[this.rosterCursor] = allNames[idx];
          break;
        }
      }
      this.sound.playMenuSelect();
    } else if (code === 'KeyR') {
      if (this.mode === MODES.REGULAR) {
        this.rosterCustomRegular = draftRegularRoster(10, null, this.rng).players.map((p) => p.name);
      } else {
        this.rosterCustomTeam = draftTeamRoster(5, { managerMode: this.options.managerMode }, this.rng).players.map((p) => p.name);
      }
      this.sound.playMenuSelect();
    } else if (code === 'Tab' && this.mode === MODES.TEAM) {
      // Cycle Manager mode right from Roster Select!
      const idx = MANAGER_MODES.indexOf(this.options.managerMode);
      this.options.managerMode = MANAGER_MODES[(idx + 1) % MANAGER_MODES.length];
      this.sound.playMenuSelect();
    } else if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') {
      this.sound.playMenuSelect();
      this.startMatch({ demo: false, useCustomRoster: true });
    }
  }

  handleOptionsInput(code) {
    const rowCount = 7;
    if (code === 'Escape') {
      this.state = 'TITLE';
      this.sound.playMenuSelect();
      return;
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.optionsCursor = (this.optionsCursor + rowCount - 1) % rowCount;
      this.sound.playMenuSelect();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.optionsCursor = (this.optionsCursor + 1) % rowCount;
      this.sound.playMenuSelect();
    } else if (
      code === 'ArrowLeft' ||
      code === 'KeyA' ||
      code === 'ArrowRight' ||
      code === 'KeyD' ||
      code === 'Enter' ||
      code === 'Space' ||
      code === 'KeyZ' ||
      code === 'KeyJ'
    ) {
      const dir = code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1;
      this.sound.playMenuSelect();
      if (this.optionsCursor === 0) {
        const i = UNIFORM_MODES.indexOf(this.options.uniformMode);
        this.options.uniformMode = UNIFORM_MODES[(i + dir + UNIFORM_MODES.length) % UNIFORM_MODES.length];
      } else if (this.optionsCursor === 1) {
        const i = MANAGER_MODES.indexOf(this.options.managerMode);
        this.options.managerMode = MANAGER_MODES[(i + dir + MANAGER_MODES.length) % MANAGER_MODES.length];
      } else if (this.optionsCursor === 2) {
        const i = DIFFICULTIES.indexOf(this.options.difficulty);
        this.options.difficulty = DIFFICULTIES[(i + dir + DIFFICULTIES.length) % DIFFICULTIES.length];
      } else if (this.optionsCursor === 3) {
        this.options.recessChaos = !this.options.recessChaos;
      } else if (this.optionsCursor === 4) {
        this.options.crt = !this.options.crt;
      } else if (this.optionsCursor === 5) {
        this.sound.cycleMusicTrack();
      } else if (this.optionsCursor === 6) {
        this.beginBoot();
      }
    }
  }

  pauseGame() {
    this.prevStateBeforePause = this.state;
    this.state = 'PAUSED';
    this.pauseCursor = 0;
    this.sound.playMenuSelect();
  }

  handlePauseInput(code) {
    if (code === 'KeyP' || code === 'Escape') {
      this.state = this.prevStateBeforePause || 'PLAYING';
      this.sound.playMenuSelect();
      return;
    }
    if (code === 'KeyR') {
      this.startMatch({ demo: this.isDemo });
      return;
    }
    if (code === 'KeyQ') {
      this.simToFinal({ force: true });
      return;
    }
    if (code === 'ArrowUp' || code === 'KeyW') {
      this.pauseCursor = (this.pauseCursor + 2) % 3;
      this.sound.playMenuSelect();
    } else if (code === 'ArrowDown' || code === 'KeyS') {
      this.pauseCursor = (this.pauseCursor + 1) % 3;
      this.sound.playMenuSelect();
    } else if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') {
      this.sound.playMenuSelect();
      if (this.pauseCursor === 0) {
        this.state = this.prevStateBeforePause || 'PLAYING';
      } else if (this.pauseCursor === 1) {
        this.startMatch({ demo: this.isDemo });
      } else {
        this.simToFinal({ force: true });
      }
    }
  }

  handleGameOverInput(code) {
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'KeyA' ||
      code === 'KeyD' ||
      code === 'Tab' ||
      code === 'KeyX' ||
      code === 'KeyK'
    ) {
      this.gameOverPage = this.gameOverPage === 0 ? 1 : 0;
      this.sound.playMenuSelect();
    } else if (code === 'KeyQ' || code === 'Escape') {
      this.returnToTitle();
    } else if (code === 'KeyI') {
      this.beginPostCredits();
    } else if (code === 'Enter' || code === 'Space' || code === 'KeyZ' || code === 'KeyJ') {
      this.sound.playMenuSelect();
      this.startMatch({ demo: false });
    }
  }

  returnToTitle() {
    this.isDemo = false;
    this.state = 'TITLE';
    this.titleIdleTicks = 0;
    this.userShootHeld = false;
    this.sound.playMenuSelect();
  }

  beginPostCredits() {
    this.state = 'POST_CREDITS';
    this.postCreditsTimer = 0;
  }

  // === MATCH LIFECYCLE ===
  startMatch({ demo = false, useCustomRoster = false, customNames = null, managerTeamIndex = null } = {}) {
    this.isDemo = Boolean(demo);
    this.roundNumber = 1;
    this.userEliminated = false;
    this.gameOverPage = 0;
    this.eliminationLog = [];
    this.championTeam = null;
    this.championPlayers = [];
    this.popups = [];
    this.effects = [];
    this.hudTickerTimer = 0;
    this.stats = this.createEmptyStats();
    this.userShootHeld = false;

    let draft;
    if (this.mode === MODES.REGULAR) {
      const count = this.getRegularCount();
      const names = customNames || (useCustomRoster ? this.rosterCustomRegular.slice(0, count) : null);
      draft = draftRegularRoster(count, names, this.rng);
    } else {
      const pairs = this.getTeamPairCount();
      const names = customNames || (useCustomRoster ? this.rosterCustomTeam.slice(0, pairs * 2) : null);
      draft = draftTeamRoster(
        pairs,
        {
          customNames: names,
          managerMode: this.options.managerMode,
          managerTeamIndex,
        },
        this.rng
      );
    }

    this.undrafted = draft.undrafted || [];
    this.footHockey = null;
    this.footHockeyCooldown = 270 + Math.floor(this.rng() * 330); // ~4.5-10s before first crossover
    this.teams = draft.teams.map((t) => ({
      ...t,
      status: 'ACTIVE', // 'ACTIVE' | 'SAFE' | 'ELIMINATED'
      baskets: 0,
      eliminatedRound: null,
    }));

    this.players = draft.players.map((p, idx) => ({
      ...p,
      id: `p_${idx}`,
      x: COURT.ftX + 40,
      y: COURT.centerY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      facingX: -1,
      facingY: 0,
      status: 'ACTIVE', // 'ACTIVE' | 'SAFE' | 'ELIMINATED'
      isUserControlled: !this.isDemo && p.isUserControlled,
      animOffset: idx * 1.1,
      baskets: 0,
      fgm: 0,
      fga: 0,
      reb: 0,
      ast: 0,
      assistedById: null,
      assistWindow: 0,
      shotCharging: false,
      shotChargeFrames: 0,
      shotChargeRatio: 0,
      shootAnimTimer: 0,
      pumpFakeTimer: 0,
      fakeCooldown: 0,
      jabTimer: 0,
      jabVx: 0,
      jabVy: 0,
      stealAnimTimer: 0,
      actionCooldown: 0,
      possessionFlashTimer: 0,
      reboundProtectTimer: 0,
      stunTimer: 0,
      stunDir: 1,
      cheerTimer: 0,
      aiHoldFrames: 0,
      aiPassCooldown: 0,
      aiShotError: 0,
      sidelineX: COURT.safeXMin + 12,
      sidelineY: COURT.safeYMin + 14,
      outX: COURT.outXMin + idx * 20,
      outY: COURT.outY,
    }));

    this.manager = draft.manager
      ? {
          ...draft.manager,
          id: 'mgr_0',
          x: 150,
          y: COURT.managerY,
          z: 0,
          vx: 0,
          vy: 0,
          vz: 0,
          facingX: 0,
          facingY: -1,
          animOffset: 0.7,
          mgrState: 'SIDELINE', // 'SIDELINE' | 'SCREEN' | 'SCOOP' | 'RETREAT'
          mgrCooldown: 85 + Math.floor(this.rng() * 75),
          scoopCooldown: 0,
          pokeCooldown: 0,
          stealAnimTimer: 0,
          mgrTimer: 0,
          mgrTargetId: null,
          actionTimer: 0,
          cheerTimer: 0,
          ast: 0,
          screens: 0,
          pokes: 0,
        }
      : null;

    this.setupRound(1);
  }

  setupRound(roundNum) {
    this.roundNumber = roundNum;
    this.roundTimer = 0;
    this.stateTimer = 0;
    this.userShootHeld = false;
    this.userSafeFrames = 0;
    this.netSwishTimer = 0;
    this.rimShakeTimer = 0;
    this.mustClear = false;
    this.clearFlashTimer = 0;
    this.footHockey = null;
    // Carry crossover timer across quick rounds (minimum ~2.5s after tip-off so it doesn't interrupt drop-ball!)
    this.footHockeyCooldown = Math.max(150, this.footHockeyCooldown);

    // Reset surviving teams & players to ACTIVE; keep ELIMINATED on bottom sideline
    for (const t of this.teams) {
      if (t.status !== 'ELIMINATED') {
        t.status = 'ACTIVE';
      }
    }

    const activePlayers = [];
    const eliminatedPlayers = [];
    for (const p of this.players) {
      p.vx = 0;
      p.vy = 0;
      p.z = 0;
      p.vz = 0;
      p.shotCharging = false;
      p.shotChargeFrames = 0;
      p.shotChargeRatio = 0;
      p.shootAnimTimer = 0;
      p.pumpFakeTimer = 0;
      p.stealAnimTimer = 0;
      p.stunTimer = 0;
      p.jabTimer = 0;
      p.actionCooldown = 0;
      p.possessionFlashTimer = 0;
      p.reboundProtectTimer = 0;
      p.aiHoldFrames = 0;
      p.aiPassCooldown = 0;
      p.assistedById = null;
      p.assistWindow = 0;

      if (p.status !== 'ELIMINATED') {
        p.status = 'ACTIVE';
        activePlayers.push(p);
      } else {
        eliminatedPlayers.push(p);
      }
    }

    // Ensure user controls a live player on team 0 if team 0 is still alive
    if (!this.isDemo) {
      const userTeamAlive = activePlayers.filter((p) => p.teamId === 0);
      this.userEliminated = userTeamAlive.length === 0;
      for (const p of this.players) p.isUserControlled = false;
      if (userTeamAlive.length > 0) {
        userTeamAlive[0].isUserControlled = true;
      }
    }

    // Drop check-ball dead center of the play area with zero horizontal drift!
    const tipX = 152;
    const tipY = COURT.centerY;
    this.ball = this.createBall();
    this.ball.x = tipX;
    this.ball.y = tipY;
    this.ball.z = 26;
    this.ball.vz = 1.6;
    this.ball.vx = 0;
    this.ball.vy = 0;

    // Arrange ALL active players in a fair equidistant circle around the tip-off ball!
    const count = activePlayers.length;
    const tipRadius = count >= 8 ? 50 : 44;
    const baseAngle = this.rng() * Math.PI * 2;
    activePlayers.forEach((p, i) => {
      const angle = baseAngle + (i / Math.max(1, count)) * Math.PI * 2;
      p.x = tipX + Math.cos(angle) * tipRadius;
      p.y = tipY + Math.sin(angle) * tipRadius;
      // Face inward toward the tip-off ball
      p.facingX = -Math.cos(angle);
      p.facingY = -Math.sin(angle);
    });

    // Arrange eliminated spectators evenly along the bottom sideline
    eliminatedPlayers.forEach((p, i) => {
      const spacing = Math.min(26, (COURT.outXMax - COURT.outXMin) / Math.max(1, eliminatedPlayers.length));
      p.outX = COURT.outXMin + 12 + i * spacing;
      p.outY = COURT.outY;
      p.x = p.outX;
      p.y = p.outY;
      p.facingX = 0;
      p.facingY = -1;
    });

    // Reset Manager to bottom sideline (carry screen cooldown across quick rounds so they stay active!)
    if (this.manager) {
      this.manager.mgrState = 'SIDELINE';
      this.manager.x = 152;
      this.manager.y = COURT.managerY;
      this.manager.vx = 0;
      this.manager.vy = 0;
      this.manager.scoopCooldown = 0;
      this.manager.pokeCooldown = 0;
      this.manager.stealAnimTimer = 0;
      this.manager.mgrCooldown = clamp(this.manager.mgrCooldown, 65, 130);
    }

    const aliveTeams = this.getAliveTeams();
    const isFinal = aliveTeams.length === 2;
    this.state = 'ROUND_INTRO';
    this.bannerText = isFinal ? 'FINAL!' : `ROUND ${roundNum}`;
    this.bannerSubtext = isFinal
      ? this.mode === MODES.REGULAR
        ? '1 ON 1'
        : '2 ON 2'
      : `${aliveTeams.length} ${this.mode === MODES.TEAM ? 'PAIRS' : 'PLAYERS'}`;
    this.bannerColor = isFinal ? '#ffe84d' : '#6ee2ff';
    this.sound.playWhistle();
  }

  beginLiveRound() {
    this.state = 'PLAYING';
    this.stateTimer = 0;
    this.stats.roundsPlayed = Math.max(this.stats.roundsPlayed, this.roundNumber);
    this.sound.playDribble(0.9);
  }

  // === USER CONTROLS ===
  getUserPlayer() {
    if (this.isDemo || this.userEliminated) return null;
    return this.players.find((p) => p.isUserControlled && p.status === 'ACTIVE') || null;
  }

  isUserSafe() {
    return (
      this.state === 'PLAYING' &&
      !this.isDemo &&
      !this.userEliminated &&
      Boolean(this.teams[0] && this.teams[0].status === 'SAFE')
    );
  }

  getPlayerById(id) {
    return this.players.find((p) => p.id === id) || null;
  }

  getAliveTeams() {
    return this.teams.filter((t) => t.status !== 'ELIMINATED');
  }

  getActiveTeams() {
    return this.teams.filter((t) => t.status === 'ACTIVE');
  }

  // Predict exact court (x, y) landing spot + remaining frames for an airborne rebound / loose ball!
  // Mirrors updateBallPhysics wall bounces so the rebound target ring on the asphalt is spot-on.
  getPredictedBallLanding() {
    const b = this.ball;
    if (!b || b.ownerId || b.inShot || b.inPass || b.z <= 4) return null;

    let x = b.x;
    let y = b.y;
    let z = b.z;
    let vx = b.vx;
    let vy = b.vy;
    let vz = b.vz;
    let frames = 0;
    const maxFrames = 90;

    while (z > 0 && frames < maxFrames) {
      x += vx;
      y += vy;
      z += vz;
      vz -= PHYSICS.gravity;
      if (x < COURT.left + 4) {
        x = COURT.left + 4;
        vx = Math.abs(vx) * 0.72;
      } else if (x > COURT.right - 4) {
        x = COURT.right - 4;
        vx = -Math.abs(vx) * 0.68;
      }
      if (y < COURT.top + 4) {
        y = COURT.top + 4;
        vy = Math.abs(vy) * 0.72;
      } else if (y > COURT.bottom - 4) {
        y = COURT.bottom - 4;
        vy = -Math.abs(vy) * 0.68;
      }
      frames++;
    }

    return {
      x: clamp(x, COURT.left + 6, COURT.right - 6),
      y: clamp(y, COURT.top + 6, COURT.bottom - 6),
      framesLeft: frames,
    };
  }

  getMoveInputVector() {
    let mx = 0;
    let my = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) mx += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) my -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) my += 1;

    if (mx === 0 && my === 0 && (Math.abs(this.touchMove.x) > 0.05 || Math.abs(this.touchMove.y) > 0.05)) {
      mx = this.touchMove.x;
      my = this.touchMove.y;
    }

    const mag = Math.hypot(mx, my);
    if (mag > 1) {
      mx /= mag;
      my /= mag;
    }
    return { mx, my };
  }

  // Check if a player is close enough to an opposing ball handler for Button B (Team Option B) to Steal instead of Switch!
  isUserInStealRange(p) {
    if (!p || !this.ball.ownerId) return false;
    const holder = this.getPlayerById(this.ball.ownerId);
    if (!holder || holder.teamId === p.teamId) return false;
    return Math.hypot(holder.x - p.x, holder.y - p.y) < 30;
  }

  onUserPrimaryDown() {
    const p = this.getUserPlayer();
    if (!p || p.stunTimer > 0) return;
    if (this.ball.ownerId === p.id) {
      this.userShootHeld = true;
      this.startShotOrLayup(p);
    } else {
      // Button A (Z/J) without the ball is ALWAYS Jump (Block / Rebound) in both Regular & Team!
      this.performJumpAction(p);
    }
  }

  onUserPrimaryUp() {
    this.userShootHeld = false;
    const p = this.getUserPlayer();
    if (!p) return;
    if (p.shotCharging && this.ball.ownerId === p.id) {
      // Brief tap (< ~0.14s) outside layup range = Pump Fake (works in BOTH Regular & Team!)
      if (p.shotChargeFrames <= 8) {
        p.shotCharging = false;
        p.shotChargeFrames = 0;
        p.shotChargeRatio = 0;
        this.performPumpFakeOrJab(p, 0, 0);
      } else {
        this.releaseShot(p);
      }
    }
  }

  onUserSecondaryDown() {
    const p = this.getUserPlayer();
    if (!p || p.stunTimer > 0) return;

    // If a stray Foot Hockey tennis ball is right at your feet (and you don't hold the basketball), punt it away!
    if (this.ball.ownerId !== p.id && this.footHockey && this.footHockey.ball) {
      const tb = this.footHockey.ball;
      if (tb.z < 24 && Math.hypot(tb.x - p.x, tb.y - p.y) < 24) {
        this.kickTennisBall(p, true);
        return;
      }
    }

    if (this.mode === MODES.TEAM) {
      const mate = this.players.find((pl) => pl.teamId === p.teamId && pl.id !== p.id && pl.status === 'ACTIVE');
      if (this.ball.ownerId === p.id) {
        if (mate) this.performPass(p, mate);
      } else if (this.isUserInStealRange(p)) {
        // Option B: close to opposing ball handler -> Steal swipe!
        this.performStealAction(p);
      } else if (mate) {
        // Further away / loose ball -> Switch control to teammate!
        p.isUserControlled = false;
        mate.isUserControlled = true;
        this.sound.playMenuSelect();
      } else {
        this.performStealAction(p);
      }
    } else {
      // Regular Elimination: With ball = Jab/Fake; Without ball = Steal swipe! (No confusing defensive hop!)
      if (this.ball.ownerId === p.id) {
        const mv = this.getMoveInputVector();
        this.performPumpFakeOrJab(p, mv.mx, mv.my);
      } else {
        this.performStealAction(p);
      }
    }
  }

  // Check whether a court position is cleanly outside the clear arc!
  isOutsideClearArc(x, y) {
    return Math.hypot(x - HOOP.x, y - HOOP.y) >= COURT.threeRadius - 2;
  }

  checkBallCleared(x, y) {
    if (!this.mustClear) return false;
    if (this.isOutsideClearArc(x, y)) {
      this.mustClear = false;
      this.clearFlashTimer = 0;
      this.sound.playClearConfirm();
      this.addBurst(x, y - 4, '#5ef28c', 6);
      this.setHudTicker('CLEARED!', '#5ef28c', 45);
      return true;
    }
    return false;
  }

  // === BASKETBALL ACTIONS ===
  startShotOrLayup(p) {
    if (p.shotCharging || this.ball.ownerId !== p.id) return;
    // Authentic half-court Elimination rule: after a made basket, must take the ball back past the arc first!
    if (this.mustClear) {
      if (!this.checkBallCleared(p.x, p.y)) {
        this.clearFlashTimer = 26;
        if (p.isUserControlled && !this.isDemo) {
          this.sound.playClearDeny();
          this.setHudTicker('CLEAR ARC!', '#ffd84d', 50);
        }
        return;
      }
    }
    const dist = Math.hypot(p.x - HOOP.x, p.y - HOOP.y);
    // Close to the 66 Bond hoop → instant driving layup/runner!
    if (dist <= HOOP.layupDist) {
      p.shotCharging = true;
      p.shotChargeFrames = 0;
      p.shotChargeRatio = 0.76; // Crisp natural layup touch
      this.releaseShot(p, true);
      return;
    }
    p.shotCharging = true;
    p.shotChargeFrames = 0;
    p.shotChargeRatio = 0;
  }

  releaseShot(p, isLayup = false) {
    if (this.ball.ownerId !== p.id) {
      p.shotCharging = false;
      return;
    }

    const dist = Math.hypot(p.x - HOOP.x, p.y - HOOP.y);
    const ratio = p.shotChargeRatio;
    const inSweet = ratio >= PHYSICS.shotSweetMin && ratio <= PHYSICS.shotSweetMax;
    const timingDelta = Math.abs(ratio - 0.74);
    const timingScore = isLayup ? 0.92 : clamp(1 - timingDelta * 2.4, 0.12, 1.0);

    // Check closest contesting defender (crowded shots still hurt, but spacing & timing pay off!)
    const defenders = this.players.filter((o) => o.status === 'ACTIVE' && o.teamId !== p.teamId);
    let contestPenalty = 0;
    for (const d of defenders) {
      const dd = Math.hypot(d.x - p.x, d.y - p.y);
      if (dd < 30) {
        const heightEdge = (d.tall ? 0.06 : 0) - (p.tall ? 0.04 : 0);
        const jumpingBonus = d.z > 3 ? 0.11 : 0;
        contestPenalty = Math.max(
          contestPenalty,
          clamp((1 - dd / 30) * (0.17 + d.bball.defense * 0.12 + heightEdge + jumpingBonus), 0, 0.30)
        );
      }
    }

    // Realistic basketball split: layups finish high (~52-58% Demo / ~65-78% open user), jumpers tougher (~30-33% Demo)
    // Apply direct CPU difficulty modifier so EASY opponents genuinely miss more shots and HARD opponents are sharper!
    const isHuman = p.isUserControlled && !this.isDemo;
    const isRivalCpu = !isHuman && (this.isDemo || p.teamId !== 0);
    const cpuDiffAdj = isRivalCpu
      ? this.options.difficulty === 'EASY'
        ? -0.10
        : this.options.difficulty === 'HARD'
        ? 0.06
        : 0
      : 0;
    const humanTimingBonus = isHuman ? (inSweet ? 0.12 : 0.05) : 0;
    let makeProb;
    if (isLayup) {
      makeProb = clamp(
        0.28 + p.bball.finishing * 0.48 + (isHuman ? 0.08 : 0) + cpuDiffAdj - contestPenalty * 0.65,
        0.16,
        0.84
      );
    } else {
      const distPenalty = clamp((dist - 46) / 128, 0, 0.28);
      makeProb = clamp(
        -0.08 + p.bball.shooting * 0.51 + timingScore * 0.20 + (inSweet ? 0.06 : 0) + humanTimingBonus + cpuDiffAdj - distPenalty - contestPenalty,
        0.05,
        0.74
      );
    }

    const willScore = this.rng() < makeProb;

    // Launch shooter into jump shot / layup animation & record FGA!
    p.fga++;
    p.shotCharging = false;
    p.shotChargeFrames = 0;
    p.shootAnimTimer = 20;
    p.z = Math.max(p.z, 2);
    p.vz = isLayup ? 3.4 : 3.1;
    p.facingX = HOOP.x >= p.x ? 1 : -1;
    p.facingY = clamp((HOOP.y - p.y) / 40, -1, 1);

    // Put ball in 2.5D parabolic flight toward the left-wall hoop!
    const b = this.ball;
    b.ownerId = null;
    b.lastTouchId = p.id;
    b.lastTeamId = p.teamId;
    b.inShot = true;
    b.inPass = false;
    b.isReboundLive = false;
    b.passTargetId = null;
    b.scoredThisFlight = false;
    b.shotWillScore = willScore;
    b.shotType = isLayup ? 'LAYUP' : Math.abs(p.y - HOOP.y) > 22 && dist < 96 ? 'BANK' : 'JUMPER';
    b.isPerfectShot = inSweet && !isLayup;
    b.pickupLock = 14;
    b.trail = [];

    b.x = p.x + p.facingX * 4;
    b.y = p.y;
    b.z = 22 + p.z;

    const flightFrames = Math.round(clamp(22 + dist * 0.19, 24, 52));
    // Slight miss offset onto rim/backboard when shotWillScore is false
    const missOffsetX = willScore ? 0 : (this.rng() < 0.5 ? -5 : 7);
    const missOffsetY = willScore ? 0 : (this.rng() - 0.5) * 12;
    const targetX = HOOP.x + missOffsetX;
    const targetY = HOOP.y + missOffsetY;
    const targetZ = HOOP.z + 2;

    b.shotTargetX = targetX;
    b.shotTargetY = targetY;
    b.shotArcFrames = flightFrames;
    b.shotElapsed = 0;

    b.vx = (targetX - b.x) / flightFrames;
    b.vy = (targetY - b.y) / flightFrames;
    b.vz = (targetZ - b.z + 0.5 * PHYSICS.gravity * flightFrames * flightFrames) / flightFrames;

    this.sound.playShoot(b.isPerfectShot);
    if (b.isPerfectShot) {
      this.addBurst(p.x, p.y - p.z - 18, '#ffe84d', 6);
    } else if (isLayup) {
      this.addBurst(p.x, p.y - p.z - 14, '#6ee2ff', 4);
    }
  }

  performPass(passer, receiver) {
    if (!passer || !receiver || this.ball.ownerId !== passer.id) return;
    passer.shotCharging = false;
    passer.shootAnimTimer = 10;

    // Slight lead toward receiver's current movement + chest-height arc matched to distance!
    const rawDist = Math.max(1, Math.hypot(receiver.x - passer.x, receiver.y - passer.y));
    const estFrames = clamp(rawDist / PHYSICS.passSpeed, 5, 28);
    const leadX = clamp(receiver.x + (receiver.vx || 0) * Math.min(8, estFrames * 0.45), COURT.left + 8, COURT.right - 8);
    const leadY = clamp(receiver.y + (receiver.vy || 0) * Math.min(8, estFrames * 0.45), COURT.top + 8, COURT.bottom - 8);
    const dx = leadX - passer.x;
    const dy = leadY - passer.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    passer.facingX = dx / dist;
    passer.facingY = dy / dist;

    const b = this.ball;
    b.ownerId = null;
    b.lastTouchId = passer.id;
    b.lastTeamId = passer.teamId;
    b.inShot = false;
    b.inPass = true;
    b.isReboundLive = false;
    b.passTargetId = receiver.id;
    b.passElapsed = 0;
    b.pickupLock = 0; // Receiver can catch immediately even on close handoffs!
    b.x = passer.x + (dx / dist) * Math.min(7, rawDist * 0.4);
    b.y = passer.y + (dy / dist) * Math.min(7, rawDist * 0.4);
    b.z = 13;
    b.vx = (dx / dist) * PHYSICS.passSpeed;
    b.vy = (dy / dist) * PHYSICS.passSpeed;
    // Calibrated arc so ball stays right around chest height all the way across the court!
    b.vz = clamp(0.5 * PHYSICS.gravity * estFrames * 0.82, 0.65, 2.8);
    b.trail = [];

    // Immediately switch user control to the pass receiver so Team play feels silky!
    if (passer.isUserControlled && !this.isDemo) {
      passer.isUserControlled = false;
      receiver.isUserControlled = true;
    }

    this.sound.playPass();
  }

  performPumpFakeOrJab(p, mx, my) {
    if (p.fakeCooldown > 0 || p.shotCharging) return;
    const moving = Math.hypot(mx, my) > 0.25;
    p.fakeCooldown = 36;
    this.sound.playPumpFake();

    if (moving) {
      // Quick Jab Step / Crossover burst!
      const mag = Math.hypot(mx, my);
      p.jabTimer = PHYSICS.jabDuration;
      p.jabVx = (mx / mag) * PHYSICS.jabBoostSpeed * (0.85 + p.bball.handles * 0.25);
      p.jabVy = (my / mag) * PHYSICS.jabBoostSpeed * (0.85 + p.bball.handles * 0.25);
      this.addBurst(p.x, p.y + 1, '#dce6f5', 4);
    } else {
      // Classic Pump Fake — baits close defenders into jumping & losing balance!
      p.pumpFakeTimer = 16;
      let baited = false;
      for (const opp of this.players) {
        if (opp.status !== 'ACTIVE' || opp.teamId === p.teamId || opp.stunTimer > 0) continue;
        const d = Math.hypot(opp.x - p.x, opp.y - p.y);
        if (d < 34 && this.rng() < 0.45 + p.bball.handles * 0.45 - opp.bball.defense * 0.2) {
          opp.vz = 3.6;
          opp.z = Math.max(opp.z, 2);
          opp.actionCooldown = PHYSICS.pumpFakeStunFrames;
          baited = true;
        }
      }
      this.addBurst(p.x, p.y - 16, baited ? '#ffe84d' : '#dce6f5', baited ? 6 : 3);
    }
  }

  // Button A (Z/J) without the ball — ALWAYS Jump (Rebound / Block / Contest) in BOTH Regular & Team!
  performJumpAction(p) {
    if (p.actionCooldown > 0 || p.stunTimer > 0 || p.z > 2) return;
    const b = this.ball;
    const isHuman = p.isUserControlled && !this.isDemo;

    p.z = Math.max(p.z, 1);
    p.vz = 3.8 + (p.tall ? 0.5 : 0) + (isHuman ? 0.25 : 0);
    p.reboundActiveTimer = 22; // Stay ready to snatch rebounds throughout the entire jump arc!
    p.actionCooldown = isHuman ? 22 : 34;

    // 1. Loose ball or shot in flight -> Mid-air Block or Rebound!
    if (!b.ownerId) {
      const dist = Math.hypot(b.x - p.x, b.y - p.y);

      // Block an ascending shot right out of the air (rare, earned highlight play!)
      if (
        b.inShot &&
        b.shotElapsed < 12 &&
        b.lastTeamId !== p.teamId &&
        dist < 17 + (p.tall ? 4 : 0) + (isHuman ? 4 : 0) &&
        b.z < 40
      ) {
        const blockChance = 0.05 + p.bball.defense * 0.10 + (p.tall ? 0.07 : 0) + (isHuman ? 0.08 : 0);
        if (this.rng() < blockChance) {
          b.inShot = false;
          b.shotWillScore = false;
          b.isReboundLive = true;
          b.vx = 2.6 + this.rng() * 1.6;
          b.vy = (this.rng() - 0.5) * 3.0;
          b.vz = 2.2;
          b.pickupLock = 10;
          this.sound.playBlock();
          this.screenShake = 5;
          this.addBurst(b.x, b.y - b.z, '#ff5268', 7);
          this.addPopup(p.x, p.y - 24, 'BLOCK!', '#ff5268');
          this.setHudTicker(`${p.name.split(' ')[0]} BLOCK!`, '#ff5268', 70);
          if (p.teamId === 0) this.stats.userBlocks++;
          return;
        }
      }

      // Snatch a live rebound right away if already within reach!
      const rebReach = PHYSICS.reboundReach + (p.tall ? 5 : 0) + (isHuman ? 7 : 0);
      if (dist < rebReach && b.z < 42 && (!b.inShot || b.vz <= 0.8)) {
        this.giveBallToPlayer(p);
        this.sound.playDribble(0.95);
        this.addBurst(p.x, p.y - p.z - 14, '#6ee2ff', 5);
      }
      return;
    }

    // 2. Opponent holds the ball and is gathering/jumping -> Contest or rare tight gather Block!
    const holder = this.getPlayerById(b.ownerId);
    if (!holder || holder.teamId === p.teamId) return;
    if (holder.shotCharging || holder.z > 3) {
      const dist = Math.hypot(holder.x - p.x, holder.y - p.y);
      p.actionCooldown = isHuman ? 26 : 44;
      if (dist < 13 + (p.tall ? 2 : 0) + (isHuman ? 3 : 0)) {
        const blockProb = 0.015 + p.bball.defense * 0.03 + (p.tall ? 0.025 : 0) + (isHuman ? 0.04 : 0);
        if (this.rng() < blockProb) {
          holder.fga++;
          holder.shotCharging = false;
          b.ownerId = null;
          b.inShot = false;
          b.isReboundLive = true;
          b.vx = (p.x >= holder.x ? -1 : 1) * 2.5 + 1.5;
          b.vy = (this.rng() - 0.5) * 2.8;
          b.vz = 2.4;
          b.pickupLock = 14;
          this.sound.playBlock();
          this.screenShake = 5;
          this.addBurst(holder.x, holder.y - 18, '#ff5268', 7);
          this.addPopup(p.x, p.y - 24, 'BLOCK!', '#ff5268');
          this.setHudTicker(`${p.name.split(' ')[0]} BLOCK!`, '#ff5268', 70);
          if (p.teamId === 0) this.stats.userBlocks++;
        }
      }
    }
  }

  // Button B (X/K) on defense — Clean dedicated Steal / Poke swipe!
  performStealAction(p) {
    if (p.actionCooldown > 0 || p.stunTimer > 0) return;
    const b = this.ball;
    const isHumanStealer = p.isUserControlled && !this.isDemo;
    p.stealAnimTimer = 12;
    p.actionCooldown = isHumanStealer ? 20 : 30;

    if (!b.ownerId) {
      this.sound.playPumpFake();
      return;
    }

    const holder = this.getPlayerById(b.ownerId);
    if (!holder || holder.teamId === p.teamId) {
      this.sound.playPumpFake();
      return;
    }

    const holderIsHuman = holder.isUserControlled && !this.isDemo;
    const dist = Math.hypot(holder.x - p.x, holder.y - p.y);
    p.facingX = holder.x >= p.x ? 1 : -1;
    p.facingY = clamp((holder.y - p.y) / 24, -1, 1);

    if (dist < PHYSICS.stealReach + (isHumanStealer ? 5 : 1)) {
      // Brief grace window right after securing a rebound so CPUs can't instantly strip it on frame 1!
      if ((holder.reboundProtectTimer || 0) > 0 && !isHumanStealer) {
        this.sound.playPumpFake();
        return;
      }
      const humanEdge = isHumanStealer ? 0.10 : holderIsHuman && this.options.difficulty !== 'HARD' ? -0.10 : 0;
      const stealProb = clamp(
        0.26 + p.bball.defense * 0.40 - holder.bball.handles * 0.34 + humanEdge,
        0.08,
        0.68
      );
      if (this.rng() < stealProb) {
        this.giveBallToPlayer(p);
        holder.actionCooldown = 20;
        this.sound.playBasketballSteal();
        this.addBurst(p.x, p.y - 10, '#5ef28c', 5);
        this.setHudTicker(`${p.name.split(' ')[0]} STEAL!`, '#5ef28c', 60);
        if (p.teamId === 0) this.stats.userSteals++;
      } else {
        this.sound.playPumpFake();
      }
    } else {
      this.sound.playPumpFake();
    }
  }

  giveBallToPlayer(p) {
    const b = this.ball;
    const wasRebound = b.isReboundLive;
    const wasTeammatePass = b.inPass && b.lastTeamId === p.teamId && b.lastTouchId && b.lastTouchId !== p.id;
    const passerId = wasTeammatePass ? b.lastTouchId : null;

    if (wasRebound) {
      p.reb++;
    }
    if (passerId) {
      p.assistedById = passerId;
      p.assistWindow = 165; // ~2.75s window to score off a teammate or Manager dish for an AST!
    } else {
      p.assistedById = null;
      p.assistWindow = 0;
    }

    b.ownerId = p.id;
    b.lastTouchId = p.id;
    b.lastTeamId = p.teamId;
    b.inShot = false;
    b.inPass = false;
    b.isReboundLive = false;
    b.passTargetId = null;
    b.scoredThisFlight = false;
    b.trail = [];
    b.vx = 0;
    b.vy = 0;
    b.vz = 0;
    p.aiHoldFrames = 0;

    // Auto-switch user control to whichever user-team player grabs the ball in Team mode!
    if (!this.isDemo && !this.userEliminated && p.teamId === 0 && !p.isUserControlled) {
      for (const pl of this.players) {
        if (pl.teamId === 0) pl.isUserControlled = pl.id === p.id;
      }
    }

    // Immediate visual, audio & grace-window feedback whenever the human player secures possession / a rebound!
    if (!this.isDemo && !this.userEliminated && p.isUserControlled) {
      p.possessionFlashTimer = wasRebound ? 18 : 13;
      if (wasRebound) {
        p.reboundProtectTimer = 22; // ~0.36s grace so CPUs can't instantly rip the board away!
        this.sound.playReboundCatch();
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          try {
            navigator.vibrate(16);
          } catch {
            // ignore if browser blocks vibrate
          }
        }
      }
    }

    // Catching a pass or grabbing a rebound outside the arc immediately clears the ball!
    if (this.mustClear) {
      this.checkBallCleared(p.x, p.y);
    }
  }

  // === PRO-WRESTLING MANAGER INTERFERENCE CALLBACKS ===
  onManagerSneak(mgr) {
    this.sound.playManagerSneak();
    this.addBurst(mgr.x, mgr.y - 12, '#ffd84d', 5);
    this.setHudTicker(`${mgr.name} IN!`, '#ffd84d', 65);
  }

  executeManagerScreen(mgr, target) {
    target.stunTimer = PHYSICS.stunFrames;
    target.stunDir = mgr.x <= target.x ? 1 : -1;
    target.shotCharging = false;
    target.vx = (target.x >= mgr.x ? 1 : -1) * 2.6;
    target.vy = (target.y >= mgr.y ? 1 : -1) * 1.4;
    mgr.actionTimer = 18;
    mgr.screens = (mgr.screens || 0) + 1;
    this.stats.managerInterferences++;
    this.screenShake = 6;
    this.sound.playScreenCrunch();

    // If the flattened opponent had the ball, knock it loose!
    if (this.ball.ownerId === target.id) {
      this.ball.ownerId = null;
      this.ball.vx = (this.rng() - 0.5) * 2.4;
      this.ball.vy = (this.rng() - 0.5) * 2.4;
      this.ball.vz = 2.6;
      this.ball.pickupLock = 10;
    }

    this.addBurst(target.x, target.y - 12, '#ffd84d', 8);
    this.addPopup(target.x, target.y - 24, 'PICK!', '#ffd84d');
    this.setHudTicker(`${mgr.name} PICK!`, '#ffd84d', 90);
  }

  executeManagerDish(mgr, receiver) {
    const dx = receiver.x - mgr.x;
    const dy = receiver.y - mgr.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    mgr.facingX = dx / dist;
    mgr.facingY = dy / dist;
    mgr.actionTimer = 18;

    const b = this.ball;
    b.ownerId = null;
    b.inShot = false;
    b.inPass = true;
    b.isReboundLive = false;
    b.passTargetId = receiver.id;
    b.passElapsed = 0;
    b.lastTouchId = mgr.id;
    b.lastTeamId = mgr.teamId;
    b.pickupLock = 0;
    b.x = mgr.x;
    b.y = mgr.y;
    b.z = 12;
    const estFrames = clamp(dist / (PHYSICS.passSpeed * 1.05), 5, 26);
    b.vx = (dx / dist) * (PHYSICS.passSpeed * 1.05);
    b.vy = (dy / dist) * (PHYSICS.passSpeed * 1.05);
    b.vz = clamp(0.5 * PHYSICS.gravity * estFrames * 0.82, 0.75, 2.8);
    b.trail = [];

    // If the Manager scooped the ball outside the clear arc, that immediately clears it!
    if (this.mustClear) {
      this.checkBallCleared(mgr.x, mgr.y);
    }

    this.stats.managerInterferences++;
    this.sound.playPass();
    this.addBurst(mgr.x, mgr.y - 10, '#ffd84d', 8);
    this.addPopup(mgr.x, mgr.y - 24, 'DISH!', '#ffd84d');
    this.setHudTicker(`${mgr.name} DISH!`, '#ffd84d', 85);
  }

  attemptManagerSidelinePoke(mgr, target) {
    if (!mgr || !target || this.ball.ownerId !== target.id) return false;
    const dx = target.x - mgr.x;
    const dy = target.y - mgr.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    mgr.facingX = dx / dist;
    mgr.facingY = dy / dist;
    mgr.stealAnimTimer = 16;
    mgr.actionTimer = 16;
    mgr.pokeCooldown = 85;

    const mgrCraft = mgr.managerCraft || 0.8;
    const targetHandling = target.bball?.handling || 0.72;
    const pokeChance = clamp(0.50 + (mgrCraft - targetHandling) * 0.4, 0.35, 0.80);

    if (this.rng() < pokeChance) {
      const b = this.ball;
      b.ownerId = null;
      b.inShot = false;
      b.inPass = false;
      b.isReboundLive = false;
      b.lastTouchId = mgr.id;
      b.lastTeamId = mgr.teamId;
      b.vx = (dx / dist) * 1.1 + (this.rng() - 0.5) * 1.4;
      b.vy = (this.rng() - 0.35) * 1.6;
      b.vz = 2.1;
      b.pickupLock = 10;

      target.shotCharging = false;
      target.actionCooldown = Math.max(target.actionCooldown || 0, 18);
      mgr.scoopCooldown = 14; // brief beat so ball bounces before Manager can scoop & dish it
      mgr.pokes = (mgr.pokes || 0) + 1;
      this.stats.managerInterferences++;

      this.sound.playBasketballSteal();
      this.addBurst(target.x, target.y - 10, '#ffd84d', 7);
      this.addPopup(target.x, target.y - 24, 'POKE!', '#ffd84d');
      this.setHudTicker(`${mgr.name} POKE!`, '#ffd84d', 80);
      return true;
    }

    // Missed swipe — still visually reaches out from the sideline!
    this.sound.playPumpFake();
    this.addBurst(mgr.x + dx * 0.45, mgr.y - 10, '#c9d5f0', 3);
    return false;
  }

  // === SCORING & ELIMINATION RULES ===
  onBasketMade(scorerId) {
    const scorer = this.getPlayerById(scorerId);
    if (!scorer || scorer.status !== 'ACTIVE') return;

    const team = this.teams[scorer.teamId];
    if (!team || team.status !== 'ACTIVE') return;

    team.status = 'SAFE';
    team.baskets++;
    scorer.baskets++;
    scorer.fgm++;
    // Credit AST in Team mode if basket came right off a teammate (or Manager!) dish
    if (this.mode === MODES.TEAM && scorer.assistedById && scorer.assistWindow > 0) {
      if (this.manager && scorer.assistedById === this.manager.id) {
        this.manager.ast = (this.manager.ast || 0) + 1;
      } else {
        const passer = this.getPlayerById(scorer.assistedById);
        if (passer && passer.teamId === scorer.teamId && passer.id !== scorer.id) {
          passer.ast++;
        }
      }
    }
    scorer.assistedById = null;
    scorer.assistWindow = 0;
    this.stats.totalBaskets++;
    if (scorer.teamId === 0) this.stats.userBaskets++;

    this.netSwishTimer = 28;
    this.rimShakeTimer = 12;
    this.mustClear = true;
    this.clearFlashTimer = 45;
    this.sound.playSwish();
    this.sound.playSafeChime();

    // Mark scorer (and teammate in Team Elimination!) SAFE and assign right-sideline spots
    const safeCountSoFar = this.players.filter((p) => p.status === 'SAFE').length;
    let slotOffset = safeCountSoFar;
    for (const p of this.players) {
      if (p.teamId === scorer.teamId && p.status === 'ACTIVE') {
        p.status = 'SAFE';
        p.shotCharging = false;
        p.cheerTimer = 70;
        const col = slotOffset % 2;
        const row = Math.floor(slotOffset / 2);
        p.sidelineX = COURT.safeXMin + 6 + col * 16;
        p.sidelineY = clamp(COURT.safeYMin + 12 + row * 24, COURT.safeYMin + 10, COURT.safeYMax - 6);
        slotOffset++;
      }
    }

    // Crisp sparkle at hoop + single SAFE! popup + clean HUD ticker (no giant overlay over court!)
    const safeLabel = this.mode === MODES.TEAM ? 'TEAM SAFE!' : 'SAFE!';
    this.addBurst(HOOP.x, HOOP.y - HOOP.z, '#ffe84d', 8);
    this.addPopup(scorer.x, scorer.y - 24, safeLabel, '#5ef28c');
    this.setHudTicker(
      this.mode === MODES.TEAM ? `${team.name.slice(0, 9)} SAFE!` : `${scorer.name.split(' ')[0]} SAFE!`,
      '#5ef28c',
      85
    );

    // Check if only ONE active team/player remains without a basket -> ELIMINATED!
    const remainingActiveTeams = this.getActiveTeams();
    if (remainingActiveTeams.length <= 1) {
      this.concludeRound(remainingActiveTeams[0] || null);
    }
  }

  concludeRound(eliminatedTeam) {
    if (eliminatedTeam) {
      eliminatedTeam.status = 'ELIMINATED';
      eliminatedTeam.eliminatedRound = this.roundNumber;
      for (const p of this.players) {
        if (p.teamId === eliminatedTeam.id) {
          p.status = 'ELIMINATED';
          p.shotCharging = false;
        }
      }
      this.lastEliminatedLabel = eliminatedTeam.name;
      this.eliminationLog.push({
        round: this.roundNumber,
        teamId: eliminatedTeam.id,
        name: eliminatedTeam.name,
        color: eliminatedTeam.color,
        isUser: eliminatedTeam.id === 0 && !this.isDemo,
      });
      if (eliminatedTeam.id === 0) {
        this.userEliminated = true;
      }
    }

    if (!this.userEliminated) {
      this.stats.userSurvivedRounds = this.roundNumber;
    }

    const alive = this.getAliveTeams();
    this.state = 'ROUND_END';
    this.stateTimer = 0;

    if (alive.length <= 1) {
      // Crown the 66 Bond Elimination Champion!
      this.championTeam = alive[0] || this.teams[0];
      this.championPlayers = this.players.filter((p) => p.teamId === this.championTeam.id);
      this.bannerText = `${this.lastEliminatedLabel} OUT!`;
      this.bannerSubtext = `${this.championTeam.name} WINS!`;
      this.bannerColor = '#ffe84d';
      this.sound.playChampionFanfare();
    } else {
      this.bannerText = `${this.lastEliminatedLabel} OUT!`;
      this.bannerSubtext =
        alive.length === 2
          ? 'NEXT: FINAL!'
          : `${alive.length} LEFT`;
      this.bannerColor = '#ff5268';
      this.sound.playEliminatedHorn();
    }
  }

  advanceAfterRoundEnd() {
    const alive = this.getAliveTeams();
    if (alive.length <= 1) {
      this.state = 'GAME_OVER';
      this.stateTimer = 0;
    } else {
      this.setupRound(this.roundNumber + 1);
    }
  }

  // Instantly simulate the remainder of the current round once the user is SAFE, landing on ROUND_END -> next round!
  simRestOfRound() {
    if (!this.isUserSafe()) return false;

    const realSound = this.sound;
    this.sound = NULL_SOUND;
    try {
      const maxSimFrames = 60 * 180;
      let frames = 0;
      while (this.state === 'PLAYING' && frames < maxSimFrames) {
        this.update();
        frames++;
      }

      // OVR-weighted fallback if safety cap is ever reached
      if (this.state === 'PLAYING') {
        const active = this.getActiveTeams();
        if (active.length > 0) {
          const weights = active.map((t) => {
            const members = this.players.filter((p) => p.teamId === t.id);
            const avgOvr = members.reduce((acc, m) => acc + (m.bball?.ovr || 75), 0) / Math.max(1, members.length);
            return Math.max(5, 110 - avgOvr);
          });
          const sumW = weights.reduce((a, b) => a + b, 0);
          let roll = this.rng() * sumW;
          let elim = active[active.length - 1];
          for (let i = 0; i < active.length; i++) {
            roll -= weights[i];
            if (roll <= 0) {
              elim = active[i];
              break;
            }
          }
          // Mark other active teams SAFE and eliminate the chosen last team
          for (const t of active) {
            if (t.id !== elim.id) {
              t.status = 'SAFE';
              for (const p of this.players) {
                if (p.teamId === t.id && p.status === 'ACTIVE') p.status = 'SAFE';
              }
            }
          }
          this.concludeRound(elim);
        }
      }

      this.popups = [];
      this.effects = [];
    } finally {
      this.sound = realSound;
    }

    if (this.getAliveTeams().length <= 1) {
      this.sound.playChampionFanfare();
    } else {
      this.sound.playEliminatedHorn();
    }
    return true;
  }

  // Instantly simulate all remaining rounds straight to the Final Screen (when eliminated OR quitting from Pause)!
  simToFinal({ force = false } = {}) {
    if (!force && (!this.userEliminated || this.isDemo)) return false;
    if (this.state === 'GAME_OVER') return true;

    if (this.state === 'PAUSED') {
      this.state = this.prevStateBeforePause || 'PLAYING';
    }

    const realSound = this.sound;
    this.sound = NULL_SOUND;
    this.simulating = true;
    try {
      const maxSimFrames = 60 * 600; // generous safety cap (~10 simulated minutes)
      let frames = 0;
      while (this.state !== 'GAME_OVER' && frames < maxSimFrames) {
        if (this.state === 'ROUND_INTRO') {
          this.beginLiveRound();
        } else if (this.state === 'ROUND_END') {
          this.advanceAfterRoundEnd();
        } else if (this.state === 'PLAYING') {
          this.update();
        } else {
          break;
        }
        frames++;
      }

      // Deterministic OVR-weighted fallback if safety cap is ever reached
      while (this.getAliveTeams().length > 1) {
        const active = this.getActiveTeams();
        const pool = active.length > 0 ? active : this.getAliveTeams();
        const weights = pool.map((t) => {
          const members = this.players.filter((p) => p.teamId === t.id);
          const avgOvr = members.reduce((acc, m) => acc + (m.bball?.ovr || 75), 0) / Math.max(1, members.length);
          return Math.max(5, 110 - avgOvr);
        });
        const sumW = weights.reduce((a, b) => a + b, 0);
        let roll = this.rng() * sumW;
        let elim = pool[pool.length - 1];
        for (let i = 0; i < pool.length; i++) {
          roll -= weights[i];
          if (roll <= 0) {
            elim = pool[i];
            break;
          }
        }
        this.concludeRound(elim);
        this.advanceAfterRoundEnd();
      }

      this.state = 'GAME_OVER';
      this.stateTimer = 0;
      this.popups = [];
      this.effects = [];
    } finally {
      this.simulating = false;
      this.sound = realSound;
    }

    this.sound.playChampionFanfare();
    return true;
  }

  setHudTicker(text, color = '#ffd84d', frames = 80) {
    this.hudTickerText = text;
    this.hudTickerColor = color;
    this.hudTickerTimer = frames;
  }

  addPopup(x, y, text, color = '#ffffff') {
    this.popups.push({ x, y, text, color, life: 34, maxLife: 34 });
    if (this.popups.length > 2) {
      this.popups.shift();
    }
  }

  addBurst(x, y, color = '#ffe84d', count = 6) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + this.rng() * 0.5;
      const spd = 0.65 + this.rng() * 1.15;
      this.effects.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        color,
        life: 16 + Math.floor(this.rng() * 8),
      });
    }
    if (this.effects.length > 48) {
      this.effects.splice(0, this.effects.length - 48);
    }
  }

  // === MAIN FIXED-TIMESTEP UPDATE (60 FPS) ===
  update() {
    this.tick++;

    // Update music engine every frame!
    const isFinalRound = this.state === 'PLAYING' && this.getAliveTeams().length === 2;
    this.sound.updateMusic(this.state, isFinalRound);

    if (this.screenShake > 0) this.screenShake--;
    if (this.netSwishTimer > 0) this.netSwishTimer--;
    if (this.rimShakeTimer > 0) this.rimShakeTimer--;
    if (this.clearFlashTimer > 0) this.clearFlashTimer--;
    if (this.bannerTimer > 0) this.bannerTimer--;
    if (this.hudTickerTimer > 0) this.hudTickerTimer--;

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].y -= 0.42;
      this.popups[i].life--;
      if (this.popups[i].life <= 0) this.popups.splice(i, 1);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.x += e.vx;
      e.y += e.vy;
      e.vx *= 0.92;
      e.vy *= 0.92;
      e.life--;
      if (e.life <= 0) this.effects.splice(i, 1);
    }

    if (this.state === 'START_GATE') return;

    if (this.state === 'BOOT') {
      this.updateBoot();
      return;
    }

    if (this.state === 'TITLE') {
      this.titleIdleTicks++;
      // Attract mode: auto-launch Demo after ~18 seconds idle on Title!
      if (this.titleIdleTicks > 18 * 60) {
        this.titleIdleTicks = 0;
        this.startMatch({ demo: true });
      }
      return;
    }

    if (this.state === 'GAME_OVER') {
      this.stateTimer++;
      // Auto-transition to Palestrina Amen post-credits when Widor Toccata finishes!
      if (this.sound.consumePostludeFinished()) {
        this.beginPostCredits();
      }
      return;
    }

    if (this.state === 'POST_CREDITS') {
      this.postCreditsTimer++;
      if (this.postCreditsTimer >= MARCELLI_AMEN_TIMING.totalFrames) {
        this.returnToTitle();
      }
      return;
    }

    if (this.state === 'ROSTER_SELECT' || this.state === 'OPTIONS' || this.state === 'PAUSED') {
      return;
    }

    if (this.state === 'ROUND_INTRO') {
      this.stateTimer++;
      this.updateBallPhysics();
      if (this.stateTimer >= 92) {
        this.beginLiveRound();
      }
      return;
    }

    if (this.state === 'ROUND_END') {
      this.stateTimer++;
      this.updateSidelinePlayers();
      this.updateBallPhysics();
      if (this.stateTimer >= 135) {
        this.advanceAfterRoundEnd();
      }
      return;
    }

    // === LIVE GAMEPLAY ('PLAYING') ===
    this.roundTimer++;
    if (this.isUserSafe()) {
      this.userSafeFrames++;
    } else {
      this.userSafeFrames = 0;
    }
    this.updateActivePlayers();
    this.updateSidelinePlayers();
    if (this.manager) {
      updateManagerAI(this.manager, this);
    }
    this.updateFootHockeyCrossover();
    this.updateBallPhysics();
    this.resolvePlayerCollisions();
  }

  // === FOOT HOCKEY 98 RECESS CROSSOVER (OPTIONAL, CAN HAPPEN IN ANY ROUND INCLUDING FINAL!) ===
  spawnFootHockeyCrossover() {
    if (!this.options.recessChaos || this.footHockey) return false;

    const usedNames = new Set(this.players.map((p) => p.name));
    if (this.manager) usedNames.add(this.manager.name);
    const candidates = (this.undrafted.length > 0 ? this.undrafted : BASKETBALL_ROSTER).filter(
      (c) => !usedNames.has(c.name)
    );
    if (candidates.length < 2) return false;

    // Pick 2 or 3 undrafted Foot Hockey classmates!
    const pool = [...candidates];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const runnerCount = Math.min(pool.length, this.rng() < 0.55 ? 3 : 2);
    const chosen = pool.slice(0, runnerCount);

    // Enter from the right or bottom-right (where the neighboring 66 Bond Foot Hockey game takes place!)
    const fromBottom = this.rng() < 0.42;
    const startX = fromBottom ? 185 + this.rng() * 88 : 326;
    const startY = fromBottom ? 244 : 84 + this.rng() * 96;
    const targetX = 112 + this.rng() * 96;
    const targetY = 86 + this.rng() * 88;
    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const entrySpeed = 2.7 + this.rng() * 0.9;

    const tennisBall = {
      x: startX,
      y: startY,
      z: 10,
      vx: (dx / dist) * entrySpeed,
      vy: (dy / dist) * entrySpeed,
      vz: 2.1 + this.rng() * 0.7,
      trail: [],
      isThrow: false,
      kickCooldown: 10,
      kickedAway: false,
      kicksByRunners: 0,
    };

    const runners = chosen.map((mate, idx) => ({
      ...mate,
      id: `fh_${idx}`,
      team: idx % 2 === 0 ? 'home' : 'away',
      wearsJacket: false,
      x: startX + (fromBottom ? (idx - 1) * 20 : 18 + idx * 14),
      y: startY + (fromBottom ? 16 + idx * 12 : (idx - 1) * 18),
      vx: 0,
      vy: 0,
      facingX: -1,
      facingY: 0,
      animOffset: idx * 1.4,
      kickTimer: 0,
      windupFrames: 0,
      stunTimer: 0,
      holdingBall: false,
      catchAnim: 0,
    }));

    this.footHockey = {
      ball: tennisBall,
      runners,
      elapsed: 0,
      maxFrames: 540, // ~9s max stay before runners naturally chase back off-court
      exitX: fromBottom ? 235 : 344,
      exitY: fromBottom ? 256 : 140,
      exiting: false,
    };

    this.sound.playKick(0.85);
    this.setHudTicker('FOOT HOCKEY!', '#d9ff2e', 65);
    return true;
  }

  kickTennisBall(kicker, isPower = false) {
    if (!this.footHockey || !this.footHockey.ball) return false;
    const tb = this.footHockey.ball;
    if (tb.kickCooldown > 0) return false;

    // Aim cleanly back off the right / bottom-right edge (blended with kicker's facing/movement!)
    const mvx = Math.abs(kicker.vx || 0) > 0.2 ? kicker.vx : kicker.facingX || 1;
    const mvy = Math.abs(kicker.vy || 0) > 0.2 ? kicker.vy : kicker.facingY || 0.2;
    const mag = Math.max(0.01, Math.hypot(mvx, mvy));
    // Bias outward right/down so kicking their ball genuinely clears them off the basketball court!
    let dirX = (mvx / mag) * 0.55 + 0.85;
    let dirY = (mvy / mag) * 0.65 + 0.18;
    const dMag = Math.max(0.01, Math.hypot(dirX, dirY));
    dirX /= dMag;
    dirY /= dMag;

    const power = isPower ? 6.4 : 4.5;
    tb.vx = dirX * power;
    tb.vy = dirY * power;
    tb.vz = isPower ? 3.5 : 2.3;
    tb.kickCooldown = 14;
    tb.kickedAway = true;

    this.footHockey.exitX = dirX > 0.3 ? 346 : clamp(tb.x + dirX * 140, 180, 346);
    this.footHockey.exitY = dirY > 0.45 ? 256 : clamp(tb.y + dirY * 90, 74, 256);

    this.addBurst(tb.x, tb.y - tb.z, '#d9ff2e', isPower ? 8 : 5);
    if (isPower) {
      this.sound.playPowerKick();
      this.screenShake = Math.max(this.screenShake, 3);
    } else {
      this.sound.playKick(0.95);
    }

    if (kicker.isUserControlled && !this.isDemo) {
      this.setHudTicker(isPower ? 'BOOTED!' : 'KICKED!', '#d9ff2e', 45);
    }
    return true;
  }

  updateFootHockeyCrossover() {
    if (!this.options.recessChaos) {
      this.footHockey = null;
      return;
    }

    if (!this.footHockey) {
      if (this.simulating) return;
      if (this.footHockeyCooldown > 0) {
        this.footHockeyCooldown--;
      } else if (this.rng() < 0.032) {
        this.spawnFootHockeyCrossover();
      }
      return;
    }

    const fh = this.footHockey;
    const tb = fh.ball;
    fh.elapsed++;
    if (tb.kickCooldown > 0) tb.kickCooldown--;

    // 1. Tennis ball 2.5D physics + Foot Hockey orange speed trail when booted hard!
    const hSpeed = Math.hypot(tb.vx, tb.vy);
    if (hSpeed > 3.2 || tb.kickedAway) {
      tb.trail.push({ x: tb.x, y: tb.y, z: tb.z });
      if (tb.trail.length > 6) tb.trail.shift();
    } else if (tb.trail.length > 0) {
      tb.trail.shift();
    }

    tb.x += tb.vx;
    tb.y += tb.vy;
    tb.z += tb.vz;
    tb.vz -= PHYSICS.gravity;

    if (tb.z <= 0) {
      tb.z = 0;
      if (Math.abs(tb.vz) > 0.9) {
        tb.vz = -tb.vz * 0.72;
        tb.vx *= 0.90;
        tb.vy *= 0.90;
        if (tb.x < 326 && tb.y < 246) {
          this.sound.playBounce(clamp(Math.abs(tb.vz) / 4.0, 0.25, 0.9));
        }
      } else {
        tb.vz = 0;
        tb.vx *= 0.95;
        tb.vy *= 0.95;
      }
    }

    // Bounce off top black-brick wall & left brick wall (open right & bottom to exit back to yard!)
    if (tb.x < COURT.left + 4) {
      tb.x = COURT.left + 4;
      tb.vx = Math.abs(tb.vx) * 0.78;
      this.sound.playBounce(0.6);
    }
    if (tb.y < COURT.top + 4) {
      tb.y = COURT.top + 4;
      tb.vy = Math.abs(tb.vy) * 0.78;
      this.sound.playBounce(0.6);
    }

    const ballOffScreen = tb.x > 332 || tb.y > 248;
    if (ballOffScreen || fh.elapsed >= fh.maxFrames) {
      fh.exiting = true;
    }

    // 2. Basketball players running into the tennis ball kick it away (even while dribbling!)
    if (!ballOffScreen && tb.z < 20 && tb.kickCooldown <= 0) {
      for (const p of this.players) {
        if (p.status !== 'ACTIVE' || p.stunTimer > 0) continue;
        const d = Math.hypot(tb.x - p.x, tb.y - p.y);
        const moving = Math.hypot(p.vx || 0, p.vy || 0) > 0.25;
        if (d < 13 && (p.isUserControlled || moving)) {
          this.kickTennisBall(p, false);
          break;
        }
      }
    }

    // 3. Foot Hockey runners chase the tennis ball (or sprint off-screen after it!), bumping basketball players
    let allOffScreen = true;
    for (let i = 0; i < fh.runners.length; i++) {
      const r = fh.runners[i];
      if (r.kickTimer > 0) r.kickTimer--;

      const goalX = fh.exiting ? fh.exitX + i * 10 : tb.x + (i === 0 ? 0 : i === 1 ? 10 : -10);
      const goalY = fh.exiting ? fh.exitY + (i - 1) * 10 : tb.y + (i === 0 ? 0 : i === 1 ? 8 : -8);
      const dx = goalX - r.x;
      const dy = goalY - r.y;
      const dist = Math.hypot(dx, dy);
      const spd = fh.exiting ? 2.25 : 1.95 + (i % 2) * 0.12;

      if (dist > 2) {
        r.vx = (dx / dist) * spd;
        r.vy = (dy / dist) * spd;
        r.x += r.vx;
        r.y += r.vy;
        r.facingX = dx / dist;
        r.facingY = dy / dist;
      } else {
        r.vx = 0;
        r.vy = 0;
      }

      // Keep runners out of the school walls while on court
      if (r.x < COURT.left + 8) r.x = COURT.left + 8;
      if (r.y < COURT.top + 8) r.y = COURT.top + 8;

      if (r.x <= 334 && r.y <= 248) {
        allOffScreen = false;
      }

      // Runner kicks the tennis ball when reaching it!
      if (!fh.exiting && tb.kickCooldown <= 0 && tb.z < 18) {
        const bDist = Math.hypot(tb.x - r.x, tb.y - r.y);
        if (bDist < 12) {
          r.kickTimer = 10;
          tb.kicksByRunners++;
          tb.kickCooldown = 18;
          // After 1-2 kicks across the court, kick it back out toward the right/bottom Foot Hockey yard!
          if (tb.kicksByRunners >= 2 || fh.elapsed > 210) {
            tb.vx = 3.8 + this.rng() * 1.4;
            tb.vy = (this.rng() - 0.35) * 2.4;
            tb.vz = 2.0;
          } else {
            tb.vx = (this.rng() < 0.5 ? 1 : -0.6) * (2.2 + this.rng() * 1.2);
            tb.vy = (this.rng() - 0.5) * 2.8;
            tb.vz = 1.6;
          }
          this.sound.playKick(0.75);
        }
      }

      // Physical recess bump with active basketball players (moving screens / brief stumble!)
      for (const p of this.players) {
        if (p.status !== 'ACTIVE') continue;
        const pdx = p.x - r.x;
        const pdy = p.y - r.y;
        const pd = Math.hypot(pdx, pdy);
        const minD = 13;
        if (pd > 0.01 && pd < minD) {
          const push = (minD - pd) * 0.55;
          p.x = clamp(p.x + (pdx / pd) * push, COURT.left + 8, COURT.right - 8);
          p.y = clamp(p.y + (pdy / pd) * push, COURT.top + 8, COURT.bottom - 8);
          r.x -= (pdx / pd) * push * 0.45;
          r.y -= (pdy / pd) * push * 0.45;
        }
      }

      // Slight deflection if a Foot Hockey runner collides with a loose basketball!
      if (!this.ball.ownerId && !this.ball.inShot && this.ball.z < 16) {
        const bd = Math.hypot(this.ball.x - r.x, this.ball.y - r.y);
        if (bd < 11) {
          this.ball.vx += r.vx * 0.45;
          this.ball.vy += r.vy * 0.45;
        }
      }
    }

    if (fh.exiting && allOffScreen) {
      this.footHockey = null;
      this.footHockeyCooldown = 540 + Math.floor(this.rng() * 480); // ~9-17s until next possible crossover
    }
  }

  updateBoot() {
    this.bootFrame++;
    if (!this.bootChantStarted) {
      this.bootChantStarted = Boolean(this.sound.playBootChant(this.bootChant.id));
    }
    if (this.bootFrame === this.bootChant.spinFrames) {
      this.sound.playBootSting();
    }
    if (!this.bootVoicePlayed && this.bootFrame >= this.bootChant.voiceFrame) {
      this.bootVoicePlayed = true;
      this.sound.playBootVoice();
    }
    if (this.bootFrame >= this.bootChant.totalFrames) {
      this.state = 'TITLE';
      this.titleIdleTicks = 0;
    }
  }

  updateActivePlayers() {
    for (const p of this.players) {
      if (p.status !== 'ACTIVE') continue;

      if (p.shootAnimTimer > 0) p.shootAnimTimer--;
      if (p.pumpFakeTimer > 0) p.pumpFakeTimer--;
      if (p.fakeCooldown > 0) p.fakeCooldown--;
      if (p.stealAnimTimer > 0) p.stealAnimTimer--;
      if (p.actionCooldown > 0) p.actionCooldown--;
      if (p.possessionFlashTimer > 0) p.possessionFlashTimer--;
      if (p.reboundProtectTimer > 0) p.reboundProtectTimer--;
      if (p.reboundActiveTimer > 0) p.reboundActiveTimer--;
      if (p.assistWindow > 0) {
        p.assistWindow--;
        if (p.assistWindow <= 0) p.assistedById = null;
      }
      if (p.aiPassCooldown > 0) p.aiPassCooldown--;
      if (p.cheerTimer > 0) p.cheerTimer--;

      // 2.5D vertical jump physics
      if (p.z > 0 || p.vz > 0) {
        p.z += p.vz;
        p.vz -= PHYSICS.gravity * 1.15;
        if (p.z <= 0) {
          p.z = 0;
          p.vz = 0;
        }
      }

      if (p.stunTimer > 0) {
        p.stunTimer--;
        p.vx *= 0.85;
        p.vy *= 0.85;
        p.x = clamp(p.x + p.vx, COURT.left + 8, COURT.right - 8);
        p.y = clamp(p.y + p.vy, COURT.top + 8, COURT.bottom - 8);
        continue;
      }

      const isUser = p.isUserControlled && !this.isDemo && !this.userEliminated && !this.simulating;
      let mx = 0;
      let my = 0;

      if (isUser) {
        const mv = this.getMoveInputVector();
        mx = mv.mx;
        my = mv.my;
      } else {
        const intent = computePlayerAI(p, this);
        mx = intent.mx;
        my = intent.my;

        if (this.ball.ownerId === p.id) {
          p.aiHoldFrames++;
          if (intent.secondaryTap) {
            if (this.mode === MODES.TEAM) {
              const mate = this.players.find((pl) => pl.teamId === p.teamId && pl.id !== p.id && pl.status === 'ACTIVE');
              if (mate) this.performPass(p, mate);
            } else {
              this.performPumpFakeOrJab(p, mx, my);
            }
          } else if (intent.shootRelease && p.shotCharging) {
            this.releaseShot(p);
          } else if (intent.shootHold && !p.shotCharging) {
            this.startShotOrLayup(p);
          }
        } else if (intent.jumpTap) {
          this.performJumpAction(p);
        } else if (intent.stealTap) {
          this.performStealAction(p);
        }
      }

      // Advance shot timing meter if charging a jump shot
      if (p.shotCharging && this.ball.ownerId === p.id) {
        p.shotChargeFrames++;
        p.shotChargeRatio = clamp(p.shotChargeFrames / PHYSICS.shotChargeFrames, 0, 1);
        // Slow down while gathering for a jumper
        mx *= 0.25;
        my *= 0.25;
        p.facingX = HOOP.x >= p.x ? 1 : -1;
        p.facingY = clamp((HOOP.y - p.y) / 40, -1, 1);

        // Auto-release at full meter so nobody gets stuck charging forever
        if (p.shotChargeFrames >= PHYSICS.shotChargeFrames + 6) {
          this.releaseShot(p);
        }
      }

      // Movement speed (slightly slower while dribbling, boosted during Jab Step!)
      const dribbleDrag = this.ball.ownerId === p.id ? 0.91 : 1.0;
      const moveSpeed = p.bball.speed * dribbleDrag;
      if (p.jabTimer > 0) {
        p.jabTimer--;
        p.vx = p.jabVx;
        p.vy = p.jabVy;
      } else {
        p.vx = mx * moveSpeed;
        p.vy = my * moveSpeed;
      }

      p.x = clamp(p.x + p.vx, COURT.left + 8, COURT.right - 8);
      p.y = clamp(p.y + p.vy, COURT.top + 8, COURT.bottom - 8);

      // Check if the ball handler has dribbled cleanly outside the clear arc!
      if (this.mustClear && this.ball.ownerId === p.id) {
        this.checkBallCleared(p.x, p.y);
      }

      if (Math.hypot(p.vx, p.vy) > 0.15) {
        const mag = Math.hypot(p.vx, p.vy);
        p.facingX = p.vx / mag;
        p.facingY = p.vy / mag;
      } else if (this.ball.ownerId === p.id) {
        p.facingX = -1; // Square up to left-wall hoop!
      }
    }
  }

  updateSidelinePlayers() {
    for (const p of this.players) {
      if (p.cheerTimer > 0) p.cheerTimer--;
      if (p.status === 'SAFE' || p.status === 'ELIMINATED') {
        // Always finish landing gravity so players who scored or were eliminated mid-jump never levitate!
        if (p.z > 0 || p.vz > 0) {
          p.z += p.vz;
          p.vz -= PHYSICS.gravity * 1.15;
          if (p.z <= 0) {
            p.z = 0;
            p.vz = 0;
          }
        }
        if (p.stunTimer > 0) p.stunTimer--;
        if (p.shootAnimTimer > 0) p.shootAnimTimer--;
        if (p.pumpFakeTimer > 0) p.pumpFakeTimer--;
        if (p.stealAnimTimer > 0) p.stealAnimTimer--;
      }
      if (p.status === 'SAFE') {
        const dx = p.sidelineX - p.x;
        const dy = p.sidelineY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2.5) {
          p.vx = (dx / dist) * 2.2;
          p.vy = (dy / dist) * 2.2;
          p.x += p.vx;
          p.y += p.vy;
          p.facingX = dx / dist;
          p.facingY = dy / dist;
        } else {
          p.vx = 0;
          p.vy = 0;
          p.facingX = -1; // Face left toward the hoop watching remaining classmates!
          p.facingY = 0;
        }
      } else if (p.status === 'ELIMINATED') {
        const dx = p.outX - p.x;
        const dy = p.outY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2.5) {
          p.vx = (dx / dist) * 1.9;
          p.vy = (dy / dist) * 1.9;
          p.x += p.vx;
          p.y += p.vy;
        } else {
          p.vx = 0;
          p.vy = 0;
          p.facingX = 0;
          p.facingY = -1; // Watch the court from bottom sideline
        }
      }
    }
  }

  resolvePlayerCollisions() {
    const active = this.players.filter((p) => p.status === 'ACTIVE');
    const minDist = PHYSICS.playerRadius * 1.65;
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < minDist) {
          const push = (minDist - d) * 0.5;
          const nx = dx / d;
          const ny = dy / d;
          a.x = clamp(a.x - nx * push, COURT.left + 8, COURT.right - 8);
          a.y = clamp(a.y - ny * push, COURT.top + 8, COURT.bottom - 8);
          b.x = clamp(b.x + nx * push, COURT.left + 8, COURT.right - 8);
          b.y = clamp(b.y + ny * push, COURT.top + 8, COURT.bottom - 8);
        }
      }
    }
  }

  updateBallPhysics() {
    const b = this.ball;
    if (b.pickupLock > 0) b.pickupLock--;

    // If held by an active player -> attach with lively dribble bounce!
    if (b.ownerId) {
      const owner = this.getPlayerById(b.ownerId);
      if (!owner || owner.status !== 'ACTIVE') {
        b.ownerId = null;
      } else {
        const handSide = owner.facingX < -0.1 ? -6 : 6;
        b.x = owner.x + handSide;
        b.y = owner.y + 3;
        if (owner.shotCharging || owner.pumpFakeTimer > 0) {
          b.z = 22 + owner.z;
        } else {
          const prevSin = Math.sin(b.dribblePhase);
          b.dribblePhase += PHYSICS.dribbleSpeed;
          const curSin = Math.sin(b.dribblePhase);
          b.z = Math.abs(curSin) * 11;
          if (prevSin > 0 && curSin <= 0 && this.state === 'PLAYING') {
            this.sound.playDribble(0.45);
          }
        }
        return;
      }
    }

    // Free-flight 2.5D physics (shot, pass, rebound, or loose bounce!)
    if (b.inShot || b.inPass) {
      b.trail.push({ x: b.x, y: b.y, z: b.z });
      if (b.trail.length > 7) b.trail.shift();
    } else if (b.trail.length > 0) {
      b.trail.shift();
    }

    // Classic 16-bit arcade pass guidance: smoothly track the intended moving teammate so passes connect cleanly!
    if (b.inPass && b.passTargetId) {
      b.passElapsed = (b.passElapsed || 0) + 1;
      const target = this.getPlayerById(b.passTargetId);
      if (target && target.status === 'ACTIVE' && b.passElapsed <= 38) {
        const tdx = target.x - b.x;
        const tdy = target.y - b.y;
        const tdist = Math.hypot(tdx, tdy);
        if (tdist > 2) {
          const desiredVx = (tdx / tdist) * PHYSICS.passSpeed;
          const desiredVy = (tdy / tdist) * PHYSICS.passSpeed;
          b.vx = b.vx * 0.65 + desiredVx * 0.35;
          b.vy = b.vy * 0.65 + desiredVy * 0.35;
        }
      } else if (b.passElapsed > 38) {
        b.inPass = false;
        b.passTargetId = null;
      }
    }

    const prevZ = b.z;
    b.x += b.vx;
    b.y += b.vy;
    b.z += b.vz;
    b.vz -= PHYSICS.gravity;

    if (b.inShot) {
      b.shotElapsed++;

      // Check rim / backboard arrival!
      const distToRim = Math.hypot(b.x - HOOP.x, b.y - HOOP.y);
      const crossingRimPlane = prevZ >= HOOP.z - 2 && b.z <= HOOP.z + 4 && b.vz < 0;

      if (b.shotWillScore && !b.scoredThisFlight && (crossingRimPlane && distToRim < HOOP.rimRadius + 7 || b.shotElapsed >= b.shotArcFrames + 2)) {
        // SWISH / BANK BUCKET! Ball drops cleanly through the hoop & stays LIVE!
        b.scoredThisFlight = true;
        b.inShot = false;
        b.x = HOOP.x + 2;
        b.y = HOOP.y;
        b.z = HOOP.z - 3;
        b.vx = 0.85 + this.rng() * 0.65; // Drops cleanly out of the net into the low paint!
        b.vy = (this.rng() - 0.5) * 1.1;
        b.vz = -1.8;
        b.pickupLock = 16;
        this.onBasketMade(b.lastTouchId);
      } else if (!b.shotWillScore && ((crossingRimPlane && distToRim < HOOP.rimRadius + 10) || b.shotElapsed >= b.shotArcFrames)) {
        // REALISTIC RIM CLANG / BACKBOARD REBOUND (mostly drops in the paint/key, occasional long FT-line carom!)
        b.inShot = false;
        b.isReboundLive = true;
        this.rimShakeTimer = 10;
        const hitBoard = b.x < HOOP.x - 1;
        if (hitBoard) {
          this.sound.playBackboard();
        } else {
          this.sound.playRimClang(0.95);
        }
        const longCarom = this.rng() < 0.20;
        if (longCarom) {
          b.vx = 1.45 + this.rng() * 0.85;
          b.vy = (this.rng() - 0.5) * 2.3;
          b.vz = 1.8 + this.rng() * 1.0;
        } else {
          b.vx = 0.45 + this.rng() * 1.15;
          b.vy = (this.rng() - 0.5) * 1.9;
          b.vz = 1.2 + this.rng() * 1.1;
        }
        b.pickupLock = 8;
        this.addBurst(HOOP.x, HOOP.y - HOOP.z, '#ff8a4c', 5);
      }
    }

    // Backboard collision (left wall mounted board)
    if (b.x < HOOP.boardX + 4 && b.vx < 0 && Math.abs(b.y - HOOP.boardY) < HOOP.boardHalfW && b.z >= HOOP.boardZBottom && b.z <= HOOP.boardZTop) {
      b.x = HOOP.boardX + 4;
      b.vx = Math.abs(b.vx) * 0.55;
      this.sound.playBackboard();
    }

    // Ground bounce on 66 Bond blacktop
    if (b.z <= 0) {
      b.z = 0;
      if (Math.abs(b.vz) > 0.9) {
        b.vz = -b.vz * PHYSICS.bounceRestitution;
        b.vx *= b.inPass ? 0.92 : 0.80;
        b.vy *= b.inPass ? 0.92 : 0.80;
        if (b.inPass && b.passElapsed > 24) {
          b.inPass = false;
        }
        b.inShot = false;
        if (this.state === 'PLAYING') {
          this.sound.playDribble(clamp(Math.abs(b.vz) / 4.2, 0.25, 0.95));
        }
      } else {
        b.vz = 0;
        b.vx *= PHYSICS.courtFriction;
        b.vy *= PHYSICS.courtFriction;
        b.inPass = false;
        b.inShot = false;
      }
    }

    // Court wall & boundary bounces (left brick wall, top black-brick wall, open right/bottom perimeter)
    if (b.x < COURT.left + 4) {
      b.x = COURT.left + 4;
      b.vx = Math.abs(b.vx) * 0.72;
      this.sound.playDribble(0.5);
    } else if (b.x > COURT.right - 4) {
      b.x = COURT.right - 4;
      b.vx = -Math.abs(b.vx) * 0.68;
    }
    if (b.y < COURT.top + 4) {
      b.y = COURT.top + 4;
      b.vy = Math.abs(b.vy) * 0.72;
      this.sound.playDribble(0.5);
    } else if (b.y > COURT.bottom - 4) {
      b.y = COURT.bottom - 4;
      b.vy = -Math.abs(b.vy) * 0.68;
    }

    // Pickup & live mid-air rebound check by active players (only during PLAYING!)
    if (this.state === 'PLAYING' && b.pickupLock <= 0 && !b.inShot) {
      let bestPicker = null;
      let bestScore = Infinity;
      for (const p of this.players) {
        if (p.status !== 'ACTIVE' || p.stunTimer > 0) continue;
        // Never let the passer re-grab their own pass mid-flight
        if (b.inPass && p.id === b.lastTouchId) continue;

        const isPassTarget = Boolean(b.inPass && p.id === b.passTargetId);
        const isPassOpponent = Boolean(b.inPass && p.teamId !== b.lastTeamId);
        const isHuman = p.isUserControlled && !this.isDemo;
        const jumpingForBoard = p.z > 2 || (p.reboundActiveTimer || 0) > 0;
        const maxCatchZ = isPassTarget ? 32 : jumpingForBoard ? 38 + p.z * 0.7 : isHuman ? 26 : 21;
        if (b.z > maxCatchZ) continue;

        const d = Math.hypot(b.x - p.x, b.y - p.y);
        let reach;
        if (isPassTarget) {
          // Generous hands for the intended pass receiver!
          reach = PHYSICS.pickupReach + 9 + (isHuman ? 4 : 0);
        } else if (isPassOpponent) {
          // Opponents must be squarely in the passing lane (and pass well clear of passer) to pick it off!
          if ((b.passElapsed || 0) < 6) continue;
          reach = 6.5 + (p.bball.defense > 0.90 ? 1.0 : 0);
        } else {
          reach =
            (jumpingForBoard ? PHYSICS.reboundReach : PHYSICS.pickupReach) +
            (p.tall ? 2 : 0) +
            (isHuman ? 5 : 0);
        }

        if (d < reach) {
          // Intended pass receiver & higher rebounding / user priority win tight scrambles!
          const score =
            d -
            p.bball.rebounding * 5 -
            (jumpingForBoard ? 6 : 0) -
            (isHuman ? 5 : 0) -
            (isPassTarget ? 18 : 0);
          if (score < bestScore) {
            bestScore = score;
            bestPicker = p;
          }
        }
      }
      if (bestPicker) {
        const wasAirRebound = b.z > 10 && (bestPicker.z > 2 || (bestPicker.reboundActiveTimer || 0) > 0);
        this.giveBallToPlayer(bestPicker);
        if (wasAirRebound) {
          this.sound.playDribble(0.95);
          this.addBurst(bestPicker.x, bestPicker.y - bestPicker.z - 14, '#6ee2ff', 5);
        }
      }
    }
  }
}
