// Animated background of the sign-in page: a slowly drifting blue/purple glow, a soft light beam,
// floating translucent shapes, rising glowing particles and moving waves. Only transform and
// opacity are animated (cheap for the graphics card); everything stops with "reduce motion" and
// while the Forgot popup is open (see loginCss.js). Decorative, hidden from screen readers.
import React, { memo } from "react";

// Fixed pseudo-random particles (same every load, no re-renders).
const rand = (i, n) => { const x = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return x - Math.floor(x); };
const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  "--x": `${(rand(i, 1) * 100).toFixed(1)}%`,
  "--y": `${(55 + rand(i, 2) * 50).toFixed(1)}%`,
  "--s": `${(3 + rand(i, 3) * 5).toFixed(1)}px`,
  "--d": `${(16 + rand(i, 4) * 18).toFixed(1)}s`,
  "--delay": `${(-rand(i, 5) * 34).toFixed(1)}s`,
  "--dx": `${((rand(i, 6) - 0.5) * 90).toFixed(0)}px`,
}));

// One seamless wave strip: two identical periods, slid left by half its width forever.
function wavePath(base, amp, h = 220) {
  let d = `M0 ${base}`;
  for (let x = 0; x < 2880; x += 1440) {
    d += ` C${x + 240} ${base - amp} ${x + 480} ${base - amp} ${x + 720} ${base}`;
    d += ` C${x + 960} ${base + amp} ${x + 1200} ${base + amp} ${x + 1440} ${base}`;
  }
  return `${d} L2880 ${h} L0 ${h} Z`;
}
const WAVES = [
  { cls: "w1", d: wavePath(120, 34), fill: "url(#lpw-a)" },
  { cls: "w2", d: wavePath(140, 26), fill: "url(#lpw-b)" },
  { cls: "w3", d: wavePath(165, 18), fill: "url(#lpw-c)" },
];

function LoginBackground() {
  return (
    <div className="lp-bg" aria-hidden="true">
      <div className="lp-aurora" />
      <div className="lp-beam" />
      <div className="lp-blob lp-blob-tl" />
      <div className="lp-blob lp-blob-br" />
      <div className="lp-dots lp-dots-tr" />
      <div className="lp-dots lp-dots-bl" />

      <div className="lp-shape lp-ring" />
      <div className="lp-shape lp-ring sm" />
      <div className="lp-shape lp-glass-sq" />
      <div className="lp-shape lp-orb" />
      <svg className="lp-shape lp-tri-outline" viewBox="0 0 90 110"><path d="M2 2 L88 26 L37 108 Z" /></svg>

      {PARTICLES.map((style, i) => <span key={i} className="lp-particle" style={style} />)}

      <div className="lp-waves">
        <svg width="0" height="0" style={{ position: "absolute" }}>
          <defs>
            <linearGradient id="lpw-a" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#A78BFA" stopOpacity="0.20" />
              <stop offset="0.5" stopColor="#818CF8" stopOpacity="0.26" />
              <stop offset="1" stopColor="#60A5FA" stopOpacity="0.20" />
            </linearGradient>
            <linearGradient id="lpw-b" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#60A5FA" stopOpacity="0.18" />
              <stop offset="1" stopColor="#8B5CF6" stopOpacity="0.24" />
            </linearGradient>
            <linearGradient id="lpw-c" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#6366F1" stopOpacity="0.22" />
              <stop offset="1" stopColor="#7C3AED" stopOpacity="0.32" />
            </linearGradient>
          </defs>
        </svg>
        {WAVES.map((w) => (
          <div key={w.cls} className={`lp-wave ${w.cls}`}>
            <svg viewBox="0 0 2880 220" preserveAspectRatio="none"><path d={w.d} fill={w.fill} /></svg>
          </div>
        ))}
      </div>
    </div>
  );
}

export default memo(LoginBackground);
