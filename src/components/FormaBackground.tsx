import React from 'react';

/**
 * FORMA approved app background (user-approved mockup, 2026-12-16):
 * calm professional layered backdrop with a slight 3D feel —
 * radial light from the top corner, a fine repeating pattern of small
 * training tools (dumbbells / resistance band / training sticks),
 * a large glass-gradient FORMA shield watermark centered behind the
 * content, one metallic dumbbell accent near the top, and a faint
 * glowing ECG heartbeat line across the upper area.
 * Inline SVG/CSS only (no image files); colors switch with the existing
 * data-theme mechanism via --fbg-* variables in index.css.
 */
export function FormaBackground() {
  return (
    <div className="forma-bg" aria-hidden="true">
      {/* Fine repeating training-tools pattern */}
      <svg className="forma-bg-pattern" width="100%" height="100%">
        <defs>
          <pattern id="forma-tools" width="64" height="64" patternUnits="userSpaceOnUse">
            <g
              fill="none"
              strokeWidth="1.3"
              strokeLinecap="round"
              style={{ stroke: 'var(--fbg-stroke)', opacity: 'var(--fbg-pattern-opacity)' }}
            >
              <g transform="translate(4 8) rotate(-24) scale(0.55)">
                <rect x="9" y="6" width="20" height="4" rx="2" />
                <rect x="3" y="0" width="6" height="16" rx="2" />
                <rect x="29" y="0" width="6" height="16" rx="2" />
              </g>
              <g transform="translate(38 6) scale(0.55)">
                <path d="M4 24 C4 8 10 2 16 2 C22 2 28 8 28 24" />
                <path d="M4 24 h24" strokeWidth="2.4" />
              </g>
              <g transform="translate(8 38) scale(0.55)">
                <rect x="2" y="0" width="5" height="26" rx="2.5" />
                <rect x="22" y="0" width="5" height="26" rx="2.5" />
                <path d="M7 4 C12 10 17 10 22 4" />
              </g>
              <g transform="translate(40 40) rotate(20) scale(0.55)">
                <rect x="9" y="6" width="20" height="4" rx="2" />
                <rect x="3" y="0" width="6" height="16" rx="2" />
                <rect x="29" y="0" width="6" height="16" rx="2" />
              </g>
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#forma-tools)" />
      </svg>

      {/* Large shield watermark, centered behind content */}
      <svg className="forma-bg-shield" viewBox="0 0 20 26">
        <defs>
          <linearGradient id="forma-shield-glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--fbg-stroke)', stopOpacity: 'var(--fbg-shield-1)' }} />
            <stop offset="0.55" style={{ stopColor: 'var(--fbg-shield-mid)', stopOpacity: 'var(--fbg-shield-2)' }} />
            <stop offset="1" style={{ stopColor: 'var(--fbg-stroke)', stopOpacity: 'var(--fbg-shield-3)' }} />
          </linearGradient>
        </defs>
        <path
          d="M10 1 L19 4 V12 C19 19 15 23 10 25 C5 23 1 19 1 12 V4 Z"
          fill="url(#forma-shield-glass)"
          strokeWidth="0.16"
          style={{ stroke: 'var(--fbg-stroke)', strokeOpacity: 'var(--fbg-shield-stroke)' }}
        />
        <path
          d="M10 5 V19 M6.5 9 H13.5"
          fill="none"
          strokeWidth="0.7"
          strokeLinecap="round"
          style={{ stroke: 'var(--fbg-stroke)', strokeOpacity: 'var(--fbg-shield-detail)' }}
        />
      </svg>

      {/* Metallic dumbbell accent, top area */}
      <svg className="forma-bg-dumbbell" viewBox="0 0 58 24">
        <defs>
          <linearGradient id="forma-metal" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: 'var(--fbg-metal-1)' }} />
            <stop offset="0.5" style={{ stopColor: 'var(--fbg-metal-2)' }} />
            <stop offset="1" style={{ stopColor: 'var(--fbg-metal-3)' }} />
          </linearGradient>
        </defs>
        <g transform="rotate(-22 29 12)">
          <rect x="12" y="9" width="34" height="6" rx="3" fill="url(#forma-metal)" />
          <rect x="4" y="0" width="9" height="24" rx="3" fill="url(#forma-metal)" />
          <rect x="45" y="0" width="9" height="24" rx="3" fill="url(#forma-metal)" />
        </g>
      </svg>

      {/* Faint glowing ECG heartbeat line, upper area */}
      <svg
        className="forma-bg-ecg"
        viewBox="0 0 1000 60"
        preserveAspectRatio="none"
      >
        <path
          d="M0 32 H280 L336 8 L408 54 L456 32 H1000"
          fill="none"
          strokeWidth="1.6"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          style={{ stroke: 'var(--fbg-stroke)', opacity: 'var(--fbg-ecg-opacity)' }}
        />
      </svg>
    </div>
  );
}
