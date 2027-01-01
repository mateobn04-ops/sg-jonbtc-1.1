import { CustomMapBlockKind } from '../game/types';

/** Crisp cartoon SVG thumbnails matching the Taller Stumble editor item cards */
export function WorkshopItemIcon({ kind, className = 'w-14 h-12' }: { kind: CustomMapBlockKind; className?: string }) {
  switch (kind) {
    case 'explosive_crate':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,6 54,15 54,41 32,50 10,41 10,15" fill="#dc2626" stroke="#450a0a" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="32,6 54,15 32,24 10,15" fill="#ef4444" stroke="#450a0a" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="32,24 54,15 54,41 32,50" fill="#b91c1c" stroke="#450a0a" strokeWidth="2" />
          <polygon points="21,24 28,41 14,35" fill="#facc15" stroke="#1f2937" strokeWidth="2" />
          <polygon points="43,24 50,35 36,41" fill="#fde047" stroke="#1f2937" strokeWidth="2" />
          <circle cx="21" cy="34" r="1.8" fill="#111827" />
          <circle cx="43" cy="34" r="1.8" fill="#111827" />
        </svg>
      );
    case 'spray_nozzle':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <ellipse cx="32" cy="44" rx="20" ry="7" fill="#64748b" stroke="#0f172a" strokeWidth="2.5" />
          <rect x="27" y="25" width="10" height="20" rx="3" fill="#334155" stroke="#0f172a" strokeWidth="2.5" />
          <path d="M32 25 C25 14 14 12 8 16 C16 6 28 8 32 18 C36 8 48 6 56 16 C50 12 39 14 32 25 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="2" />
          <path d="M32 23 C29 14 21 11 16 13" fill="none" stroke="#e0f2fe" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'barrel':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="19" y="8" width="26" height="40" rx="6" fill="#2563eb" stroke="#0f172a" strokeWidth="3" />
          <ellipse cx="32" cy="10" rx="13" ry="4.5" fill="#60a5fa" stroke="#0f172a" strokeWidth="2.5" />
          <line x1="19" y1="21" x2="45" y2="21" stroke="#93c5fd" strokeWidth="3" />
          <line x1="19" y1="35" x2="45" y2="35" stroke="#93c5fd" strokeWidth="3" />
        </svg>
      );
    case 'building_wall':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="18,10 46,6 46,48 18,52" fill="#14b8a6" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="26,18 39,16 39,35 26,37" fill="#0f172a" stroke="#99f6e4" strokeWidth="2" />
          <line x1="32.5" y1="17" x2="32.5" y2="36" stroke="#99f6e4" strokeWidth="1.8" />
          <line x1="26" y1="26" x2="39" y2="24" stroke="#99f6e4" strokeWidth="1.8" />
        </svg>
      );
    case 'building_corner':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,6 48,12 48,46 32,52 16,46 16,12" fill="#0d9488" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="32,6 48,12 32,18 16,12" fill="#5eead4" stroke="#0f172a" strokeWidth="2" />
          <line x1="32" y1="18" x2="32" y2="52" stroke="#99f6e4" strokeWidth="2" />
        </svg>
      );
    case 'concrete_floor':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,14 56,24 32,34 8,24" fill="#f1f5f9" stroke="#334155" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="8,24 32,34 32,44 8,34" fill="#94a3b8" stroke="#334155" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="56,24 32,34 32,44 56,34" fill="#cbd5e1" stroke="#334155" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 'building_frame':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,6 52,14 52,42 32,50 12,42 12,14" fill="#2dd4bf" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="16,18 28,23 28,43 16,38" fill="#d1fae5" stroke="#0f766e" strokeWidth="2" />
          <polygon points="36,23 48,18 48,38 36,43" fill="#ecfdf5" stroke="#0f766e" strokeWidth="2" />
          <line x1="16" y1="18" x2="28" y2="43" stroke="#0f766e" strokeWidth="2.5" />
          <line x1="28" y1="23" x2="16" y2="38" stroke="#0f766e" strokeWidth="2.5" />
          <line x1="36" y1="23" x2="48" y2="38" stroke="#0f766e" strokeWidth="2.5" />
          <line x1="48" y1="18" x2="36" y2="43" stroke="#0f766e" strokeWidth="2.5" />
        </svg>
      );
    case 'interior_wall':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="14,10 50,6 50,48 14,52" fill="#0f766e" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <path d="M18 16 L26 28 L18 42 M28 15 L36 27 L28 41 M38 14 L46 26 L38 40" fill="none" stroke="#99f6e4" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'interior_door':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <path d="M14 50 L14 8 L50 8 L50 50 L40 50 L40 20 L24 20 L24 50 Z" fill="#fef3c7" stroke="#57534e" strokeWidth="3" strokeLinejoin="round" />
          <path d="M24 20 L24 50 M40 20 L40 50" stroke="#a8a29e" strokeWidth="3" />
        </svg>
      );
    case 'wood_floor':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,14 56,26 32,38 8,26" fill="#fde68a" stroke="#78350f" strokeWidth="2.5" strokeLinejoin="round" />
          <polygon points="8,26 32,38 32,44 8,32" fill="#b45309" stroke="#78350f" strokeWidth="2" />
          <polygon points="56,26 32,38 32,44 56,32" fill="#d97706" stroke="#78350f" strokeWidth="2" />
          <line x1="20" y1="20" x2="44" y2="32" stroke="#92400e" strokeWidth="1.5" />
          <line x1="44" y1="20" x2="20" y2="32" stroke="#92400e" strokeWidth="1.5" />
        </svg>
      );
    case 'scaffold_frame':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="14" y="10" width="5" height="38" fill="#06b6d4" stroke="#083344" strokeWidth="2" />
          <rect x="45" y="10" width="5" height="38" fill="#06b6d4" stroke="#083344" strokeWidth="2" />
          <rect x="14" y="20" width="36" height="5" fill="#06b6d4" stroke="#083344" strokeWidth="2" />
          <rect x="11" y="16" width="11" height="9" rx="2" fill="#ef4444" stroke="#450a0a" strokeWidth="2" />
          <rect x="42" y="16" width="11" height="9" rx="2" fill="#ef4444" stroke="#450a0a" strokeWidth="2" />
        </svg>
      );
    case 'scaffold_pole':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="29" y="8" width="6" height="42" fill="#06b6d4" stroke="#083344" strokeWidth="2.5" />
          <rect x="24" y="10" width="16" height="6" rx="2" fill="#ef4444" stroke="#450a0a" strokeWidth="2" />
          <rect x="24" y="26" width="16" height="6" rx="2" fill="#ef4444" stroke="#450a0a" strokeWidth="2" />
          <rect x="24" y="42" width="16" height="6" rx="2" fill="#ef4444" stroke="#450a0a" strokeWidth="2" />
        </svg>
      );
    case 'iron_block':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="24" y="6" width="16" height="44" rx="2" fill="#e2e8f0" stroke="#334155" strokeWidth="3" />
          <rect x="22" y="18" width="20" height="4" fill="#64748b" />
          <rect x="22" y="34" width="20" height="4" fill="#64748b" />
          <circle cx="32" cy="28" r="2.2" fill="#475569" />
        </svg>
      );
    case 'dumpster':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <ellipse cx="32" cy="20" rx="20" ry="7" fill="#57534e" stroke="#1c1917" strokeWidth="2.5" />
          <polygon points="10,20 54,20 48,46 16,46" fill="#f59e0b" stroke="#78350f" strokeWidth="3" strokeLinejoin="round" />
          <rect x="8" y="19" width="48" height="5" rx="2" fill="#fbbf24" stroke="#78350f" strokeWidth="2" />
          <line x1="22" y1="26" x2="24" y2="42" stroke="#b45309" strokeWidth="3" />
          <line x1="32" y1="26" x2="32" y2="42" stroke="#b45309" strokeWidth="3" />
          <line x1="42" y1="26" x2="40" y2="42" stroke="#b45309" strokeWidth="3" />
        </svg>
      );
    case 'arrow_sign':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="8,14 56,10 54,42 10,46" fill="#d97706" stroke="#451a03" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="16,29 30,17 30,24 46,23 46,33 30,34 30,41" fill="#22d3ee" stroke="#083344" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 'pipe_a':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="14" y="16" width="38" height="24" rx="4" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="3" />
          <ellipse cx="15" cy="28" rx="7" ry="15" fill="#7dd3fc" stroke="#0c4a6e" strokeWidth="3" />
          <ellipse cx="15" cy="28" rx="3.5" ry="9" fill="#0c4a6e" />
          <ellipse cx="51" cy="28" rx="5" ry="13" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="2.5" />
        </svg>
      );
    case 'pipe_b':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <path d="M16 14 L34 14 Q48 14 48 30 L48 44 L30 44 L30 32 Q30 28 24 28 L16 28 Z" fill="#22d3ee" stroke="#0c4a6e" strokeWidth="3" strokeLinejoin="round" />
          <ellipse cx="25" cy="14" rx="14" ry="6" fill="#67e8f9" stroke="#0c4a6e" strokeWidth="3" />
          <ellipse cx="25" cy="14" rx="7" ry="2.8" fill="#0c4a6e" />
        </svg>
      );
    case 'cannon':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <circle cx="32" cy="40" r="10" fill="#475569" stroke="#0f172a" strokeWidth="3" />
          <rect x="12" y="12" width="38" height="24" rx="11" transform="rotate(14 32 24)" fill="#ea580c" stroke="#431407" strokeWidth="3" />
          <ellipse cx="47" cy="28" rx="7" ry="11" fill="#facc15" stroke="#431407" strokeWidth="3" />
          <ellipse cx="48" cy="28" rx="4" ry="7" fill="#1f2937" />
        </svg>
      );
    case 'hammer_a':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="12" y="14" width="12" height="32" rx="4" fill="#c026d3" stroke="#4a044e" strokeWidth="3" />
          <rect x="18" y="28" width="22" height="8" rx="3" fill="#a21caf" stroke="#4a044e" strokeWidth="2.5" />
          <circle cx="42" cy="28" r="14" fill="#e879f9" stroke="#4a044e" strokeWidth="3" />
          <circle cx="38" cy="23" r="4" fill="#fae8ff" opacity="0.7" />
        </svg>
      );
    case 'spinner':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <ellipse cx="32" cy="30" rx="28" ry="6" transform="rotate(-14 32 30)" fill="#ec4899" stroke="#500724" strokeWidth="3" />
          <circle cx="32" cy="30" r="9" fill="#f472b6" stroke="#500724" strokeWidth="3" />
          <circle cx="32" cy="30" r="3.5" fill="#fbcfe8" />
        </svg>
      );
    case 'hammer_b':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="29" y="8" width="6" height="34" rx="2" fill="#f97316" stroke="#431407" strokeWidth="2.5" />
          <circle cx="32" cy="8" r="5" fill="#64748b" stroke="#0f172a" strokeWidth="2.5" />
          <rect x="18" y="36" width="28" height="12" rx="5" fill="#fbbf24" stroke="#431407" strokeWidth="3" />
        </svg>
      );
    case 'bumper':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="14" y="16" width="36" height="32" rx="10" fill="#facc15" stroke="#422006" strokeWidth="3" />
          <rect x="14" y="27" width="36" height="8" fill="#fefce8" stroke="#422006" strokeWidth="2" />
          <ellipse cx="32" cy="17" rx="15" ry="7" fill="#ec4899" stroke="#422006" strokeWidth="3" />
        </svg>
      );
    case 'trampoline':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,12 58,24 32,38 6,24" fill="#ef4444" stroke="#0f172a" strokeWidth="3" strokeLinejoin="round" />
          <polygon points="32,16 50,24 32,33 14,24" fill="#38bdf8" stroke="#0f172a" strokeWidth="2" />
          <polygon points="6,24 32,38 32,46 6,32" fill="#22c55e" stroke="#0f172a" strokeWidth="2.5" />
          <polygon points="58,24 32,38 32,46 58,32" fill="#eab308" stroke="#0f172a" strokeWidth="2.5" />
        </svg>
      );
    case 'conveyor_tile':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,12 56,24 32,36 8,24" fill="#334155" stroke="#0f172a" strokeWidth="3" />
          <polygon points="8,24 32,36 32,44 8,32" fill="#1e293b" stroke="#0f172a" strokeWidth="2.5" />
          <polygon points="56,24 32,36 32,44 56,32" fill="#475569" stroke="#0f172a" strokeWidth="2.5" />
          <polyline points="24,25 32,19 40,25" fill="none" stroke="#facc15" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points="24,31 32,25 40,31" fill="none" stroke="#fde047" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'bonus_disc':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <ellipse cx="32" cy="36" rx="22" ry="9" fill="#facc15" stroke="#713f12" strokeWidth="3" />
          <polygon points="32,6 38,20 52,22 41,31 44,44 32,37 20,44 23,31 12,22 26,20" fill="#fef08a" stroke="#92400e" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
    case 'launcher':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="10,36 54,36 48,46 16,46" fill="#1e40af" stroke="#0f172a" strokeWidth="3" />
          <polygon points="14,22 50,14 48,30 16,36" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="3" />
          <path d="M26 28 L34 14 M28 16 L34 14 L38 20" stroke="#fef08a" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'fan':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <circle cx="32" cy="28" r="20" fill="#0284c7" stroke="#0f172a" strokeWidth="3.5" />
          <circle cx="32" cy="28" r="14" fill="#0ea5e9" stroke="#e0f2fe" strokeWidth="2" />
          <ellipse cx="32" cy="18" rx="4.5" ry="9" fill="#facc15" stroke="#713f12" strokeWidth="2" />
          <ellipse cx="32" cy="38" rx="4.5" ry="9" fill="#facc15" stroke="#713f12" strokeWidth="2" />
          <ellipse cx="22" cy="28" rx="9" ry="4.5" fill="#facc15" stroke="#713f12" strokeWidth="2" />
          <ellipse cx="42" cy="28" rx="9" ry="4.5" fill="#facc15" stroke="#713f12" strokeWidth="2" />
          <circle cx="32" cy="28" r="4.5" fill="#f8fafc" stroke="#0f172a" strokeWidth="2" />
        </svg>
      );
    case 'moving_platform':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="8" y="22" width="48" height="14" rx="4" fill="#6366f1" stroke="#1e1b4b" strokeWidth="3" />
          <path d="M12 12 L20 7 L20 17 Z M52 12 L44 7 L44 17 Z" fill="#facc15" stroke="#422006" strokeWidth="2" />
          <line x1="20" y1="12" x2="44" y2="12" stroke="#facc15" strokeWidth="3" />
        </svg>
      );
    case 'moving_wall':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="18" y="10" width="28" height="36" rx="3" fill="#8b5cf6" stroke="#2e1065" strokeWidth="3" />
          <rect x="18" y="10" width="28" height="7" fill="#facc15" stroke="#2e1065" strokeWidth="2.5" />
          <path d="M6 28 L14 22 L14 34 Z M58 28 L50 22 L50 34 Z" fill="#facc15" stroke="#422006" strokeWidth="2" />
        </svg>
      );
    case 'spawn':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,12 54,24 32,36 10,24" fill="#22c55e" stroke="#14532d" strokeWidth="3" />
          <circle cx="32" cy="24" r="6" fill="#fef08a" stroke="#14532d" strokeWidth="2" />
        </svg>
      );
    case 'finish':
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <rect x="14" y="10" width="6" height="38" fill="#facc15" stroke="#713f12" strokeWidth="2" />
          <rect x="20" y="12" width="30" height="18" fill="#f8fafc" stroke="#0f172a" strokeWidth="2.5" />
          <rect x="20" y="12" width="10" height="9" fill="#0f172a" />
          <rect x="40" y="12" width="10" height="9" fill="#0f172a" />
          <rect x="30" y="21" width="10" height="9" fill="#0f172a" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 56" className={className}>
          <polygon points="32,10 54,22 32,34 10,22" fill="#3b82f6" stroke="#1e3a8a" strokeWidth="3" />
        </svg>
      );
  }
}

