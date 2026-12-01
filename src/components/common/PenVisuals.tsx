import React from 'react';
import { PENS, type PenId } from '../../config/pens';
import type { Language } from '../../config/i18n';
import type { AvatarId } from '../../services/profileService';

export interface PenIconProps {
  penId: PenId;
  size?: number;
}

export const PenIcon: React.FC<PenIconProps> = ({ penId, size = 26 }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (penId) {
    case 'chi':
      // Cozy enchanted wooden pencil with star tip sparkle
      return (
        <svg {...common}>
          <path d="M16.5 3.5l4 4L8 20l-4.5 1L4.5 16.5 16.5 3.5z" fill="var(--honey)" />
          <path d="M14 6l4 4M5 16l3 3" />
          <path d="M4 5l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z" fill="var(--honey)" />
        </svg>
      );
    case 'muc':
      // Ornate wizard fountain nib with floating ink droplet
      return (
        <svg {...common}>
          <path d="M12 2.5L17.5 10l-2.5 8H9L6.5 10 12 2.5z" fill="var(--sky-soft)" />
          <path d="M12 2.5v7.5M8.5 21h7" />
          <circle cx="12" cy="11.5" r="1.6" fill="currentColor" />
          <path d="M19 5c0 0 1.5 1.8 1.5 2.8a1.5 1.5 0 0 1-3 0C17.5 6.8 19 5 19 5z" fill="var(--sky-soft)" />
        </svg>
      );
    case 'keo':
      // Alchemist sticky glue potion flask with bubbling drip
      return (
        <svg {...common}>
          <path d="M9.5 3h5l-.8 3h-3.4L9.5 3z" fill="var(--band)" />
          <path d="M10 6h4l3.5 5.5A5.5 5.5 0 0 1 12 20.5a5.5 5.5 0 0 1-5.5-9L10 6z" fill="var(--honey)" />
          <path d="M9 13.5c1.5 1.5 4.5 1.5 6 0" />
          <circle cx="10.5" cy="16.5" r="1" fill="currentColor" />
        </svg>
      );
    case 'tay':
      // Cozy rune eraser sweeping away stardust sparkles
      return (
        <svg {...common}>
          <path d="M3.5 20h14" />
          <path d="M4.5 14.5l8.5-8.5 6 6-7 7H6.5l-2-4.5z" fill="var(--coral-soft)" />
          <path d="M9.5 9.5l6 6" />
          <path d="M19 4l.8 1.5 1.5.8-1.5.8L19 8.6l-.8-1.5-1.5-.8 1.5-.8L19 4z" fill="var(--honey)" />
        </svg>
      );
    case 'than':
      // Ancient rune charcoal stick with smoky ember curl
      return (
        <svg {...common}>
          <path d="M15 3.5l5.5 5.5-9.5 9.5-5.5-5.5L15 3.5z" fill="var(--band)" />
          <path d="M11 7.5l5.5 5.5M4 20.5c2-1 3.5-2.5 5-2" />
          <path d="M5 17l2.5 2.5" />
          <path d="M5 7c0-1.5 1.5-2.5 3-2.5" />
        </svg>
      );
    case 'ke':
      // Arcanist drafting pen drawing a glowing rune line
      return (
        <svg {...common}>
          <path d="M3 19.5h18" />
          <path d="M15 3.5l4 4L10 16.5l-4.5 1 1-4.5L15 3.5z" fill="var(--sky-soft)" />
          <path d="M12.5 6l4 4" />
          <circle cx="19" cy="19.5" r="1.4" fill="var(--honey)" />
        </svg>
      );
    case 'sap':
      // Enchanted wax seal crayon with warm honey-peach drip
      return (
        <svg {...common}>
          <path d="M8 7.5L12 3l4 4.5V19a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V7.5z" fill="var(--peach-soft)" />
          <path d="M8 10.5h8M8 16.5h8" />
          <path d="M12 10.5v6" />
          <path d="M18.5 9c0 0 1.5 2 1.5 3a1.5 1.5 0 0 1-3 0c0-1 1.5-3 1.5-3z" fill="var(--peach-soft)" />
        </svg>
      );
    case 'gom':
      // Gust-powered push gum with wind swirl arrow
      return (
        <svg {...common}>
          <rect x="3" y="8.5" width="9" height="8" rx="2.5" fill="var(--matcha-soft)" />
          <path d="M7.5 8.5v8M14 12.5h7" />
          <path d="M18 9.5l3 3-3 3" />
          <path d="M13 6c1.5-1.5 4-1.5 5 0" />
        </svg>
      );
    case 'da_quang':
      // Glowing fluorescent marker with wide chisel tip & radiant light rays
      return (
        <svg {...common}>
          <path d="M13.5 4.5l6 6-7.5 7.5-6-6 7.5-7.5z" fill="var(--honey)" />
          <path d="M6 12l-2.5 5 5-2.5" fill="var(--honey)" />
          <path d="M11 7l6 6" />
          <path d="M4 20.5h15" stroke="var(--honey)" strokeWidth="2.6" />
          <path d="M5 4.5V2M2.5 7H1M8.5 5.5L10 4" />
        </svg>
      );
    case 'bang':
      // Frost crystal snowflake wand with icy facets
      return (
        <svg {...common}>
          <path d="M12 2.5v19M3.5 7.5l17 9M20.5 7.5l-17 9" />
          <polygon points="12,8 15.5,10 15.5,14 12,16 8.5,14 8.5,10" fill="var(--sky-soft)" />
          <path d="M9.5 4.5L12 6.5l2.5-2M9.5 19.5L12 17.5l2.5 2" />
        </svg>
      );
    case 'giay_can':
      // Translucent astral scroll / tracing parchment with rune dots
      return (
        <svg {...common}>
          <path d="M5 4h11l3 3v13H5V4z" fill="var(--sky-soft)" fillOpacity="0.7" />
          <path d="M16 4v3h3" />
          <circle cx="9" cy="10" r="1.1" fill="currentColor" />
          <circle cx="13.5" cy="10" r="1.1" fill="currentColor" />
          <path d="M8.5 14.5h6M8.5 17h4" />
        </svg>
      );
    case 'cong':
      // Twin arcane portal vortex with orbiting stars
      return (
        <svg {...common}>
          <ellipse cx="12" cy="12" rx="6" ry="9" fill="var(--lav-soft)" />
          <ellipse cx="12" cy="12" rx="2.6" ry="5" fill="var(--sky-soft)" />
          <circle cx="5" cy="6" r="1.2" fill="var(--honey)" />
          <circle cx="19" cy="18" r="1.2" fill="var(--honey)" />
        </svg>
      );
    case 'lo_xo':
      // Arcane coiled spring with upward leap arc
      return (
        <svg {...common}>
          <path d="M5 19.5h14" />
          <path d="M7.5 16.5l9-2.5-9-2.5 9-2.5-9-2.5" />
          <path d="M12 3l3 2.5L12 8" />
          <circle cx="18.5" cy="5.5" r="1.3" fill="var(--sky-soft)" />
        </svg>
      );
    case 'bay':
      // Concealed thorn-jaw snap trap with danger glint
      return (
        <svg {...common}>
          <path d="M4 18l3-6.5 2.5 6.5L12 11.5l2.5 6.5 2.5-6.5 3 6.5" fill="var(--coral-soft)" />
          <path d="M3 19.5h18" />
          <path d="M12 3.5l1.2 2.2 2.3.8-2.3.8L12 9.5l-1.2-2.2-2.3-.8 2.3-.8L12 3.5z" fill="var(--coral-soft)" />
        </svg>
      );
    case 'compa':
      // Astral drafting compass with glowing arc
      return (
        <svg {...common}>
          <circle cx="12" cy="5" r="2.2" fill="var(--sky-soft)" />
          <path d="M10.8 7L5.5 20M13.2 7l5.3 13" />
          <path d="M6.5 14a7 7 0 0 0 11 0" />
          <circle cx="12" cy="16.5" r="1.2" fill="var(--honey)" />
        </svg>
      );
    case 'mui_ten':
      // Feathered arcane arrow pen
      return (
        <svg {...common}>
          <path d="M4 12h15" />
          <path d="M13.5 6.5L19.5 12l-6 5.5" />
          <path d="M4 9l3 3-3 3" fill="var(--sky-soft)" />
          <circle cx="12" cy="12" r="1.6" fill="var(--honey)" />
        </svg>
      );
    case 'dong_ho_cat':
      // Chrono hourglass with golden sand & sparkle
      return (
        <svg {...common}>
          <path d="M6 3h12M6 21h12" />
          <path d="M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9h9c0-5-4.5-6-4.5-9s4.5-4 4.5-9h-9z" fill="var(--honey)" />
          <path d="M9.5 18.5h5" />
        </svg>
      );
    case 'but_xoa_tuong':
      // Starlight correction wand erasing ink
      return (
        <svg {...common}>
          <rect x="7.5" y="8" width="9" height="12" rx="2.5" fill="var(--sky-soft)" />
          <path d="M10 8V5.5L12 3l2 2.5V8" />
          <path d="M10 14h4M18 5l.8 1.5 1.5.8-1.5.8L18 9.6l-.8-1.5-1.5-.8 1.5-.8L18 5z" fill="var(--honey)" />
        </svg>
      );
    case 'but_xoa':
      // Triple-cell line eraser swipe
      return (
        <svg {...common}>
          <rect x="4" y="7" width="16" height="10" rx="2.5" fill="var(--coral-soft)" />
          <path d="M8 7v10M12 7v10M16 7v10" />
          <path d="M3 19.5h18" stroke="var(--ink)" />
        </svg>
      );
    case 'guong':
      // Enchanted ornate shield mirror with twin light reflections
      return (
        <svg {...common}>
          <ellipse cx="12" cy="12" rx="7" ry="9" fill="var(--epic-soft)" />
          <ellipse cx="12" cy="12" rx="4.8" ry="6.8" />
          <path d="M9.5 9l4-3M9 13.5l6-5" />
        </svg>
      );
    case 'dai_tay':
      // Grand cosmic eraser sweeping the whole canvas
      return (
        <svg {...common}>
          <rect x="4" y="6" width="16" height="11" rx="3" fill="var(--epic-soft)" />
          <path d="M9.5 6v11M3 20.5h18" />
          <path d="M19 3l1 1.5 1.5 1-1.5 1-1 1.5-1-1.5-1.5-1 1.5-1 1-1.5z" fill="var(--honey)" />
        </svg>
      );
    case 'ho_muc':
      // Abyssal inkwell vortex trap
      return (
        <svg {...common}>
          <ellipse cx="12" cy="14" rx="8" ry="5" fill="var(--epic-soft)" />
          <path d="M7.5 14a4.5 2.6 0 0 1 9 0" />
          <circle cx="12" cy="14" r="1.8" fill="currentColor" />
          <path d="M12 4v5M9.5 6.5L12 9l2.5-2.5" />
        </svg>
      );
    case 'cau_vong':
      // Celestial rainbow arc with twin stars
      return (
        <svg {...common}>
          <path d="M3 17.5a9 9 0 0 1 18 0" stroke="var(--coral)" />
          <path d="M6 17.5a6 6 0 0 1 12 0" stroke="var(--honey)" />
          <path d="M9 17.5a3 3 0 0 1 6 0" stroke="var(--sky)" />
          <circle cx="5" cy="7.5" r="1.2" fill="var(--honey)" />
          <circle cx="19" cy="7.5" r="1.2" fill="var(--lav)" />
        </svg>
      );
    case 'hoan_vi':
      // Astral twin-orb swap ritual
      return (
        <svg {...common}>
          <circle cx="6.5" cy="7.5" r="2.8" fill="var(--epic-soft)" />
          <circle cx="17.5" cy="16.5" r="2.8" fill="var(--honey)" />
          <path d="M11 7h7.5L16 4.5" />
          <path d="M13 17H5.5L8 19.5" />
        </svg>
      );
    case 'phong_an':
      // Imperial wax seal with crossed arcane chains
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7" fill="var(--epic-soft)" />
          <circle cx="12" cy="12" r="3.4" fill="var(--coral-soft)" />
          <path d="M3.5 6.5l4 2.5M20.5 6.5l-4 2.5M3.5 17.5l4-2.5M20.5 17.5l-4-2.5" />
        </svg>
      );
    case 'hoa_ao':
      // Phantom cloak & spirit mask
      return (
        <svg {...common}>
          <path d="M6 19.5V11a6 6 0 0 1 12 0v8.5l-3-2-3 2-3-2-3 2z" fill="var(--epic-soft)" />
          <circle cx="9.5" cy="11" r="1.1" fill="currentColor" />
          <circle cx="14.5" cy="11" r="1.1" fill="currentColor" />
          <path d="M10 14.5c1.2.8 2.8.8 4 0" />
        </svg>
      );
    case 'gian_lan':
    case 'ma_luong':
      // Mythic Ma Luong calligraphy brush with golden star burst
      return (
        <svg {...common}>
          <path d="M17.5 3l3.5 3.5-8.5 8.5-3.5-3.5L17.5 3z" fill="var(--lav-soft)" />
          <path d="M9 11.5c-2.8.6-4.8 2.8-5.2 6.5 3.7-.4 5.9-2.4 6.5-5.2" fill="var(--honey)" />
          <path d="M5.5 3.5l1.2 2.2 2.3.8-2.3.8-1.2 2.2-1.2-2.2L2 6.5l2.3-.8 1.2-2.2z" fill="var(--honey)" />
        </svg>
      );
    case 'mat_do':
    case 'sao_chep':
      // Mirage twin spell cards with sparkle link
      return (
        <svg {...common}>
          <rect x="3.5" y="4" width="10" height="12" rx="2.2" fill="var(--band)" />
          <rect x="10.5" y="8" width="10" height="12" rx="2.2" fill="var(--lav-soft)" />
          <path d="M15.5 12.5v3M14 14h3" />
        </svg>
      );
    case 'muc_tran':
      // Tidal ink tsunami wave
      return (
        <svg {...common}>
          <path d="M3 14.5c2.5-3.2 5-3.2 7.5 0s5 3.2 7.5 0 3-1 3-1V20H3v-5.5z" fill="var(--lav-soft)" />
          <path d="M3 9c2.5-2.5 5-2.5 7.5 0s5 2.5 7.5 0 3-1 3-1" />
          <circle cx="7" cy="5.5" r="1.2" fill="var(--sky-soft)" />
          <circle cx="16" cy="5" r="1" fill="var(--honey)" />
        </svg>
      );
    case 'phan':
      // Chalk stick with twin parallel chalk lines
      return (
        <svg {...common}>
          <path d="M14.5 4l5.5 5.5-8.5 8.5L6 12.5 14.5 4z" fill="var(--card)" />
          <path d="M12 6.5l5.5 5.5" />
          <path d="M3.5 18h10M3.5 21h14" strokeDasharray="3 2" />
        </svg>
      );
    case 'bun_lay':
      // Bubbling mud puddle
      return (
        <svg {...common}>
          <path d="M4 15.5c0-3 3.5-5 8-5s8 2 8 5-3.5 4.5-8 4.5-8-1.5-8-4.5z" fill="var(--mascot-caramel)" />
          <circle cx="9.5" cy="14.5" r="1.4" fill="var(--band)" />
          <circle cx="14.5" cy="16" r="1" fill="var(--band)" />
          <circle cx="13" cy="8" r="1.8" fill="var(--mascot-caramel)" />
          <circle cx="8" cy="6.5" r="1.1" fill="var(--mascot-caramel)" />
        </svg>
      );
    case 'den_pin':
      // Cozy flashlight with cone beam
      return (
        <svg {...common}>
          <path d="M3.5 15.5l6-6 5 5-6 6-5-5z" fill="var(--band)" />
          <path d="M9.5 9.5l3-3 5 5-3 3" fill="var(--honey)" />
          <path d="M16 4l2.5-1.5M19.5 7.5L22 7M18.5 12l2.5 1" />
        </svg>
      );
    case 'cua_cat':
      // Jagged edge saw cutting through a wall
      return (
        <svg {...common}>
          <path d="M3.5 15.5l12-12 4.5 4.5-2.5 2.5-1.5-1.5-1.5 1.5-1.5-1.5-1.5 1.5-1.5-1.5-1.5 1.5-1.5-1.5-3 3z" fill="var(--coral-soft)" />
          <path d="M3.5 15.5l4 4L10 17" />
          <path d="M15.5 18.5l5 2" />
        </svg>
      );
    case 'giai_an':
      // Sparkling cleanse wand breaking a dark seal
      return (
        <svg {...common}>
          <path d="M4.5 19.5l10-10" />
          <path d="M15 4l1.4 2.8 2.8 1.4-2.8 1.4L15 12.4l-1.4-2.8-2.8-1.4 2.8-1.4L15 4z" fill="var(--matcha-soft)" />
          <path d="M7 6l.8 1.6L9.4 8.4 7.8 9.2 7 10.8l-.8-1.6-1.6-.8 1.6-.8L7 6z" fill="var(--honey)" />
        </svg>
      );
    case 'gio_thoi':
      // Swirly wind gust curls
      return (
        <svg {...common}>
          <path d="M3 9h11.5a2.5 2.5 0 1 0-2.5-2.5" />
          <path d="M3 13.5h15a2.5 2.5 0 1 1-2.5 2.5" />
          <path d="M5 18h7.5a2 2 0 1 1-2 2" />
        </svg>
      );
    case 'la_chan':
      // Cozy monoline heater shield
      return (
        <svg {...common}>
          <path d="M12 3l7.5 3v5.5c0 4.5-3.2 7.8-7.5 9.5-4.3-1.7-7.5-5-7.5-9.5V6L12 3z" fill="var(--matcha-soft)" />
          <path d="M12 7v9M8.5 11.5h7" />
        </svg>
      );
    case 'gai_nhon':
      // Triple sharp spikes on base line
      return (
        <svg {...common}>
          <path d="M3 19.5h18" />
          <polygon points="5,19.5 8,9 11,19.5" fill="var(--coral-soft)" />
          <polygon points="9.5,19.5 12,5 14.5,19.5" fill="var(--coral-soft)" />
          <polygon points="13,19.5 16,9 19,19.5" fill="var(--coral-soft)" />
        </svg>
      );
    case 'tham_bay':
      // Magnifying glass sweeping hidden traps
      return (
        <svg {...common}>
          <circle cx="10.5" cy="10.5" r="6.5" fill="var(--sky-soft)" />
          <path d="M15.5 15.5L20.5 20.5" strokeWidth="2.6" />
          <path d="M8.5 10.5l1.5 1.5 3-3" />
        </svg>
      );
    case 'neo_muc':
      // Heavy nautical ink anchor
      return (
        <svg {...common}>
          <circle cx="12" cy="5.5" r="2.2" fill="var(--sky-soft)" />
          <path d="M12 7.7v12.8M7.5 11h9" />
          <path d="M5 14.5a7 7 0 0 0 14 0" />
          <path d="M5 14.5l-1.5 2M19 14.5l1.5 2" />
        </svg>
      );
    case 'nam_cham':
      // U-shaped horseshoe magnet with pull sparks
      return (
        <svg {...common}>
          <path d="M6 4v8a6 6 0 0 0 12 0V4h-3.5v8a2.5 2.5 0 0 1-5 0V4H6z" fill="var(--coral-soft)" />
          <path d="M6 7.5h3.5M14.5 7.5H18" />
          <path d="M12 20v2M9 19.5l-1 1.5M15 19.5l1 1.5" />
        </svg>
      );
    case 'cat_lun':
      // Swirling quicksand funnel
      return (
        <svg {...common}>
          <ellipse cx="12" cy="8.5" rx="8.5" ry="3.8" fill="var(--peach-soft)" />
          <path d="M5.5 13c2 2 11 2 13 0" />
          <path d="M8 17c1.5 1.5 6.5 1.5 8 0" />
          <circle cx="12" cy="8.5" r="1.4" fill="currentColor" />
        </svg>
      );
    case 'but_sat':
      // Reinforced iron wall bar with rivets
      return (
        <svg {...common}>
          <rect x="4" y="6.5" width="16" height="11" rx="2.5" fill="var(--sky-soft)" />
          <path d="M4 12h16M12 6.5v11" />
          <circle cx="7.5" cy="9.2" r="0.9" fill="currentColor" />
          <circle cx="16.5" cy="14.8" r="0.9" fill="currentColor" />
        </svg>
      );
    case 'xuyen_giay':
      // Arrow phasing straight through a dashed wall
      return (
        <svg {...common}>
          <path d="M12 3v18" strokeDasharray="3 3" />
          <path d="M3.5 12h16" />
          <path d="M14.5 7.5L19.5 12l-5 4.5" fill="var(--sky-soft)" />
        </svg>
      );
    case 'buoc_nhay':
      // Double chevron swift stride arrows
      return (
        <svg {...common}>
          <path d="M4.5 6.5L10.5 12l-6 5.5" />
          <path d="M11.5 6.5L17.5 12l-6 5.5" fill="var(--sky-soft)" />
          <path d="M19.5 7v10" />
        </svg>
      );
    case 'xieng_xich':
      // Interlocked epic chain links
      return (
        <svg {...common}>
          <rect x="3.5" y="10" width="9" height="6" rx="3" transform="rotate(-35 8 13)" fill="var(--epic-soft)" />
          <rect x="11.5" y="8" width="9" height="6" rx="3" transform="rotate(-35 16 11)" fill="var(--epic-soft)" />
          <path d="M10 14l4-4" />
        </svg>
      );
    case 'min_muc':
      // Round naval ink mine with detonator prongs
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="6" fill="var(--epic-soft)" />
          <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2" />
          <circle cx="12" cy="12" r="1.8" fill="var(--coral)" />
        </svg>
      );
    case 'luoi_thep':
      // Steel cage bars
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="2.5" fill="var(--epic-soft)" />
          <path d="M9.5 4v16M14.5 4v16M4 9.5h16M4 14.5h16" />
        </svg>
      );
    case 'thien_thach':
      // Blazing legendary meteor with comet tail
      return (
        <svg {...common}>
          <path d="M14 4l6-1-3.5 6.5M10 5l4-2.5M18 11l3-3.5" />
          <circle cx="9.5" cy="14.5" r="5.5" fill="var(--lav-soft)" />
          <circle cx="8" cy="13.5" r="1.4" fill="var(--honey)" />
          <circle cx="11.5" cy="16.5" r="1" fill="currentColor" />
        </svg>
      );
    case 'nghen_muc':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" fill="var(--coral-soft)" />
          <path d="M8 8l8 8M16 8l-8 8" />
        </svg>
      );
    case 'chi_kim':
      return (
        <svg {...common}>
          <path d="M15 3l6 6L9 21H3v-6L15 3z" fill="var(--sky-soft)" />
          <path d="M12.5 5.5l6 6M6 18l-3 3" />
        </svg>
      );
    case 'but_do':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" fill="var(--coral-soft)" />
          <path d="M12 8v8M8 12l4 4 4-4" />
        </svg>
      );
    case 'but_xanh':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3" fill="var(--matcha-soft)" />
          <path d="M12 16V8M8 12l4-4 4 4" />
        </svg>
      );
    case 'but_den':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" fill="var(--band)" />
          <path d="M9 10h6M9 14h6" />
        </svg>
      );
    case 'hao_quang':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" fill="var(--honey)" />
          <path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3" />
        </svg>
      );
    case 'but_gay':
      return (
        <svg {...common}>
          <path d="M4 20L20 4M14 4h6v6" />
          <path d="M9 9l3 3" stroke="var(--coral)" />
        </svg>
      );
    case 'cam_ung':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3.5" fill="var(--sky-soft)" />
          <circle cx="12" cy="12" r="7.5" strokeDasharray="3 2" />
        </svg>
      );
    case 'but_he':
      return (
        <svg {...common}>
          <rect x="5" y="9" width="14" height="11" rx="2" fill="var(--honey)" />
          <path d="M5 13h14M12 9V5l3-2" />
          <circle cx="15" cy="3" r="1.5" fill="var(--coral)" />
        </svg>
      );
    case 'tai_xiu':
      return (
        <svg {...common}>
          <rect x="4" y="4" width="16" height="16" rx="3.5" fill="var(--sky-soft)" />
          <circle cx="8.5" cy="8.5" r="1.3" fill="currentColor" />
          <circle cx="15.5" cy="8.5" r="1.3" fill="currentColor" />
          <circle cx="12" cy="12" r="1.3" fill="currentColor" />
          <circle cx="8.5" cy="15.5" r="1.3" fill="currentColor" />
          <circle cx="15.5" cy="15.5" r="1.3" fill="currentColor" />
        </svg>
      );
    case 'but_neon':
      return (
        <svg {...common}>
          <path d="M7 3v18M17 3v18" stroke="var(--sky)" strokeWidth="2.4" />
          <path d="M12 6v12M9.5 8.5L12 6l2.5 2.5" />
        </svg>
      );
    case 'but_tuong':
      return (
        <svg {...common}>
          <path d="M4 18V8h8v8h8V6" strokeWidth="2.4" />
        </svg>
      );
    case 'thay_boi':
      return (
        <svg {...common}>
          <circle cx="12" cy="11" r="6.5" fill="var(--sky-soft)" />
          <path d="M7 20h10M10 10l2-2 2 2-2 2-2-2z" />
        </svg>
      );
    case 'tinh_ban':
      return (
        <svg {...common}>
          <path d="M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 8a4 4 0 0 1 7 2.5C19 15.5 12 20 12 20z" fill="var(--coral-soft)" />
        </svg>
      );
    case 'benh_dich':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="5" fill="var(--matcha-soft)" />
          <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18" />
        </svg>
      );
    case 'si_vi':
      return (
        <svg {...common}>
          <path d="M4 14l6-6 3 3 7-7M15 4h5v5" />
          <path d="M4 19h16" stroke="var(--honey)" />
        </svg>
      );
    case 'loc_xoay':
      return (
        <svg {...common}>
          <path d="M4 6h16M6 10h12M8 14h8M10 18h4" stroke="var(--epic)" strokeWidth="2.2" />
        </svg>
      );
    case 'thu_dien':
      return (
        <svg {...common}>
          <path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="var(--honey)" />
        </svg>
      );
    case 'thuc_thoi':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8" fill="var(--epic-soft)" />
          <path d="M8 12l4-5 4 5-4 5-4-5z" fill="var(--honey)" />
        </svg>
      );
    case 're_muc':
      return (
        <svg {...common}>
          <path d="M4 7h12l-2.5-2.5M20 17H8l2.5 2.5" stroke="var(--lav)" strokeWidth="2.2" />
          <circle cx="7" cy="12" r="1.5" fill="var(--honey)" />
          <circle cx="17" cy="12" r="1.5" fill="var(--coral)" />
        </svg>
      );
  }
};

