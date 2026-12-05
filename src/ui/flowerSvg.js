import { COLORS } from '../engine/constants.js';

let svgUidCounter = 1;
function nextSvgUid(prefix) {
  return `${prefix}_${svgUidCounter++}`;
}

/**
 * 6-Theme Soft-3D Studio SVG Factory:
 * 1. garden (经典花园): Red Hibiscus, Yellow Sunflower, Blue Blossom, Purple Orchid, Pink Sakura, Orange Marigold, Mint Clover
 * 2. candy  (糖果小屋): Red Swirl Lollipop, Yellow Honey Drop, Blue Hard Candy, Purple Cupcake, Pink Frosted Donut, Orange Pudding, Mint Peppermint Twist
 * 3. jewel  (珍珠宝石): Red Ruby Diamond, Yellow Octagon Topaz, Blue Brilliant Diamond, Purple Amethyst Drop, Pink Pearl-in-Shell, Orange Amber Hex, Mint Heart Emerald
 * 4. veggie (蔬菜主题): Red Tomato, Yellow Corn Cob, Blue Round Cabbage, Purple Eggplant, Pink Sweet Potato, Orange Carrot, Mint Bok Choy
 * 5. toy    (玩具乐园): Red Toy Car, Yellow Rubber Duck, Blue Mini Robot, Purple Octopus Plush, Pink Teddy Bear, Orange Toy Rocket, Mint Baby Dino
 * 6. fruit  (水果主题): Red Apple, Yellow Mini Pineapple, Blue Blueberry Cluster, Purple Grape Bunch, Pink Peach, Orange Tangerine, Mint Striped Watermelon
 *
 * Every item is sculpted in clean outline-free soft-3D gradients inside a uniform ~48x48 optical box (8..56).
 */
export function renderItemSvg(colorKey, { mystery = false, theme = 'garden', size = 48 } = {}) {
  if (mystery) return renderMysteryItemSvg(theme, size);

  const c = COLORS[colorKey] || COLORS.red;
  switch (theme) {
    case 'candy':
      return renderCandyHouseSvg(c, size);
    case 'jewel':
      return renderPearlJewelSvg(c, size);
    case 'veggie':
      return renderVeggieSvg(c, size);
    case 'toy':
      return renderToySvg(c, size);
    case 'fruit':
      return renderFruitSvg(c, size);
    case 'garden':
    default:
      return renderFlower3DSvg(c, size);
  }
}

/* ==================== MYSTERY '?' SILHOUETTES ==================== */
function renderMysteryItemSvg(theme, size) {
  const gid = nextSvgUid('myst3d');
  const coreGid = nextSvgUid('mystCore');

  if (theme === 'jewel') {
    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg mystery-svg" aria-label="未知灰宝石">
        <defs>
          <linearGradient id="${gid}" x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stop-color="#E7ECF3"/>
            <stop offset="50%" stop-color="#A5B0C2"/>
            <stop offset="100%" stop-color="#6E788A"/>
          </linearGradient>
        </defs>
        <polygon points="18,12 46,12 55,25 32,55 9,25" fill="url(#${gid})"/>
        <polygon points="18,12 46,12 40,25 24,25" fill="#FFFFFF" opacity="0.42"/>
        <text x="32" y="40" text-anchor="middle" font-size="21" font-weight="900" fill="#FFFFFF" font-family="system-ui, sans-serif">?</text>
      </svg>
    `;
  }

  if (theme !== 'garden') {
    const labelMap = { candy: '未知糖果', veggie: '未知蔬菜', toy: '未知玩具', fruit: '未知水果' };
    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg mystery-svg" aria-label="${labelMap[theme] || '未知物品'}">
        <defs>
          <radialGradient id="${gid}" cx="34%" cy="28%" r="72%">
            <stop offset="0%" stop-color="#EFF3F8"/>
            <stop offset="58%" stop-color="#A8B2C2"/>
            <stop offset="100%" stop-color="#707A8C"/>
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="21" fill="url(#${gid})"/>
        <ellipse cx="23.5" cy="21.5" rx="6.5" ry="3.4" fill="#FFFFFF" opacity="0.52" transform="rotate(-26 23.5 21.5)"/>
        <text x="32" y="40" text-anchor="middle" font-size="22" font-weight="900" fill="#FFFFFF" font-family="system-ui, sans-serif">?</text>
      </svg>
    `;
  }

  const petals = [0, 72, 144, 216, 288]
    .map(
      (a) => `
      <g transform="rotate(${a} 32 32)">
        <path d="M32 31 C21 26 18 11 26 8 C30 6.5 32 9 32 9 C32 9 34 6.5 38 8 C46 11 43 26 32 31 Z" fill="url(#${gid})"/>
        <ellipse cx="29" cy="14" rx="4.2" ry="2.2" fill="#FFFFFF" opacity="0.45" transform="rotate(-18 29 14)"/>
      </g>`
    )
    .join('');

  return `
    <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg mystery-svg" aria-label="灰色问号花">
      <defs>
        <radialGradient id="${gid}" cx="42%" cy="25%" r="75%">
          <stop offset="0%" stop-color="#E4E9F1"/>
          <stop offset="55%" stop-color="#A7B0BF"/>
          <stop offset="100%" stop-color="#767F90"/>
        </radialGradient>
        <radialGradient id="${coreGid}" cx="38%" cy="32%" r="70%">
          <stop offset="0%" stop-color="#9CA6B8"/>
          <stop offset="100%" stop-color="#646D7E"/>
        </radialGradient>
      </defs>
      ${petals}
      <circle cx="32" cy="32" r="11.5" fill="url(#${coreGid})"/>
      <text x="32" y="39.5" text-anchor="middle" font-size="20" font-weight="900" fill="#FFFFFF" font-family="system-ui, sans-serif">?</text>
    </svg>
  `;
}

/* ==================== 1. GARDEN (经典花园) ==================== */
function renderFlower3DSvg(c, size) {
  const petalG = nextSvgUid(`p3d_${c.key}`);
  const innerG = nextSvgUid(`i3d_${c.key}`);
  const beadG = nextSvgUid(`b3d_${c.key}`);

  if (c.key === 'red') {
    const petals = [0, 72, 144, 216, 288]
      .map(
        (a) => `
        <g transform="rotate(${a} 32 32)">
          <path d="M32 31 C20 27 16 14 23 8 C27 5 30 8 32 7 C34 8 37 5 41 8 C48 14 44 27 32 31 Z" fill="url(#${petalG})"/>
          <path d="M32 30 C28 21 26 15 26 11 M32 30 C32 20 32 14 32 10 M32 30 C36 21 38 15 38 11" stroke="${c.dark}" stroke-width="1.15" stroke-linecap="round" opacity="0.34"/>
          <ellipse cx="27.5" cy="12.5" rx="4.5" ry="2.2" fill="#FFFFFF" opacity="0.38" transform="rotate(-18 27.5 12.5)"/>
        </g>`
      )
      .join('');
    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="红朱槿">
        <defs>
          <radialGradient id="${petalG}" cx="45%" cy="22%" r="78%">
            <stop offset="0%" stop-color="#FF7D85"/>
            <stop offset="48%" stop-color="#E62632"/>
            <stop offset="88%" stop-color="#B01020"/>
            <stop offset="100%" stop-color="#870A16"/>
          </radialGradient>
          <radialGradient id="${beadG}" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stop-color="#FFF9C4"/>
            <stop offset="60%" stop-color="#FFD02C"/>
            <stop offset="100%" stop-color="#D47E00"/>
          </radialGradient>
        </defs>
        ${petals}
        <circle cx="32" cy="32" r="7.5" fill="#7D0914" opacity="0.45"/>
        <path d="M32 32 Q31 24 33 17" stroke="#FFD65A" stroke-width="2.4" stroke-linecap="round"/>
        <circle cx="33" cy="17" r="2.6" fill="url(#${beadG})"/>
        <circle cx="29.5" cy="21" r="2.1" fill="url(#${beadG})"/>
        <circle cx="36" cy="21.5" r="2.1" fill="url(#${beadG})"/>
        <circle cx="32" cy="32" r="4.2" fill="url(#${beadG})"/>
      </svg>
    `;
  }

  if (c.key === 'yellow') {
    const backPetals = Array.from({ length: 10 }, (_, i) => i * 36 + 18)
      .map((a) => `<ellipse cx="32" cy="17.5" rx="4.4" ry="8.8" fill="#E38B00" transform="rotate(${a} 32 32)"/>`)
      .join('');
    const frontPetals = Array.from({ length: 10 }, (_, i) => i * 36)
      .map(
        (a) => `
        <g transform="rotate(${a} 32 32)">
          <ellipse cx="32" cy="17.8" rx="4.6" ry="8.6" fill="url(#${petalG})"/>
          <ellipse cx="30.8" cy="14.8" rx="1.8" ry="3.1" fill="#FFFFFF" opacity="0.46"/>
        </g>`
      )
      .join('');
    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="向日葵">
        <defs>
          <radialGradient id="${petalG}" cx="40%" cy="22%" r="78%">
            <stop offset="0%" stop-color="#FFF49A"/>
            <stop offset="52%" stop-color="#FFC107"/>
            <stop offset="100%" stop-color="#D97B00"/>
          </radialGradient>
          <radialGradient id="${innerG}" cx="36%" cy="32%" r="72%">
            <stop offset="0%" stop-color="#A6653E"/>
            <stop offset="56%" stop-color="#6B3A1F"/>
            <stop offset="100%" stop-color="#43200E"/>
          </radialGradient>
        </defs>
        ${backPetals}
        ${frontPetals}
        <circle cx="32" cy="32" r="9.4" fill="url(#${innerG})"/>
        <circle cx="29" cy="29" r="2.2" fill="#E0A57B" opacity="0.52"/>
        <circle cx="35" cy="29.8" r="1.4" fill="#D4956A" opacity="0.42"/>
      </svg>
    `;
  }

  if (c.key === 'mint') {
    const leaves = [45, 135, 225, 315]
      .map(
        (a) => `
        <g transform="rotate(${a} 32 32)">
          <path d="M32 31 C20 26 16 12 24 8 C29 6 32 11 32 13 C32 11 35 6 40 8 C48 12 44 26 32 31 Z" fill="url(#${petalG})"/>
          <ellipse cx="26.5" cy="13.5" rx="4.2" ry="2.2" fill="#FFFFFF" opacity="0.46" transform="rotate(-22 26.5 13.5)"/>
        </g>`
      )
      .join('');
    return `
      <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="四叶草">
        <defs>
          <radialGradient id="${petalG}" cx="40%" cy="22%" r="78%">
            <stop offset="0%" stop-color="#9EF3E8"/>
            <stop offset="48%" stop-color="#22C4AE"/>
            <stop offset="100%" stop-color="#0D7E73"/>
          </radialGradient>
        </defs>
        ${leaves}
        <circle cx="32" cy="32" r="6.8" fill="#FFFDF5"/>
        <circle cx="32" cy="32" r="4.2" fill="#FFCE3A"/>
      </svg>
    `;
  }

  const palettes = {
    blue: ['#7AD7FF', '#218BFF', '#0E55C9'],
    pink: ['#FFB3DC', '#FF5BA6', '#C82274'],
    purple: ['#DCAAFF', '#9B4DFF', '#5C1DB8'],
    orange: ['#FFD08A', '#FF8400', '#C44A00']
  };
  const [lightCol, midCol, deepCol] = palettes[c.key] || [c.secondary, c.primary, c.dark];
  const petals = [0, 72, 144, 216, 288]
    .map(
      (a) => `
      <g transform="rotate(${a} 32 32)">
        <path d="M32 31 C20 26 17 12 25 8 C29.5 6 31.2 9.2 32 9.8 C32.8 9.2 34.5 6 39 8 C47 12 44 26 32 31 Z" fill="url(#${petalG})"/>
        <path d="M32 30 L32 14" stroke="${deepCol}" stroke-width="1.3" stroke-linecap="round" opacity="0.28"/>
        <ellipse cx="27.2" cy="13.5" rx="4.4" ry="2.2" fill="#FFFFFF" opacity="0.46" transform="rotate(-22 27.2 13.5)"/>
      </g>`
    )
    .join('');
  const pollenRing = [0, 72, 144, 216, 288]
    .map((a) => {
      const rad = (a * Math.PI) / 180;
      return `<circle cx="${(32 + Math.cos(rad) * 5.6).toFixed(1)}" cy="${(32 + Math.sin(rad) * 5.6).toFixed(1)}" r="2.5" fill="url(#${beadG})"/>`;
    })
    .join('');

  return `
    <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="${c.flowerName}">
      <defs>
        <radialGradient id="${petalG}" cx="42%" cy="22%" r="78%">
          <stop offset="0%" stop-color="${lightCol}"/>
          <stop offset="52%" stop-color="${midCol}"/>
          <stop offset="100%" stop-color="${deepCol}"/>
        </radialGradient>
        <radialGradient id="${beadG}" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#FFFBE0"/>
          <stop offset="55%" stop-color="#FFD23F"/>
          <stop offset="100%" stop-color="#D97A00"/>
        </radialGradient>
      </defs>
      ${petals}
      <circle cx="32" cy="32" r="7.4" fill="${deepCol}" opacity="0.32"/>
      ${pollenRing}
      <circle cx="32" cy="32" r="3.4" fill="url(#${beadG})"/>
    </svg>
  `;
}

