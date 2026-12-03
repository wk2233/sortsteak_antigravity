import { COLORS } from '../engine/constants.js';

let svgUidCounter = 1;
function nextSvgUid(prefix) {
  return `${prefix}_${svgUidCounter++}`;
}

/**
 * Render an SVG flower/candy/yarn item.
 * Gray '?' mystery item uses an unmistakable soft slate-gray silhouette until it becomes the last flower on its rope.
 */
export function renderItemSvg(colorKey, { mystery = false, theme = 'garden', size = 48 } = {}) {
  if (mystery) {
    if (theme === 'candy') {
      const gid = nextSvgUid('mystCandyGray');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg mystery-svg" aria-label="灰色问号糖珠">
          <defs>
            <radialGradient id="${gid}" cx="32%" cy="28%" r="70%">
              <stop offset="0%" stop-color="#E5E9F0"/>
              <stop offset="65%" stop-color="#9CA5B4"/>
              <stop offset="100%" stop-color="#6B7485"/>
            </radialGradient>
          </defs>
          <circle cx="32" cy="32" r="22" fill="url(#${gid})" stroke="#586070" stroke-width="2"/>
          <ellipse cx="23" cy="21" rx="6.5" ry="3.5" fill="#FFFFFF" opacity="0.55" transform="rotate(-28 23 21)"/>
          <text x="32" y="40" text-anchor="middle" font-size="24" font-weight="800" fill="#FFFFFF" font-family="system-ui, sans-serif">?</text>
        </svg>
      `;
    }
    if (theme === 'yarn') {
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg mystery-svg" aria-label="灰色问号毛线球">
          <circle cx="32" cy="32" r="21" fill="#9DA5B2" stroke="#646C7A" stroke-width="2"/>
          <path d="M15 24 Q32 14 49 26" fill="none" stroke="#6F7785" stroke-width="2" opacity="0.65"/>
          <path d="M16 42 Q32 33 48 43" fill="none" stroke="#CFD5DF" stroke-width="2" opacity="0.65"/>
          <circle cx="32" cy="32" r="11.5" fill="#788190"/>
          <text x="32" y="39" text-anchor="middle" font-size="22" font-weight="800" fill="#FFFFFF" font-family="system-ui, sans-serif">?</text>
        </svg>
      `;
    }
    // Authentic Gray '?' Mystery Flower
    const gid = nextSvgUid('mystGrayFlower');
    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg mystery-svg" aria-label="灰色问号花">
        <defs>
          <radialGradient id="${gid}" cx="38%" cy="30%" r="72%">
            <stop offset="0%" stop-color="#D4DAE3"/>
            <stop offset="65%" stop-color="#9CA4B2"/>
            <stop offset="100%" stop-color="#767F8F"/>
          </radialGradient>
        </defs>
        <g>
          <circle cx="32" cy="15" r="11" fill="url(#${gid})" stroke="#636B7A" stroke-width="1.5"/>
          <circle cx="48" cy="27" r="11" fill="url(#${gid})" stroke="#636B7A" stroke-width="1.5"/>
          <circle cx="42" cy="46" r="11" fill="url(#${gid})" stroke="#636B7A" stroke-width="1.5"/>
          <circle cx="22" cy="46" r="11" fill="url(#${gid})" stroke="#636B7A" stroke-width="1.5"/>
          <circle cx="16" cy="27" r="11" fill="url(#${gid})" stroke="#636B7A" stroke-width="1.5"/>
          <circle cx="32" cy="32" r="13" fill="#7D8696" stroke="#5A6270" stroke-width="1.6"/>
          <text x="32" y="40" text-anchor="middle" font-size="22" font-weight="900" fill="#FFFFFF" font-family="system-ui, sans-serif">?</text>
        </g>
      </svg>
    `;
  }

  const c = COLORS[colorKey] || COLORS.red;
  if (theme === 'candy') return renderCandySvg(c, size);
  if (theme === 'yarn') return renderYarnSvg(c, size);
  return renderGardenFlowerSvg(c, size);
}

function renderGardenFlowerSvg(c, size) {
  const uid = nextSvgUid(`g_${c.key}`);

  switch (c.key) {
    case 'yellow': {
      const petals = Array.from({ length: 12 }, (_, i) => i * 30)
        .map(
          (a) =>
            `<ellipse cx="32" cy="13" rx="5.2" ry="11.5" fill="url(#${uid})" stroke="${c.dark}" stroke-width="1" transform="rotate(${a} 32 32)"/>`
        )
        .join('');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
          <defs>
            <linearGradient id="${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="${c.secondary}"/>
              <stop offset="100%" stop-color="${c.primary}"/>
            </linearGradient>
          </defs>
          <g>
            ${petals}
            <circle cx="32" cy="32" r="11.5" fill="${c.center}" stroke="#4A2714" stroke-width="1.5"/>
            <circle cx="29" cy="29" r="2.2" fill="#9A6443" opacity="0.7"/>
            <circle cx="35" cy="30" r="1.8" fill="#9A6443" opacity="0.7"/>
            <circle cx="32" cy="35" r="2" fill="#9A6443" opacity="0.7"/>
          </g>
        </svg>
      `;
    }
    case 'blue': {
      const petals = [0, 72, 144, 216, 288]
        .map(
          (a) =>
            `<path d="M32 32 C22 22 21 9 32 9 C43 9 42 22 32 32 Z" fill="url(#${uid})" stroke="${c.dark}" stroke-width="1.3" transform="rotate(${a} 32 32)"/>`
        )
        .join('');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
          <defs>
            <radialGradient id="${uid}" cx="50%" cy="25%" r="75%">
              <stop offset="0%" stop-color="${c.secondary}"/>
              <stop offset="100%" stop-color="${c.primary}"/>
            </radialGradient>
          </defs>
          <g>
            ${petals}
            <circle cx="32" cy="32" r="8.5" fill="#FFFFFF" opacity="0.9"/>
            <circle cx="32" cy="32" r="5.5" fill="${c.center}" stroke="#E0A800" stroke-width="1"/>
          </g>
        </svg>
      `;
    }
    case 'purple': {
      const back = [30, 150, 270]
        .map(
          (a) =>
            `<ellipse cx="32" cy="15" rx="7.5" ry="12.5" fill="${c.dark}" opacity="0.82" transform="rotate(${a} 32 32)"/>`
        )
        .join('');
      const front = [0, 90, 180, 270]
        .map(
          (a) =>
            `<ellipse cx="32" cy="16" rx="9" ry="11.5" fill="url(#${uid})" stroke="${c.dark}" stroke-width="1.2" transform="rotate(${a + 45} 32 32)"/>`
        )
        .join('');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
          <defs>
            <linearGradient id="${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${c.secondary}"/>
              <stop offset="100%" stop-color="${c.primary}"/>
            </linearGradient>
          </defs>
          <g>
            ${back}
            ${front}
            <circle cx="32" cy="32" r="8" fill="${c.center}" stroke="${c.dark}" stroke-width="1.2"/>
            <circle cx="32" cy="32" r="3.4" fill="#FF9F1C"/>
          </g>
        </svg>
      `;
    }
    case 'pink': {
      const petals = [0, 72, 144, 216, 288]
        .map(
          (a) =>
            `<path d="M32 32 C22 25 19 13 27 8 L32 13 L37 8 C45 13 42 25 32 32 Z" fill="url(#${uid})" stroke="${c.dark}" stroke-width="1.2" transform="rotate(${a} 32 32)"/>`
        )
        .join('');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
          <defs>
            <linearGradient id="${uid}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FFD6E7"/>
              <stop offset="100%" stop-color="${c.primary}"/>
            </linearGradient>
          </defs>
          <g>
            ${petals}
            <circle cx="32" cy="32" r="6.8" fill="${c.center}" stroke="${c.dark}" stroke-width="1.1"/>
            <circle cx="32" cy="32" r="2.6" fill="#E8437E"/>
          </g>
        </svg>
      `;
    }
    case 'orange': {
      const outer = Array.from({ length: 8 }, (_, i) => i * 45)
        .map(
          (a) =>
            `<circle cx="32" cy="15" r="9.5" fill="${c.primary}" stroke="${c.dark}" stroke-width="1.1" transform="rotate(${a} 32 32)"/>`
        )
        .join('');
      const inner = Array.from({ length: 8 }, (_, i) => i * 45 + 22.5)
        .map(
          (a) =>
            `<circle cx="32" cy="21" r="6.8" fill="${c.secondary}" transform="rotate(${a} 32 32)"/>`
        )
        .join('');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
          <g>
            ${outer}
            ${inner}
            <circle cx="32" cy="32" r="7.5" fill="${c.center}" stroke="${c.dark}" stroke-width="1.2"/>
          </g>
        </svg>
      `;
    }
    case 'mint': {
      const leaves = [0, 90, 180, 270]
        .map(
          (a) =>
            `<path d="M32 32 C21 26 17 13 26 9 C30 7 32 12 32 15 C32 12 34 7 38 9 C47 13 43 26 32 32 Z" fill="url(#${uid})" stroke="${c.dark}" stroke-width="1.3" transform="rotate(${a + 45} 32 32)"/>`
        )
        .join('');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
          <defs>
            <linearGradient id="${uid}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="${c.secondary}"/>
              <stop offset="100%" stop-color="${c.primary}"/>
            </linearGradient>
          </defs>
          <g>
            ${leaves}
            <circle cx="32" cy="32" r="6.5" fill="${c.center}" stroke="${c.dark}" stroke-width="1.2"/>
          </g>
        </svg>
      `;
    }
    case 'red':
    default: {
      const petals = [0, 72, 144, 216, 288]
        .map(
          (a) =>
            `<circle cx="32" cy="17" r="11.5" fill="url(#${uid})" stroke="${c.dark}" stroke-width="1.3" transform="rotate(${a} 32 32)"/>`
        )
        .join('');
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
          <defs>
            <radialGradient id="${uid}" cx="45%" cy="30%" r="75%">
              <stop offset="0%" stop-color="${c.secondary}"/>
              <stop offset="100%" stop-color="${c.primary}"/>
            </radialGradient>
          </defs>
          <g>
            ${petals}
            <circle cx="32" cy="32" r="9.5" fill="${c.dark}" opacity="0.22"/>
            <circle cx="32" cy="32" r="7.5" fill="${c.center}" stroke="#E09F00" stroke-width="1.2"/>
            <circle cx="30" cy="30" r="2.2" fill="#FFFDF0"/>
          </g>
        </svg>
      `;
    }
  }
}

