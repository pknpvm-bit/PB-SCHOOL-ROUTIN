import React from 'react';
import type { DrawerPage } from '../types/school';

const PAGE_ACCENT_HEX: Record<DrawerPage, string> = {
  dashboard: '#3730A3', // Deep Indigo
  teachers: '#0F766E', // Rich Teal
  classes: '#1D4ED8', // Royal Blue
  subjects: '#B45309', // Terracotta Amber
  'auto-routine': '#6D28D9', // Royal Purple
  'manual-routine': '#BE185D', // Folk Crimson Rose
  'edit-routine': '#047857', // Emerald Green
  'print-save': '#334155', // Deep Slate Ink
  'school-profile': '#9F1239', // Sindoor Ruby
};

/**
 * Bold, high-contrast rotating circular Bengali Alpana mandala for the animated top header.
 */
export const HeaderRotatingAlpona: React.FC = () => {
  return (
    <svg
      viewBox="0 0 280 280"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-60 h-60 sm:w-72 sm:h-72 pb-alpona-spin opacity-80 pointer-events-none select-none drop-shadow-[0_2px_6px_rgba(15,23,42,0.45)]"
      aria-hidden="true"
    >
      {/* Outer Solid & Dashed Rice-Paste Rings */}
      <circle cx="140" cy="140" r="130" stroke="#FFFFFF" strokeWidth="2.8" />
      <circle
        cx="140"
        cy="140"
        r="121"
        stroke="#FEF3C7"
        strokeWidth="2.2"
        strokeDasharray="6 6"
      />
      <circle cx="140" cy="140" r="96" stroke="#FFFFFF" strokeWidth="2.4" />
      <circle
        cx="140"
        cy="140"
        r="72"
        stroke="#FEF3C7"
        strokeWidth="2"
        strokeDasharray="3 5"
      />
      <circle cx="140" cy="140" r="42" stroke="#FFFFFF" strokeWidth="2.6" />
      <circle cx="140" cy="140" r="24" stroke="#FEF3C7" strokeWidth="2.2" />
      <circle cx="140" cy="140" r="10" fill="#FFFFFF" />

      {/* 24 Outer Bindu (Rice-Paste Drops) */}
      {Array.from({ length: 24 }, (_, idx) => {
        const angle = (idx * Math.PI) / 12;
        return (
          <circle
            key={`outer-dot-${idx}`}
            cx={140 + 135 * Math.cos(angle)}
            cy={140 + 135 * Math.sin(angle)}
            r={idx % 2 === 0 ? 3.2 : 2.1}
            fill={idx % 2 === 0 ? '#FFFFFF' : '#FEF3C7'}
          />
        );
      })}

      {/* 12 Bold Double-Layered Lotus (Padma) & Kalka Petals */}
      {Array.from({ length: 12 }, (_, idx) => {
        const angle = idx * 30;
        return (
          <g key={`petal-${idx}`} transform={`rotate(${angle} 140 140)`}>
            {/* Outer Bold Lotus Petal */}
            <path
              d="M140 20 C156 46, 156 72, 140 94 C124 72, 124 46, 140 20 Z"
              stroke="#FFFFFF"
              strokeWidth="2.6"
              fill="#FFFFFF"
              fillOpacity="0.16"
            />
            {/* Inner Teardrop Seed Motif */}
            <path
              d="M140 36 C148 52, 148 68, 140 80 C132 68, 132 52, 140 36 Z"
              stroke="#FEF3C7"
              strokeWidth="2"
            />
            {/* Scalloped Outer Arch Accent */}
            <path
              d="M126 24 Q140 10 154 24"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            {/* Crisp Tip Dot */}
            <circle cx="140" cy="12" r="3.4" fill="#FFFFFF" />

            {/* Inner Ashtadal / Star Petals */}
            <path
              d="M140 98 Q150 110 140 124 Q130 110 140 98 Z"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              fill="#FEF3C7"
              fillOpacity="0.22"
            />
          </g>
        );
      })}
    </svg>
  );
};