/* ==================== 2. CANDY HOUSE (糖果小屋：各色不同甜品糖果造型！) ==================== */
function renderCandyHouseSvg(c, size) {
  const g1 = nextSvgUid(`cd1_${c.key}`);
  const g2 = nextSvgUid(`cd2_${c.key}`);
  const clip = nextSvgUid(`cdc_${c.key}`);

  switch (c.key) {
    case 'red':
      // Red Strawberry Swirl Lollipop
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="草莓棒棒糖">
          <defs>
            <radialGradient id="${g1}" cx="34%" cy="26%" r="74%">
              <stop offset="0%" stop-color="#FFD1D8"/>
              <stop offset="32%" stop-color="#FF4F64"/>
              <stop offset="100%" stop-color="#B8162C"/>
            </radialGradient>
            <clipPath id="${clip}"><circle cx="32" cy="25" r="17.5"/></clipPath>
          </defs>
          <rect x="29.8" y="41" width="4.4" height="16.5" rx="2.2" fill="#FFFDF9"/>
          <ellipse cx="27" cy="44.5" rx="4.5" ry="2.4" fill="#FF8FA0" transform="rotate(14 27 44.5)"/>
          <ellipse cx="37" cy="44.5" rx="4.5" ry="2.4" fill="#FF4F64" transform="rotate(-14 37 44.5)"/>
          <circle cx="32" cy="25" r="17.5" fill="url(#${g1})"/>
          <g clip-path="url(#${clip})">
            <path d="M32 25 C32 21 37 21 37 25 C37 30.5 26.5 30.5 26.5 24.5 C26.5 17 41.5 17 41.5 25 C41.5 35 21.5 35 21.5 24.5 C21.5 12.5 45.5 12.5 45.5 25" fill="none" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round" opacity="0.78"/>
          </g>
          <ellipse cx="24.5" cy="16.8" rx="5.5" ry="2.8" fill="#FFFFFF" opacity="0.82" transform="rotate(-28 24.5 16.8)"/>
        </svg>
      `;

    case 'yellow':
      // Golden Caramel Pudding / Star Candy Drop
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="焦糖布丁糖">
          <defs>
            <linearGradient id="${g1}" x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stop-color="#FFF5A8"/>
              <stop offset="55%" stop-color="#FFC72C"/>
              <stop offset="100%" stop-color="#E59200"/>
            </linearGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#B85D19"/>
              <stop offset="100%" stop-color="#7D3609"/>
            </linearGradient>
          </defs>
          <!-- Cream plate shadow -->
          <ellipse cx="32" cy="51" rx="22" ry="5.5" fill="#FFF7E2"/>
          <!-- Pudding body -->
          <path d="M16 48 L21 20 Q22 14 32 14 Q42 14 43 20 L48 48 Q48 52 32 52 Q16 52 16 48 Z" fill="url(#${g1})"/>
          <!-- Glossy caramel cap with drips -->
          <path d="M21 20 Q22 13 32 13 Q42 13 43 20 C43 24 40 27 38 25 C36 23 35 28 32 28 C29 28 28 23 26 25 C23 27 21 24 21 20 Z" fill="url(#${g2})"/>
          <ellipse cx="27" cy="18" rx="4.5" ry="2" fill="#FFFFFF" opacity="0.52" transform="rotate(-15 27 18)"/>
          <ellipse cx="24" cy="34" rx="2.6" ry="6.5" fill="#FFFFFF" opacity="0.45" transform="rotate(8 24 34)"/>
        </svg>
      `;

    case 'blue':
      // Glossy Sky-Blue Swirl Bonbon / Blueberry Milk Candy
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="蓝莓奶糖">
          <defs>
            <radialGradient id="${g1}" cx="34%" cy="26%" r="74%">
              <stop offset="0%" stop-color="#C8F0FF"/>
              <stop offset="36%" stop-color="#2EA4F7"/>
              <stop offset="100%" stop-color="#115CC0"/>
            </radialGradient>
            <clipPath id="${clip}"><rect x="13" y="14" width="38" height="36" rx="17"/></clipPath>
          </defs>
          <!-- Soft curved bow-tie candy ends -->
          <ellipse cx="10" cy="32" rx="4.5" ry="8" fill="#7AD4FF"/>
          <ellipse cx="54" cy="32" rx="4.5" ry="8" fill="#329CF0"/>
          <rect x="13" y="14" width="38" height="36" rx="17" fill="url(#${g1})"/>
          <g clip-path="url(#${clip})">
            <path d="M10 24 Q32 14 54 26" fill="none" stroke="#FFFFFF" stroke-width="5.5" opacity="0.38"/>
            <path d="M10 38 Q32 28 54 40" fill="none" stroke="#FFFFFF" stroke-width="4.5" opacity="0.26"/>
          </g>
          <ellipse cx="25" cy="22" rx="6.5" ry="3.2" fill="#FFFFFF" opacity="0.82" transform="rotate(-22 25 22)"/>
        </svg>
      `;

    case 'purple':
      // Cute Taro Purple Cupcake with Swirl Frosting & Cherry!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="香芋纸杯糖霜蛋糕">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#EBD0FF"/>
              <stop offset="48%" stop-color="#A85CF9"/>
              <stop offset="100%" stop-color="#6A23C4"/>
            </radialGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#E5B97E"/>
              <stop offset="50%" stop-color="#F7D7A8"/>
              <stop offset="100%" stop-color="#CFA064"/>
            </linearGradient>
          </defs>
          <!-- Fluted Cupcake Liner -->
          <path d="M17 34 L47 34 L42 54 Q41.5 56 38 56 L26 56 Q22.5 56 22 54 Z" fill="url(#${g2})"/>
          <path d="M24 35 L26 55 M32 35 L32 55 M40 35 L38 55" stroke="#BA8648" stroke-width="1.5" opacity="0.45"/>
          <!-- Layered Purple Swirl Frosting -->
          <ellipse cx="32" cy="34" rx="18" ry="8.5" fill="url(#${g1})"/>
          <ellipse cx="32" cy="26" rx="14" ry="7.5" fill="url(#${g1})"/>
          <path d="M23 23 Q32 8 41 23 Z" fill="url(#${g1})"/>
          <ellipse cx="26" cy="24" rx="4.2" ry="2" fill="#FFFFFF" opacity="0.52" transform="rotate(-18 26 24)"/>
          <!-- Tiny Pearl Sprinkles -->
          <circle cx="24" cy="32" r="2" fill="#FFE066"/>
          <circle cx="39" cy="31" r="2" fill="#FF9ED2"/>
          <circle cx="32" cy="14" r="3.4" fill="#FF5A79"/>
        </svg>
      `;

    case 'pink':
      // Strawberry Pink Glazed Donut with Colorful Sprinkles!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="草莓甜甜圈">
          <defs>
            <radialGradient id="${g1}" cx="35%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#FFD1E8"/>
              <stop offset="45%" stop-color="#FF6CAE"/>
              <stop offset="100%" stop-color="#D42F7E"/>
            </radialGradient>
            <radialGradient id="${g2}" cx="35%" cy="30%" r="75%">
              <stop offset="0%" stop-color="#F8D29B"/>
              <stop offset="70%" stop-color="#DDA055"/>
              <stop offset="100%" stop-color="#B0702B"/>
            </radialGradient>
          </defs>
          <!-- Baked Golden Donut Ring -->
          <path fill-rule="evenodd" d="M32 10 A22 22 0 1 0 32 54 A22 22 0 1 0 32 10 Z M32 24 A8 8 0 1 1 32 40 A8 8 0 1 1 32 24 Z" fill="url(#${g2})"/>
          <!-- Glossy Pink Icing Top -->
          <path fill-rule="evenodd" d="M32 10 C45 10 53 20 52 33 C49 38 45 35 42 38 C38 42 36 47 32 47 C27 47 25 41 21 38 C17 35 13 38 12 31 C11 19 20 10 32 10 Z M32 24 A8 8 0 1 1 32 40 A8 8 0 1 1 32 24 Z" fill="url(#${g1})"/>
          <!-- Specular & Sprinkles -->
          <path d="M18 22 A14 14 0 0 1 32 14" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.65"/>
          <rect x="37" y="16" width="5" height="2.2" rx="1.1" fill="#FFF59D" transform="rotate(32 37 16)"/>
          <rect x="43" y="27" width="5" height="2.2" rx="1.1" fill="#80D8FF" transform="rotate(-24 43 27)"/>
          <rect x="17" y="29" width="5" height="2.2" rx="1.1" fill="#FFFFFF" transform="rotate(42 17 29)"/>
          <rect x="29" y="42" width="5" height="2.2" rx="1.1" fill="#FFF59D" transform="rotate(-12 29 42)"/>
        </svg>
      `;

    case 'orange':
      // Cute 3D Orange Gummy Bear / Citrus Macaron
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="香橙马卡龙">
          <defs>
            <linearGradient id="${g1}" x1="20%" y1="0%" x2="80%" y2="100%">
              <stop offset="0%" stop-color="#FFD48A"/>
              <stop offset="52%" stop-color="#FF8C1A"/>
              <stop offset="100%" stop-color="#CC5500"/>
            </linearGradient>
          </defs>
          <!-- Bottom Macaron Shell -->
          <path d="M12 37 Q12 50 32 50 Q52 50 52 37 Z" fill="url(#${g1})"/>
          <!-- Fluffy Cream Filling -->
          <rect x="10" y="31" width="44" height="8" rx="4" fill="#FFF8E6"/>
          <!-- Top Glossy Macaron Dome -->
          <path d="M11 32 Q11 14 32 14 Q53 14 53 32 Z" fill="url(#${g1})"/>
          <ellipse cx="25" cy="21" rx="8" ry="3.4" fill="#FFFFFF" opacity="0.58" transform="rotate(-12 25 21)"/>
        </svg>
      `;

    case 'mint':
    default:
      // Mint Peppermint Swirl Candy Round
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="薄荷糖">
          <defs>
            <radialGradient id="${g1}" cx="35%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="55%" stop-color="#E6FFF9"/>
              <stop offset="100%" stop-color="#A8ECE2"/>
            </radialGradient>
            <clipPath id="${clip}"><circle cx="32" cy="32" r="20.5"/></clipPath>
          </defs>
          <circle cx="32" cy="32" r="20.5" fill="url(#${g1})"/>
          <g clip-path="url(#${clip})" fill="#22C4AE">
            ${[0, 60, 120, 180, 240, 300]
              .map(
                (a) =>
                  `<path d="M32 32 Q39 20 52 18 L54 27 Q42 29 32 32 Z" transform="rotate(${a} 32 32)"/>`
              )
              .join('')}
          </g>
          <circle cx="32" cy="32" r="5" fill="#FFFFFF"/>
          <ellipse cx="24" cy="21" rx="6.8" ry="3.2" fill="#FFFFFF" opacity="0.78" transform="rotate(-26 24 21)"/>
        </svg>
      `;
  }
}

/* ==================== 3. PEARL & JEWEL (珠光宝石：红钻戒、黄皇冠、蓝钻石、紫吊坠、粉心钻、橙玉佩、翠玉镯！) ==================== */
function renderPearlJewelSvg(c, size) {
  const g1 = nextSvgUid(`jw1_${c.key}`);
  const g2 = nextSvgUid(`jw2_${c.key}`);
  const g3 = nextSvgUid(`jw3_${c.key}`);

  switch (c.key) {
    case 'red':
      // Crimson Ruby Gold Ring (红宝石钻戒) — unmistakable gold band + blazing faceted ruby crown!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="红宝石钻戒">
          <defs>
            <linearGradient id="${g1}" x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stop-color="#FFF2A8"/>
              <stop offset="32%" stop-color="#F6C544"/>
              <stop offset="72%" stop-color="#C98A14"/>
              <stop offset="100%" stop-color="#FFE07A"/>
            </linearGradient>
            <linearGradient id="${g2}" x1="12%" y1="5%" x2="88%" y2="95%">
              <stop offset="0%" stop-color="#FFC4CC"/>
              <stop offset="28%" stop-color="#FF2942"/>
              <stop offset="70%" stop-color="#C80E27"/>
              <stop offset="100%" stop-color="#7A0616"/>
            </linearGradient>
          </defs>
          <!-- 3D Gold Ring Band -->
          <circle cx="32" cy="39" r="15.5" fill="none" stroke="#A66B08" stroke-width="7.2"/>
          <circle cx="32" cy="38.5" r="15.5" fill="none" stroke="url(#${g1})" stroke-width="5.6"/>
          <path d="M18 35 A15.5 15.5 0 0 1 30 23.5" fill="none" stroke="#FFFBE0" stroke-width="2" stroke-linecap="round" opacity="0.82"/>
          <path d="M44 47 A15.5 15.5 0 0 1 25 53" fill="none" stroke="#FFE898" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
          <!-- Gold Setting Collar -->
          <path d="M22 25 L42 25 L38 30 L26 30 Z" fill="url(#${g1})" stroke="#9E6508" stroke-width="1"/>
          <!-- Faceted Crimson Ruby Gemstone on Top -->
          <polygon points="22,11 42,11 48,19 32,30 16,19" fill="url(#${g2})"/>
          <polygon points="22,11 42,11 38,19 26,19" fill="#FF9AA8" opacity="0.72"/>
          <polygon points="16,19 26,19 32,30" fill="#8C081A" opacity="0.34"/>
          <polygon points="38,19 48,19 32,30" fill="#6E0412" opacity="0.44"/>
          <polygon points="26,19 38,19 32,30" fill="#FF4B60" opacity="0.78"/>
          <line x1="16" y1="19" x2="48" y2="19" stroke="#FFD6DC" stroke-width="1.1" opacity="0.8"/>
          <!-- 4 Gold Prongs -->
          <circle cx="21" cy="14" r="2.2" fill="#FFE68A" stroke="#A86E08" stroke-width="0.8"/>
          <circle cx="43" cy="14" r="2.2" fill="#FFE68A" stroke="#A86E08" stroke-width="0.8"/>
          <circle cx="25" cy="24.5" r="2" fill="#F2BE3C"/>
          <circle cx="39" cy="24.5" r="2" fill="#F2BE3C"/>
          <!-- Crisp Star Sparkle -->
          <path d="M44 9 L45.3 4.5 L46.6 9 L51.1 10.3 L46.6 11.6 L45.3 16.1 L44 11.6 L39.5 10.3 Z" fill="#FFFFFF"/>
        </svg>
      `;

    case 'blue':
      // Classic Brilliant-Cut Ocean-Blue Diamond (璀璨蓝钻石)
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="海洋蓝钻石">
          <defs>
            <linearGradient id="${g1}" x1="5%" y1="0%" x2="95%" y2="100%">
              <stop offset="0%" stop-color="#E6FAFF"/>
              <stop offset="28%" stop-color="#47BAFF"/>
              <stop offset="68%" stop-color="#1473E6"/>
              <stop offset="100%" stop-color="#07328F"/>
            </linearGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="55%" stop-color="#A8E8FF"/>
              <stop offset="100%" stop-color="#3DA9FC"/>
            </linearGradient>
          </defs>
          <!-- Outer Diamond Silhouette -->
          <polygon points="17,12 47,12 56,25 32,55 8,25" fill="url(#${g1})"/>
          <!-- Top Crown Facets -->
          <polygon points="17,12 47,12 41,25 23,25" fill="url(#${g2})" opacity="0.92"/>
          <polygon points="17,12 23,25 8,25" fill="#9EE6FF" opacity="0.72"/>
          <polygon points="47,12 56,25 41,25" fill="#1C7CE8" opacity="0.65"/>
          <!-- Lower Pavilion Facets -->
          <polygon points="8,25 23,25 32,55" fill="#1E88F5" opacity="0.5"/>
          <polygon points="23,25 41,25 32,55" fill="#5CCBFF" opacity="0.58"/>
          <polygon points="41,25 56,25 32,55" fill="#062B7A" opacity="0.52"/>
          <!-- Sharp Specular Edges -->
          <polyline points="8,25 56,25" stroke="#E8FAFF" stroke-width="1.4" opacity="0.9"/>
          <polyline points="23,25 32,55 41,25" fill="none" stroke="#D1F4FF" stroke-width="1.1" opacity="0.78"/>
          <polygon points="17,12 47,12 56,25 32,55 8,25" fill="none" stroke="#FFFFFF" stroke-width="1.1" opacity="0.62"/>
          <!-- Twin Sparkles -->
          <path d="M19 15 L20.5 9.5 L22 15 L27.5 16.5 L22 18 L20.5 23.5 L19 18 L13.5 16.5 Z" fill="#FFFFFF"/>
          <path d="M43 32 L44 28.5 L45 32 L48.5 33 L45 34 L44 37.5 L43 34 L39.5 33 Z" fill="#FFFFFF" opacity="0.9"/>
        </svg>
      `;

    case 'mint':
      // Imperial Emerald Jade Bangle (帝王绿翡翠玉镯) — thick translucent glossy circular jade bracelet + gold clasp!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="帝王绿翡翠玉镯">
          <defs>
            <linearGradient id="${g1}" x1="10%" y1="8%" x2="90%" y2="92%">
              <stop offset="0%" stop-color="#A8FFE6"/>
              <stop offset="28%" stop-color="#1FD697"/>
              <stop offset="68%" stop-color="#0C9E6C"/>
              <stop offset="100%" stop-color="#055C3E"/>
            </linearGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFF4B5"/>
              <stop offset="50%" stop-color="#F2BD38"/>
              <stop offset="100%" stop-color="#B87A0A"/>
            </linearGradient>
          </defs>
          <!-- Outer Jade Depth Shadow -->
          <circle cx="32" cy="33.5" r="18.5" fill="none" stroke="#065237" stroke-width="11"/>
          <!-- Main Translucent Imperial Jade Bangle Ring -->
          <circle cx="32" cy="32" r="18.5" fill="none" stroke="url(#${g1})" stroke-width="10.2"/>
          <!-- Inner Jade Luminosity & Glassy Curvature -->
          <circle cx="32" cy="32" r="18.5" fill="none" stroke="#6CFFD0" stroke-width="3.4" opacity="0.42"/>
          <path d="M16 24 A18.5 18.5 0 0 1 38 14.5" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" opacity="0.72"/>
          <path d="M47 41 A18.5 18.5 0 0 1 26 49.5" fill="none" stroke="#9DFFE0" stroke-width="2" stroke-linecap="round" opacity="0.55"/>
          <!-- Ornate 18K Gold Clasp Band Wrapped on Lower-Right -->
          <g transform="rotate(35 45 45)">
            <rect x="40" y="38.5" width="9.5" height="13" rx="2.6" fill="url(#${g2})" stroke="#966006" stroke-width="1"/>
            <line x1="43" y1="39.5" x2="43" y2="50.5" stroke="#FFF9D6" stroke-width="1.2" opacity="0.85"/>
            <circle cx="46.2" cy="45" r="1.8" fill="#FFF7C2"/>
          </g>
          <!-- Sparkle on Top-Left Jade Sheen -->
          <path d="M19 16 L20.2 12 L21.4 16 L25.4 17.2 L21.4 18.4 L20.2 22.4 L19 18.4 L15 17.2 Z" fill="#FFFFFF" opacity="0.95"/>
        </svg>
      `;

    case 'yellow':
      // Royal Gold & Citrine Tiara Crown (鎏金黄钻皇冠) — 3-peak golden crown + glowing yellow gems!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="鎏金黄钻皇冠">
          <defs>
            <linearGradient id="${g1}" x1="10%" y1="5%" x2="90%" y2="95%">
              <stop offset="0%" stop-color="#FFF8BA"/>
              <stop offset="35%" stop-color="#FFD038"/>
              <stop offset="75%" stop-color="#E59800"/>
              <stop offset="100%" stop-color="#A85E00"/>
            </linearGradient>
            <radialGradient id="${g2}" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="45%" stop-color="#FFF080"/>
              <stop offset="100%" stop-color="#F59E0B"/>
            </radialGradient>
          </defs>
          <!-- Back Crown Inner Shadow -->
          <path d="M12 46 L10 22 L23 32 L32 14 L41 32 L54 22 L52 46 Z" fill="#A65E00"/>
          <!-- Main 3-Peak Royal Gold Crown -->
          <path d="M11 45 L9 21 L22.5 31 L32 13 L41.5 31 L55 21 L53 45 Q32 51 11 45 Z" fill="url(#${g1})" stroke="#9C5700" stroke-width="1.2" stroke-linejoin="round"/>
          <!-- Bottom Jeweled Rim Band -->
          <path d="M11 43 Q32 49 53 43 L52 50 Q32 56 12 50 Z" fill="#D48400"/>
          <path d="M12 42.5 Q32 48.5 52 42.5" fill="none" stroke="#FFF6B8" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
          <!-- 3 Pearl Spire Finials -->
          <circle cx="9.5" cy="19.5" r="3.4" fill="url(#${g2})" stroke="#C77E00" stroke-width="1"/>
          <circle cx="32" cy="11.5" r="4.2" fill="url(#${g2})" stroke="#C77E00" stroke-width="1"/>
          <circle cx="54.5" cy="19.5" r="3.4" fill="url(#${g2})" stroke="#C77E00" stroke-width="1"/>
          <!-- Center Faceted Citrine Diamond -->
          <polygon points="32,26 38,34 32,42 26,34" fill="#FFF7A8" stroke="#B86B00" stroke-width="1.1"/>
          <polygon points="32,28 35.8,34 32,40 28.2,34" fill="#FFAE00"/>
          <polygon points="32,28 35.8,34 32,33 28.2,34" fill="#FFFFFF" opacity="0.82"/>
          <!-- Side Gems -->
          <circle cx="20" cy="39" r="2.7" fill="#FFF7B2" stroke="#B56A00" stroke-width="0.9"/>
          <circle cx="44" cy="39" r="2.7" fill="#FFF7B2" stroke="#B56A00" stroke-width="0.9"/>
          <path d="M39 14 L40 10.5 L41 14 L44.5 15 L41 16 L40 19.5 L39 16 L35.5 15 Z" fill="#FFFFFF"/>
        </svg>
      `;

    case 'purple':
      // Ornate Amethyst Crystal Necklace Pendant (紫水晶宝石吊坠)
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="紫水晶宝石吊坠">
          <defs>
            <linearGradient id="${g1}" x1="15%" y1="5%" x2="85%" y2="95%">
              <stop offset="0%" stop-color="#F7E4FF"/>
              <stop offset="30%" stop-color="#B55CFF"/>
              <stop offset="72%" stop-color="#7520D6"/>
              <stop offset="100%" stop-color="#3C0A82"/>
            </linearGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFFFFF"/>
              <stop offset="50%" stop-color="#E2D8F2"/>
              <stop offset="100%" stop-color="#A395C4"/>
            </linearGradient>
          </defs>
          <!-- Delicate Necklace Chain Arc & Silver Bail -->
          <path d="M17 8 Q32 18 47 8" fill="none" stroke="#E5D8FA" stroke-width="2" stroke-linecap="round" opacity="0.9"/>
          <ellipse cx="32" cy="14" rx="4.2" ry="5.5" fill="none" stroke="url(#${g2})" stroke-width="2.8"/>
          <!-- Ornate Silver Halo Bezel -->
          <path d="M32 17 C44 28 50 36 50 42.5 A18 18 0 1 1 14 42.5 C14 36 20 28 32 17 Z" fill="url(#${g2})" stroke="#7B67A6" stroke-width="1"/>
          <!-- Inner Faceted Royal Amethyst Teardrop -->
          <path d="M32 20.5 C41.5 29.5 46.2 36.2 46.2 42 A14.2 14.2 0 1 1 17.8 42 C17.8 36.2 22.5 29.5 32 20.5 Z" fill="url(#${g1})"/>
          <!-- Crystal Facet Planes -->
          <polygon points="32,21 41,39 32,48 23,39" fill="#E3B5FF" opacity="0.45"/>
          <polygon points="32,21 37,37 32,33 27,37" fill="#FFFFFF" opacity="0.62"/>
          <ellipse cx="25.5" cy="36.5" rx="2.6" ry="6" fill="#FFFFFF" opacity="0.58" transform="rotate(20 25.5 36.5)"/>
          <!-- Tiny Halo Pearls -->
          <circle cx="16.5" cy="43" r="1.6" fill="#FFFFFF"/>
          <circle cx="47.5" cy="43" r="1.6" fill="#FFFFFF"/>
          <circle cx="32" cy="57.5" r="2" fill="#FFFFFF"/>
          <path d="M41 21 L42.1 17 L43.2 21 L47.2 22.1 L43.2 23.2 L42.1 27.2 L41 23.2 L37 22.1 Z" fill="#FFFFFF"/>
        </svg>
      `;

    case 'orange':
      // Carved Honey-Amber Peace Jade Disc (琥珀平安玉佩) — warm glowing amber jade coin with red-gold silk knot!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="琥珀平安玉佩">
          <defs>
            <radialGradient id="${g1}" cx="34%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#FFF0B0"/>
              <stop offset="32%" stop-color="#FF9E1F"/>
              <stop offset="72%" stop-color="#E05C00"/>
              <stop offset="100%" stop-color="#8F2E00"/>
            </radialGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFE680"/>
              <stop offset="100%" stop-color="#CC7A00"/>
            </linearGradient>
          </defs>
          <!-- Silk Cord & Gold Bead at Top -->
          <path d="M32 6 C25 6 24 14 32 16 C40 14 39 6 32 6 Z" fill="none" stroke="#E8382B" stroke-width="2.6"/>
          <circle cx="32" cy="17.5" r="3.6" fill="url(#${g2})" stroke="#9C5600" stroke-width="1"/>
          <!-- Translucent Carved Amber Bi-Disc (平安扣) with Clean Center Hole -->
          <path fill-rule="evenodd" d="M32 19 A18.5 18.5 0 1 0 32 56 A18.5 18.5 0 1 0 32 19 Z M32 32.5 A5 5 0 1 1 32 42.5 A5 5 0 1 1 32 32.5 Z" fill="url(#${g1})"/>
          <!-- Carved Rim & Inner Ring Highlights -->
          <circle cx="32" cy="37.5" r="18.2" fill="none" stroke="#FFD678" stroke-width="1.3" opacity="0.72"/>
          <circle cx="32" cy="37.5" r="5.2" fill="none" stroke="#FFF2BD" stroke-width="1.4" opacity="0.82"/>
          <path d="M18.5 31 A14 14 0 0 1 33 23.5" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.62"/>
          <path d="M44 43 A14 14 0 0 1 30 51" fill="none" stroke="#FFD480" stroke-width="2" stroke-linecap="round" opacity="0.52"/>
          <!-- Sparkle -->
          <path d="M45 24 L46.1 20.5 L47.2 24 L50.7 25.1 L47.2 26.2 L46.1 29.7 L45 26.2 L41.5 25.1 Z" fill="#FFFFFF"/>
        </svg>
      `;

    case 'pink':
    default:
      // Rose-Pink Heart Diamond Bow Brooch (樱粉心钻蝴蝶结胸针)
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="樱粉心钻胸针">
          <defs>
            <linearGradient id="${g1}" x1="12%" y1="5%" x2="88%" y2="95%">
              <stop offset="0%" stop-color="#FFE3F1"/>
              <stop offset="30%" stop-color="#FF63AA"/>
              <stop offset="72%" stop-color="#DB2777"/>
              <stop offset="100%" stop-color="#8C1048"/>
            </linearGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="#FFF0F5"/>
              <stop offset="50%" stop-color="#F7B3C8"/>
              <stop offset="100%" stop-color="#C97390"/>
            </linearGradient>
          </defs>
          <!-- Rose-Gold Ribbon Bow Crown on Top -->
          <path d="M32 16 C25 8 14 10 15 18 C16 23 25 22 32 18 C39 22 48 23 49 18 C50 10 39 8 32 16 Z" fill="url(#${g2})" stroke="#B85C7D" stroke-width="1.1"/>
          <circle cx="32" cy="17" r="3.4" fill="#FFFFFF" stroke="#D17494" stroke-width="1.1"/>
          <!-- Rose-Gold Heart Halo Frame -->
          <path d="M32 56 C23 49 10 39 10 27.5 C10 19.5 16.5 15 23.5 15 C28 15 30.8 17.4 32 20.4 C33.2 17.4 36 15 40.5 15 C47.5 15 54 19.5 54 27.5 C54 39 41 49 32 56 Z" fill="url(#${g2})"/>
          <!-- Faceted Rose-Pink Heart Diamond -->
          <path d="M32 52.5 C24.5 46.5 13.5 38 13.5 28 C13.5 21.5 18.8 18 24.2 18 C28.2 18 30.8 20.4 32 23.2 C33.2 20.4 35.8 18 39.8 18 C45.2 18 50.5 21.5 50.5 28 C50.5 38 39.5 46.5 32 52.5 Z" fill="url(#${g1})"/>
          <!-- Inner Heart Diamond Facets -->
          <path d="M32 45.5 C27 41 20 35 20 28.5 C20 24.5 23.2 22.5 26.2 22.5 C29 22.5 31 24.5 32 26.5 C33 24.5 35 22.5 37.8 22.5 C40.8 22.5 44 24.5 44 28.5 C44 35 37 41 32 45.5 Z" fill="#FF98C9" opacity="0.58"/>
          <polygon points="22,26 32,27 28,36" fill="#FFFFFF" opacity="0.55"/>
          <path d="M21 25 L22.2 21 L23.4 25 L27.4 26.2 L23.4 27.4 L22.2 31.4 L21 27.4 L17 26.2 Z" fill="#FFFFFF"/>
        </svg>
      `;
  }
}

