const paper = "var(--color-bg)";
const ink = "currentColor";
const edge = "var(--color-line)";

function Coin({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-19 0v6a19 7 0 0 0 38 0V0" fill={paper} />
      <path d="M-15 5v5m5-3v5m5-4v5m5-5v5m5-5v5m5-6v5m5-7v5" strokeWidth="1" />
      <ellipse rx="19" ry="7" fill={paper} />
      <ellipse rx="13" ry="4" strokeWidth="1" />
    </g>
  );
}

function Calendar() {
  return (
    <g transform="translate(13 12) skewY(-5)">
      <rect x="14" y="16" width="92" height="66" rx="5" fill={edge} />
      <rect x="10" y="12" width="92" height="66" rx="5" fill={paper} />
      <path d="M10 33h92M30 6v14M82 6v14" strokeWidth="3" />
      <path d="M35 33v45m21-45v45m21-45v45M10 55h92" stroke={edge} />
      <path d="M43 23h26" />
      <circle cx="45" cy="44" r="6" fill={ink} />
      <path d="M55 44h28q6 0 6 6v5" strokeDasharray="2 4" />
      <circle cx="89" cy="66" r="7" />
      <path d="m86 66 2 2 4-5" />
    </g>
  );
}

function Rate() {
  return (
    <g>
      <g transform="rotate(-8 66 48)">
        <rect x="19" y="21" width="88" height="62" rx="6" fill={edge} />
        <rect x="16" y="17" width="88" height="62" rx="6" fill={paper} />
        <rect x="51" y="23" width="18" height="3" rx="1.5" fill={ink} />
        <circle cx="42" cy="45" r="8" />
        <path d="M27 69c0-18 30-18 30 0ZM65 39h26m-26 7h15" />
        <path d="M65 56h26" strokeWidth="4" strokeDasharray="1 6" />
      </g>
      <path d="M93 62V51a11 11 0 0 1 22 0v11" strokeWidth="5" stroke={paper} />
      <path d="M93 62V51a11 11 0 0 1 22 0v11" strokeWidth="3" />
      <rect x="85" y="59" width="38" height="32" rx="5" fill={ink} />
      <path d="M104 72v9" stroke={paper} strokeWidth="3" />
      <circle cx="104" cy="71" r="4" stroke="none" fill={paper} />
    </g>
  );
}

function Vault() {
  return (
    <g>
      <path d="m20 20 20-8h68l-20 8v66H20ZM108 12v65l-20 9" fill={edge} />
      <rect x="20" y="20" width="68" height="66" rx="3" fill={paper} />
      <rect x="27" y="27" width="54" height="52" rx="2" />
      <path d="M27 36v9m0 14v9m49-26v22" strokeWidth="4" />
      <circle cx="51" cy="53" r="16" />
      <circle cx="51" cy="53" r="5" fill={ink} />
      <path d="M51 48V37m-4 18-10 6m18-6 10 6" strokeWidth="3" />
      {[79, 71, 63].map((y) => (
        <Coin key={y} x={106} y={y} />
      ))}
    </g>
  );
}

function Invitations() {
  return (
    <g>
      {[-17, 0, 17].map((angle, i) => (
        <g key={angle} transform={`rotate(${angle} 72 81) translate(${i * 7 - 7} ${i * 4 - 4})`}>
          <path d="M30 28h88v15a8 8 0 0 0 0 16v16H30V59a8 8 0 0 0 0-16Z" fill={paper} />
          <path d="M93 30v43" strokeDasharray="3 4" />
          <path d="M45 41h35m-35 7h21" />
          <path d="M46 57v8m3-8v8m7-8v8m10-8v8m7-8v8m6-8v8" strokeWidth="1" />
          <path d="M52 57v8m9-8v8m8-8v8m7-8v8" strokeWidth="2.5" />
          <circle cx="103" cy="51" r="3" fill={ink} />
        </g>
      ))}
    </g>
  );
}

function Verification() {
  return (
    <g>
      <rect x="27" y="15" width="72" height="77" rx="3" fill={edge} />
      <rect x="23" y="11" width="72" height="77" rx="3" fill={paper} />
      <path d="M48 21h22" strokeWidth="3" />
      {[35, 52, 69].map((y) => (
        <g key={y} transform={`translate(35 ${y})`}>
          <path d="m0 0 3 3 7-8m7 4h28" />
        </g>
      ))}
      <circle cx="102" cy="67" r="23" fill={ink} />
      <circle cx="102" cy="67" r="18" stroke={paper} strokeWidth="1" />
      <path d="m92 66 7 7 13-14" stroke={paper} strokeWidth="4" />
    </g>
  );
}

function Payout() {
  return (
    <g>
      <path d="M24 47q-3-8 8-10l65-13q6-1 6 6v27" fill={edge} />
      <path d="m33 42 64-13" strokeWidth="1" />
      <circle cx="68" cy="29" r="20" fill={paper} />
      <circle cx="68" cy="29" r="15" fill={ink} />
      <path d="M68 21v16m-6-6 6 6 6-6" stroke={paper} strokeWidth="3" />
      <rect x="22" y="46" width="92" height="45" rx="6" fill={paper} />
      <rect x="28" y="52" width="80" height="33" rx="4" strokeDasharray="2 4" strokeWidth="1" />
      <path d="M119 59H94a10 10 0 0 0 0 20h25Z" fill={paper} />
      <circle cx="96" cy="69" r="3" fill={ink} />
    </g>
  );
}

const drawings = [Calendar, Rate, Vault, Invitations, Verification, Payout];

export function StepDrawing({ index }: { index: number }) {
  const Drawing = drawings[index];
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 144 104"
      className="guide-drawing"
      stroke="currentColor"
      strokeWidth="1.8"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <Drawing />
    </svg>
  );
}
