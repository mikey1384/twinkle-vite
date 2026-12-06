import React from 'react';

// Flat, gradient-free illustrations for the Family Membership page (V6 Fusion).
// Colors: Twinkle Blue #418ceb, Spring Green #28b62c / logo green #61e265,
// Tangerine #ff8c00, Sunshine Gold #ffcb32, slate ink #0f172a, hairline #e2e8f0.

export function CheckIcon({ tone = 'green' }: { tone?: 'green' | 'blue' }) {
  return (
    <span className={`lp-chk${tone === 'blue' ? ' is-blue' : ''}`} aria-hidden="true">
      <svg width="12" height="12" viewBox="0 0 13 13">
        <path
          d="M2.5 6.8l2.6 2.6 5.4-5.6"
          stroke="#fff"
          strokeWidth="2.2"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

export function StarIcon({ color = '#fff', size = 16 }: { color?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" />
    </svg>
  );
}

export function PlayIcon({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
      <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z" />
    </svg>
  );
}

export function NoCardIcon() {
  return (
    <svg
      width="15"
      height="15"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#28b62c"
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="6" width="18" height="12" rx="3" />
      <path d="M3 10h18" />
      <path d="m4 20 16-16" stroke="#64748b" />
    </svg>
  );
}

export function TickIcon({ color = '#28b62c', size = 15 }: { color?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

export function LockIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7.5" rx="2" fill="#418ceb" />
      <path d="M5.2 7V5.2a2.8 2.8 0 015.6 0V7" stroke="#418ceb" strokeWidth="1.7" fill="none" />
      <circle cx="8" cy="10.6" r="1.1" fill="#fff" />
    </svg>
  );
}

export function InfoIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="#94a3b8" strokeWidth="1.4" />
      <rect x="7.3" y="7" width="1.4" height="4.4" rx=".7" fill="#94a3b8" />
      <circle cx="8" cy="5" r=".9" fill="#94a3b8" />
    </svg>
  );
}

export function MembershipBadgeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="6" width="18" height="12" rx="3" fill="#fff" />
      <rect x="6" y="10" width="7" height="1.8" rx=".9" fill="#a16207" />
      <rect x="6" y="13" width="4.5" height="1.6" rx=".8" fill="#a16207" opacity=".6" />
    </svg>
  );
}

export function AcademyIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 4 3 11h26z" fill="#418ceb" />
      <rect x="6" y="12" width="20" height="13" rx="2" fill="#fff" stroke="#418ceb" strokeWidth="2" />
      <rect x="9" y="15" width="4" height="10" fill="#418ceb" />
      <rect x="19" y="15" width="4" height="10" fill="#418ceb" />
      <rect x="14" y="17" width="4" height="8" rx="2" fill="#2a6fc9" />
      <rect x="3" y="25" width="26" height="3" rx="1.5" fill="#2a6fc9" />
    </svg>
  );
}

export function SparkIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path
        d="M15 3.5c.9 5.6 2.3 7 7.9 7.9-5.6.9-7 2.3-7.9 7.9-.9-5.6-2.3-7-7.9-7.9 5.6-.9 7-2.3 7.9-7.9z"
        fill="#fff"
      />
      <path
        d="M23 17.5c.45 2.6 1.1 3.3 3.7 3.7-2.6.45-3.25 1.1-3.7 3.7-.45-2.6-1.1-3.25-3.7-3.7 2.6-.4 3.25-1.1 3.7-3.7z"
        fill="#fff"
        opacity=".85"
      />
    </svg>
  );
}

export function SwitchIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#418ceb"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" />
    </svg>
  );
}

export function ConnectLinkIcon() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="#418ceb"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10 13a5 5 0 0 0 7.07 0l2.12-2.12a5 5 0 0 0-7.07-7.07L10.7 5.2" />
      <path d="M14 11a5 5 0 0 0-7.07 0L4.81 13.12a5 5 0 0 0 7.07 7.07l1.4-1.4" />
    </svg>
  );
}