/* ==================== 4. VEGGIE THEME (蔬菜主题：西红柿、玉米、圆甘蓝、紫茄子、红薯、胡萝卜、大白菜！) ==================== */
function renderVeggieSvg(c, size) {
  const g1 = nextSvgUid(`vg1_${c.key}`);
  const g2 = nextSvgUid(`vg2_${c.key}`);

  switch (c.key) {
    case 'red':
      // Plump Glossy 3D Red Tomato with Green Star Calyx!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="红西红柿">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="28%" r="72%">
              <stop offset="0%" stop-color="#FF968E"/>
              <stop offset="38%" stop-color="#F0322E"/>
              <stop offset="100%" stop-color="#A81214"/>
            </radialGradient>
          </defs>
          <ellipse cx="32" cy="36" rx="22" ry="19" fill="url(#${g1})"/>
          <ellipse cx="22.5" cy="27.5" rx="6.2" ry="3.2" fill="#FFFFFF" opacity="0.58" transform="rotate(-26 22.5 27.5)"/>
          <!-- Green Tomato Calyx Star & Stem -->
          <path d="M32 19 L22 15 L27 22 L19 25 L29 24 L32 28 L35 24 L45 25 L37 22 L42 15 Z" fill="#3BA84C"/>
          <path d="M32 19 Q33 12 36 10" fill="none" stroke="#2D853C" stroke-width="3" stroke-linecap="round"/>
        </svg>
      `;

    case 'yellow':
      // Golden Sweet Corn Cob wrapped in crisp Green Husks!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="金黄玉米">
          <defs>
            <linearGradient id="${g1}" x1="20%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stop-color="#FFF28A"/>
              <stop offset="52%" stop-color="#FFC414"/>
              <stop offset="100%" stop-color="#D98200"/>
            </linearGradient>
          </defs>
          <!-- Plump Golden Corn Cob -->
          <ellipse cx="32" cy="29" rx="13" ry="19" fill="url(#${g1})"/>
          <!-- Corn Kernel Dimples -->
          <g fill="#E59800" opacity="0.48">
            <circle cx="27" cy="18" r="2.2"/><circle cx="32" cy="17" r="2.2"/><circle cx="37" cy="18" r="2.2"/>
            <circle cx="25" cy="24" r="2.3"/><circle cx="32" cy="24" r="2.3"/><circle cx="39" cy="24" r="2.3"/>
            <circle cx="25" cy="31" r="2.3"/><circle cx="32" cy="31" r="2.3"/><circle cx="39" cy="31" r="2.3"/>
            <circle cx="26" cy="38" r="2.2"/><circle cx="32" cy="38" r="2.2"/><circle cx="38" cy="38" r="2.2"/>
          </g>
          <ellipse cx="27" cy="21" rx="3" ry="6" fill="#FFFFFF" opacity="0.42"/>
          <!-- Green Husk Leaves cradling bottom -->
          <path d="M16 32 C16 46 23 54 32 55 C27 47 25 38 22 30 Z" fill="#52C45B"/>
          <path d="M48 32 C48 46 41 54 32 55 C37 47 39 38 42 30 Z" fill="#3BA347"/>
          <path d="M23 43 Q32 58 41 43 Q32 49 23 43 Z" fill="#6CD873"/>
        </svg>
      `;

    case 'blue':
      // Crisp Sky-Blue / Glaucous Blue-Green Round Cabbage!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="圆甘蓝">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#A6E4FF"/>
              <stop offset="52%" stop-color="#38A3E8"/>
              <stop offset="100%" stop-color="#1966B3"/>
            </radialGradient>
          </defs>
          <!-- Outer Ruffled Leaves -->
          <circle cx="21" cy="35" r="14" fill="#298AD4"/>
          <circle cx="43" cy="35" r="14" fill="#1E73BF"/>
          <circle cx="32" cy="23" r="14" fill="#4DB6F2"/>
          <!-- Inner Compact Cabbage Head -->
          <circle cx="32" cy="34" r="17" fill="url(#${g1})"/>
          <!-- Crisp Leaf Veins -->
          <path d="M22 25 Q32 34 42 25" fill="none" stroke="#E0F6FF" stroke-width="2.4" stroke-linecap="round" opacity="0.72"/>
          <path d="M19 36 Q32 45 45 36" fill="none" stroke="#E0F6FF" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>
          <ellipse cx="26" cy="24" rx="5" ry="2.6" fill="#FFFFFF" opacity="0.45" transform="rotate(-20 26 24)"/>
        </svg>
      `;

    case 'purple':
      // Glossy Plump Purple Eggplant with Green Cap!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="紫茄子">
          <defs>
            <radialGradient id="${g1}" cx="34%" cy="32%" r="74%">
              <stop offset="0%" stop-color="#D49EFF"/>
              <stop offset="40%" stop-color="#8A35E0"/>
              <stop offset="100%" stop-color="#481185"/>
            </radialGradient>
          </defs>
          <!-- Curved Plump Eggplant Body -->
          <path d="M38 15 C45 19 48 31 44 43 C40 53 26 57 18 50 C11 44 13 33 21 26 C26 21 31 15 38 15 Z" fill="url(#${g1})"/>
          <ellipse cx="26" cy="36" rx="4.2" ry="9.5" fill="#FFFFFF" opacity="0.38" transform="rotate(26 26 36)"/>
          <!-- Green Eggplant Crown & Stem -->
          <path d="M31 18 C34 11 43 12 46 21 C42 19 39 23 36 21 C34 19 33 22 31 18 Z" fill="#46B853"/>
          <path d="M39 14 Q42 9 46 10" fill="none" stroke="#2D8A38" stroke-width="3" stroke-linecap="round"/>
        </svg>
      `;

    case 'pink':
      // Cute Rose-Pink Sweet Potato (红薯) with Creamy Golden Cut Tip!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="红薯">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="28%" r="76%">
              <stop offset="0%" stop-color="#FFB2C9"/>
              <stop offset="45%" stop-color="#E65586"/>
              <stop offset="100%" stop-color="#9E2452"/>
            </radialGradient>
          </defs>
          <!-- Tapered Plump Sweet Potato rotated diagonally -->
          <path d="M12 45 C10 35 20 20 34 14 C44 10 53 13 53 20 C53 31 42 46 28 51 C18 55 13 52 12 45 Z" fill="url(#${g1})"/>
          <!-- Sweet Potato Root Dimples & Specular -->
          <ellipse cx="29" cy="25" rx="7.5" ry="3.2" fill="#FFFFFF" opacity="0.4" transform="rotate(-32 29 25)"/>
          <circle cx="36" cy="34" r="1.5" fill="#8C1D45" opacity="0.45"/>
          <circle cx="24" cy="40" r="1.5" fill="#8C1D45" opacity="0.45"/>
          <circle cx="42" cy="24" r="1.4" fill="#8C1D45" opacity="0.4"/>
          <!-- Golden Cut End revealing sweet potato flesh -->
          <ellipse cx="16.5" cy="47.5" rx="4.5" ry="3.2" fill="#FFE082" transform="rotate(-35 16.5 47.5)"/>
        </svg>
      `;

    case 'orange':
      // Plump 3D Cartoon Orange Carrot with Leafy Top!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="胡萝卜">
          <defs>
            <linearGradient id="${g1}" x1="15%" y1="10%" x2="85%" y2="95%">
              <stop offset="0%" stop-color="#FFC266"/>
              <stop offset="45%" stop-color="#FF7A14"/>
              <stop offset="100%" stop-color="#C94600"/>
            </linearGradient>
          </defs>
          <!-- Leafy Green Carrot Tops -->
          <ellipse cx="44" cy="14" rx="4.5" ry="9" fill="#4BC756" transform="rotate(28 44 14)"/>
          <ellipse cx="50" cy="20" rx="4.5" ry="8.5" fill="#35A842" transform="rotate(62 50 20)"/>
          <ellipse cx="38" cy="13" rx="3.8" ry="7.5" fill="#6BE073" transform="rotate(-4 38 13)"/>
          <!-- Plump Tapered Carrot Body -->
          <path d="M46 19 C50 24 44 37 31 48 C21 56 14 55 12 52 C10 49 12 42 20 32 C31 19 41 14 46 19 Z" fill="url(#${g1})"/>
          <!-- Carrot Creases & Gloss -->
          <path d="M35 24 L40 29 M28 32 L33 37 M22 40 L26 44" stroke="#B83B00" stroke-width="1.8" stroke-linecap="round" opacity="0.45"/>
          <ellipse cx="32" cy="26" rx="6.5" ry="2.6" fill="#FFFFFF" opacity="0.46" transform="rotate(-42 32 26)"/>
        </svg>
      `;

    case 'mint':
    default:
      // Fresh Crisp Chinese Cabbage / Bok Choy (小白菜/大白菜)!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="小白菜">
          <defs>
            <radialGradient id="${g1}" cx="40%" cy="24%" r="76%">
              <stop offset="0%" stop-color="#9BF7BE"/>
              <stop offset="48%" stop-color="#32C46C"/>
              <stop offset="100%" stop-color="#178246"/>
            </radialGradient>
            <linearGradient id="${g2}" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#E4F5E8"/>
              <stop offset="45%" stop-color="#FFFFFF"/>
              <stop offset="100%" stop-color="#D3EBD9"/>
            </linearGradient>
          </defs>
          <!-- Lush Crisp Green Leaves Fan -->
          <ellipse cx="22" cy="23" rx="11" ry="14" fill="#2AB060" transform="rotate(-22 22 23)"/>
          <ellipse cx="42" cy="23" rx="11" ry="14" fill="#219952" transform="rotate(22 42 23)"/>
          <ellipse cx="32" cy="21" rx="12" ry="14" fill="url(#${g1})"/>
          <!-- Crisp Ivory White Stalks Base -->
          <path d="M21 31 Q21 53 32 54 Q43 53 43 31 Q37 36 32 34 Q27 36 21 31 Z" fill="url(#${g2})"/>
          <path d="M32 34 V52" stroke="#BCE0C5" stroke-width="1.8" stroke-linecap="round"/>
          <ellipse cx="28" cy="17" rx="4" ry="2.2" fill="#FFFFFF" opacity="0.45" transform="rotate(-15 28 17)"/>
        </svg>
      `;
  }
}

/* ==================== 5. TOY LAND (玩具乐园：小汽车、小黄鸭、机器人、小章鱼、小熊、小火箭、小恐龙！) ==================== */
function renderToySvg(c, size) {
  const g1 = nextSvgUid(`ty1_${c.key}`);

  switch (c.key) {
    case 'red':
      // Cute 3D Red Cartoon Toy Car!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="红色小汽车">
          <defs>
            <linearGradient id="${g1}" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FF7B89"/>
              <stop offset="48%" stop-color="#EE2E3D"/>
              <stop offset="100%" stop-color="#A81420"/>
            </linearGradient>
          </defs>
          <!-- Car Cabin & Body -->
          <path d="M18 32 L23 19 Q25 16 32 16 Q39 16 41 19 L46 32 Z" fill="url(#${g1})"/>
          <path d="M22 30 L25 21 Q26 19 32 19 Q38 19 39 21 L42 30 Z" fill="#C4EEFF"/>
          <rect x="9" y="29" width="46" height="17" rx="8" fill="url(#${g1})"/>
          <!-- Cute Headlights & Shine -->
          <circle cx="15" cy="36" r="3.2" fill="#FFF3A1"/>
          <circle cx="49" cy="36" r="3.2" fill="#FFF3A1"/>
          <path d="M18 32 H46" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.42"/>
          <!-- Chubby Toy Wheels -->
          <circle cx="20" cy="46" r="6.8" fill="#3B4252"/>
          <circle cx="20" cy="46" r="3" fill="#E5E9F0"/>
          <circle cx="44" cy="46" r="6.8" fill="#3B4252"/>
          <circle cx="44" cy="46" r="3" fill="#E5E9F0"/>
        </svg>
      `;

    case 'yellow':
      // Iconic Glossy 3D Yellow Rubber Duck!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="小黄鸭">
          <defs>
            <radialGradient id="${g1}" cx="35%" cy="26%" r="74%">
              <stop offset="0%" stop-color="#FFF59D"/>
              <stop offset="48%" stop-color="#FFC714"/>
              <stop offset="100%" stop-color="#E08E00"/>
            </radialGradient>
          </defs>
          <!-- Plump Duck Body -->
          <path d="M13 39 C13 30 22 28 32 30 C41 32 49 27 51 24 C53 33 50 51 31 51 C17 51 13 46 13 39 Z" fill="url(#${g1})"/>
          <!-- Round Duck Head -->
          <circle cx="26" cy="22" r="11.5" fill="url(#${g1})"/>
          <!-- Orange Duck Bill -->
          <ellipse cx="14.5" cy="24" rx="5.5" ry="3.2" fill="#FF7B1A"/>
          <!-- Cute Eye & Wing -->
          <circle cx="23.5" cy="20" r="2.2" fill="#2E2219"/>
          <circle cx="22.9" cy="19.3" r="0.8" fill="#FFFFFF"/>
          <path d="M27 37 Q37 35 41 41 Q34 45 27 42 Z" fill="#F2A400" opacity="0.62"/>
          <ellipse cx="28" cy="15.5" rx="4.2" ry="2" fill="#FFFFFF" opacity="0.58" transform="rotate(-14 28 15.5)"/>
        </svg>
      `;

    case 'blue':
      // Adorable 3D Blue Toy Robot Head!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="蓝色机器人">
          <defs>
            <linearGradient id="${g1}" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stop-color="#8CD8FF"/>
              <stop offset="48%" stop-color="#279AF2"/>
              <stop offset="100%" stop-color="#125CB8"/>
            </linearGradient>
          </defs>
          <!-- Antenna -->
          <rect x="30.5" y="10" width="3" height="8" rx="1.5" fill="#7CCBF7"/>
          <circle cx="32" cy="9.5" r="3.5" fill="#FFD43B"/>
          <!-- Side Ear Bolts -->
          <rect x="9" y="29" width="6" height="12" rx="3" fill="#FF8C42"/>
          <rect x="49" y="29" width="6" height="12" rx="3" fill="#FF8C42"/>
          <!-- Rounded 3D Robot Head -->
          <rect x="14" y="17" width="36" height="34" rx="11" fill="url(#${g1})"/>
          <!-- Glowing Visor Screen -->
          <rect x="19" y="24" width="26" height="14" rx="6" fill="#1E3454"/>
          <circle cx="26.5" cy="31" r="3.2" fill="#5CE1E6"/>
          <circle cx="37.5" cy="31" r="3.2" fill="#5CE1E6"/>
          <path d="M26 43 H38" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" opacity="0.82"/>
          <ellipse cx="24" cy="20" rx="6" ry="1.8" fill="#FFFFFF" opacity="0.5"/>
        </svg>
      `;

    case 'purple':
      // Cute 3D Purple Octopus Plushie!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="紫色小章鱼公仔">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="26%" r="74%">
              <stop offset="0%" stop-color="#E2B8FF"/>
              <stop offset="48%" stop-color="#9B4DFF"/>
              <stop offset="100%" stop-color="#5E1EB5"/>
            </radialGradient>
          </defs>
          <!-- Chubby Tentacles -->
          <circle cx="17" cy="46" r="6.5" fill="#7D32DE"/>
          <circle cx="26.5" cy="49" r="6.5" fill="#8B3EEB"/>
          <circle cx="37.5" cy="49" r="6.5" fill="#8B3EEB"/>
          <circle cx="47" cy="46" r="6.5" fill="#7D32DE"/>
          <!-- Round Plush Head -->
          <ellipse cx="32" cy="29" rx="19" ry="17" fill="url(#${g1})"/>
          <!-- Cute Kawaii Face -->
          <circle cx="25" cy="30" r="2.8" fill="#2E1C42"/>
          <circle cx="39" cy="30" r="2.8" fill="#2E1C42"/>
          <circle cx="24.2" cy="29" r="1" fill="#FFFFFF"/>
          <circle cx="38.2" cy="29" r="1" fill="#FFFFFF"/>
          <ellipse cx="20.5" cy="34" rx="2.8" ry="1.6" fill="#FF9ED2" opacity="0.72"/>
          <ellipse cx="43.5" cy="34" rx="2.8" ry="1.6" fill="#FF9ED2" opacity="0.72"/>
          <path d="M29.5 34 Q32 36.5 34.5 34" fill="none" stroke="#2E1C42" stroke-width="1.8" stroke-linecap="round"/>
          <ellipse cx="25" cy="19" rx="5.5" ry="2.6" fill="#FFFFFF" opacity="0.45" transform="rotate(-20 25 19)"/>
        </svg>
      `;

    case 'pink':
      // Cute 3D Pink Teddy Bear Plush!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="粉色泰迪小熊">
          <defs>
            <radialGradient id="${g1}" cx="38%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#FFC7E2"/>
              <stop offset="50%" stop-color="#FF6CAE"/>
              <stop offset="100%" stop-color="#C9327A"/>
            </radialGradient>
          </defs>
          <!-- Round Teddy Ears -->
          <circle cx="17" cy="18" r="8.5" fill="url(#${g1})"/>
          <circle cx="17" cy="18" r="4.5" fill="#FFE6F2"/>
          <circle cx="47" cy="18" r="8.5" fill="url(#${g1})"/>
          <circle cx="47" cy="18" r="4.5" fill="#FFE6F2"/>
          <!-- Plump Bear Head -->
          <circle cx="32" cy="34" r="19" fill="url(#${g1})"/>
          <!-- Cream Snout & Cute Face -->
          <ellipse cx="32" cy="39" rx="8.5" ry="6.5" fill="#FFF2F8"/>
          <ellipse cx="32" cy="36.5" rx="3.2" ry="2.2" fill="#59283D"/>
          <path d="M32 38.5 V41 M29.5 41.2 Q32 43 34.5 41.2" fill="none" stroke="#59283D" stroke-width="1.6" stroke-linecap="round"/>
          <circle cx="24" cy="32" r="2.4" fill="#3B1D2B"/>
          <circle cx="40" cy="32" r="2.4" fill="#3B1D2B"/>
          <circle cx="23.3" cy="31.2" r="0.9" fill="#FFFFFF"/>
          <circle cx="39.3" cy="31.2" r="0.9" fill="#FFFFFF"/>
        </svg>
      `;

    case 'orange':
      // Fun 3D Orange Toy Rocket!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="橙色玩具火箭">
          <defs>
            <linearGradient id="${g1}" x1="15%" y1="10%" x2="85%" y2="90%">
              <stop offset="0%" stop-color="#FFD07A"/>
              <stop offset="48%" stop-color="#FF7F11"/>
              <stop offset="100%" stop-color="#C44600"/>
            </linearGradient>
          </defs>
          <!-- Flame Tail -->
          <path d="M13 51 C13 44 19 42 22 45 C25 48 20 53 13 51 Z" fill="#FFE066"/>
          <!-- Side Fins -->
          <path d="M22 33 L12 36 L19 44 Z" fill="#E63946"/>
          <path d="M31 42 L28 52 L20 45 Z" fill="#E63946"/>
          <!-- Rocket Fuselage -->
          <path d="M51 13 C50 26 42 38 29 45 L19 35 C26 22 38 14 51 13 Z" fill="url(#${g1})"/>
          <!-- Round Porthole Window -->
          <circle cx="36" cy="28" r="6.2" fill="#FFFFFF"/>
          <circle cx="36" cy="28" r="4.2" fill="#4DC3FF"/>
          <circle cx="34.5" cy="26.5" r="1.4" fill="#FFFFFF"/>
        </svg>
      `;

    case 'mint':
    default:
      // Cute 3D Green Baby Dinosaur Toy!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="绿色小恐龙">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#A6F5D8"/>
              <stop offset="48%" stop-color="#28C28F"/>
              <stop offset="100%" stop-color="#117D5B"/>
            </radialGradient>
          </defs>
          <!-- Yellow Back Spikes -->
          <circle cx="39" cy="14" r="3.5" fill="#FFD43B"/>
          <circle cx="46" cy="22" r="3.5" fill="#FFD43B"/>
          <circle cx="48" cy="33" r="3.2" fill="#FFD43B"/>
          <!-- Dino Head & Chubby Body -->
          <path d="M18 22 C18 13 28 11 36 14 C44 17 48 26 47 38 C46 48 39 53 29 53 C20 53 15 47 16 39 C17 34 21 32 23 30 C18 29 18 26 18 22 Z" fill="url(#${g1})"/>
          <!-- Cream Belly Patch -->
          <ellipse cx="26" cy="43" rx="6.5" ry="7.5" fill="#E8FFF5" opacity="0.88"/>
          <!-- Cute Dino Eye & Smile -->
          <circle cx="27" cy="22" r="2.5" fill="#1C332B"/>
          <circle cx="26.2" cy="21.2" r="0.9" fill="#FFFFFF"/>
          <path d="M19 27 Q23 29 26 27" fill="none" stroke="#145E44" stroke-width="1.6" stroke-linecap="round"/>
        </svg>
      `;
  }
}