/**
 * Secondary left-corner Alpana flourish inside the header for balanced folk symmetry.
 */
export const HeaderCornerAlpona: React.FC = () => {
  return (
    <svg
      viewBox="0 0 160 160"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-36 h-36 sm:w-44 sm:h-44 opacity-50 pointer-events-none select-none drop-shadow-[0_1px_4px_rgba(15,23,42,0.4)]"
      aria-hidden="true"
    >
      <circle cx="24" cy="136" r="112" stroke="#FFFFFF" strokeWidth="2.4" strokeDasharray="5 5" />
      <circle cx="24" cy="136" r="92" stroke="#FEF3C7" strokeWidth="2.4" />
      <circle cx="24" cy="136" r="64" stroke="#FFFFFF" strokeWidth="2.2" />
      {Array.from({ length: 8 }, (_, idx) => (
        <g key={idx} transform={`rotate(${idx * 15 - 95} 24 136)`}>
          <path
            d="M24 28 C33 48, 33 66, 24 82 C15 66, 15 48, 24 28 Z"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            fill="#FFFFFF"
            fillOpacity="0.14"
          />
          <circle cx="24" cy="20" r="2.8" fill="#FEF3C7" />
        </g>
      ))}
    </svg>
  );
};

/**
 * Crisp bottom scalloped Alpana border strip along the bottom edge of the header.
 */
export const HeaderBorderAlpona: React.FC = () => {
  return (
    <div
      className="w-full h-3.5 overflow-hidden pointer-events-none select-none opacity-80"
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1200 20"
        preserveAspectRatio="none"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="pb-header-alpana-border"
            x="0"
            y="0"
            width="48"
            height="20"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 18 Q12 3 24 18 Q36 3 48 18"
              stroke="#FFFFFF"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="12" cy="6" r="2.4" fill="#FEF3C7" />
            <circle cx="36" cy="6" r="2.4" fill="#FEF3C7" />
            <circle cx="24" cy="13" r="1.8" fill="#FFFFFF" />
          </pattern>
        </defs>
        <rect width="1200" height="20" fill="url(#pb-header-alpana-border)" />
      </svg>
    </div>
  );
};

