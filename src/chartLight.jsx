// The running light inside the SVG charts (Recharts bars, rings, areas). The shapes themselves stand still
// at their real values. Speeds, size and CSS: motion.js. HTML bars need only the class "mv-run".
import React, { useId } from "react";
import { Rectangle, Curve } from "recharts";
import { FRONT, LIGHT, lightLength } from "./motion.js";

// The light as an SVG gradient, tail to front (default: left to right).
const Glow = ({ color = "#fff", strength = LIGHT, ...way }) => (
  <linearGradient {...way}>
    <stop offset="0" stopColor={color} stopOpacity="0" />
    <stop offset={FRONT} stopColor={color} stopOpacity={strength} />
    <stop offset="1" stopColor={color} stopOpacity="0" />
  </linearGradient>
);

function RunningBar({ bar, up = false }) {
  const id = useId();
  const { x, y, width, height, radius, fill, style } = bar;
  const w = Math.abs(width), h = Math.abs(height); // Recharts gives a negative size to a value below zero
  const long = lightLength(up ? h : w);
  return (
    <>
      <Rectangle x={x} y={y} width={width} height={height} radius={radius} fill={fill} style={style} />
      {w > 0 && h > 0 && (
        <svg className="mv-light" x={Math.min(x, x + width)} y={Math.min(y, y + height)} width={w} height={h} pointerEvents="none">
          <Glow id={id} {...(up && { x1: 0, y1: 1, x2: 0, y2: 0 })} />
          {up
            ? <rect className="mv-go" y={h} width={w} height={long} fill={`url(#${id})`} style={{ "--dy": `${-(h + long)}px` }} />
            : <rect className="mv-go" x={-long} width={long} height={h} fill={`url(#${id})`} style={{ "--dx": `${w + long}px` }} />}
        </svg>
      )}
    </>
  );
}

// shape={runRight} / shape={runUp} on a Recharts <Bar>: the bar exactly as Recharts draws it, plus the light.
export const runRight = (bar) => <RunningBar bar={bar} />;
export const runUp = (bar) => <RunningBar bar={bar} up />;

// For a value printed on such a bar: an outline in the bar's own colour, so the light passes behind the text.
export const onBar = (color) => ({ stroke: color, strokeWidth: 4, strokeLinejoin: "round", paintOrder: "stroke" });

// Light running round a ring with its centre at 0,0: radius r, width `thick`. It starts at 3 o'clock and goes
// over `sweep` degrees (negative: anticlockwise). An open arc has to be masked, so that the light comes in at
// its start and goes out at its end; a full ring (360) simply goes round.
export function RingLight({ r, thick, sweep }) {
  const id = useId();
  const full = Math.abs(sweep) >= 360, way = Math.sign(sweep), perPx = 180 / (Math.PI * r); // degrees per px
  const long = full ? 90 : lightLength(Math.abs(sweep) / perPx) * perPx;
  const tail = (-way * long * Math.PI) / 180, x = r * Math.cos(tail), y = r * Math.sin(tail);
  return (
    <g className="mv-light" pointerEvents="none">
      <Glow id={id} gradientUnits="userSpaceOnUse" x1={x} y1={y} x2={r} y2={0} />
      <path className="mv-turn" d={`M${x} ${y}A${r} ${r} 0 0 ${way > 0 ? 1 : 0} ${r} 0`} fill="none" stroke={`url(#${id})`} strokeWidth={thick}
        style={{ "--turn": `${full ? sweep : sweep + way * long}deg` }} />
    </g>
  );
}

// Light running to the right inside an area chart, under the line of its first <Area>:
// <Customized component={AreaLight} /> right after that area. An area is pale, so its light is the line's colour.
export function AreaLight({ formattedGraphicalItems, offset }) {
  const id = useId();
  const { props: area, item } = formattedGraphicalItems?.[0] || {};
  if (!area?.points?.length) return null;
  const long = lightLength(offset.width);
  return (
    <g className="mv-light" mask={`url(#${id}area)`} pointerEvents="none">
      {/* seen only inside the area, and fading towards the base line like the area itself */}
      <linearGradient id={`${id}fade`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      <mask id={`${id}area`}><Curve type={item.props.type} points={area.points} baseLine={area.baseLine} layout={area.layout} fill={`url(#${id}fade)`} /></mask>
      <Glow id={id} color={item.props.stroke} strength={0.45} />
      <rect className="mv-go" x={offset.left - long} y={offset.top} width={long} height={offset.height} fill={`url(#${id})`} style={{ "--dx": `${offset.width + long}px` }} />
    </g>
  );
}
