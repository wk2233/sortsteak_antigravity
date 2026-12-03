import { COLORS } from '../engine/constants.js';

export function spawnBloomBurst(layerEl, x, y, colorKey, count = 24) {
  if (!layerEl) return;
  const c = COLORS[colorKey] || COLORS.red;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle petal';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const dist = 42 + Math.random() * 78;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 22;
    const rot = Math.round(Math.random() * 420);
    const size = 7 + Math.random() * 8;

    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.width = `${size}px`;
    p.style.height = `${size * 1.25}px`;
    p.style.background = i % 3 === 0 ? c.center : i % 2 === 0 ? c.secondary : c.primary;
    p.style.setProperty('--dx', `${dx}px`);
    p.style.setProperty('--dy', `${dy}px`);
    p.style.setProperty('--rot', `${rot}deg`);

    layerEl.appendChild(p);
    setTimeout(() => p.remove(), 1100);
  }
}

export function spawnBloomRing(layerEl, x, y, colorKey) {
  if (!layerEl) return;
  const c = COLORS[colorKey] || COLORS.red;
  const ring = document.createElement('div');
  ring.className = 'bloom-ring';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  ring.style.borderColor = c.primary;
  ring.style.boxShadow = `0 0 18px ${c.secondary}`;
  layerEl.appendChild(ring);
  setTimeout(() => ring.remove(), 750);
}

export function spawnGatherSparkles(layerEl, x, y, colorKey, count = 6) {
  if (!layerEl) return;
  const c = COLORS[colorKey] || COLORS.red;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle gather-sparkle';
    const angle = Math.random() * Math.PI * 2;
    const dist = 14 + Math.random() * 34;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = i % 2 === 0 ? c.center : c.secondary;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist - 14}px`);
    layerEl.appendChild(p);
    setTimeout(() => p.remove(), 620);
  }
}

export function spawnCollectFloatBadge(layerEl, x, y, text = '💐 收齐！', colorKey = 'red') {
  if (!layerEl) return;
  const c = COLORS[colorKey] || COLORS.red;
  const badge = document.createElement('div');
  badge.className = 'collect-float-badge';
  badge.textContent = text;
  badge.style.left = `${x}px`;
  badge.style.top = `${y}px`;
  badge.style.color = c.dark;
  badge.style.borderColor = c.primary;
  layerEl.appendChild(badge);
  setTimeout(() => badge.remove(), 1050);
}

export function spawnComboBanner(layerEl, x, y, combo, bonusCoins = 0) {
  if (!layerEl || combo < 2) return;
  const el = document.createElement('div');
  el.className = 'combo-float-banner';
  el.innerHTML = `⚡ ${combo}连击！${bonusCoins > 0 ? `<small>+${bonusCoins}🪙</small>` : ''}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  layerEl.appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

export function spawnCoinFly(layerEl, fromX, fromY, toX, toY, count = 7) {
  if (!layerEl) return;
  for (let i = 0; i < count; i++) {
    const coin = document.createElement('div');
    coin.className = 'flying-coin';
    coin.textContent = '🪙';
    coin.style.left = `${fromX}px`;
    coin.style.top = `${fromY}px`;
    layerEl.appendChild(coin);

    const spreadX = (Math.random() - 0.5) * 76;
    const spreadY = (Math.random() - 0.5) * 44;
    const midX = (fromX + toX) / 2 + spreadX * 0.65;
    const midY = Math.min(fromY, toY) - 24 + spreadY * 0.4;
    const delay = i * 55;
    const duration = 560 + Math.random() * 140;

    const anim = coin.animate(
      [
        { left: `${fromX}px`, top: `${fromY}px`, transform: 'translate(-50%, -50%) scale(0.5)', opacity: 0.4 },
        {
          left: `${fromX + spreadX}px`,
          top: `${fromY + spreadY}px`,
          transform: 'translate(-50%, -50%) scale(1.15)',
          opacity: 1,
          offset: 0.28
        },
        {
          left: `${midX}px`,
          top: `${midY}px`,
          transform: 'translate(-50%, -50%) scale(1.05)',
          opacity: 1,
          offset: 0.65
        },
        { left: `${toX}px`, top: `${toY}px`, transform: 'translate(-50%, -50%) scale(0.6)', opacity: 0.15 }
      ],
      { duration, delay, easing: 'cubic-bezier(0.25, 0.8, 0.25, 1)', fill: 'forwards' }
    );
    anim.onfinish = () => coin.remove();
  }
}

export function spawnWoodSplinters(layerEl, x, y, count = 18) {
  if (!layerEl) return;
  const woodShades = ['#C68B59', '#9C6338', '#E0B07E', '#7A4722', '#F4D35E'];
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle splinter';
    const angle = Math.random() * Math.PI * 2;
    const dist = 32 + Math.random() * 82;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = woodShades[i % woodShades.length];
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist + 28}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 600 - 300)}deg`);
    layerEl.appendChild(p);
    setTimeout(() => p.remove(), 900);
  }
}

export function spawnVictoryConfetti(layerEl) {
  if (!layerEl) return;
  const rect = layerEl.getBoundingClientRect();
  const palette = Object.values(COLORS).map((c) => c.primary);
  for (let i = 0; i < 42; i++) {
    const p = document.createElement('div');
    p.className = 'particle confetti';
    p.style.left = `${Math.random() * rect.width}px`;
    p.style.top = `-12px`;
    p.style.background = palette[i % palette.length];
    p.style.setProperty('--fall-y', `${rect.height + 40}px`);
    p.style.setProperty('--drift-x', `${(Math.random() - 0.5) * 140}px`);
    p.style.setProperty('--rot', `${Math.round(Math.random() * 720)}deg`);
    p.style.animationDelay = `${Math.random() * 0.45}s`;
    p.style.animationDuration = `${1.4 + Math.random() * 0.9}s`;
    layerEl.appendChild(p);
    setTimeout(() => p.remove(), 2600);
  }
}
