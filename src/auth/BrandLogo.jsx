// The m.suresh logo with the name in capitals ("M. SURESH"), drawn as SVG so it stays sharp at any
// size. The triangle, the swoosh, their colours and the tagline are traced from the original logo
// (src/assets/logo.png, 760 × 237). The name is in capitals; capitals are taller than the original
// lower-case letters, so the name sits a little lower and narrower (centred under the triangle), and
// the swoosh and tagline follow its width.
// animated: plays the entrance (triangle drops in, swoosh sweeps, name and tagline fade in); the
// keyframes live in the sign-in page's styles (loginCss.js).
import React from "react";

export const BRAND_NAME = "M. SURESH";
export const BRAND_TAGLINE = "diamantaire extraordinaire. since 1968.";

export default function BrandLogo({ className, style, animated = false, title = `${BRAND_NAME} — ${BRAND_TAGLINE}` }) {
  const a = (name) => (animated ? name : undefined);
  return (
    <svg className={className} style={style} viewBox="0 0 760 237" role="img" aria-label={title}>
      {/* swoosh (behind the name) */}
      <g className={a("lpl-swoosh")}>
        <path d="M40 224 C230 108 600 120 752 240 C600 140 230 128 40 224 Z" fill="#B9D2EC"
          transform="translate(380 0) scale(0.9 1) translate(-396 0)" />
      </g>
      {/* name, letter-spaced to a fixed width so it looks the same whichever font loads */}
      <text className={a("lpl-name")} x="80" y="178" textLength="600" lengthAdjust="spacing"
        fontFamily="Inter, 'Segoe UI', system-ui, sans-serif" fontWeight="800" fontSize="80" fill="#0B1640">
        {BRAND_NAME}
      </text>
      {/* tagline, ending under the end of the name */}
      <text className={a("lpl-tag")} x="190" y="215.5" textLength="490" lengthAdjust="spacingAndGlyphs"
        fontFamily="'Arial Narrow', 'Roboto Condensed', Inter, system-ui, sans-serif" fontWeight="500" fontSize="31" fill="#0A73B5">
        {BRAND_TAGLINE}
      </text>
      {/* triangle symbol */}
      <path className={a("lpl-tri")} d="M336 0 L425 25 L373 109 Z" fill="#0066A5" />
    </svg>
  );
}