function renderCandySvg(c, size) {
  const uid = nextSvgUid(`candy_${c.key}`);
  return `
    <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}糖珠">
      <defs>
        <radialGradient id="${uid}" cx="32%" cy="28%" r="70%">
          <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/>
          <stop offset="28%" stop-color="${c.secondary}"/>
          <stop offset="78%" stop-color="${c.primary}"/>
          <stop offset="100%" stop-color="${c.dark}"/>
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="22" fill="url(#${uid})" stroke="${c.dark}" stroke-width="2"/>
      <ellipse cx="24" cy="22" rx="7" ry="4" fill="#FFFFFF" opacity="0.65" transform="rotate(-28 24 22)"/>
      <path d="M16 34 Q32 22 48 34" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-linecap="round" opacity="0.4"/>
    </svg>
  `;
}

function renderYarnSvg(c, size) {
  const uid = nextSvgUid(`yarn_${c.key}`);
  return `
    <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}毛线球">
      <defs>
        <radialGradient id="${uid}" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="${c.secondary}"/>
          <stop offset="75%" stop-color="${c.primary}"/>
          <stop offset="100%" stop-color="${c.dark}"/>
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="21" fill="url(#${uid})" stroke="${c.dark}" stroke-width="2"/>
      <path d="M15 24 Q32 14 49 26" fill="none" stroke="${c.dark}" stroke-width="2.2" opacity="0.45"/>
      <path d="M13 33 Q32 24 51 35" fill="none" stroke="#FFFFFF" stroke-width="2" opacity="0.42"/>
      <path d="M16 42 Q32 33 48 43" fill="none" stroke="${c.dark}" stroke-width="2.2" opacity="0.45"/>
      <path d="M22 14 Q30 32 21 50" fill="none" stroke="${c.dark}" stroke-width="2.1" opacity="0.38"/>
    </svg>
  `;
}