/* ==================== 6. FRUIT THEME (水果主题：红苹果、小菠萝、蓝莓、葡萄、水蜜桃、橘子、西瓜！) ==================== */
function renderFruitSvg(c, size) {
  const g1 = nextSvgUid(`fr1_${c.key}`);
  const g2 = nextSvgUid(`fr2_${c.key}`);

  switch (c.key) {
    case 'red':
      // Plump Glossy 3D Red Apple with Leaf & Stem!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="红苹果">
          <defs>
            <radialGradient id="${g1}" cx="34%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#FF99A0"/>
              <stop offset="38%" stop-color="#EF2B3A"/>
              <stop offset="100%" stop-color="#9E0D1B"/>
            </radialGradient>
          </defs>
          <!-- Brown Stem & Green Leaf -->
          <path d="M32 19 Q33 11 37 9" fill="none" stroke="#7A4824" stroke-width="3.2" stroke-linecap="round"/>
          <ellipse cx="41" cy="14" rx="7.5" ry="4" fill="#46C456" transform="rotate(-24 41 14)"/>
          <!-- Plump Apple Silhouette -->
          <path d="M32 20 C25 14 13 18 12 31 C11 45 21 55 28 54 C30.5 53.8 31.2 52.5 32 52.5 C32.8 52.5 33.5 53.8 36 54 C43 55 53 45 52 31 C51 18 39 14 32 20 Z" fill="url(#${g1})"/>
          <ellipse cx="22" cy="28" rx="4.5" ry="7.5" fill="#FFFFFF" opacity="0.48" transform="rotate(18 22 28)"/>
        </svg>
      `;

    case 'yellow':
      // Cute Plump 3D Golden Mini Pineapple with Green Crown!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="金黄小菠萝">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="30%" r="74%">
              <stop offset="0%" stop-color="#FFF28C"/>
              <stop offset="48%" stop-color="#FFB90F"/>
              <stop offset="100%" stop-color="#CC7200"/>
            </radialGradient>
          </defs>
          <!-- Crown Leaves -->
          <path d="M32 22 L22 10 L28 19 L32 7 L36 19 L42 10 Z" fill="#3BB84C"/>
          <!-- Plump Pineapple Body -->
          <ellipse cx="32" cy="38" rx="16.5" ry="17.5" fill="url(#${g1})"/>
          <!-- Diamond Crosshatch Texture -->
          <g stroke="#B86200" stroke-width="1.3" opacity="0.34">
            <line x1="21" y1="28" x2="43" y2="48"/>
            <line x1="27" y1="22" x2="46" y2="40"/>
            <line x1="18" y1="36" x2="36" y2="53"/>
            <line x1="43" y1="28" x2="21" y2="48"/>
            <line x1="37" y1="22" x2="18" y2="40"/>
            <line x1="46" y1="36" x2="28" y2="53"/>
          </g>
          <ellipse cx="25" cy="31" rx="4.5" ry="6.5" fill="#FFFFFF" opacity="0.42" transform="rotate(14 25 31)"/>
        </svg>
      `;

    case 'blue':
      // Glossy Trio of 3D Blueberries with Mint-Green Leaf!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="蓝莓">
          <defs>
            <radialGradient id="${g1}" cx="34%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#9EDBFF"/>
              <stop offset="42%" stop-color="#2B7EE8"/>
              <stop offset="100%" stop-color="#143D8C"/>
            </radialGradient>
          </defs>
          <ellipse cx="38" cy="14" rx="9" ry="4.5" fill="#46C456" transform="rotate(-18 38 14)"/>
          <!-- 3 Plump 3D Blueberries -->
          <circle cx="24" cy="27" r="12.5" fill="url(#${g1})"/>
          <circle cx="41" cy="30" r="12" fill="url(#${g1})"/>
          <circle cx="31" cy="42" r="13" fill="url(#${g1})"/>
          <!-- Crown Calyxes & Specular Dots -->
          <circle cx="31" cy="40" r="3" fill="#133273" opacity="0.45"/>
          <ellipse cx="20" cy="22" rx="3.8" ry="2" fill="#FFFFFF" opacity="0.6" transform="rotate(-25 20 22)"/>
          <ellipse cx="38" cy="25" rx="3.5" ry="1.8" fill="#FFFFFF" opacity="0.58" transform="rotate(-25 38 25)"/>
          <ellipse cx="26" cy="37" rx="4" ry="2.1" fill="#FFFFFF" opacity="0.62" transform="rotate(-25 26 37)"/>
        </svg>
      `;

    case 'purple':
      // Juicy 3D Purple Grape Bunch with Green Leaf!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="紫葡萄">
          <defs>
            <radialGradient id="${g1}" cx="35%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#E2B8FF"/>
              <stop offset="42%" stop-color="#963CE8"/>
              <stop offset="100%" stop-color="#4D138A"/>
            </radialGradient>
          </defs>
          <path d="M32 16 V10" stroke="#7A4824" stroke-width="2.8" stroke-linecap="round"/>
          <ellipse cx="40" cy="14" rx="7.5" ry="4" fill="#4DC75A" transform="rotate(-16 40 14)"/>
          <!-- Cluster of Plump Grapes -->
          <circle cx="22" cy="25" r="8" fill="url(#${g1})"/>
          <circle cx="32" cy="24" r="8.2" fill="url(#${g1})"/>
          <circle cx="42" cy="25" r="8" fill="url(#${g1})"/>
          <circle cx="26" cy="35" r="8.2" fill="url(#${g1})"/>
          <circle cx="38" cy="35" r="8.2" fill="url(#${g1})"/>
          <circle cx="32" cy="45" r="8.4" fill="url(#${g1})"/>
          <!-- Gloss Highlights -->
          <circle cx="20" cy="22" r="2.2" fill="#FFFFFF" opacity="0.58"/>
          <circle cx="30" cy="21" r="2.2" fill="#FFFFFF" opacity="0.58"/>
          <circle cx="40" cy="22" r="2.2" fill="#FFFFFF" opacity="0.58"/>
          <circle cx="24" cy="32" r="2.2" fill="#FFFFFF" opacity="0.55"/>
          <circle cx="30" cy="42" r="2.3" fill="#FFFFFF" opacity="0.58"/>
        </svg>
      `;

    case 'pink':
      // Luscious 3D Pink Juicy Peach with Tip & Leaves!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="水蜜桃">
          <defs>
            <radialGradient id="${g1}" cx="36%" cy="26%" r="76%">
              <stop offset="0%" stop-color="#FFF0D6"/>
              <stop offset="35%" stop-color="#FF8EC0"/>
              <stop offset="76%" stop-color="#FF5296"/>
              <stop offset="100%" stop-color="#C9286B"/>
            </radialGradient>
          </defs>
          <ellipse cx="22" cy="48" rx="8" ry="4" fill="#49C459" transform="rotate(24 22 48)"/>
          <ellipse cx="42" cy="48" rx="8" ry="4" fill="#35A844" transform="rotate(-24 42 48)"/>
          <!-- Plump Peach with Cute Pointed Crown -->
          <path d="M32 10 C39 16 52 24 51 37 C50 48 41 54 32 53 C23 54 14 48 13 37 C12 24 25 16 32 10 Z" fill="url(#${g1})"/>
          <path d="M32 14 Q28 29 31 49" fill="none" stroke="#D12C70" stroke-width="1.6" opacity="0.28"/>
          <ellipse cx="24" cy="27" rx="4.5" ry="7.5" fill="#FFFFFF" opacity="0.46" transform="rotate(22 24 27)"/>
        </svg>
      `;

    case 'orange':
      // Bright Juicy 3D Tangerine / Orange with Leaf!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="大橘子">
          <defs>
            <radialGradient id="${g1}" cx="34%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#FFE08A"/>
              <stop offset="42%" stop-color="#FF8C14"/>
              <stop offset="100%" stop-color="#C94B00"/>
            </radialGradient>
          </defs>
          <ellipse cx="40" cy="14" rx="8.5" ry="4.2" fill="#46C456" transform="rotate(-20 40 14)"/>
          <circle cx="32" cy="35" r="20" fill="url(#${g1})"/>
          <circle cx="32" cy="17" r="3" fill="#35A344"/>
          <!-- Citrus Dimple Pores & Shine -->
          <ellipse cx="23" cy="26" rx="5.5" ry="3" fill="#FFFFFF" opacity="0.56" transform="rotate(-28 23 26)"/>
          <circle cx="42" cy="36" r="1.4" fill="#B84000" opacity="0.32"/>
          <circle cx="38" cy="43" r="1.4" fill="#B84000" opacity="0.32"/>
          <circle cx="44" cy="30" r="1.2" fill="#B84000" opacity="0.32"/>
        </svg>
      `;

    case 'mint':
    default:
      // Crisp 3D Striped Round Green Watermelon!
      return `
        <svg viewBox="0 0 64 64" width="${size}" height="${size}" class="item-svg" aria-label="绿西瓜">
          <defs>
            <radialGradient id="${g1}" cx="35%" cy="28%" r="74%">
              <stop offset="0%" stop-color="#9BF7BE"/>
              <stop offset="48%" stop-color="#2FC46E"/>
              <stop offset="100%" stop-color="#11733E"/>
            </radialGradient>
            <clipPath id="${g2}"><circle cx="32" cy="33" r="20"/></clipPath>
          </defs>
          <path d="M32 13 Q34 8 38 9" fill="none" stroke="#1E7D44" stroke-width="2.8" stroke-linecap="round"/>
          <circle cx="32" cy="33" r="20" fill="url(#${g1})"/>
          <g clip-path="url(#${g2})" fill="none" stroke="#0E5E31" stroke-width="3.6" stroke-linecap="round" opacity="0.55">
            <path d="M21 12 Q16 33 21 54"/>
            <path d="M32 11 Q29 33 32 55"/>
            <path d="M43 12 Q48 33 43 54"/>
          </g>
          <ellipse cx="23.5" cy="24" rx="5.5" ry="2.8" fill="#FFFFFF" opacity="0.52" transform="rotate(-28 23.5 24)"/>
        </svg>
      `;
  }
}

