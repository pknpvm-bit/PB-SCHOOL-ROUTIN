import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showWordmark = true,
  subtitle,
}) => {
  const iconDims =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-14 h-14' : 'w-11 h-11';
  const titleClass =
    size === 'sm'
      ? 'text-base font-bold'
      : size === 'lg'
        ? 'text-2xl font-extrabold'
        : 'text-lg font-bold';

  return (
    <div className="inline-flex items-center gap-3 select-none">
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDims} shrink-0`}
        aria-label="PB School Routine emblem"
      >
        {/* Rounded Indigo/Slate Shield Base */}
        <rect x="4" y="4" width="56" height="56" rx="16" fill="#312E81" />
        <rect
          x="5.5"
          y="5.5"
          width="53"
          height="53"
          rx="14.5"
          stroke="#6366F1"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />

        {/* Open-book + Timetable Grid Geometry */}
        <path
          d="M15 20C15 17.7909 16.7909 16 19 16H30V46H19C16.7909 46 15 44.2091 15 42V20Z"
          fill="#FFFFFF"
          fillOpacity="0.96"
        />
        <path
          d="M49 20C49 17.7909 47.2091 16 45 16H34V46H45C47.2091 46 49 44.2091 49 42V20Z"
          fill="#E0E7FF"
          fillOpacity="0.95"
        />

        {/* Crisp Timetable Grid Cells on Left Page */}
        <rect x="18.5" y="21" width="8" height="4.5" rx="1.2" fill="#4338CA" />
        <rect x="18.5" y="28" width="8" height="4.5" rx="1.2" fill="#94A3B8" fillOpacity="0.55" />
        <rect x="18.5" y="35" width="8" height="4.5" rx="1.2" fill="#16A34A" />

        {/* Clock Dial Emblem on Right Page */}
        <circle cx="41.5" cy="31" r="7.5" fill="#312E81" />
        <circle cx="41.5" cy="31" r="5.5" fill="#FFFFFF" />
        <path
          d="M41.5 27.8V31.2L43.8 32.8"
          stroke="#4338CA"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Book Spine Accent */}
        <rect x="30.5" y="15" width="3" height="32" rx="1.5" fill="#4F46E5" />
      </svg>

      {showWordmark && (
        <div className="min-w-0">
          <div className={`${titleClass} font-display tracking-tight text-slate-900 leading-tight whitespace-nowrap`}>
            PB School Routine
          </div>
          {subtitle && (
            <div className="text-xs text-slate-500 font-medium truncate">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
