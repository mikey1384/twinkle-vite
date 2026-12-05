import React from 'react';

// Flat illustrations for the "Why families stay" cards (V6 Fusion, no gradients).

export function WhyCommunityArt() {
  return (
    <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect x="88" y="22" width="144" height="76" rx="14" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
      <circle cx="112" cy="46" r="11" fill="#418ceb" />
      <rect x="130" y="40" width="70" height="6" rx="3" fill="#0f172a" />
      <rect x="130" y="50" width="48" height="5" rx="2.5" fill="#cbd5e1" />
      <rect x="102" y="66" width="116" height="20" rx="8" fill="#eaf8eb" />
      <rect x="110" y="73" width="70" height="6" rx="3" fill="#28b62c" />
      <g transform="translate(240 40)">
        <circle r="18" fill="#28b62c" />
        <path d="M-8 0l5 5 10-11" stroke="#fff" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g transform="translate(66 78)">
        <circle r="14" fill="#ff8c00" />
        <path
          d="M0 6s-6.5-4-8-7.8C-9-4.4-7.3-7.5-4.5-7.5c1.7 0 2.9 1 4.5 2.8 1.6-1.8 2.8-2.8 4.5-2.8 2.8 0 4.5 3.1 3.5 5.7C6.5 2 0 6 0 6z"
          fill="#fff"
        />
      </g>
    </svg>
  );
}

export function WhyCraftArt() {
  return (
    <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <g transform="translate(70 24)">
        <rect width="52" height="52" rx="12" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <text x="26" y="35" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="24" fill="#418ceb">
          A
        </text>
      </g>
      <g transform="translate(132 24)">
        <rect width="52" height="52" rx="12" fill="#418ceb" />
        <text x="26" y="35" textAnchor="middle" fontFamily="Plus Jakarta Sans, sans-serif" fontWeight="800" fontSize="20" fill="#fff">
          x=2
        </text>
      </g>
      <g transform="translate(194 24)">
        <rect width="52" height="52" rx="12" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <path d="M14 36l8-12 7 7 9-13" stroke="#28b62c" strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <rect x="70" y="88" width="176" height="10" rx="5" fill="#e2e8f0" />
      <rect x="70" y="88" width="122" height="10" rx="5" fill="#28b62c" />
    </svg>
  );
}

export function WhyParentArt() {
  return (
    <svg viewBox="0 0 320 120" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <rect x="74" y="16" width="172" height="90" rx="14" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
      <rect x="74" y="16" width="172" height="22" rx="11" fill="#f1f5f9" />
      <rect x="74" y="28" width="172" height="10" fill="#f1f5f9" />
      <text x="92" y="31" fontFamily="Ubuntu, sans-serif" fontWeight="700" fontSize="11" fill="#418ceb">
        Twin<tspan fill="#61e265">kle</tspan>
      </text>
      <polygon points="122,52 140,65 133,86 111,86 104,65" fill="#418ceb" fillOpacity=".18" stroke="#418ceb" strokeWidth="2" />
      <rect x="156" y="52" width="74" height="22" rx="7" fill="#fff7ed" />
      <rect x="163" y="60" width="50" height="6" rx="3" fill="#ff8c00" />
      <rect x="156" y="80" width="60" height="5" rx="2.5" fill="#cbd5e1" />
      <rect x="156" y="90" width="44" height="5" rx="2.5" fill="#cbd5e1" />
    </svg>
  );
}