export function ShieldIcon() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <path d="M17 3 5 8v8c0 7.4 5.1 13.3 12 15 6.9-1.7 12-7.6 12-15V8z" fill="#28b62c" />
      <path
        d="m11.5 17 4 4 7.5-8"
        stroke="#fff"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function MentorIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 26 26" aria-hidden="true">
      <circle cx="13" cy="13" r="11" fill="#28b62c" />
      <path
        d="M13 6l1.8 3.9 4.2.5-3.1 2.9.8 4.2L13 15.4l-3.7 2.1.8-4.2L7 10.4l4.2-.5z"
        fill="#fff"
      />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M7 2v10M2 7h10" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function SkyDashCover() {
  return (
    <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="400" height="240" fill="#bfe1ff" />
      <circle cx="330" cy="50" r="24" fill="#ffcb32" />
      <circle cx="330" cy="50" r="36" fill="#ffcb32" opacity=".18" />
      <g className="lp-cloud">
        <rect x="40" y="34" width="74" height="22" rx="11" fill="#fff" />
        <rect x="58" y="22" width="38" height="24" rx="12" fill="#fff" />
      </g>
      <rect x="200" y="62" width="58" height="16" rx="8" fill="#fff" opacity=".85" />
      <path
        d="M0 180 C60 152 110 154 160 174 S260 154 320 164 S380 154 400 160 V240 H0Z"
        fill="#a8dcae"
      />
      <path d="M0 202 C70 186 130 192 200 204 S330 188 400 198 V240 H0Z" fill="#7ccc83" />
      <rect x="36" y="160" width="78" height="14" rx="5" fill="#28b62c" />
      <rect x="36" y="170" width="78" height="10" rx="3" fill="#8a5a2b" />
      <rect x="150" y="124" width="70" height="14" rx="5" fill="#28b62c" />
      <rect x="150" y="134" width="70" height="10" rx="3" fill="#8a5a2b" />
      <rect x="262" y="150" width="104" height="14" rx="5" fill="#28b62c" />
      <rect x="262" y="160" width="104" height="10" rx="3" fill="#8a5a2b" />
      <path
        d="M84 150 Q128 68 176 116"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeDasharray="2 8"
        strokeLinecap="round"
      />
      <g fill="#ffcb32" stroke="#e0a800" strokeWidth="2">
        <circle cx="118" cy="92" r="6" />
        <circle cx="140" cy="86" r="6" />
        <circle cx="234" cy="100" r="6" />
      </g>
      <g className="lp-hop">
        <rect x="166" y="92" width="30" height="30" rx="9" fill="#418ceb" />
        <rect x="166" y="92" width="30" height="9" rx="4" fill="#2a6fc9" />
        <rect x="177" y="103" width="5" height="7" rx="2.5" fill="#fff" />
        <rect x="186" y="103" width="5" height="7" rx="2.5" fill="#fff" />
        <rect x="178.5" y="105" width="2.5" height="4" rx="1.2" fill="#0f172a" />
        <rect x="187.5" y="105" width="2.5" height="4" rx="1.2" fill="#0f172a" />
      </g>
      <path d="M302 150 V116 a24 24 0 0 1 48 0 V150 Z" fill="#ff8c00" />
      <path d="M306 102 l-8 -16 l16 8z M346 102 l8 -16 l-16 8z" fill="#c2410c" />
      <rect x="312" y="116" width="9" height="10" rx="3" fill="#fff" />
      <rect x="331" y="116" width="9" height="10" rx="3" fill="#fff" />
      <rect x="315" y="119" width="4" height="6" rx="2" fill="#0f172a" />
      <rect x="334" y="119" width="4" height="6" rx="2" fill="#0f172a" />
    </svg>
  );
}

const PENTA_VALUES = [0.92, 0.72, 0.88, 0.68, 0.6];