/** Vertical right-side category tab icons matching reference screenshots */
export function WorkshopTabIcon({ tab }: { tab: string }) {
  switch (tab) {
    case 'nuevo':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <path
            d="M20 4 L23 15 L34 18 L23 21 L20 32 L17 21 L6 18 L17 15 Z"
            fill="#ffffff"
            stroke="#0f172a"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <path d="M31 4 L32.5 8.5 L37 10 L32.5 11.5 L31 16 L29.5 11.5 L25 10 L29.5 8.5 Z" fill="#fef08a" stroke="#0f172a" strokeWidth="1.8" />
        </svg>
      );
    case 'juguetes':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <path d="M8 22 L28 10 L33 19 L14 29 Z" fill="#ffffff" stroke="#0f172a" strokeWidth="2.8" strokeLinejoin="round" />
          <circle cx="15" cy="27" r="6" fill="#e2e8f0" stroke="#0f172a" strokeWidth="2.8" />
          <rect x="10" y="31" width="16" height="5" rx="2" fill="#ffffff" stroke="#0f172a" strokeWidth="2.5" />
        </svg>
      );
    case 'physics':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <polygon points="6,33 34,33 34,15" fill="#ffffff" stroke="#0f172a" strokeWidth="2.8" strokeLinejoin="round" />
          <circle cx="24" cy="14" r="6" fill="#e2e8f0" stroke="#0f172a" strokeWidth="2.8" />
          <path d="M10 18 L17 14" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'blocks':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <polygon points="20,6 34,13 34,28 20,35 6,28 6,13" fill="#ffffff" stroke="#0f172a" strokeWidth="2.8" strokeLinejoin="round" />
          <polyline points="6,13 20,20 34,13" fill="none" stroke="#0f172a" strokeWidth="2.4" />
          <line x1="20" y1="20" x2="20" y2="35" stroke="#0f172a" strokeWidth="2.4" />
        </svg>
      );
    case 'flags':
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <line x1="10" y1="34" x2="28" y2="10" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <line x1="30" y1="34" x2="12" y2="10" stroke="#0f172a" strokeWidth="3" strokeLinecap="round" />
          <polygon points="24,14 34,16 30,24 20,21" fill="#ffffff" stroke="#0f172a" strokeWidth="2.4" />
          <polygon points="16,14 6,16 10,24 20,21" fill="#e2e8f0" stroke="#0f172a" strokeWidth="2.4" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 40 40" className="h-8 w-8">
          <ellipse cx="16" cy="17" rx="7" ry="9" fill="#ffffff" stroke="#0f172a" strokeWidth="2.6" />
          <ellipse cx="26" cy="15" rx="6.5" ry="8.5" fill="#e2e8f0" stroke="#0f172a" strokeWidth="2.6" />
          <path d="M16 26 L18 35 M26 23.5 L22 35" stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
  }
}

export function LightningBoltIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className}>
      <circle cx="12" cy="12" r="10.5" fill="#facc15" stroke="#0f172a" strokeWidth="2" />
      <polygon points="13.5,4 7,13 11.5,13 10.5,20 17,11 12.5,11" fill="#ffffff" stroke="#0f172a" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
