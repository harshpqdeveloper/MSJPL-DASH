// Right side of the sign-in page: the M. SURESH glass office building with floating dashboard
// cards (rising bar chart, line chart that draws itself, status chip) and a turning diamond.
// Built from layers so each can float on its own and drift a little with the mouse (parallax,
// desktop only; written straight to CSS variables, so React never re-renders for it).
// Decorative only: hidden from screen readers. Styles and keyframes: loginCss.js.
import React, { memo, useEffect, useRef } from "react";
import { BRAND_NAME } from "./BrandLogo.jsx";
import { IconCheckCircle } from "../icons.jsx";

const lerp = (a, b, t) => a + (b - a) * t;
const pts = (...p) => p.map((q) => q.map((n) => +n.toFixed(1)).join(",")).join(" ");

// Building faces: front (A-B-C-D) and side (B-E-F-C), in a slight upward perspective.
const A = [62, 150], B = [300, 92], C = [300, 470], D = [62, 478], E = [424, 136], F = [424, 458];
const SIGN = 0.12; // top part of the front face that carries the sign
// A point on a face from (u across, v down), 0..1 each.
const onFace = (tl, tr, br, bl, u, v) => [
  lerp(lerp(tl[0], tr[0], u), lerp(bl[0], br[0], u), v),
  lerp(lerp(tl[1], tr[1], u), lerp(bl[1], br[1], u), v),
];
const front = (u, v) => onFace(A, B, C, D, u, v);
const side = (u, v) => onFace(B, E, F, C, u, v);

function gridLines(face, cols, rows) {
  const lines = [];
  for (let i = 1; i < cols; i++) lines.push([...face(i / cols, SIGN), ...face(i / cols, 1)]);
  for (let j = 0; j < rows; j++) { const v = SIGN + ((1 - SIGN) * j) / rows; lines.push([...face(0, v), ...face(1, v)]); }
  return lines;
}
const FRONT_COLS = 8, FRONT_ROWS = 11, SIDE_COLS = 4;
const frontLines = gridLines(front, FRONT_COLS, FRONT_ROWS);
const sideLines = gridLines(side, SIDE_COLS, FRONT_ROWS);
// A window cell on the front face as a polygon.
const cell = (face, cols, i, j) => {
  const u0 = i / cols, u1 = (i + 1) / cols;
  const v0 = SIGN + ((1 - SIGN) * j) / FRONT_ROWS, v1 = SIGN + ((1 - SIGN) * (j + 1)) / FRONT_ROWS;
  return pts(face(u0, v0), face(u1, v0), face(u1, v1), face(u0, v1));
};
const LIT = [[1, 2, 0], [5, 3, 1.4], [3, 5, 2.6], [6, 6, 0.8], [2, 8, 3.4], [4, 1, 2]]; // col, row, delay (s)
const SIDE_LIT = [[1, 4, 1.1], [2, 7, 2.9]];
const signSlope = (B[1] - A[1]) / (B[0] - A[0]); // the sign follows the face
const signTop = A[1] - signSlope * A[0];         // the face's top edge in the sign's own coordinates