export function GrowthPentagon({ axes }: { axes: readonly string[] }) {
  const CX = 100;
  const CY = 96;
  const R = 66;
  const pt = (i: number, r: number): [number, number] => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
  };
  const poly = (scale: (i: number) => number) =>
    PENTA_VALUES.map((_, i) =>
      pt(i, R * scale(i))
        .map((n) => n.toFixed(1))
        .join(',')
    ).join(' ');

  return (
    <svg className="lp-penta-svg" viewBox="-44 -4 288 196" role="img" aria-label={axes.join(', ')}>
      {[1, 0.66, 0.33].map((s, j) => (
        <polygon
          key={s}
          points={poly(() => s)}
          fill={j === 0 ? '#fff' : 'none'}
          stroke="#e2e8f0"
        />
      ))}
      {PENTA_VALUES.map((_, i) => {
        const [x, y] = pt(i, R);
        return (
          <line
            key={`axis-${i}`}
            x1={CX}
            y1={CY}
            x2={x.toFixed(1)}
            y2={y.toFixed(1)}
            stroke="#e2e8f0"
          />
        );
      })}
      <g className="lp-penta-shape">
        <polygon
          points={poly((i) => PENTA_VALUES[i])}
          fill="#418ceb"
          fillOpacity=".18"
          stroke="#418ceb"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {PENTA_VALUES.map((v, i) => {
          const [x, y] = pt(i, R * v);
          return (
            <circle
              key={`dot-${i}`}
              cx={x.toFixed(1)}
              cy={y.toFixed(1)}
              r="3.6"
              fill="#fff"
              stroke="#418ceb"
              strokeWidth="2"
            />
          );
        })}
      </g>
      {axes.slice(0, 5).map((label, i) => {
        const [x, y] = pt(i, R + 14);
        const anchor = i === 0 ? 'middle' : x > CX ? 'start' : 'end';
        const dy = i === 0 ? -2 : i === 2 || i === 3 ? 10 : 4;
        return (
          <text
            key={label}
            x={x.toFixed(1)}
            y={(y + dy).toFixed(1)}
            textAnchor={anchor}
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}

export function PillarPlayArt() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <rect x="46" y="34" width="228" height="148" rx="16" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
      <rect x="46" y="34" width="228" height="26" rx="13" fill="#f1f5f9" />
      <rect x="46" y="48" width="228" height="12" fill="#f1f5f9" />
      <circle cx="64" cy="47" r="4" fill="#ff8c00" />
      <circle cx="78" cy="47" r="4" fill="#ffcb32" />
      <circle cx="92" cy="47" r="4" fill="#61e265" />
      <rect x="58" y="70" width="204" height="100" rx="10" fill="#bfe1ff" />
      <path
        d="M58 140 C100 124 140 128 180 138 S240 126 262 132 V160 a10 10 0 0 1 -10 10 H68 a10 10 0 0 1 -10 -10Z"
        fill="#7ccc83"
      />
      <rect x="96" y="120" width="54" height="10" rx="4" fill="#28b62c" />
      <rect x="176" y="104" width="54" height="10" rx="4" fill="#28b62c" />
      <g className="lp-float1">
        <rect x="114" y="94" width="22" height="22" rx="7" fill="#418ceb" />
        <rect x="120" y="102" width="4" height="5" rx="2" fill="#fff" />
        <rect x="127" y="102" width="4" height="5" rx="2" fill="#fff" />
      </g>
      <circle cx="210" cy="88" r="6" fill="#ffcb32" stroke="#e0a800" strokeWidth="2" />
      <g transform="translate(232 150)">
        <circle r="20" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <path
          className="lp-heart"
          d="M0 9s-9-5.5-11.5-11C-13-5.6-10.6-10-6.6-10c2.4 0 4 1.4 6.6 4 2.6-2.6 4.2-4 6.6-4 4 0 6.4 4.4 4.9 8C9 3.5 0 9 0 9z"
          fill="#ff8c00"
        />
      </g>
      <g transform="translate(70 168)">
        <circle cx="0" cy="0" r="14" fill="#418ceb" stroke="#f8fafc" strokeWidth="4" />
        <circle cx="20" cy="0" r="14" fill="#ff8c00" stroke="#f8fafc" strokeWidth="4" />
        <circle cx="40" cy="0" r="14" fill="#28b62c" stroke="#f8fafc" strokeWidth="4" />
        <rect x="56" y="-12" width="44" height="24" rx="8" fill="#0f172a" />
        <text
          x="78"
          y="5"
          textAnchor="middle"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontWeight="800"
          fontSize="13"
          fill="#fff"
        >
          +38
        </text>
      </g>
    </svg>
  );
}

export function PillarNotesArt() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <g transform="rotate(-4 160 110)">
        <rect x="62" y="30" width="196" height="150" rx="14" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <circle cx="88" cy="56" r="12" fill="#eaf8eb" />
        <path
          d="M88 48l2 4.3 4.6.5-3.4 3.1.9 4.6L88 58.2l-4.1 2.3.9-4.6-3.4-3.1 4.6-.5z"
          fill="#28b62c"
        />
        <rect x="108" y="50" width="78" height="6" rx="3" fill="#0f172a" />
        <rect x="108" y="60" width="50" height="5" rx="2.5" fill="#cbd5e1" />
        <rect x="80" y="80" width="160" height="5" rx="2.5" fill="#cbd5e1" />
        <rect x="80" y="92" width="148" height="5" rx="2.5" fill="#cbd5e1" />
        <rect x="80" y="104" width="120" height="5" rx="2.5" fill="#cbd5e1" />
        <rect x="80" y="122" width="160" height="40" rx="10" fill="#fff7ed" />
        <rect x="90" y="132" width="56" height="5" rx="2.5" fill="#ff8c00" />
        <rect x="90" y="144" width="120" height="6" rx="3" fill="#0f172a" opacity=".8" />
      </g>
      <g transform="translate(238 34) rotate(8)">
        <rect
          x="-22"
          y="-26"
          width="44"
          height="52"
          rx="6"
          fill="#fff"
          stroke="#fed7aa"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
        <rect x="-17" y="-21" width="34" height="42" rx="3" fill="#fff7ed" />
        <path
          d="M0-12l3.6 7.6 8.4 1-6.2 5.8 1.6 8.3L0 6.6l-7.4 4.1 1.6-8.3L-12-3.4l8.4-1z"
          fill="#ff8c00"
        />
      </g>
    </svg>
  );
}