/**
 * Render the Flower Pot / Candy Jar / Yarn Basket sitting directly above its rope!
 * Shows a subtle matching progress count or blooming state.
 */
export function renderPotSvg(colorKey, { matchCount = 0, theme = 'garden' } = {}) {
  const c = COLORS[colorKey] || COLORS.red;

  if (theme === 'candy') {
    return `
      <svg viewBox="0 0 64 68" class="pot-svg" aria-label="${c.flowerName}糖罐">
        <rect x="14" y="28" width="36" height="35" rx="9" fill="rgba(255,255,255,0.72)" stroke="${c.potBody}" stroke-width="2.6"/>
        <rect x="18" y="${58 - matchCount * 5}" width="28" height="${Math.max(4, matchCount * 5)}" rx="4" fill="${c.primary}" opacity="0.72"/>
        <rect x="18" y="23" width="28" height="7" rx="3" fill="${c.potRim}" stroke="${c.dark}" stroke-width="1.4"/>
        <circle cx="32" cy="45" r="7" fill="#FFFFFF" opacity="0.9"/>
        <circle cx="32" cy="45" r="4.2" fill="${c.primary}"/>
      </svg>
    `;
  }

  if (theme === 'yarn') {
    return `
      <svg viewBox="0 0 64 68" class="pot-svg" aria-label="${c.flowerName}编织篮">
        ${
          matchCount >= 3
            ? `<g transform="translate(18, 6) scale(0.42)">${renderYarnSvg(c, 64)}</g>`
            : ''
        }
        <path d="M12 33 L52 33 L47 61 Q46 64 42 64 L22 64 Q18 64 17 61 Z" fill="#D4A373" stroke="#8B5E34" stroke-width="1.8"/>
        <line x1="14" y1="42" x2="50" y2="42" stroke="#9C6B3E" stroke-width="1.5"/>
        <line x1="16" y1="50" x2="48" y2="50" stroke="#9C6B3E" stroke-width="1.5"/>
        <line x1="18" y1="58" x2="46" y2="58" stroke="#9C6B3E" stroke-width="1.5"/>
        <rect x="9" y="29" width="46" height="7" rx="3.5" fill="${c.potRim}" stroke="${c.dark}" stroke-width="1.6"/>
        <circle cx="32" cy="49" r="7" fill="#FFFDF8" stroke="${c.dark}" stroke-width="1.2"/>
        <circle cx="32" cy="49" r="4.4" fill="${c.primary}"/>
      </svg>
    `;
  }

  // Garden Flower Pot (with small sprout & matching color badge)
  return `
    <svg viewBox="0 0 64 68" class="pot-svg" aria-label="${c.flowerName}花盆">
      <g class="pot-sprout">
        <ellipse cx="32" cy="33" rx="15" ry="4" fill="#6E4730"/>
        <path d="M32 33 Q32 24 25 22" fill="none" stroke="#53A847" stroke-width="2.2" stroke-linecap="round"/>
        <path d="M32 33 Q32 23 39 21" fill="none" stroke="#53A847" stroke-width="2.2" stroke-linecap="round"/>
        <ellipse cx="24" cy="21.5" rx="4.5" ry="2.5" fill="#70C662" transform="rotate(-18 24 21.5)"/>
        <ellipse cx="40" cy="20.5" rx="4.5" ry="2.5" fill="#70C662" transform="rotate(18 40 20.5)"/>
        ${
          matchCount >= 3
            ? `<g transform="translate(20, 4) scale(0.38)">${renderGardenFlowerSvg(c, 64)}</g>`
            : ''
        }
      </g>
      <path d="M14 34 L50 34 L45 62 Q44.5 64 42 64 L22 64 Q19.5 64 19 62 Z" fill="${c.potBody}" stroke="${c.dark}" stroke-width="1.8"/>
      <rect x="10" y="29" width="44" height="8" rx="3.8" fill="${c.potRim}" stroke="${c.dark}" stroke-width="1.6"/>
      <path d="M19 40 L21.5 58" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.32"/>
      <!-- Mini matching flower emblem on pot front -->
      <circle cx="32" cy="50" r="8.2" fill="rgba(255,255,255,0.92)"/>
      <g transform="translate(23, 41) scale(0.28)">${renderGardenFlowerSvg(c, 64)}</g>
    </svg>
  `;
}