/* ==================== 6 BESPOKE 3D CONTAINERS ==================== */
export function renderPotSvg(colorKey, { matchCount = 0, theme = 'garden' } = {}) {
  const c = COLORS[colorKey] || COLORS.red;
  const bodyG = nextSvgUid(`potB_${c.key}`);
  const rimG = nextSvgUid(`potR_${c.key}`);

  if (theme === 'candy') {
    return `
      <svg viewBox="0 0 64 64" class="pot-svg" aria-label="${c.flowerName}糖罐">
        <defs>
          <linearGradient id="${bodyG}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${c.dark}"/>
            <stop offset="28%" stop-color="${c.secondary}"/>
            <stop offset="68%" stop-color="${c.primary}"/>
            <stop offset="100%" stop-color="${c.dark}"/>
          </linearGradient>
        </defs>
        <rect x="12" y="23" width="40" height="36" rx="11" fill="rgba(255,255,255,0.82)" stroke="${c.primary}" stroke-width="2.2"/>
        <rect x="16" y="28" width="32" height="27" rx="7" fill="url(#${bodyG})" opacity="${matchCount >= 3 ? '0.94' : '0.72'}"/>
        <rect x="16" y="17" width="32" height="8" rx="4" fill="url(#${bodyG})"/>
        <path d="M20 31 L20 50" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity="0.58"/>
      </svg>
    `;
  }

  if (theme === 'jewel') {
    return `
      <svg viewBox="0 0 64 64" class="pot-svg" aria-label="${c.flowerName}首饰盒">
        <defs>
          <linearGradient id="${bodyG}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${c.dark}"/>
            <stop offset="28%" stop-color="${c.primary}"/>
            <stop offset="68%" stop-color="${c.primary}"/>
            <stop offset="100%" stop-color="${c.dark}"/>
          </linearGradient>
          <linearGradient id="${rimG}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#C99018"/>
            <stop offset="30%" stop-color="#FFF2A8"/>
            <stop offset="70%" stop-color="#F2BF3C"/>
            <stop offset="100%" stop-color="#B0780D"/>
          </linearGradient>
        </defs>
        <!-- Velvet Jewelry Box Body -->
        <rect x="10" y="27" width="44" height="32" rx="8" fill="url(#${bodyG})" stroke="url(#${rimG})" stroke-width="2.2"/>
        <!-- Domed Silk Lid -->
        <path d="M9 28 Q32 16 55 28 L54 33 L10 33 Z" fill="${c.secondary}" stroke="url(#${rimG})" stroke-width="2"/>
        <path d="M16 24.5 Q32 19.5 48 24.5" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity="0.58"/>
        <!-- Gold Buckle Clasp -->
        <rect x="26" y="28.5" width="12" height="8.5" rx="3.2" fill="url(#${rimG})" stroke="#9E6A0C" stroke-width="1.2"/>
        <circle cx="32" cy="32.8" r="1.8" fill="#8C5908"/>
        <!-- Front Faceted Gem Crest -->
        <polygon points="32,41 38.5,47.5 32,54 25.5,47.5" fill="#FFFDF5" opacity="0.95"/>
        <polygon points="32,43 36.2,47.5 32,52 27.8,47.5" fill="${c.secondary}"/>
        <polygon points="32,43 36.2,47.5 32,47 27.8,47.5" fill="#FFFFFF" opacity="0.78"/>
      </svg>
    `;
  }

  if (theme === 'veggie' || theme === 'fruit') {
    const label = theme === 'veggie' ? '菜篮' : '果篮';
    const basketBase = theme === 'veggie' ? '#D6A46D' : '#E0B278';
    const basketLine = theme === 'veggie' ? '#A4713E' : '#B28046';
    return `
      <svg viewBox="0 0 64 64" class="pot-svg" aria-label="${c.flowerName}${label}">
        <defs>
          <linearGradient id="${rimG}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${c.dark}"/>
            <stop offset="28%" stop-color="${c.secondary}"/>
            <stop offset="72%" stop-color="${c.primary}"/>
            <stop offset="100%" stop-color="${c.dark}"/>
          </linearGradient>
        </defs>
        <path d="M11 26 L53 26 L47 57 Q46 60 41 60 L23 60 Q18 60 17 57 Z" fill="${basketBase}"/>
        <line x1="13" y1="35" x2="51" y2="35" stroke="${basketLine}" stroke-width="1.8" opacity="0.68"/>
        <line x1="15" y1="44" x2="49" y2="44" stroke="${basketLine}" stroke-width="1.8" opacity="0.68"/>
        <line x1="17" y1="53" x2="47" y2="53" stroke="${basketLine}" stroke-width="1.8" opacity="0.68"/>
        <line x1="25" y1="27" x2="27" y2="59" stroke="${basketLine}" stroke-width="1.5" opacity="0.5"/>
        <line x1="39" y1="27" x2="37" y2="59" stroke="${basketLine}" stroke-width="1.5" opacity="0.5"/>
        <rect x="8" y="19" width="48" height="10" rx="5" fill="url(#${rimG})"/>
        <path d="M14 22.5 H45" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity="0.48"/>
        <circle cx="32" cy="44" r="7.5" fill="#FFFDF8" opacity="0.92"/>
        <circle cx="32" cy="44" r="4.6" fill="${c.primary}"/>
      </svg>
    `;
  }

  if (theme === 'toy') {
    return `
      <svg viewBox="0 0 64 64" class="pot-svg" aria-label="${c.flowerName}玩具箱">
        <defs>
          <linearGradient id="${bodyG}" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${c.dark}"/>
            <stop offset="28%" stop-color="${c.secondary}"/>
            <stop offset="72%" stop-color="${c.primary}"/>
            <stop offset="100%" stop-color="${c.dark}"/>
          </linearGradient>
        </defs>
        <!-- Playful Toy Block Crate with Handle Cutout -->
        <rect x="10" y="25" width="44" height="34" rx="9" fill="url(#${bodyG})"/>
        <rect x="8" y="18" width="48" height="10" rx="5" fill="url(#${bodyG})"/>
        <rect x="23" y="31" width="18" height="5" rx="2.5" fill="#FFFFFF" opacity="0.88"/>
        <path d="M32 41 L34 45 L38.5 45.5 L35.2 48.3 L36 52.5 L32 50.3 L28 52.5 L28.8 48.3 L25.5 45.5 L30 45 Z" fill="#FFFDF2" opacity="0.9"/>
        <path d="M14 21.5 H45" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity="0.48"/>
      </svg>
    `;
  }

  // Classic 3D Glossy Tapered Flower Pot
  return `
    <svg viewBox="0 0 64 64" class="pot-svg" aria-label="${c.flowerName}花盆">
      <defs>
        <linearGradient id="${bodyG}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${c.dark}"/>
          <stop offset="26%" stop-color="${c.secondary}"/>
          <stop offset="68%" stop-color="${c.primary}"/>
          <stop offset="100%" stop-color="${c.dark}"/>
        </linearGradient>
        <linearGradient id="${rimG}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="${c.primary}"/>
          <stop offset="28%" stop-color="${c.secondary}"/>
          <stop offset="75%" stop-color="${c.primary}"/>
          <stop offset="100%" stop-color="${c.dark}"/>
        </linearGradient>
      </defs>
      <path d="M12 26 L52 26 L46 57 Q45.2 60 41.5 60 L22.5 60 Q18.8 60 18 57 Z" fill="url(#${bodyG})"/>
      <path d="M12.5 27.5 H51.5 L50.8 31.5 H13.2 Z" fill="${c.dark}" opacity="0.28"/>
      <rect x="8" y="18" width="48" height="10" rx="5" fill="url(#${rimG})"/>
      <path d="M14 21.5 H45" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.48"/>
      <path d="M18 33 L21 53" stroke="#FFFFFF" stroke-width="2.8" stroke-linecap="round" opacity="0.26"/>
      <g opacity="0.34" fill="${c.dark}">
        <circle cx="32" cy="39" r="3.4"/>
        <circle cx="36.8" cy="42.5" r="3.4"/>
        <circle cx="35" cy="48" r="3.4"/>
        <circle cx="29" cy="48" r="3.4"/>
        <circle cx="27.2" cy="42.5" r="3.4"/>
        <circle cx="32" cy="44" r="2.2" fill="#FFFFFF" opacity="0.65"/>
      </g>
    </svg>
  `;
}

