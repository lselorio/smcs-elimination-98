// 66 Bond Street Top-Left Basketball Hoop Arena Renderer (320x240 16-bit Pixel Art)
// Zoomed-in half-court view: hoop mounted on left wall facing right,
// St. Mike's black-brick wall with grilled windows above, wide open blacktop,
// right-side SAFE sideline & bottom ELIMINATED / Manager sideline.

import { SCREEN_W, SCREEN_H, COURT, HOOP, PALETTE } from './constants.js';
import { drawPixelText } from './sprites.js';

let cachedArenaCanvas = null;

function buildArenaBackground() {
  if (typeof document === 'undefined') return null;
  const off = document.createElement('canvas');
  off.width = SCREEN_W;
  off.height = SCREEN_H;
  const ctx = off.getContext('2d');
  drawStaticArena(ctx);
  return off;
}

export function drawStaticArena(ctx) {
  // === 1. ASPHALT BASE & SIDELINE ZONES ===
  ctx.fillStyle = PALETTE.asphalt;
  ctx.fillRect(0, COURT.wallBottomY, SCREEN_W, SCREEN_H - COURT.wallBottomY);

  // Subtle asphalt grain & weathered patches (deterministic pseudo-random so crisp every frame!)
  for (let y = COURT.wallBottomY + 2; y < SCREEN_H; y += 3) {
    for (let x = COURT.leftWallX + 2; x < SCREEN_W; x += 5) {
      const h = ((x * 73 + y * 151) ^ (x * 19)) & 31;
      if (h < 4) {
        ctx.fillStyle = PALETTE.asphaltDark;
        ctx.fillRect(x, y, 2, 1);
      } else if (h === 15) {
        ctx.fillStyle = PALETTE.asphaltLight;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  // Right sideline SAFE zone (subtle darker slate/greenish concrete strip)
  ctx.fillStyle = PALETTE.sidelineSafe;
  ctx.fillRect(COURT.right + 2, COURT.wallBottomY, SCREEN_W - (COURT.right + 2), COURT.bottom - COURT.wallBottomY + 4);

  // Bottom sideline ELIMINATED / BENCH strip
  ctx.fillStyle = PALETTE.sideline;
  ctx.fillRect(0, COURT.bottom + 4, SCREEN_W, SCREEN_H - (COURT.bottom + 4));

  // Subtle concrete curb dividing court from bottom spectator strip
  ctx.fillStyle = '#5e6575';
  ctx.fillRect(COURT.leftWallX, COURT.bottom + 2, SCREEN_W - COURT.leftWallX, 2);
  ctx.fillStyle = '#252934';
  ctx.fillRect(COURT.leftWallX, COURT.bottom + 4, SCREEN_W - COURT.leftWallX, 1);

  // === 2. TOP BLACK-BRICK SCHOOL WALL WITH GRILLED WINDOWS (66 BOND!) ===
  const wallTop = COURT.wallTopY;
  const wallBottom = COURT.wallBottomY;
  ctx.fillStyle = PALETTE.brickDark;
  ctx.fillRect(0, wallTop, SCREEN_W, wallBottom - wallTop);

  // Running-bond black/charcoal brick pattern
  for (let row = 0; row < 8; row++) {
    const by = wallTop + row * 4;
    if (by >= wallBottom - 2) break;
    const offset = (row % 2) * 6;
    ctx.fillStyle = PALETTE.mortar;
    ctx.fillRect(0, by + 3, SCREEN_W, 1);
    for (let bx = -offset; bx < SCREEN_W; bx += 12) {
      const tone = ((bx * 13 + row * 29) & 3);
      ctx.fillStyle = tone === 0 ? PALETTE.brickLight : tone === 1 ? PALETTE.brickMid : PALETTE.brickDark;
      ctx.fillRect(bx, by, 11, 3);
      ctx.fillStyle = PALETTE.mortar;
      ctx.fillRect(bx + 11, by, 1, 3);
    }
  }

  // Stone coping trim along top & concrete foundation plinth at wall base
  ctx.fillStyle = PALETTE.stoneTrim;
  ctx.fillRect(0, wallTop, SCREEN_W, 2);
  ctx.fillStyle = '#3f4554';
  ctx.fillRect(0, wallBottom - 4, SCREEN_W, 4);
  ctx.fillStyle = '#687082';
  ctx.fillRect(0, wallBottom - 4, SCREEN_W, 1);

  // Grilled schoolyard windows across the black-brick wall!
  const windowXs = [52, 108, 164, 220, 274];
  for (const wx of windowXs) {
    // Stone lintel & sill
    ctx.fillStyle = PALETTE.stoneLight;
    ctx.fillRect(wx - 2, wallTop + 4, 34, 2);
    ctx.fillRect(wx - 2, wallTop + 23, 34, 2);
    ctx.fillStyle = '#11131a';
    ctx.fillRect(wx - 1, wallTop + 6, 32, 17);
    // Dark recessed glass + faint classroom reflection
    ctx.fillStyle = PALETTE.windowGlass;
    ctx.fillRect(wx, wallTop + 7, 30, 15);
    ctx.fillStyle = PALETTE.windowGlow;
    ctx.fillRect(wx + 2, wallTop + 8, 9, 4);
    ctx.fillRect(wx + 17, wallTop + 8, 9, 4);
    // Protective steel window grille (classic 66 Bond basketball protection!)
    ctx.fillStyle = PALETTE.grilleBar;
    for (let gx = wx + 3; gx < wx + 30; gx += 4) {
      ctx.fillRect(gx, wallTop + 6, 1, 17);
    }
    ctx.fillRect(wx, wallTop + 11, 30, 1);
    ctx.fillRect(wx, wallTop + 17, 30, 1);
  }

  // === 3. LEFT WALL (BLACK-BRICK / CONCRETE HOOP SUPPORT WALL) ===
  ctx.fillStyle = PALETTE.brickDark;
  ctx.fillRect(0, wallTop, COURT.leftWallX, SCREEN_H - wallTop);
  for (let row = 0; row < 55; row++) {
    const by = wallTop + row * 4;
    if (by >= SCREEN_H) break;
    const offset = (row % 2) * 5;
    ctx.fillStyle = PALETTE.mortar;
    ctx.fillRect(0, by + 3, COURT.leftWallX, 1);
    for (let bx = -offset; bx < COURT.leftWallX; bx += 10) {
      const tone = ((bx * 17 + row * 11) & 3);
      ctx.fillStyle = tone === 0 ? PALETTE.brickLight : tone === 1 ? PALETTE.brickMid : PALETTE.brickDark;
      ctx.fillRect(Math.max(0, bx), by, 9, 3);
    }
  }
  // Vertical stone corner pilaster & wall shadow cast onto the blacktop
  ctx.fillStyle = PALETTE.stoneTrim;
  ctx.fillRect(COURT.leftWallX - 3, wallTop, 3, SCREEN_H - wallTop);
  ctx.fillStyle = '#7e8699';
  ctx.fillRect(COURT.leftWallX - 3, wallTop, 1, SCREEN_H - wallTop);
  // Subtle wall ground shadow on top & left of court
  ctx.fillStyle = 'rgba(10, 12, 20, 0.28)';
  ctx.fillRect(COURT.leftWallX, wallBottom, SCREEN_W - COURT.leftWallX, 4);
  ctx.fillRect(COURT.leftWallX, wallBottom, 4, SCREEN_H - wallBottom);

  // === 4. PAINTED SCHOOLYARD HALF-COURT LINES ===
  // Subtle maroon-tinted paint inside the key
  ctx.fillStyle = PALETTE.paintKey;
  ctx.fillRect(COURT.keyLeft, COURT.keyTop, COURT.keyRight - COURT.keyLeft, COURT.keyBottom - COURT.keyTop);

  // Court boundary chalk lines
  ctx.fillStyle = PALETTE.chalk;
  // Top baseline / wall line
  ctx.fillRect(COURT.left, COURT.top, COURT.right - COURT.left, 1);
  // Left baseline
  ctx.fillRect(COURT.left, COURT.top, 1, COURT.bottom - COURT.top);
  // Right boundary (between live court and SAFE sideline!)
  ctx.fillRect(COURT.right, COURT.top, 2, COURT.bottom - COURT.top + 1);
  // Bottom boundary (between live court and ELIMINATED / Manager sideline!)
  ctx.fillRect(COURT.left, COURT.bottom, COURT.right - COURT.left + 2, 2);

  // Painted Key rectangle
  ctx.fillStyle = PALETTE.chalk;
  ctx.fillRect(COURT.keyLeft, COURT.keyTop, COURT.keyRight - COURT.keyLeft, 2);
  ctx.fillRect(COURT.keyLeft, COURT.keyBottom - 1, COURT.keyRight - COURT.keyLeft, 2);
  ctx.fillRect(COURT.keyRight - 1, COURT.keyTop, 2, COURT.keyBottom - COURT.keyTop + 1);

  // Lane hash marks along key
  for (const hx of [58, 72, 86, 100]) {
    ctx.fillRect(hx, COURT.keyTop - 3, 2, 3);
    ctx.fillRect(hx, COURT.keyBottom + 1, 2, 3);
  }

  // Free-throw circle (solid right half, dashed left half)
  ctx.save();
  ctx.strokeStyle = PALETTE.chalk;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(COURT.ftX, COURT.ftY, COURT.ftRadius, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = PALETTE.chalkFade;
  ctx.beginPath();
  ctx.arc(COURT.ftX, COURT.ftY, COURT.ftRadius, Math.PI / 2, (Math.PI * 3) / 2);
  ctx.stroke();

  // Faded schoolyard 3-point arc (clipped cleanly inside court)
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.rect(COURT.left + 1, COURT.top + 1, COURT.right - COURT.left - 2, COURT.bottom - COURT.top - 2);
  ctx.clip();
  ctx.strokeStyle = PALETTE.chalkFade;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(HOOP.x, HOOP.y, COURT.threeRadius, -Math.PI * 0.45, Math.PI * 0.45);
  ctx.stroke();
  ctx.restore();

  // Subtle weathered blacktop cracks for 66 Bond authenticity
  ctx.fillStyle = 'rgba(20, 23, 32, 0.45)';
  ctx.fillRect(142, 74, 14, 1);
  ctx.fillRect(156, 75, 8, 1);
  ctx.fillRect(164, 76, 6, 1);
  ctx.fillRect(198, 168, 12, 1);
  ctx.fillRect(210, 167, 9, 1);
  ctx.fillRect(219, 166, 6, 1);
  ctx.fillRect(88, 182, 10, 1);
  ctx.fillRect(98, 183, 7, 1);

  // Subtle faded SAFE stencil on the right sideline so safe zone reads at a glance
  drawPixelText(ctx, 'SAFE', 294, 58, 'rgba(94, 242, 140, 0.50)', 1, 'center', null);
}

export function drawArena(ctx) {
  if (!cachedArenaCanvas) {
    cachedArenaCanvas = buildArenaBackground();
  }
  if (cachedArenaCanvas) {
    ctx.drawImage(cachedArenaCanvas, 0, 0);
  } else {
    drawStaticArena(ctx);
  }
}