function Building() {
  return (
    <svg className="lp-building-svg" viewBox="0 0 480 520" focusable="false">
      <defs>
        <linearGradient id="lpb-front" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#F1F6FF" />
          <stop offset="0.55" stopColor="#C9DBFB" />
          <stop offset="1" stopColor="#97B6F2" />
        </linearGradient>
        <linearGradient id="lpb-side" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8E9CF6" />
          <stop offset="1" stopColor="#5650D6" />
        </linearGradient>
        <linearGradient id="lpb-shine" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="lpb-lit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#DCE7FF" />
        </linearGradient>
        <clipPath id="lpb-front-clip"><polygon points={pts(A, B, C, D)} /></clipPath>
      </defs>

      <polygon points={pts(B, E, F, C)} fill="url(#lpb-side)" />
      <polygon points={pts(A, B, C, D)} fill="url(#lpb-front)" />
      {/* lit windows */}
      {LIT.map(([i, j, delay]) => (
        <polygon key={`f${i}-${j}`} className="lp-win" style={{ animationDelay: `${delay}s` }}
          points={cell(front, FRONT_COLS, i, j)} fill="url(#lpb-lit)" />
      ))}
      {SIDE_LIT.map(([i, j, delay]) => (
        <polygon key={`s${i}-${j}`} className="lp-win" style={{ animationDelay: `${delay}s` }}
          points={cell(side, SIDE_COLS, i, j)} fill="#C7D2FE" />
      ))}
      <g stroke="#fff" strokeWidth="1.4" strokeOpacity="0.8">
        {frontLines.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}
      </g>
      <g stroke="#fff" strokeWidth="1.2" strokeOpacity="0.35">
        {sideLines.map(([x1, y1, x2, y2], i) => <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} />)}
      </g>
      {/* light sweeping across the glass */}
      <g clipPath="url(#lpb-front-clip)">
        <polygon className="lp-shine" points="40,520 120,520 290,40 210,40" fill="url(#lpb-shine)" />
      </g>
      <polyline points={pts(A, B, E)} fill="none" stroke="#fff" strokeWidth="4" strokeLinejoin="round" opacity="0.95" />
      {/* roof antenna with a blinking light */}
      <line x1="262" y1="101" x2="262" y2="62" stroke="#7C8FB3" strokeWidth="3" strokeLinecap="round" />
      <circle className="lp-beacon" cx="262" cy="58" r="5" fill="#A78BFA" />
      {/* entrance */}
      <polygon points={pts(front(0.55, 0.9), front(0.82, 0.9), front(0.82, 1), front(0.55, 1))} fill="#4F46E5" opacity="0.38" />
      {/* sign: band + triangle + name, skewed to sit on the front face */}
      <polygon points={pts(A, B, front(1, SIGN), front(0, SIGN))} fill="#fff" opacity="0.96" />
      <g transform={`matrix(1 ${signSlope} 0 1 0 0)`}>
        <path d="M0 0 L19 5.3 L7.9 23.3 Z" fill="#0066A5" transform={`translate(${A[0] + 24} ${signTop + 9})`} />
        <text x={A[0] + 54} y={signTop + 33} textLength="166" lengthAdjust="spacing"
          fontFamily="Inter, 'Segoe UI', system-ui, sans-serif" fontWeight="800" fontSize="28" fill="#0B1640">
          {BRAND_NAME}
        </text>
      </g>
      {/* trees */}
      <g>
        <rect x="37" y="446" width="5" height="32" rx="2" fill="#7C8FB3" />
        <circle cx="40" cy="436" r="25" fill="#9BD3BE" />
        <circle cx="23" cy="455" r="16" fill="#86C8AE" />
        <circle cx="57" cy="452" r="17" fill="#A9DCC8" />
        <rect x="443" y="438" width="5" height="34" rx="2" fill="#7C8FB3" />
        <circle cx="446" cy="428" r="26" fill="#9BD3BE" />
        <circle cx="464" cy="448" r="17" fill="#86C8AE" />
        <circle cx="426" cy="450" r="15" fill="#A9DCC8" />
      </g>
    </svg>
  );
}