function renderPageMotifSvg(page: DrawerPage) {
  switch (page) {
    case 'dashboard':
      /* Lotus & Conch Circular Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <circle cx="150" cy="150" r="138" stroke="currentColor" strokeWidth="3.2" strokeDasharray="8 6" />
          <circle cx="150" cy="150" r="118" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="150" cy="150" r="56" stroke="currentColor" strokeWidth="3" />
          <circle cx="150" cy="150" r="18" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="2.5" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30} 150 150)`}>
              <path
                d="M150 18 C172 56, 172 92, 150 124 C128 92, 128 56, 150 18 Z"
                stroke="currentColor"
                strokeWidth="2.8"
                fill="currentColor"
                fillOpacity="0.08"
              />
              <path
                d="M150 40 C160 62, 160 82, 150 98 C140 82, 140 62, 150 40 Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="150" cy="10" r="4.5" fill="currentColor" />
            </g>
          ))}
        </svg>
      );

    case 'teachers':
      /* Peacock Kalka Paisley & Vine Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <circle cx="150" cy="150" r="136" stroke="currentColor" strokeWidth="3" />
          <circle cx="150" cy="150" r="122" stroke="currentColor" strokeWidth="2.2" strokeDasharray="5 5" />
          <circle cx="150" cy="150" r="44" stroke="currentColor" strokeWidth="3" />
          {Array.from({ length: 10 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 36} 150 150)`}>
              <path
                d="M150 24 C184 54, 180 98, 150 120 C130 94, 134 56, 150 24 Z"
                stroke="currentColor"
                strokeWidth="2.8"
                fill="currentColor"
                fillOpacity="0.08"
              />
              <circle cx="150" cy="68" r="8" stroke="currentColor" strokeWidth="2.4" />
              <circle cx="150" cy="68" r="3" fill="currentColor" />
              <circle cx="150" cy="14" r="4.2" fill="currentColor" />
            </g>
          ))}
        </svg>
      );

    case 'classes':
      /* Geometric Chauk Diamond & Mandala Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <rect x="40" y="40" width="220" height="220" rx="16" stroke="currentColor" strokeWidth="3.2" />
          <rect
            x="40"
            y="40"
            width="220"
            height="220"
            rx="16"
            transform="rotate(45 150 150)"
            stroke="currentColor"
            strokeWidth="3.2"
          />
          <circle cx="150" cy="150" r="82" stroke="currentColor" strokeWidth="2.8" strokeDasharray="6 5" />
          <circle cx="150" cy="150" r="34" stroke="currentColor" strokeWidth="3.2" fill="currentColor" fillOpacity="0.1" />
          {Array.from({ length: 8 }, (_, i) => (
            <circle
              key={i}
              cx={150 + 106 * Math.cos((i * Math.PI) / 4)}
              cy={150 + 106 * Math.sin((i * Math.PI) / 4)}
              r="6"
              fill="currentColor"
            />
          ))}
        </svg>
      );

    case 'subjects':
      /* Floral Rosette & Leaf Garland Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <circle cx="150" cy="150" r="134" stroke="currentColor" strokeWidth="3" strokeDasharray="4 6" />
          <circle cx="150" cy="150" r="118" stroke="currentColor" strokeWidth="2.4" />
          {Array.from({ length: 16 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 22.5} 150 150)`}>
              <ellipse
                cx="150"
                cy="66"
                rx="13"
                ry="40"
                stroke="currentColor"
                strokeWidth="2.4"
                fill="currentColor"
                fillOpacity="0.06"
              />
              <circle cx="150" cy="18" r="3.8" fill="currentColor" />
            </g>
          ))}
          <circle cx="150" cy="150" r="28" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="2.8" />
        </svg>
      );

    case 'auto-routine':
      /* Sunburst Surya Chakra Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <circle cx="150" cy="150" r="138" stroke="currentColor" strokeWidth="3.2" />
          <circle cx="150" cy="150" r="94" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="150" cy="150" r="32" stroke="currentColor" strokeWidth="3" fill="currentColor" fillOpacity="0.14" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30} 150 150)`}>
              <path
                d="M150 14 L165 60 L150 94 L135 60 Z"
                stroke="currentColor"
                strokeWidth="2.6"
                fill="currentColor"
                fillOpacity="0.1"
              />
              <circle cx="150" cy="112" r="5" fill="currentColor" />
              <circle cx="150" cy="8" r="3.5" fill="currentColor" />
            </g>
          ))}
        </svg>
      );

    case 'manual-routine':
      /* Interlaced Sacred Lattice & Bindu Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <circle cx="150" cy="150" r="136" stroke="currentColor" strokeWidth="3.2" />
          <circle cx="150" cy="150" r="122" stroke="currentColor" strokeWidth="2.2" strokeDasharray="6 6" />
          {Array.from({ length: 6 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 60} 150 150)`}>
              <circle cx="150" cy="86" r="56" stroke="currentColor" strokeWidth="2.6" />
              <circle cx="150" cy="24" r="4.5" fill="currentColor" />
            </g>
          ))}
          <circle cx="150" cy="150" r="24" stroke="currentColor" strokeWidth="3" fill="currentColor" fillOpacity="0.18" />
        </svg>
      );

    case 'edit-routine':
      /* Symmetric Ashtadal Star & Petal Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <circle cx="150" cy="150" r="132" stroke="currentColor" strokeWidth="3" />
          <circle cx="150" cy="150" r="114" stroke="currentColor" strokeWidth="2.4" strokeDasharray="6 5" />
          {Array.from({ length: 8 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 45} 150 150)`}>
              <path
                d="M150 22 Q192 86 150 148 Q108 86 150 22 Z"
                stroke="currentColor"
                strokeWidth="2.8"
                fill="currentColor"
                fillOpacity="0.08"
              />
              <circle cx="150" cy="14" r="4.5" fill="currentColor" />
            </g>
          ))}
          <circle cx="150" cy="150" r="20" fill="currentColor" fillOpacity="0.24" stroke="currentColor" strokeWidth="2.6" />
        </svg>
      );

    case 'print-save':
      /* Traditional Corner Scroll & Sacred Frame Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <rect x="26" y="26" width="248" height="248" rx="48" stroke="currentColor" strokeWidth="3.2" />
          <rect x="42" y="42" width="216" height="216" rx="36" stroke="currentColor" strokeWidth="2.2" strokeDasharray="6 6" />
          <circle cx="150" cy="150" r="92" stroke="currentColor" strokeWidth="3" />
          <circle cx="150" cy="150" r="46" stroke="currentColor" strokeWidth="2.8" strokeDasharray="5 4" />
          {Array.from({ length: 8 }, (_, i) => (
            <circle
              key={i}
              cx={150 + 92 * Math.cos((i * Math.PI) / 4)}
              cy={150 + 92 * Math.sin((i * Math.PI) / 4)}
              r="11"
              stroke="currentColor"
              strokeWidth="2.6"
              fill="currentColor"
              fillOpacity="0.14"
            />
          ))}
        </svg>
      );

    case 'school-profile':
    default:
      /* Temple Arch & Sacred Lotus Alpana */
      return (
        <svg viewBox="0 0 300 300" fill="none" className="w-full h-full">
          <circle cx="150" cy="150" r="136" stroke="currentColor" strokeWidth="3.2" />
          <circle cx="150" cy="150" r="120" stroke="currentColor" strokeWidth="2.2" strokeDasharray="4 6" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30} 150 150)`}>
              <path
                d="M150 34 C166 60, 164 82, 150 98 C136 82, 134 60, 150 34 Z"
                stroke="currentColor"
                strokeWidth="2.6"
                fill="currentColor"
                fillOpacity="0.1"
              />
              <circle cx="150" cy="22" r="3.8" fill="currentColor" />
            </g>
          ))}
          <circle cx="150" cy="150" r="38" stroke="currentColor" strokeWidth="3" fill="currentColor" fillOpacity="0.12" />
        </svg>
      );
  }
}

interface PageAlponaBackgroundProps {
  page: DrawerPage;
}

/**
 * High-clarity page-wise Alpana background framing top-right, bottom-left, and desktop edges
 * with balanced 0.20–0.28 opacity and crisp thick strokes so every screen retains rich folk motifs.
 */
export const PageAlponaBackground: React.FC<PageAlponaBackgroundProps> = ({ page }) => {
  const accentHex = PAGE_ACCENT_HEX[page] ?? '#3730A3';

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden no-print"
      style={{ color: accentHex }}
      aria-hidden="true"
    >
      {/* Top-Right Bold Page-Specific Alpana Mandala */}
      <div className="absolute -right-16 sm:-right-20 top-24 sm:top-28 w-64 h-64 sm:w-[400px] sm:h-[400px] opacity-[0.23] sm:opacity-[0.27]">
        {renderPageMotifSvg(page)}
      </div>

      {/* Bottom-Left Balancing Corner Alpana */}
      <div className="absolute -left-16 sm:-left-20 -bottom-16 sm:-bottom-20 w-60 h-60 sm:w-88 sm:h-88 opacity-[0.21] sm:opacity-[0.25]">
        <svg viewBox="0 0 240 240" fill="none" className="w-full h-full">
          <circle cx="120" cy="120" r="108" stroke="currentColor" strokeWidth="3" strokeDasharray="6 6" />
          <circle cx="120" cy="120" r="88" stroke="currentColor" strokeWidth="2.8" />
          <circle cx="120" cy="120" r="52" stroke="currentColor" strokeWidth="2.6" />
          {Array.from({ length: 12 }, (_, i) => (
            <g key={i} transform={`rotate(${i * 30} 120 120)`}>
              <path
                d="M120 26 C130 46, 130 62, 120 76 C110 62, 110 46, 120 26 Z"
                stroke="currentColor"
                strokeWidth="2.4"
                fill="currentColor"
                fillOpacity="0.1"
              />
              <circle cx="120" cy="18" r="3.6" fill="currentColor" />
            </g>
          ))}
        </svg>
      </div>

      {/* Mid-Left Subtle Vertical Folk Vine Accent on Tablet/Desktop */}
      <div className="hidden md:block absolute left-2 top-1/2 -translate-y-1/2 w-12 h-80 opacity-[0.22]">
        <svg viewBox="0 0 48 320" fill="none" className="w-full h-full">
          <path
            d="M24 10 Q38 50 24 90 Q10 130 24 170 Q38 210 24 250 Q10 285 24 310"
            stroke="currentColor"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          {[35, 90, 145, 200, 255].map((y, idx) => (
            <g key={y}>
              <circle
                cx={idx % 2 === 0 ? 34 : 14}
                cy={y}
                r="6.5"
                stroke="currentColor"
                strokeWidth="2.2"
                fill="currentColor"
                fillOpacity="0.14"
              />
              <circle cx="24" cy={y + 22} r="2.8" fill="currentColor" />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
};

interface PageAlponaDividerProps {
  page: DrawerPage;
  label?: string;
}

/**
 * Sharp, high-contrast traditional Alpana decorative ribbon & medallion header/divider
 * rendered cleanly at the top (or bottom) of each page's content frame.
 */
export const PageAlponaDivider: React.FC<PageAlponaDividerProps> = ({ page, label }) => {
  const accentHex = PAGE_ACCENT_HEX[page] ?? '#3730A3';

  return (
    <div
      className="flex items-center justify-center gap-3 py-1 select-none pointer-events-none no-print"
      style={{ color: accentHex }}
      aria-hidden="true"
    >
      {/* Left Symmetrical Vine & Kalka */}
      <svg
        viewBox="0 0 180 24"
        fill="none"
        className="flex-1 max-w-[200px] h-5 opacity-75"
        preserveAspectRatio="xMaxYMid meet"
      >
        <path
          d="M8 12 Q48 2 88 12 Q128 22 168 12"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx="38" cy="7" r="2.6" fill="currentColor" />
        <circle cx="88" cy="12" r="3" fill="currentColor" />
        <circle cx="138" cy="17" r="2.6" fill="currentColor" />
        <path d="M168 12 Q158 5 150 12 Q158 19 168 12 Z" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.8" />
      </svg>

      {/* Center Mini Page-Unique Medallion */}
      <div className="flex items-center gap-2 shrink-0">
        <div className="w-8 h-8 opacity-90">{renderPageMotifSvg(page)}</div>
        {label && (
          <span className="text-[11px] font-display font-bold tracking-wider uppercase opacity-80 hidden sm:inline">
            {label}
          </span>
        )}
      </div>

      {/* Right Symmetrical Vine & Kalka */}
      <svg
        viewBox="0 0 180 24"
        fill="none"
        className="flex-1 max-w-[200px] h-5 opacity-75"
        preserveAspectRatio="xMinYMid meet"
      >
        <path
          d="M12 12 Q52 2 92 12 Q132 22 172 12"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M12 12 Q22 5 30 12 Q22 19 12 12 Z" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="42" cy="17" r="2.6" fill="currentColor" />
        <circle cx="92" cy="12" r="3" fill="currentColor" />
        <circle cx="142" cy="7" r="2.6" fill="currentColor" />
      </svg>
    </div>
  );
};