type CellRole = 'self' | 'effect' | 'target' | 'empty';

interface MiniEdge {
  r: number;
  c: number;
  o: 'h' | 'v';
}

function getMiniEdgePattern(penId: PenId): MiniEdge[] {
  switch (penId) {
    case 'chi':
    case 'but_sat':
    case 'cua_cat':
      return [{ r: 1, c: 2, o: 'h' }];
    case 'ke':
      return [
        { r: 1, c: 0, o: 'h' },
        { r: 1, c: 1, o: 'h' },
        { r: 1, c: 2, o: 'h' },
        { r: 1, c: 3, o: 'h' },
        { r: 1, c: 4, o: 'h' },
      ];
    case 'muc':
      return [
        { r: 1, c: 1, o: 'h' },
        { r: 1, c: 2, o: 'h' },
      ];
    case 'but_neon':
      return [
        { r: 0, c: 1, o: 'v' },
        { r: 1, c: 1, o: 'v' },
        { r: 0, c: 2, o: 'v' },
        { r: 1, c: 2, o: 'v' },
      ];
    case 'but_tuong':
      return [
        { r: 1, c: 2, o: 'h' },
        { r: 1, c: 3, o: 'v' },
        { r: 2, c: 3, o: 'h' },
      ];
    case 'phan':
      return [
        { r: 0, c: 2, o: 'h' },
        { r: 1, c: 2, o: 'h' },
      ];
    case 'than':
      return [
        { r: 1, c: 2, o: 'h' },
        { r: 1, c: 2, o: 'v' },
      ];
    case 'compa':
      return [
        { r: 0, c: 2, o: 'h' },
        { r: 1, c: 1, o: 'v' },
        { r: 1, c: 2, o: 'v' },
      ];
    default:
      return [];
  }
}