export function PillarPrivacyArt({ youLabel, privateLabel }: { youLabel: string; privateLabel: string }) {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <g fill="#e2e8f0">
        {[30, 52, 74, 96, 118, 140, 162].map((y) => (
          <rect key={y} x="146" y={y} width="28" height="18" rx="3" />
        ))}
      </g>
      <g transform="translate(160 105)">
        <rect x="-20" y="-6" width="40" height="32" rx="8" fill="#418ceb" />
        <path d="M-11-6v-8a11 11 0 0 1 22 0v8" stroke="#418ceb" strokeWidth="5" fill="none" />
        <circle cx="0" cy="8" r="4.5" fill="#fff" />
        <rect x="-1.8" y="9" width="3.6" height="8" rx="1.8" fill="#fff" />
      </g>
      <text
        x="74"
        y="44"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, Noto Sans KR, sans-serif"
        fontWeight="800"
        fontSize="11"
        fill="#28b62c"
      >
        {youLabel}
      </text>
      <g className="lp-float1">
        <rect x="34" y="58" width="80" height="34" rx="9" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <rect x="42" y="66" width="18" height="18" rx="5" fill="#418ceb" />
        <rect x="66" y="69" width="40" height="5" rx="2.5" fill="#0f172a" />
        <rect x="66" y="78" width="26" height="4" rx="2" fill="#cbd5e1" />
      </g>
      <g className="lp-float2">
        <rect x="34" y="100" width="80" height="34" rx="9" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <path
          d="M43 126l8-14 6 6 8-10"
          stroke="#28b62c"
          strokeWidth="3"
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <rect x="72" y="111" width="34" height="5" rx="2.5" fill="#0f172a" />
        <rect x="72" y="120" width="22" height="4" rx="2" fill="#cbd5e1" />
      </g>
      <g>
        <rect x="34" y="142" width="80" height="34" rx="9" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
        <rect x="42" y="150" width="18" height="18" rx="5" fill="#fff7ed" />
        <path d="M47 157h8M47 161h5" stroke="#ff8c00" strokeWidth="2" strokeLinecap="round" />
        <rect x="66" y="153" width="40" height="5" rx="2.5" fill="#0f172a" />
        <rect x="66" y="162" width="30" height="4" rx="2" fill="#cbd5e1" />
      </g>
      <text
        x="246"
        y="44"
        textAnchor="middle"
        fontFamily="Plus Jakarta Sans, Noto Sans KR, sans-serif"
        fontWeight="800"
        fontSize="11"
        fill="#94a3b8"
      >
        {privateLabel}
      </text>
      <g opacity=".9">
        <rect x="206" y="60" width="80" height="28" rx="12" fill="#e2e8f0" />
        <rect x="216" y="70" width="48" height="8" rx="4" fill="#cbd5e1" />
        <rect x="214" y="98" width="72" height="28" rx="12" fill="#e2e8f0" />
        <rect x="226" y="108" width="40" height="8" rx="4" fill="#cbd5e1" />
        <rect x="202" y="136" width="84" height="28" rx="12" fill="#e2e8f0" />
        <rect x="212" y="146" width="56" height="8" rx="4" fill="#cbd5e1" />
      </g>
    </svg>
  );
}