export function renderEmptyPotSvg({ theme = 'garden', isExtra = false } = {}) {
  const gid = nextSvgUid('empty3d');
  const rimG = nextSvgUid('emptyRim3d');

  if (theme === 'jewel') {
    return `
      <svg viewBox="0 0 64 64" class="pot-svg empty-pot-svg" aria-label="浅白空首饰盒">
        <rect x="10" y="27" width="44" height="32" rx="7" fill="#FAF8F4" stroke="#D9CCB0" stroke-width="1.6"/>
        <path d="M9 29 Q32 19 55 29 L54 33 L10 33 Z" fill="#FFFFFF" stroke="#DFD4BC" stroke-width="1.4"/>
        <rect x="27" y="29" width="10" height="7" rx="2.5" fill="#E8D8B4"/>
        ${isExtra ? `<text x="32" y="51" text-anchor="middle" font-size="14" font-weight="900" fill="#B5A482">+</text>` : ''}
      </svg>
    `;
  }

  return `
    <svg viewBox="0 0 64 64" class="pot-svg empty-pot-svg" aria-label="浅白空容器">
      <defs>
        <linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#DDD8CF"/>
          <stop offset="28%" stop-color="#FFFFFF"/>
          <stop offset="72%" stop-color="#F5F2EC"/>
          <stop offset="100%" stop-color="#D4CFC5"/>
        </linearGradient>
        <linearGradient id="${rimG}" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#E8E4DC"/>
          <stop offset="30%" stop-color="#FFFFFF"/>
          <stop offset="100%" stop-color="#DCD7CE"/>
        </linearGradient>
      </defs>
      <path d="M12 26 L52 26 L46 57 Q45.2 60 41.5 60 L22.5 60 Q18.8 60 18 57 Z" fill="url(#${gid})"/>
      <path d="M12.5 27.5 H51.5 L50.8 31 H13.2 Z" fill="#C4BEB3" opacity="0.32"/>
      <rect x="8" y="18" width="48" height="10" rx="5" fill="url(#${rimG})"/>
      <path d="M14 21.5 H45" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" opacity="0.85"/>
      ${isExtra ? `<text x="32" y="48" text-anchor="middle" font-size="15" font-weight="900" fill="#A39A8B">+</text>` : ''}
    </svg>
  `;
}

export function renderBoxTargetBadgeSvg(colorKey, theme = 'garden') {
  const c = COLORS[colorKey] || COLORS.red;
  return `
    <div class="box-target-emblem" style="border-color:${c.primary}">
      <div class="box-target-icon">${renderPotSvg(colorKey, { matchCount: 4, theme })}</div>
    </div>
  `;
}