function getMiniGridPattern(penId: PenId): CellRole[][] {
  const g: CellRole[][] = Array.from({ length: 5 }, () =>
    Array.from({ length: 5 }, () => 'empty' as CellRole)
  );
  g[2][2] = 'self';

  switch (penId) {
    case 'chi':
    case 'ke':
    case 'muc':
    case 'than':
    case 'but_sat':
    case 'phan':
    case 'cua_cat':
    case 'compa':
    case 'but_neon':
    case 'but_tuong':
      break;
    case 'keo':
    case 'sap':
    case 'bay':
    case 'bun_lay':
    case 'gai_nhon':
    case 'cat_lun':
    case 'min_muc':
      g[1][2] = 'effect';
      break;
    case 'gio_thoi':
      g[1][2] = 'effect';
      break;
    case 'tay':
    case 'gom':
    case 'thien_thach':
      for (let r = 0; r <= 2; r++) {
        for (let c = 1; c <= 3; c++) {
          if (r !== 2 || c !== 2) g[r][c] = 'effect';
        }
      }
      break;
    case 'bang':
      g[1][1] = 'effect';
      g[1][2] = 'effect';
      g[1][3] = 'effect';
      break;
    case 'cong':
      g[1][1] = 'effect';
      g[3][3] = 'effect';
      break;
    case 'buoc_nhay':
      g[2][3] = 'effect';
      g[2][4] = 'target';
      break;
    case 'lo_xo':
      g[1][2] = 'effect';
      break;
    case 'cau_vong':
      g[0][4] = 'target';
      break;
    case 'giay_can':
    case 'hoa_ao':
    case 'la_chan':
    case 'xuyen_giay':
    case 'giai_an':
      g[2][2] = 'target';
      g[1][2] = 'effect';
      g[3][2] = 'effect';
      g[2][1] = 'effect';
      g[2][3] = 'effect';
      break;
    case 'den_pin':
    case 'tham_bay':
      for (let r = 1; r <= 3; r++) {
        for (let c = 1; c <= 3; c++) {
          if (r !== 2 || c !== 2) g[r][c] = 'effect';
        }
      }
      break;
    case 'hoan_vi':
    case 'nam_cham':
      g[0][4] = 'target';
      g[1][3] = 'effect';
      break;
    case 'phong_an':
    case 'neo_muc':
    case 'xieng_xich':
      g[0][4] = 'target';
      break;
    case 'da_quang':
      g[1][2] = 'effect';
      g[3][2] = 'effect';
      break;
    case 'mui_ten':
      g[1][2] = 'effect';
      g[0][2] = 'target';
      break;
    case 'dong_ho_cat':
      g[2][2] = 'target';
      g[1][2] = 'effect';
      g[3][2] = 'effect';
      break;
    case 'but_xoa_tuong':
    case 'mat_do':
    case 'nghen_muc':
    case 'thay_boi':
    case 'tinh_ban':
      g[0][4] = 'target';
      break;
    case 'but_xoa':
      g[1][1] = 'effect';
      g[1][2] = 'effect';
      g[1][3] = 'effect';
      break;
    case 'sao_chep':
      g[0][1] = 'target';
      g[3][3] = 'effect';
      break;
    case 'ma_luong':
      g[1][2] = 'target';
      break;
    case 'gian_lan':
      g[2][2] = 'target';
      g[1][2] = 'target';
      g[1][3] = 'effect';
      break;
    case 'luoi_thep':
    case 'but_he':
    case 'tai_xiu':
    case 'but_do':
    case 'but_xanh':
    case 'but_den':
      g[1][2] = 'effect';
      break;
    case 'but_gay':
      g[1][3] = 'target';
      break;
    case 'chi_kim':
      g[3][2] = 'target';
      g[1][2] = 'effect';
      break;
    case 'si_vi':
      g[1][2] = 'target';
      g[0][2] = 'target';
      break;
    case 'guong':
      g[2][2] = 'target';
      g[1][2] = 'effect';
      g[3][2] = 'effect';
      g[2][1] = 'effect';
      g[2][3] = 'effect';
      break;
    case 'dai_tay':
      for (let r = 0; r < 5; r++) {
        for (let c = 0; c < 5; c++) {
          if (r !== 2 || c !== 2) g[r][c] = 'effect';
        }
      }
      break;
    case 'ho_muc':
      g[1][2] = 'effect';
      g[4][0] = 'target';
      break;
    case 'muc_tran':
      for (let c = 0; c < 5; c++) {
        g[1][c] = 'effect';
      }
      break;
  }
  return g;
}