/**
 * Render a pale-white / pearl-ivory empty flower pot (always placed on the far left).
 */
export function renderEmptyPotSvg({ theme = 'garden', isExtra = false } = {}) {
  const rimStroke = isExtra ? '#B5AFA3' : '#C7C1B5';
  const badgeText = isExtra ? '+' : '空';

  if (theme === 'candy') {
    return `
      <svg viewBox="0 0 64 68" class="pot-svg empty-pot-svg" aria-label="浅白空糖罐">
        <rect x="14" y="28" width="36" height="35" rx="9" fill="rgba(255,255,255,0.92)" stroke="${rimStroke}" stroke-width="2.4" stroke-dasharray="${isExtra ? '' : '4 2'}"/>
        <rect x="18" y="23" width="28" height="7" rx="3" fill="#F6F4EF" stroke="${rimStroke}" stroke-width="1.5"/>
        <circle cx="32" cy="46" r="8.5" fill="#F3F1EC" stroke="#D5D0C6" stroke-width="1.2"/>
        <text x="32" y="50" text-anchor="middle" font-size="11" font-weight="800" fill="#9A9387" font-family="system-ui, sans-serif">${badgeText}</text>
      </svg>
    `;
  }

  if (theme === 'yarn') {
    return `
      <svg viewBox="0 0 64 68" class="pot-svg empty-pot-svg" aria-label="浅白空编织篮">
        <path d="M12 33 L52 33 L47 61 Q46 64 42 64 L22 64 Q18 64 17 61 Z" fill="#FAF8F4" stroke="${rimStroke}" stroke-width="1.8"/>
        <line x1="14" y1="42" x2="50" y2="42" stroke="#E5E0D6" stroke-width="1.4"/>
        <line x1="16" y1="50" x2="48" y2="50" stroke="#E5E0D6" stroke-width="1.4"/>
        <line x1="18" y1="58" x2="46" y2="58" stroke="#E5E0D6" stroke-width="1.4"/>
        <rect x="9" y="29" width="46" height="7" rx="3.5" fill="#FFFFFF" stroke="${rimStroke}" stroke-width="1.6"/>
        <circle cx="32" cy="49" r="8" fill="#F2EFE9" stroke="#D5D0C6" stroke-width="1.2"/>
        <text x="32" y="53" text-anchor="middle" font-size="11" font-weight="800" fill="#9A9387" font-family="system-ui, sans-serif">${badgeText}</text>
      </svg>
    `;
  }

  // Pale-white pearl ceramic empty flower pot
  const gid = nextSvgUid('emptyPot');
  return `
    <svg viewBox="0 0 64 68" class="pot-svg empty-pot-svg" aria-label="浅白空花盆">
      <defs>
        <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#ECE9E2"/>
          <stop offset="35%" stop-color="#FFFFFF"/>
          <stop offset="80%" stop-color="#F6F4EE"/>
          <stop offset="100%" stop-color="#DFDBD2"/>
        </linearGradient>
      </defs>
      <ellipse cx="32" cy="33" rx="14.5" ry="3.5" fill="#E3DFD6"/>
      <path d="M14 34 L50 34 L45 62 Q44.5 64 42 64 L22 64 Q19.5 64 19 62 Z" fill="url(#${gid})" stroke="${rimStroke}" stroke-width="1.8"/>
      <rect x="10" y="29" width="44" height="8" rx="3.8" fill="#FFFFFF" stroke="${rimStroke}" stroke-width="1.6"/>
      <path d="M19 40 L21.5 58" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>
      <circle cx="32" cy="50" r="8.2" fill="#F2EFE8" stroke="#D8D3C9" stroke-width="1.2" stroke-dasharray="${isExtra ? '' : '2.5 2'}"/>
      <text x="32" y="54" text-anchor="middle" font-size="11" font-weight="800" fill="#8F887D" font-family="system-ui, sans-serif">${badgeText}</text>
    </svg>
  `;
}

/**
 * Render mini color pot badge shown on the front of a Wooden Box crate.
 */
export function renderBoxTargetBadgeSvg(colorKey, theme = 'garden') {
  const c = COLORS[colorKey] || COLORS.red;
  return `
    <div class="box-target-emblem" style="border-color:${c.primary}">
      <div class="box-target-icon">${renderPotSvg(colorKey, { matchCount: 4, theme })}</div>
    </div>
  `;
}
