import { COLORS } from '../engine/constants.js';
import { SPRITE_ATLAS_MAP } from './spriteAtlasMap.js';

/**
 * High-Fidelity WeChat Mini-Game Canvas 2D Sprite Renderer.
 * - Uses the exact pre-baked retina PNG sprite atlas (`assets/sprites-atlas.png`) rasterized
 *   directly from `src/ui/flowerSvg.js` so all 6 themes (42 items + 42 containers + mysteries
 *   + pale-white empty pots) are 100% IDENTICAL to the H5 Web version!
 * - Matches H5's slender 4.5px braided cords, 11px pearl-ivory circular hook pins, and 10px knots.
 */

let _atlasImg = null;
let _atlasReady = false;

export function setSpriteAtlas(img) {
  _atlasImg = img;
  _atlasReady = Boolean(img && img.width > 0);
}

export function isSpriteAtlasReady() {
  return _atlasReady;
}

function drawAtlasSprite(ctx, key, dx, dy, dw, dh) {
  if (!_atlasReady || !_atlasImg) return false;
  const rect = SPRITE_ATLAS_MAP[key];
  if (!rect) return false;
  ctx.drawImage(_atlasImg, rect[0], rect[1], rect[2], rect[3], dx, dy, dw, dh);
  return true;
}

