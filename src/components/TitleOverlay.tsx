import React from 'react';

interface TitleOverlayProps {
  onStart: () => void;
}

export const TitleOverlay: React.FC<TitleOverlayProps> = ({ onStart }) => {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none px-6 py-8 md:px-14 md:py-12"
      style={{
        background:
          'linear-gradient(180deg, rgba(11,17,24,0.52) 0%, rgba(11,17,24,0.06) 44%, rgba(11,17,24,0.48) 100%)',
      }}
    >
      {/* Top-Left Calm Negative-Space Title Lockup */}
      <div className="max-w-lg pt-2 md:pt-6">
        {/* Bespoke inline SVG mythic-geometric world emblem */}
        <svg
          width="396"
          height="92"
          viewBox="0 0 396 92"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Aetheris"
          className="w-[290px] sm:w-[396px] h-auto mb-3 drop-shadow-[0_4px_14px_rgba(0,0,0,0.55)]"
        >
          {/* Minimal celestial astrolabe crest */}
          <g stroke="#d8b26e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="34" cy="46" r="24" strokeOpacity="0.88" />
            <ellipse cx="34" cy="46" rx="24" ry="9.5" strokeOpacity="0.65" transform="rotate(-24 34 46)" />
            <path d="M34 15 L37 22 L34 25 L31 22 Z" fill="#d8b26e" stroke="none" />
            <path d="M22 54 L34 31 L46 54" fill="rgba(216,178,110,0.16)" />
            <path d="M28 54 L34 43 L40 54" stroke="#f2ead9" strokeWidth="1.4" />
            <circle cx="34" cy="46" r="2.2" fill="#63f5b5" stroke="none" />
          </g>
          {/* Display wordmark */}
          <text
            x="76"
            y="53"
            fill="#f5efe2"
            fontFamily="Cinzel, Georgia, serif"
            fontSize="40"
            fontWeight="700"
            letterSpacing="4.5"
          >
            AETHERIS
          </text>
          <line x1="78" y1="64" x2="366" y2="64" stroke="#d8b26e" strokeOpacity="0.6" strokeWidth="1" />
          <text
            x="78"
            y="81"
            fill="#dce4ec"
            fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
            fontSize="11.5"
            fontWeight="500"
            letterSpacing="2.4"
          >
            3D WORLD SANDBOX
          </text>
        </svg>

        <div className="pointer-events-auto flex items-center gap-4 mt-4">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="px-7 py-3 rounded-md bg-[#d8b26e] text-[#10161e] text-sm font-semibold tracking-wide hover:bg-[#e5c282] active:scale-[0.98] transition-all shadow-[0_8px_24px_rgba(0,0,0,0.42)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f5efe2] focus-visible:ring-offset-2 focus-visible:ring-offset-[#10161e] cursor-pointer whitespace-nowrap"
          >
            Start Sandbox
          </button>
        </div>
      </div>

      {/* Flat borderless control hint in bottom safe margin */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#e6e0d3]/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.75)]">
        <span>Drag Orbit</span>
        <span aria-hidden="true">·</span>
        <span>Right-Drag or WASD Pan</span>
        <span aria-hidden="true">·</span>
        <span>Scroll Zoom</span>
        <span aria-hidden="true">·</span>
        <span>Space Pause</span>
      </div>
    </div>
  );
};
