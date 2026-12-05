/**
 * Shared 3x3 Brick Jigsaw Puzzle Art Renderer (WeChat Canvas 2D & H5 Canvas)
 * - Uncollected cells are 100% opaque matte-gray 3D building bricks (players CANNOT see what's underneath).
 * - Collected cells reveal crisp, vivid themed vector illustrations with tactile brick-tile seams.
 * - Newly earned pieces play a glowing fly-in & snap-in animation on completion of every level!
 */

function rrect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawStar(ctx, cx, cy, outerR, innerR, color) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the full 300x300 themed artwork in normalized coordinates (0..300, 0..300).
 */
function drawPuzzleArtworkNormalized(ctx, puzzleId) {
  if (puzzleId === 'candy_house') {
    // Picture 2: 梦幻糖果小屋 (Pastel sky, rainbow, frosted gingerbread candy cottage & lollipops)
    const sky = ctx.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#FFB7E0');
    sky.addColorStop(0.5, '#FFE4F4');
    sky.addColorStop(1, '#FFF3D1');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 300, 300);

    // Rainbow arch
    const rColors = ['#FF5978', '#FFA348', '#FFE159', '#6EE7B7', '#60A5FA', '#C084FC'];
    rColors.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(150, 210, 148 - i * 9, Math.PI, 0);
      ctx.strokeStyle = col;
      ctx.lineWidth = 9;
      ctx.stroke();
    });

    // Fluffy cotton candy clouds
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const [cx, cy, r] of [
      [48, 56, 22], [70, 52, 26], [92, 58, 20],
      [216, 48, 20], [238, 44, 25], [260, 52, 18]
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mint rolling hills
    ctx.fillStyle = '#7CE8C4';
    ctx.beginPath();
    ctx.ellipse(70, 290, 145, 76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5AD4AD';
    ctx.beginPath();
    ctx.ellipse(245, 296, 155, 82, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lollipop trees left & right
    for (const [lx, ly, col, col2] of [
      [46, 194, '#FF4B7D', '#FFF0F5'],
      [256, 188, '#38BDF8', '#E0F7FF']
    ]) {
      ctx.fillStyle = '#FFFDF8';
      ctx.fillRect(lx - 4, ly, 8, 66);
      ctx.beginPath();
      ctx.arc(lx, ly, 26, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lx, ly, 16, 0, Math.PI * 1.4);
      ctx.strokeStyle = col2;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Gingerbread Candy Cottage Body
    rrect(ctx, 84, 148, 132, 114, 16);
    ctx.fillStyle = '#FFCF96';
    ctx.fill();
    ctx.strokeStyle = '#E09A50';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Frosted Pink Roof
    ctx.beginPath();
    ctx.moveTo(64, 160);
    ctx.lineTo(150, 78);
    ctx.lineTo(236, 160);
    ctx.closePath();
    ctx.fillStyle = '#FF5D9E';
    ctx.fill();
    ctx.strokeStyle = '#FFF5FA';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Dripping cream icing
    ctx.fillStyle = '#FFFFFF';
    for (let ix = 76; ix <= 224; ix += 24) {
      ctx.beginPath();
      ctx.arc(ix, 158, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chocolate Candy Door & Round Donut Windows
    rrect(ctx, 128, 198, 44, 64, 22);
    ctx.fillStyle = '#8B4513';
    ctx.fill();
    ctx.strokeStyle = '#FFF2CC';
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(160, 232, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#FFD747';
    ctx.fill();

    for (const wx of [106, 194]) {
      ctx.beginPath();
      ctx.arc(wx, 194, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#FF85B3';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(wx, 194, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#FFF5B8';
      ctx.fill();
    }

    // Roof Heart Gem
    drawStar(ctx, 150, 122, 18, 8, '#FFE159');
    return;
  }

  if (puzzleId === 'jade_island') {
    // Picture 3: 翡翠星梦浮岛 (Sunset sky, floating emerald island, crystal waterfall & treasure)
    const sky = ctx.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#312E81');
    sky.addColorStop(0.45, '#7C3AED');
    sky.addColorStop(0.8, '#F472B6');
    sky.addColorStop(1, '#FDE68A');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 300, 300);

    // Big Golden Crescent Moon & Stars
    ctx.beginPath();
    ctx.arc(236, 58, 30, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF08A';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(248, 50, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#4C1D95';
    ctx.fill();
    drawStar(ctx, 52, 46, 12, 5, '#FFFFFF');
    drawStar(ctx, 118, 34, 9, 4, '#FEF08A');
    drawStar(ctx, 178, 62, 10, 4, '#E0F2FE');

    // Floating Rock Underside
    ctx.beginPath();
    ctx.moveTo(46, 176);
    ctx.lineTo(254, 176);
    ctx.lineTo(212, 248);
    ctx.lineTo(150, 286);
    ctx.lineTo(86, 244);
    ctx.closePath();
    const rock = ctx.createLinearGradient(0, 176, 0, 286);
    rock.addColorStop(0, '#92400E');
    rock.addColorStop(1, '#451A03');
    ctx.fillStyle = rock;
    ctx.fill();

    // Emerald Grass Cap
    ctx.beginPath();
    ctx.ellipse(150, 174, 114, 34, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#10B981';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(150, 166, 98, 22, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#34D399';
    ctx.fill();

    // Sparkling Cyan Waterfall
    ctx.fillStyle = '#67E8F9';
    ctx.fillRect(136, 178, 28, 122);
    ctx.fillStyle = '#ECFEFF';
    ctx.fillRect(142, 182, 8, 118);

    // Giant Glowing Emerald Crystal Spire & Gold Chest
    ctx.beginPath();
    ctx.moveTo(116, 168);
    ctx.lineTo(150, 74);
    ctx.lineTo(184, 168);
    ctx.closePath();
    ctx.fillStyle = '#059669';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(150, 74);
    ctx.lineTo(132, 168);
    ctx.lineTo(158, 168);
    ctx.closePath();
    ctx.fillStyle = '#6EE7B7';
    ctx.fill();

    // Flanking Ruby & Sapphire Crystals
    ctx.beginPath();
    ctx.moveTo(78, 172);
    ctx.lineTo(98, 112);
    ctx.lineTo(120, 172);
    ctx.closePath();
    ctx.fillStyle = '#F43F5E';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(182, 172);
    ctx.lineTo(206, 118);
    ctx.lineTo(226, 172);
    ctx.closePath();
    ctx.fillStyle = '#38BDF8';
    ctx.fill();

    drawStar(ctx, 150, 68, 16, 6, '#FFFFFF');
    return;
  }

  // Picture 1 (Default): 璀璨宝石城堡 (Royal Jewel Castle under golden starlight & rainbow!)
  const sky = ctx.createLinearGradient(0, 0, 0, 300);
  sky.addColorStop(0, '#1D4ED8');
  sky.addColorStop(0.46, '#38BDF8');
  sky.addColorStop(0.84, '#BAE6FD');
  sky.addColorStop(1, '#FEF9C3');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 300, 300);

  // Soft Golden Sun Halo behind central spire
  const sun = ctx.createRadialGradient(150, 128, 12, 150, 128, 120);
  sun.addColorStop(0, 'rgba(255, 248, 180, 0.95)');
  sun.addColorStop(0.55, 'rgba(255, 224, 120, 0.35)');
  sun.addColorStop(1, 'rgba(255, 224, 120, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 300, 300);

  // Twinkling Sky Stars
  drawStar(ctx, 42, 42, 11, 4.5, '#FFFBEB');
  drawStar(ctx, 256, 48, 12, 5, '#FEF08A');
  drawStar(ctx, 220, 26, 8, 3.5, '#FFFFFF');
  drawStar(ctx, 84, 30, 8, 3.5, '#E0F2FE');

  // Lush Green Hills
  ctx.fillStyle = '#34D399';
  ctx.beginPath();
  ctx.ellipse(72, 290, 140, 70, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10B981';
  ctx.beginPath();
  ctx.ellipse(234, 294, 150, 74, 0, 0, Math.PI * 2);
  ctx.fill();

  // Side Castle Towers (Left & Right)
  for (const [tx, roofCol] of [
    [58, '#EC4899'],
    [206, '#8B5CF6']
  ]) {
    ctx.fillStyle = '#FFF7ED';
    ctx.fillRect(tx, 134, 36, 124);
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(tx + 24, 134, 12, 124);
    // Pointed Tower Roof
    ctx.beginPath();
    ctx.moveTo(tx - 8, 136);
    ctx.lineTo(tx + 18, 82);
    ctx.lineTo(tx + 44, 136);
    ctx.closePath();
    ctx.fillStyle = roofCol;
    ctx.fill();
    // Gold spire finial
    ctx.beginPath();
    ctx.arc(tx + 18, 78, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    // Tower Window
    rrect(ctx, tx + 11, 156, 14, 24, 7);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
  }

  // Main Castle Wall
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(92, 156, 116, 104);
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(172, 156, 36, 104);
  // Battlements
  for (let bx = 92; bx <= 192; bx += 22) {
    ctx.fillStyle = '#FFFDF7';
    ctx.fillRect(bx, 144, 14, 14);
  }

  // Tall Central Royal Tower
  ctx.fillStyle = '#FFFDF7';
  ctx.fillRect(124, 96, 52, 62);
  ctx.beginPath();
  ctx.moveTo(114, 98);
  ctx.lineTo(150, 26);
  ctx.lineTo(186, 98);
  ctx.closePath();
  ctx.fillStyle = '#E11D48';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(150, 26);
  ctx.lineTo(150, 98);
  ctx.lineTo(186, 98);
  ctx.closePath();
  ctx.fillStyle = '#BE123C';
  ctx.fill();

  // Giant Crown Diamond Emblem on Central Spire
  ctx.beginPath();
  ctx.moveTo(150, 12);
  ctx.lineTo(160, 24);
  ctx.lineTo(150, 36);
  ctx.lineTo(140, 24);
  ctx.closePath();
  ctx.fillStyle = '#FDE047';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Royal Golden Arch Gate
  rrect(ctx, 126, 198, 48, 64, 24);
  ctx.fillStyle = '#B45309';
  ctx.fill();
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Glowing Blue Gem Crest above Gate
  ctx.beginPath();
  ctx.moveTo(150, 166);
  ctx.lineTo(164, 179);
  ctx.lineTo(150, 192);
  ctx.lineTo(136, 179);
  ctx.closePath();
  ctx.fillStyle = '#38BDF8';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Golden Pathway
  ctx.beginPath();
  ctx.moveTo(134, 260);
  ctx.lineTo(166, 260);
  ctx.lineTo(192, 300);
  ctx.lineTo(108, 300);
  ctx.closePath();
  ctx.fillStyle = '#FDE68A';
  ctx.fill();
}

/**
 * Draws an opaque solid matte-gray mystery building brick (hides art 100%).
 */
function drawHiddenGrayBrick(ctx, x, y, size) {
  ctx.save();
  // Solid opaque neutral gray base
  ctx.fillStyle = '#B2BAC6';
  ctx.fillRect(x, y, size, size);

  // 3D beveled brick edges
  const bevel = Math.max(3, size * 0.06);
  ctx.fillStyle = '#CFD6E0';
  ctx.fillRect(x, y, size, bevel);
  ctx.fillRect(x, y, bevel, size);
  ctx.fillStyle = '#8C96A6';
  ctx.fillRect(x, y + size - bevel, size, bevel);
  ctx.fillRect(x + size - bevel, y, bevel, size);

  // Subtle embossed 2x2 LEGO-like brick studs (all gray so nothing underneath shows!)
  const studOffsets = [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.27, 0.73],
    [0.73, 0.73]
  ];
  const studR = size * 0.13;
  for (const [ox, oy] of studOffsets) {
    const sx = x + size * ox;
    const sy = y + size * oy;
    ctx.beginPath();
    ctx.arc(sx, sy + 1.5, studR, 0, Math.PI * 2);
    ctx.fillStyle = '#929CAB';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy, studR, 0, Math.PI * 2);
    ctx.fillStyle = '#BDC5D1';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx - studR * 0.25, sy - studR * 0.25, studR * 0.38, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fill();
  }

  // Subtle mystery '?' emblem in center
  ctx.fillStyle = '#737E8E';
  ctx.font = `900 ${Math.round(size * 0.34)}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', x + size / 2, y + size / 2 + 1);

  ctx.restore();
}

/**
 * Renders the 3x3 Brick Jigsaw Puzzle Board onto any Canvas 2D context.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} opts
 * @param {number} opts.x - Top-left X
 * @param {number} opts.y - Top-left Y
 * @param {number} opts.size - Square board width/height in logical px
 * @param {string} opts.puzzleId - 'castle' | 'candy_house' | 'jade_island'
 * @param {number[]} opts.collectedCells - Array of unlocked cell indices (0..8)
 * @param {number} [opts.highlightCell=-1] - Newly earned cell index for snap-in glow
 * @param {number} [opts.animProgress=1] - 0..1 snap-in animation progress
 */
export function drawBrickPuzzleBoard(
  ctx,
  { x, y, size, puzzleId = 'castle', collectedCells = [], highlightCell = -1, animProgress = 1 }
) {
  const grid = 3;
  const cell = size / grid;
  const collectedSet = new Set(collectedCells);
  const scale = size / 300;

  ctx.save();
  // Outer rounded wooden/golden puzzle frame
  rrect(ctx, x - 6, y - 6, size + 12, size + 12, 18);
  ctx.fillStyle = '#E8D9C0';
  ctx.fill();
  ctx.strokeStyle = '#C9B08A';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Clip board square
  rrect(ctx, x, y, size, size, 12);
  ctx.clip();

  // Render each of the 9 cells
  for (let idx = 0; idx < 9; idx++) {
    const col = idx % grid;
    const row = Math.floor(idx / grid);
    const cx = x + col * cell;
    const cy = y + row * cell;
    const isCollected = collectedSet.has(idx);
    const isNew = idx === highlightCell && animProgress < 1;

    if (!isCollected || isNew) {
      // Draw solid opaque gray mystery brick underneath (and while new piece flies in!)
      drawHiddenGrayBrick(ctx, cx, cy, cell);
    }

    if (isCollected && !isNew) {
      // Clip to this exact brick cell and render the vivid illustration segment
      ctx.save();
      ctx.beginPath();
      ctx.rect(cx, cy, cell, cell);
      ctx.clip();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      drawPuzzleArtworkNormalized(ctx, puzzleId);
      ctx.restore();

      // Subtle glossy brick-tile edge bevel
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(cx + 0.8, cy + 0.8, cell - 1.6, cell - 1.6);
    }
  }

  // Render subtle grid seams between bricks
  ctx.strokeStyle = 'rgba(72, 82, 98, 0.38)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i < grid; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * cell, y);
    ctx.lineTo(x + i * cell, y + size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, y + i * cell);
    ctx.lineTo(x + size, y + i * cell);
    ctx.stroke();
  }

  // Animated newly unlocked piece snapping into place!
  if (highlightCell >= 0 && collectedSet.has(highlightCell)) {
    const col = highlightCell % grid;
    const row = Math.floor(highlightCell / grid);
    const cx = x + col * cell;
    const cy = y + row * cell;
    const p = Math.max(0, Math.min(1, animProgress));
    const ease = 1 - Math.pow(1 - p, 3);
    const pieceScale = p < 1 ? 1.42 - 0.42 * ease : 1;

    ctx.save();
    ctx.translate(cx + cell / 2, cy + cell / 2);
    ctx.scale(pieceScale, pieceScale);
    ctx.translate(-(cx + cell / 2), -(cy + cell / 2));

    // Clip and render the revealed art inside the flying brick piece
    ctx.beginPath();
    ctx.rect(cx, cy, cell, cell);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    drawPuzzleArtworkNormalized(ctx, puzzleId);
    ctx.restore();

    // Glowing golden highlight border around newly snapped brick
    const pulse = p < 1 ? 1 : 0.45 + Math.sin(Date.now() / 220) * 0.35;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 215, 64, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 3.2;
    ctx.strokeRect(cx + 1.5, cy + 1.5, cell - 3, cell - 3);
    if (p < 0.95) {
      drawStar(ctx, cx + cell * 0.22, cy + cell * 0.22, 10 * (1 - p * 0.5), 4, '#FFF9C4');
      drawStar(ctx, cx + cell * 0.78, cy + cell * 0.76, 12 * (1 - p * 0.5), 5, '#FFFFFF');
    }
    ctx.restore();
  }

  ctx.restore();
}