export const PenEffectMiniGrid: React.FC<{ penId: PenId; size?: number }> = ({
  penId,
  size = 68,
}) => {
  const pattern = getMiniGridPattern(penId);
  const edges = getMiniEdgePattern(penId);
  const cell = 10;
  const gap = 3;
  const pad = 2;
  const total = pad * 2 + 5 * cell + 4 * gap;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${total} ${total}`}
      aria-hidden="true"
      style={{
        flexShrink: 0,
        borderRadius: 10,
        border: '2px solid var(--line-active)',
        backgroundColor: 'var(--band)',
      }}
    >
      {pattern.map((row, r) =>
        row.map((role, c) => {
          const x = pad + c * (cell + gap);
          const y = pad + r * (cell + gap);
          const fill =
            role === 'self'
              ? 'var(--honey)'
              : role === 'target'
                ? 'var(--matcha)'
                : role === 'effect'
                  ? 'var(--sky)'
                  : 'var(--board-cell)';
          return (
            <rect
              key={`${r}-${c}`}
              x={x}
              y={y}
              width={cell}
              height={cell}
              rx={2}
              fill={fill}
              stroke={role === 'empty' ? 'var(--board-grid)' : 'var(--ink)'}
              strokeWidth={role === 'empty' ? 0.7 : 1.1}
            />
          );
        })
      )}

      {edges.map((e, idx) => {
        const x0 = pad + e.c * (cell + gap);
        const y0 = pad + e.r * (cell + gap);
        if (e.o === 'h') {
          return (
            <rect
              key={`edge-${idx}`}
              x={x0 - 1}
              y={y0 + cell - 0.5}
              width={cell + 2}
              height={gap + 1}
              rx={2}
              fill="var(--coral)"
              stroke="var(--line)"
              strokeWidth={0.9}
            />
          );
        }
        return (
          <rect
            key={`edge-${idx}`}
            x={x0 + cell - 0.5}
            y={y0 - 1}
            width={gap + 1}
            height={cell + 2}
            rx={2}
            fill="var(--coral)"
            stroke="var(--line)"
            strokeWidth={0.9}
          />
        );
      })}
    </svg>
  );
};

export interface ViTraceMascotProps {
  mood?: 'idle' | 'loading' | 'happy' | 'excited' | 'neutral' | 'encourage';
  size?: number;
}

export const ViTraceMascot: React.FC<ViTraceMascotProps> = ({
  mood = 'happy',
  size = 104,
}) => {
  const isLoading = mood === 'loading';
  const isHappy = mood === 'happy' || mood === 'excited';
  const isNeutral = mood === 'neutral' || mood === 'idle' || mood === 'loading';
  const isEncourage = mood === 'encourage';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      className={isLoading ? 'cozy-animate-shake' : 'cozy-ink-float'}
      style={{ flexShrink: 0 }}
    >
      {/* Soft pastel ink splash backdrop */}
      <circle cx="60" cy="66" r="46" fill="var(--sky-soft)" opacity="0.6" />
      <circle cx="96" cy="34" r="10" fill="var(--honey)" opacity="0.7" />
      <circle cx="24" cy="40" r="7" fill="var(--matcha-soft)" opacity="0.8" />

      {/* Ink-drop mascot body */}
      <path
        d="M60 16C60 16 26 52 26 76a34 34 0 0 0 68 0C94 52 60 16 60 16z"
        fill="var(--mascot-butter)"
        stroke="var(--line)"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />

      {/* Crown & sparkles on happy/excited mood */}
      {mood === 'excited' && (
        <path
          d="M44 22l4-10 12 7 12-7 4 10H44z"
          fill="var(--honey)"
          stroke="var(--line)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}
      {isHappy && (
        <>
          <path d="M22 24l2 4 4 2-4 2-2 4-2-4-4-2 4-2 2-4z" fill="var(--honey)" stroke="var(--line)" strokeWidth="1.2" />
          <path d="M98 50l1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5 1.5-3z" fill="var(--honey)" stroke="var(--line)" strokeWidth="1.2" />
        </>
      )}

      {/* Sweat drop on encourage mood */}
      {isEncourage && (
        <path
          d="M84 52c0 0-4 5-4 8a4 4 0 0 0 8 0c0-3-4-8-4-8z"
          fill="var(--sky-soft)"
          stroke="var(--line)"
          strokeWidth="1.6"
        />
      )}

      {/* Rosy cheeks */}
      <ellipse cx="42" cy="78" rx="5.5" ry="3.5" fill="var(--coral-soft)" />
      <ellipse cx="78" cy="78" rx="5.5" ry="3.5" fill="var(--coral-soft)" />

      {/* Eyes */}
      {isHappy && (
        <>
          <path d="M42 69c2.5-4 6.5-4 9 0" fill="none" stroke="var(--line)" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M69 69c2.5-4 6.5-4 9 0" fill="none" stroke="var(--line)" strokeWidth="2.8" strokeLinecap="round" />
        </>
      )}
      {isNeutral && (
        <>
          <circle cx="47" cy="68" r="3.4" fill="var(--line)" />
          <circle cx="73" cy="68" r="3.4" fill="var(--line)" />
        </>
      )}
      {isEncourage && (
        <>
          <path d="M42 65l8 3" fill="none" stroke="var(--line)" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M78 65l-8 3" fill="none" stroke="var(--line)" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="47" cy="71" r="3" fill="var(--line)" />
          <circle cx="73" cy="71" r="3" fill="var(--line)" />
        </>
      )}

      {/* Mouth */}
      {isHappy && (
        <path
          d="M48 77c5 8 19 8 24 0Z"
          fill="var(--coral-soft)"
          stroke="var(--line)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}
      {isNeutral && (
        <path
          d="M52 80h16"
          fill="none"
          stroke="var(--line)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
      {isEncourage && (
        <path
          d="M51 83c4-4 14-4 18 0"
          fill="none"
          stroke="var(--line)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}

      {/* Little pencil held in hand */}
      <path
        d="M86 68l16-14 5 5-16 14-6 1 1-6z"
        fill="var(--honey)"
        stroke="var(--line)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export const AvatarIcon: React.FC<{ avatarId: AvatarId; size?: number }> = ({
  avatarId,
  size = 28,
}) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.1,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  switch (avatarId) {
    case 'ink_drop':
      return (
        <svg {...common}>
          <path d="M12 2.5C12 2.5 5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z" fill="var(--sky-soft)" />
          <circle cx="10" cy="14" r="0.8" fill="currentColor" />
          <circle cx="14" cy="14" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'pencil':
      return (
        <svg {...common}>
          <path d="M16.5 3.5l4 4L7 21H3v-4L16.5 3.5z" fill="var(--honey)" />
          <path d="M13.5 6.5l4 4" />
        </svg>
      );
    case 'crown':
      return (
        <svg {...common}>
          <path d="M3 18h18l-1.5-9-4.5 4-3-6-3 6-4.5-4L3 18z" fill="var(--honey)" />
        </svg>
      );
    case 'star':
      return (
        <svg {...common}>
          <polygon
            points="12,3 14.9,8.8 21.3,9.7 16.6,14.2 17.7,20.5 12,17.5 6.3,20.5 7.4,14.2 2.7,9.7 9.1,8.8"
            fill="var(--lav-soft)"
          />
        </svg>
      );
    case 'cat':
      return (
        <svg {...common}>
          <path d="M5 10l1.5-5 3.5 3h4l3.5-3L19 10v5a6 6 0 0 1-14 0v-5z" fill="var(--peach-soft)" />
          <circle cx="9.5" cy="13" r="0.8" fill="currentColor" />
          <circle cx="14.5" cy="13" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'leaf':
      return (
        <svg {...common}>
          <path d="M19 4C11 4 5 9 5 17c0 1.2.3 2 1 2 8 0 13-6 13-15z" fill="var(--matcha-soft)" />
          <path d="M5 19l9-9" />
        </svg>
      );
  }
};

export interface MetaIconProps {
  size?: number;
}

export const IconRange: React.FC<MetaIconProps> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8" />
    <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    <circle cx="12" cy="12" r="2" fill="currentColor" />
  </svg>
);

export const IconTurns: React.FC<MetaIconProps> = ({ size = 14 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3.5 2" />
  </svg>
);

export const IconAddPen: React.FC<MetaIconProps> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const IconRemovePen: React.FC<MetaIconProps> = ({ size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M5 12h14" />
  </svg>
);

export const RarityShapeIcon: React.FC<{
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  size?: number;
}> = ({ rarity, size = 12 }) => {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'currentColor',
    'aria-hidden': true as const,
  };
  switch (rarity) {
    case 'common':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="7" />
        </svg>
      );
    case 'rare':
      return (
        <svg {...common}>
          <polygon points="12,3 21,12 12,21 3,12" />
        </svg>
      );
    case 'epic':
      return (
        <svg {...common}>
          <polygon points="12,2.5 20.5,7.5 20.5,16.5 12,21.5 3.5,16.5 3.5,7.5" />
        </svg>
      );
    case 'legendary':
      return (
        <svg {...common}>
          <polygon points="12,2 14.9,8.5 22,9.3 16.8,14.1 18.2,21 12,17.5 5.8,21 7.2,14.1 2,9.3 9.1,8.5" />
        </svg>
      );
  }
};

export interface CloseIconButtonProps {
  onClick: () => void;
  label: string;
  className?: string;
}

export const CloseIconButton: React.FC<CloseIconButtonProps> = ({
  onClick,
  label,
  className = '',
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className={`cozy-btn cozy-btn--secondary cozy-modal-close-btn ${className}`.trim()}
  >
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6L6 18" />
      <path d="M6 6l12 12" />
    </svg>
  </button>
);

export interface PenMetaBadgesProps {
  penId: PenId;
  lang: Language;
  compact?: boolean;
}

export const PenMetaBadges: React.FC<PenMetaBadgesProps> = ({
  penId,
  lang,
  compact = false,
}) => {
  const def = PENS[penId];
  const rangeVal = !Number.isFinite(def.range) ? '∞' : String(def.range);
  const rangeTitle =
    lang === 'vi'
      ? `Tầm: ${!Number.isFinite(def.range) ? 'Toàn bàn cờ' : def.range}`
      : `Range: ${!Number.isFinite(def.range) ? 'Full board' : def.range}`;
  const turnsTitle =
    lang === 'vi'
      ? `Thời lượng: ${def.duration} lượt`
      : `Duration: ${def.duration} turns`;

  const fontSize = compact ? '10.5px' : '11.5px';
  const iconSize = compact ? 13 : 14;

  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
      <span
        className="cozy-tag-info tabular-nums"
        title={rangeTitle}
        aria-label={rangeTitle}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '3px',
          fontSize,
          fontWeight: 700,
        }}
      >
        <IconRange size={iconSize} />
        <span>{rangeVal}</span>
      </span>

      {def.duration > 0 && (
        <span
          className="cozy-tag-info tabular-nums"
          title={turnsTitle}
          aria-label={turnsTitle}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            fontSize,
            fontWeight: 700,
          }}
        >
          <IconTurns size={iconSize} />
          <span>{def.duration}</span>
        </span>
      )}
    </span>
  );
};
