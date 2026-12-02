import { COLORS } from '../engine/constants.js';

export function spawnBloomBurst(layerEl, x, y, colorKey, count = 18) {
  if (!layerEl) return;
  const c = COLORS[colorKey] || COLORS.red;

  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle petal';
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
    const dist = 36 + Math.random() * 68;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 20;
    const rot = Math.round(Math.random() * 360);
    const size = 7 + Math.random() * 7;

    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.width = `${size}px`;
    p.style.height = `${size * 1.25}px`;
    p.style.background = i % 3 === 0 ? c.center : i % 2 === 0 ? c.secondary : c.primary;
    p.style.setProperty('--dx', `${dx}px`);
    p.style.setProperty('--dy', `${dy}px`);
    p.style.setProperty('--rot', `${rot}deg`);

    layerEl.appendChild(p);
    setTimeout(() => p.remove(), 820);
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