export function PillarDomainArt() {
  return (
    <svg viewBox="0 0 320 220" aria-hidden="true">
      <rect x="36" y="44" width="248" height="136" rx="16" fill="#fff" stroke="#e2e8f0" strokeWidth="2" />
      <rect x="52" y="58" width="216" height="32" rx="10" fill="#f1f5f9" />
      <g transform="translate(70 74)">
        <rect x="-7" y="-8" width="14" height="11" rx="3" fill="#28b62c" />
        <path d="M-4-8v-3a4 4 0 0 1 8 0v3" stroke="#28b62c" strokeWidth="2.4" fill="none" />
      </g>
      <text
        x="86"
        y="79"
        fontFamily="Plus Jakarta Sans, sans-serif"
        fontWeight="800"
        fontSize="15"
        fill="#0f172a"
      >
        skydash<tspan fill="#418ceb">.app</tspan>
      </text>
      <rect className="lp-caret" x="203" y="65" width="2" height="18" fill="#418ceb" />
      <rect x="52" y="102" width="102" height="62" rx="10" fill="#bfe1ff" />
      <path
        d="M52 146 C72 136 92 140 112 144 S146 136 154 140 V154 a10 10 0 0 1 -10 10 H62 a10 10 0 0 1 -10 -10Z"
        fill="#7ccc83"
      />
      <rect x="94" y="118" width="16" height="16" rx="5" fill="#418ceb" />
      <rect x="166" y="106" width="96" height="7" rx="3.5" fill="#0f172a" />
      <rect x="166" y="120" width="72" height="5" rx="2.5" fill="#cbd5e1" />
      <rect x="166" y="138" width="70" height="24" rx="8" fill="#28b62c" />
      <path d="M180 145v10l8-5z" fill="#fff" />
      <rect x="194" y="147" width="32" height="5" rx="2.5" fill="#fff" />
      <g transform="translate(262 46)">
        <circle r="20" fill="#ffcb32" />
        <path
          d="M0-11c.7 4.5 1.9 5.7 6.4 6.4C1.9-3.9.7-2.7 0 1.8-.7-2.7-1.9-3.9-6.4-4.6-1.9-5.3-.7-6.5 0-11z"
          fill="#fff"
          transform="translate(0 4)"
        />
      </g>
    </svg>
  );
}