function Diamond() {
  return (
    <svg viewBox="0 0 100 90" focusable="false">
      <defs>
        <linearGradient id="lpg-a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#E9D5FF" /><stop offset="1" stopColor="#8B5CF6" /></linearGradient>
        <linearGradient id="lpg-b" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#BFDBFE" /><stop offset="1" stopColor="#4F46E5" /></linearGradient>
        <linearGradient id="lpg-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A5B4FC" /><stop offset="1" stopColor="#4338CA" /></linearGradient>
      </defs>
      <polygon points="26,8 74,8 96,30 4,30" fill="url(#lpg-a)" />
      <polygon points="4,30 50,30 50,86" fill="url(#lpg-b)" />
      <polygon points="50,30 96,30 50,86" fill="url(#lpg-c)" />
      <polyline points="26,8 36,30 50,8 64,30 74,8" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.6" strokeLinejoin="round" />
      <polyline points="36,30 50,86 64,30" fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}

const BARS = [0.42, 0.6, 0.5, 0.74, 0.66, 0.92];

function LoginIllustration({ className = "" }) {
  const ref = useRef(null);

  // Parallax: layers drift a few pixels with the mouse. Desktop mice only, not with "reduce motion".
  useEffect(() => {
    const el = ref.current;
    if (!el || !window.matchMedia) return undefined;
    if (!window.matchMedia("(pointer: fine)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    let frame = 0, x = 0, y = 0;
    const onMove = (e) => {
      x = (e.clientX / window.innerWidth - 0.5) * 2;
      y = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        el.style.setProperty("--px", x.toFixed(3));
        el.style.setProperty("--py", y.toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); if (frame) cancelAnimationFrame(frame); };
  }, []);

  return (
    <div className={`lp-art ${className}`} ref={ref} aria-hidden="true">
      <div className="lp-art-box">
        <div className="lp-art-glow" />
        <div className="lp-px" style={{ "--depth": 8 }}>
          <div className="lp-ground" />
          <div className="lp-building lp-anim-float-slow"><Building /></div>
        </div>

        <div className="lp-px lp-pos-line" style={{ "--depth": 18 }}>
          <div className="lp-glass-card lp-anim-float-a">
            <div className="lp-gc-head"><span className="lp-gc-dot" /><span className="lp-gc-bar w60" /></div>
            <svg className="lp-line-chart" viewBox="0 0 200 80" preserveAspectRatio="none" focusable="false">
              <defs>
                <linearGradient id="lpl-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#8B5CF6" stopOpacity="0.35" />
                  <stop offset="1" stopColor="#8B5CF6" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="lpl-stroke" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#7C3AED" /><stop offset="1" stopColor="#3B82F6" />
                </linearGradient>
              </defs>
              <path className="lp-line-area" d="M0 66 C20 60 34 58 50 50 S82 52 100 40 S140 30 156 22 S186 12 200 8 L200 80 L0 80 Z" fill="url(#lpl-area)" />
              <path className="lp-line-path" pathLength="1" d="M0 66 C20 60 34 58 50 50 S82 52 100 40 S140 30 156 22 S186 12 200 8"
                fill="none" stroke="url(#lpl-stroke)" strokeWidth="3.2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="lp-line-pulse" />
          </div>
        </div>

        <div className="lp-px lp-pos-bars" style={{ "--depth": 22 }}>
          <div className="lp-glass-card lp-anim-float-b">
            <div className="lp-gc-head"><span className="lp-gc-title">Production</span><span className="lp-gc-bar w30" /></div>
            <div className="lp-bars">
              {BARS.map((h, i) => (
                <span key={i} className="lp-bar-col" style={{ "--h": h, "--i": i }}><span className="lp-bar" /></span>
              ))}
            </div>
          </div>
        </div>

        <div className="lp-px lp-pos-gem" style={{ "--depth": 28 }}>
          <div className="lp-gem lp-anim-float-c">
            <div className="lp-gem-spin"><Diamond /></div>
          </div>
        </div>

        <div className="lp-px lp-pos-chip" style={{ "--depth": 14 }}>
          <div className="lp-chip lp-anim-float-a" style={{ animationDelay: "-3s" }}>
            <span className="lp-chip-dot" /><IconCheckCircle width={15} height={15} /> Reports updated
          </div>
        </div>

        <span className="lp-spark s1" /><span className="lp-spark s2" /><span className="lp-spark s3" />
      </div>
    </div>
  );
}

export default memo(LoginIllustration);