export function drawRoundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function drawWoodenShelf(ctx, x, y, w, h) {
  ctx.save();
  ctx.shadowColor = 'rgba(72, 44, 18, 0.24)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 4;

  const grad = ctx.createLinearGradient(0, y, 0, y + h);
  grad.addColorStop(0, '#E3B07A');
  grad.addColorStop(0.38, '#CA905C');
  grad.addColorStop(1, '#9E663A');
  drawRoundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  drawRoundRect(ctx, x, y, w, h, 8);
  ctx.clip();
  ctx.strokeStyle = 'rgba(92, 47, 16, 0.14)';
  ctx.lineWidth = 1.6;
  for (let gx = x + 22; gx < x + w; gx += 34) {
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.lineTo(gx - 5, y + h);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 246, 228, 0.45)';
  ctx.fillRect(x, y, w, 2.5);
  ctx.fillStyle = 'rgba(70, 36, 12, 0.36)';
  ctx.fillRect(x, y + h - 4, w, 4);
  ctx.restore();

  drawRoundRect(ctx, x, y, w, h, 8);
  ctx.strokeStyle = '#824E25';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Subtle Christmas Holly Leaves & Berries on shelf ends + warm fairy-light dots
  drawHollySprig(ctx, x + 12, y + h / 2, 0.9);
  drawHollySprig(ctx, x + w - 12, y + h / 2, 0.9);
  const lightCols = ['#FFE169', '#FF4B5C', '#34D399', '#FFE169', '#60A5FA'];
  for (let lx = x + 36, li = 0; lx <= x + w - 36; lx += 38, li++) {
    ctx.beginPath();
    ctx.arc(lx, y + 2.5, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = lightCols[li % lightCols.length];
    ctx.fill();
  }
}

export function drawHollySprig(ctx, x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Two dark-emerald holly leaves
  for (const angle of [-0.55, 0.55]) {
    ctx.save();
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.ellipse(0, -4.5, 4.2, 6.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#16804A';
    ctx.fill();
    ctx.strokeStyle = '#0D5C34';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }

  // Three festive crimson berries
  for (const [bx, by] of [[-2.2, 1.5], [2.2, 1.5], [0, -1.2]]) {
    ctx.beginPath();
    ctx.arc(bx, by, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = '#E11D48';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx - 0.6, by - 0.6, 0.7, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE4E6';
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Matches H5's exact slender 4.5px braided cord + 11px pearl-ivory circular hook + 10px knot!
 */
export function drawBraidedRope(ctx, {
  cx,
  topY,
  slotCount,
  itemSize,
  itemGap,
  potColor,
  isExtra = false,
  retractScale = 1,
  highlight = null
}) {
  const c = potColor ? COLORS[potColor] || COLORS.red : null;
  const light = c ? c.potRim : '#FFFFFF';
  const main = c ? c.potBody : isExtra ? '#F3F0E8' : '#ECE8DF';
  const dark = c ? c.dark : '#B8B1A4';

  const padTop = 8;
  const slotsH = slotCount * itemSize + (slotCount - 1) * itemGap;
  const cordH = (padTop + slotsH + 8) * retractScale;
  const cordW = 4.5; // Exact H5 slender cord width!

  ctx.save();
  // Soft mint / golden glow halo when valid target or hint
  if (highlight) {
    ctx.save();
    ctx.strokeStyle =
      highlight === 'collect' || highlight === 'hintSrc'
        ? 'rgba(255, 183, 3, 0.58)'
        : 'rgba(47, 163, 94, 0.48)';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, topY + 4);
    ctx.lineTo(cx, topY + 4 + cordH);
    ctx.stroke();
    ctx.restore();
  }

  if (cordH > 4) {
    // Slender braided cord
    const cordGrad = ctx.createLinearGradient(cx - cordW / 2, 0, cx + cordW / 2, 0);
    cordGrad.addColorStop(0, dark);
    cordGrad.addColorStop(0.5, main);
    cordGrad.addColorStop(0.76, light);
    cordGrad.addColorStop(1, dark);

    ctx.save();
    ctx.shadowColor = 'rgba(72, 50, 26, 0.18)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 1;
    ctx.shadowOffsetY = 2;
    drawRoundRect(ctx, cx - cordW / 2, topY + 3, cordW, cordH, 99);
    ctx.fillStyle = cordGrad;
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundRect(ctx, cx - cordW / 2, topY + 3, cordW, cordH, 99);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.44)';
    ctx.lineWidth = 2;
    for (let sy = topY; sy < topY + cordH + 10; sy += 7) {
      ctx.beginPath();
      ctx.moveTo(cx - cordW, sy);
      ctx.lineTo(cx + cordW, sy + 5);
      ctx.stroke();
    }
    ctx.restore();

    // Subtle, tiny empty-slot guide dots so the braided rope texture stays crisp & clear
    if (retractScale > 0.85) {
      for (let i = 0; i < slotCount; i++) {
        const cy = topY + 8 + padTop + i * (itemSize + itemGap) + itemSize / 2;
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 253, 248, 0.34)';
        ctx.fill();
        ctx.setLineDash([2, 2]);
        ctx.strokeStyle = 'rgba(176, 152, 124, 0.28)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      }
    }

    // Slender 10px bottom knot bead
    const knotY = topY + 4 + cordH;
    const knotGrad = ctx.createRadialGradient(cx - 2, knotY - 2, 0.8, cx, knotY, 5.2);
    knotGrad.addColorStop(0, light);
    knotGrad.addColorStop(0.55, main);
    knotGrad.addColorStop(1, dark);
    ctx.beginPath();
    ctx.arc(cx, knotY, 5, 0, Math.PI * 2);
    ctx.fillStyle = knotGrad;
    ctx.fill();
  }

  // Exact H5 11px pearl-ivory circular hook pin right under the shelf!
  const hookGrad = ctx.createRadialGradient(cx - 1.5, topY - 1.5, 1, cx, topY, 6);
  hookGrad.addColorStop(0, '#FFFDF8');
  hookGrad.addColorStop(0.55, '#EFE5D3');
  hookGrad.addColorStop(1, '#C9B290');
  ctx.beginPath();
  ctx.arc(cx, topY, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = hookGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(154, 108, 60, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.restore();
}

export function drawContainer(ctx, cx, bottomY, size, colorKey, { theme = 'garden', matchCount = 0, isExtra = false } = {}) {
  ctx.save();
  const key = !colorKey
    ? `empty:${theme}:${isExtra ? 1 : 0}`
    : `pot:${theme}:${colorKey}:${matchCount >= 3 ? 1 : 0}`;

  // Atlas sprite cells are 128x128 with pot bottom aligned near cell bottom!
  const drawSize = size * 1.12;
  if (drawAtlasSprite(ctx, key, cx - drawSize / 2, bottomY - drawSize + 2, drawSize, drawSize)) {
    ctx.restore();
    return;
  }

  // Fallback while atlas loads (or in headless tests without image)
  const c = colorKey ? COLORS[colorKey] || COLORS.red : null;
  const w = size * 0.64;
  const h = size * 0.56;
  drawRoundRect(ctx, cx - w / 2, bottomY - h, w, h, 8);
  ctx.fillStyle = c ? c.potBody : '#F7F5F0';
  ctx.fill();
  ctx.strokeStyle = c ? c.dark : '#C5BFB3';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

export function drawItem(ctx, cx, cy, size, colorKey, { mystery = false, theme = 'garden', alpha = 1, scale = 1, rotation = 0 } = {}) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy);
  if (rotation) ctx.rotate(rotation);
  if (scale !== 1) ctx.scale(scale, scale);

  const key = mystery ? `mystery:${theme}` : `item:${theme}:${colorKey}`;
  const drawSize = size * 1.12;
  if (drawAtlasSprite(ctx, key, -drawSize / 2, -drawSize / 2, drawSize, drawSize)) {
    ctx.restore();
    return;
  }

  // Minimal fallback while atlas loads
  const c = COLORS[colorKey] || COLORS.red;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = mystery ? '#9CA4B2' : c.primary;
  ctx.fill();
  ctx.strokeStyle = mystery ? '#636B7A' : c.dark;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (mystery) {
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `900 ${Math.round(size * 0.42)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 1);
  }
  ctx.restore();
}

export function drawWoodenBox(ctx, cx, topY, w, h, needColor, { theme = 'garden', beacon = false } = {}) {
  const c = COLORS[needColor] || COLORS.red;
  const x = cx - w / 2;

  ctx.save();
  if (beacon) {
    ctx.shadowColor = 'rgba(255, 196, 36, 0.95)';
    ctx.shadowBlur = 16;
  } else {
    ctx.shadowColor = 'rgba(56, 30, 10, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
  }

  const woodGrad = ctx.createLinearGradient(x, 0, x + w, 0);
  woodGrad.addColorStop(0, '#B9834C');
  woodGrad.addColorStop(0.28, '#DFAC72');
  woodGrad.addColorStop(0.72, '#D09960');
  woodGrad.addColorStop(1, '#A66F3B');
  drawRoundRect(ctx, x, topY, w, h, 12);
  ctx.fillStyle = woodGrad;
  ctx.fill();
  ctx.strokeStyle = beacon ? '#FFD43B' : '#7E4D22';
  ctx.lineWidth = beacon ? 3.2 : 2.2;
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  // Double-door center seam + soft horizontal wood joints
  ctx.strokeStyle = 'rgba(92, 50, 18, 0.32)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx, topY + 4);
  ctx.lineTo(cx, topY + h - 4);
  for (let py = topY + 34; py < topY + h - 10; py += 36) {
    ctx.moveTo(x + 3, py);
    ctx.lineTo(x + w - 3, py);
  }
  ctx.stroke();

  // Target container circular white badge (using exact atlas pot sprite!)
  const midY = topY + h / 2;
  ctx.beginPath();
  ctx.arc(cx, midY - 10, 21, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.strokeStyle = c.primary;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  drawContainer(ctx, cx, midY + 7, 30, needColor, { theme, matchCount: 4 });

  // Clean dark lock caption pill
  drawRoundRect(ctx, cx - w * 0.44, midY + 16, w * 0.88, 28, 7);
  ctx.fillStyle = 'rgba(54, 30, 12, 0.84)';
  ctx.fill();
  ctx.fillStyle = '#FFF8E7';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`集齐${c.name}`, cx, midY + 25);
  ctx.fillText('解锁木柜', cx, midY + 36);

  ctx.restore();
}

export function drawPointerHand(ctx, tipX, tipY, scale = 1, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(tipX, tipY);
  ctx.scale(scale * 0.82, scale * 0.82);
  ctx.translate(-22, -6);

  ctx.shadowColor = 'rgba(59, 36, 14, 0.38)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 3;

  ctx.beginPath();
  ctx.moveTo(21, 7);
  ctx.bezierCurveTo(21, 4, 26, 4, 26, 7);
  ctx.lineTo(26, 25);
  ctx.quadraticCurveTo(30, 24, 32, 27);
  ctx.quadraticCurveTo(36, 26, 38, 29);
  ctx.quadraticCurveTo(42, 28, 43, 32);
  ctx.lineTo(43.5, 41);
  ctx.bezierCurveTo(43.5, 49, 37.5, 55, 29, 55);
  ctx.bezierCurveTo(22.5, 55, 17.5, 51, 14.5, 45);
  ctx.lineTo(10, 36.5);
  ctx.bezierCurveTo(8.5, 34, 10.5, 31, 13.5, 31);
  ctx.bezierCurveTo(15.5, 31, 17, 32.5, 18, 34);
  ctx.lineTo(21, 38.5);
  ctx.closePath();
  ctx.fillStyle = '#FFFDF7';
  ctx.fill();
  ctx.strokeStyle = '#5A391E';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();

  ctx.shadowColor = 'transparent';
  drawRoundRect(ctx, 20, 51, 18, 6, 3);
  ctx.fillStyle = '#FFB703';
  ctx.fill();
  ctx.strokeStyle = '#5A391E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.restore();
}
