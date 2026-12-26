// The light that runs inside every candle, column, bar, ring and area of the dashboard (presentation only).
// The shapes themselves stand still at their real values: nothing grows, shrinks or counts up. In each
// shape there is one soft light at a time. It goes from the start to the end (upwards in columns, to the
// right in bars, round in rings), then the next one starts. All lights on the page go in step.

// ---- every speed in one place --------------------------------------------------------------------
// Times in seconds, smaller = faster. Change a number here and every page follows.
export const MOTION = {
  run: 5,        // the light goes once from the start of a shape to its end
  liveDot: 2.6,  // one fade of the green live dots
};

// The light: its strength (0 = invisible, 1 = plain white) and its length, a share of the bar within limits (px).
export const LIGHT = 0.55;
const SHARE = 0.4, SHORTEST = 18, LONGEST = 170;
export const lightLength = (bar) => Math.min(LONGEST, Math.max(SHORTEST, SHARE * bar));
export const FRONT = 0.7; // brightest point, seen from the tail: a long tail behind, a short soft edge in front

const LENGTH = `clamp(${SHORTEST}px,${SHARE * 100}%,${LONGEST}px)`; // lightLength() in CSS
const glow = (way) => `linear-gradient(${way},transparent,var(--light) ${FRONT * 100}%,transparent)`;
const run = (name) => `animation:${name} ${MOTION.run}s cubic-bezier(.4,.2,.6,.8) infinite`;

// All of these animate only transform / opacity, so the graphics card does the work and the page stays quick.
export const MOTION_CSS = `
@keyframes mvRight{from{transform:translateX(-100%)}to{transform:translateX(${LENGTH})}}
@keyframes mvUp{from{transform:translateY(100%)}to{transform:translateY(calc(-1*${LENGTH}))}}
@keyframes mvGo{to{transform:translate(var(--dx,0px),var(--dy,0px))}}
@keyframes mvTurn{to{transform:rotate(var(--turn))}}
@keyframes mvLive{0%,100%{opacity:1}50%{opacity:.2}}

/* HTML bar: class "mv-run" on the coloured bar itself, "mv-run up" on a column. --light: colour of the light.
   ::after is a sheet as long as the bar with the light at its front end; it slides once through the bar. */
.mv-run{--light:rgba(255,255,255,${LIGHT});position:relative;overflow:hidden}
.mv-run::after{content:"";position:absolute;inset:0;min-width:${SHORTEST}px;pointer-events:none;
  background:${glow("90deg")} 100% 0/${LENGTH} 100% no-repeat;${run("mvRight")}}
.mv-run.up::after{inset:auto 0 0;height:100%;min-width:0;min-height:${SHORTEST}px;background:${glow("0deg")} 0 0/100% ${LENGTH} no-repeat;animation-name:mvUp}

/* SVG charts: the light drawn by RunningBar, AreaLight (--dx / --dy) and RingLight (--turn) in chartLight.jsx */
.mv-go{${run("mvGo")}}
.mv-turn{${run("mvTurn")}}
.mv-live{animation:mvLive ${MOTION.liveDot}s ease-in-out infinite}

/* less motion wished for, or on paper: plain bars */
@media print, (prefers-reduced-motion: reduce){
  .mv-run::after,.mv-light{display:none}
  .mv-go,.mv-turn,.mv-live{animation:none}
}
`;

// Keep all lights in step: whatever appears later (another page, a filter, new Excel data) joins the round
// that is already running instead of starting one of its own.
if (typeof document !== "undefined") {
  let waiting = false;
  document.addEventListener("animationstart", (e) => {
    if (waiting || !e.animationName.startsWith("mv")) return;
    waiting = true;
    requestAnimationFrame(() => {
      waiting = false;
      document.getAnimations?.().forEach((a) => { if (a.animationName?.startsWith("mv") && a.startTime !== 0) a.startTime = 0; });
    });
  });
}
