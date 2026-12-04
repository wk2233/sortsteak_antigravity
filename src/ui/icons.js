/**
 * Unified Handcrafted Botanical UI Icon Set (24x24 rounded-stroke dual-tone SVGs)
 * Eliminates raw system emoji clutter for a cohesive, commercial mobile game aesthetic.
 */
export const UI_ICONS = {
  home: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4 10.8L12 4l8 6.8V19a1.8 1.8 0 0 1-1.8 1.8H5.8A1.8 1.8 0 0 1 4 19v-8.2z" fill="currentColor" fill-opacity="0.1"/>
      <path d="M9.5 20.8v-5.6a1.2 1.2 0 0 1 1.2-1.2h2.6a1.2 1.2 0 0 1 1.2 1.2v5.6"/>
    </svg>
  `,
  soundOn: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M11 5.5L6.5 9H3.8a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.7L11 18.5V5.5z" fill="currentColor" fill-opacity="0.14"/>
      <path d="M15.2 8.8a4.6 4.6 0 0 1 0 6.4"/>
      <path d="M18 6.2a8.2 8.2 0 0 1 0 11.6"/>
    </svg>
  `,
  soundOff: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M11 5.5L6.5 9H3.8a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h2.7L11 18.5V5.5z" fill="currentColor" fill-opacity="0.1"/>
      <path d="M16 9.5l5 5M21 9.5l-5 5"/>
    </svg>
  `,
  theme: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="2.8" fill="#E89E3C" stroke="currentColor"/>
      <path d="M12 4.2c1.8 0 2.8 1.5 2.2 3.2M19.4 9.6c.6 1.7-.5 3.1-2.3 3.1M16.6 18.3c-1.4 1.1-3.2.5-3.7-1.2M7.4 18.3c-1.4-1.1-1.3-3 .2-4M4.6 9.6c.6-1.7 2.4-2.3 3.8-1.1"/>
    </svg>
  `,
  help: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.08"/>
      <path d="M9.6 9.3a2.6 2.6 0 0 1 4.9.9c0 1.6-2.5 2.1-2.5 3.6"/>
      <circle cx="12" cy="17.1" r="0.9" fill="currentColor" stroke="none"/>
    </svg>
  `,
  levels: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="4" y="4" width="6.5" height="6.5" rx="2" fill="currentColor" fill-opacity="0.12"/>
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/>
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/>
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" fill="currentColor" fill-opacity="0.12"/>
    </svg>
  `,
  coin: `
    <svg viewBox="0 0 24 24" class="ui-svg coin-svg" fill="none">
      <circle cx="12" cy="12" r="9.5" fill="#F4B424" stroke="#B7791F" stroke-width="1.6"/>
      <path d="M5.5 9.2A7.5 7.5 0 0 1 16.5 5.8" stroke="#FFF2B2" stroke-width="2" stroke-linecap="round" opacity="0.65"/>
      <circle cx="12" cy="12" r="6.5" fill="#EBA115" stroke="#FFF4C2" stroke-width="1.2" opacity="0.9"/>
      <path d="M12 8.2l1.2 2.5 2.6.4-1.9 1.8.5 2.6-2.4-1.3-2.4 1.3.5-2.6-1.9-1.8 2.6-.4z" fill="#FFFDF2"/>
    </svg>
  `,
  flame: `
    <svg viewBox="0 0 24 24" class="ui-svg flame-svg" fill="none">
      <path d="M12.6 3.2c.4 3.1-1.9 4.7-2.6 6.7-.5 1.4.2 2.8 1.4 3.2-.2-1.4.7-2.5 1.8-3.3 2.5 1.5 4.3 4.2 4.3 7a5.5 5.5 0 0 1-11 0c0-3.4 2.1-5.8 3.6-8.4.8-1.4 1.6-3.2 2.5-5.2z" fill="#F97316" stroke="#C2410C" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M12 19.6a2.6 2.6 0 0 0 2.6-2.6c0-1.3-.9-2.3-2-3.1-.5 1.1-1.5 1.7-1.9 2.7-.3.7-.1 1.5.4 2.1.2.5.5.9.9.9z" fill="#FEF08A"/>
    </svg>
  `,
  // Booster Icons
  undo: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 7L4.5 11.5L9 16"/>
      <path d="M5.2 11.5H14.5a5 5 0 0 1 0 10H11"/>
    </svg>
  `,
  hint: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9.5 17.5h5M10.3 20.5h3.4"/>
      <path d="M12 3.5a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.2 2.2h4.8c.1-.9.5-1.6 1.2-2.2A6 6 0 0 0 12 3.5z" fill="#FDE68A" fill-opacity="0.55"/>
      <path d="M12 7.2v2.4M10.8 8.4h2.4" stroke="#B45309" stroke-width="1.6"/>
    </svg>
  `,
  shuffle: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M16.5 4.5l3 3-3 3"/>
      <path d="M16.5 13.5l3 3-3 3"/>
      <path d="M4.5 7.5h3.2c1.8 0 3 1.2 4.3 3.2l1.4 2.3c1.2 2 2.5 3.5 4.4 3.5h1.5"/>
      <path d="M4.5 16.5h3.2c1.4 0 2.4-.7 3.3-1.9"/>
      <path d="M14 9.5c1-1.3 2-2 3.7-2h1.6"/>
    </svg>
  `,
  extraRope: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 6h14" stroke="#9C6338" stroke-width="2.6"/>
      <path d="M12 6v13" stroke="#2F855A" stroke-width="2.4" stroke-dasharray="2.5 2"/>
      <circle cx="12" cy="14" r="5" fill="#E6F7ED" stroke="#2F855A" stroke-width="1.8"/>
      <path d="M12 11.7v4.6M9.7 14h4.6" stroke="#2F855A" stroke-width="2"/>
    </svg>
  `,
  restart: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M4.5 12a7.5 7.5 0 1 1 2.2 5.3"/>
      <path d="M4.5 16.8v-4.2h4.2"/>
    </svg>
  `,
  // Home Lobby Meta Icons
  checkin: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3.5" y="5" width="17" height="15.5" rx="3.2" fill="#FFF3D6" fill-opacity="0.7"/>
      <path d="M3.5 10h17M8 3.2v3.2M16 3.2v3.2"/>
      <path d="M8.8 15.1l2.2 2.1 4.4-4.2" stroke="#2F855A" stroke-width="2.1"/>
    </svg>
  `,
  tasks: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <rect x="5" y="4" width="14" height="16.5" rx="2.8" fill="#EBF8F0" fill-opacity="0.8"/>
      <path d="M9 4.2h6a1.2 1.2 0 0 1 0 2.4H9a1.2 1.2 0 0 1 0-2.4z" fill="#FFFFFF"/>
      <path d="M8.5 11h7M8.5 15h4.8"/>
    </svg>
  `,
  collection: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path d="M5 4.5h11.5A2.5 2.5 0 0 1 19 7v12.5H7.2A2.2 2.2 0 0 0 5 21.5V4.5z" fill="#FCE7F3" fill-opacity="0.65"/>
      <path d="M5 19.5h14"/>
      <circle cx="12" cy="11.5" r="2.6" fill="#F472B6" fill-opacity="0.45"/>
    </svg>
  `,
  achievements: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="9.5" r="5.5" fill="#FEF3C7" fill-opacity="0.85"/>
      <path d="M9 14.3L7.5 21l4.5-2.2L16.5 21 15 14.3"/>
      <path d="M12 7.2l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3z" fill="#D97706" stroke="none"/>
    </svg>
  `,
  leaderboard: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
      <path d="M7.5 5h9v5.2a4.5 4.5 0 0 1-9 0V5z" fill="#FEF3C7" fill-opacity="0.85"/>
      <path d="M7.5 7H4.8a1.5 1.5 0 0 0 0 3c.6 1.2 1.5 1.8 2.7 1.8M16.5 7h2.7a1.5 1.5 0 0 1 0 3c-.6 1.2-1.5 1.8-2.7 1.8"/>
      <path d="M12 14.7v3.8M8.5 19.5h7"/>
    </svg>
  `,
  play: `
    <svg viewBox="0 0 24 24" class="ui-svg" fill="currentColor">
      <path d="M7.5 5.4c0-1.1 1.2-1.8 2.1-1.2l10.2 6.6c.9.6.9 1.8 0 2.4L9.6 19.8c-.9.6-2.1-.1-2.1-1.2V5.4z"/>
    </svg>
  `
};
