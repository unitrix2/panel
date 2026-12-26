import { values } from "./footerOptions";
import React from "react";
import type { Style } from "../model";

export const designs = [
  ["classic", "Classic Curve", ""],
  ["wave", "Double Wave", "#05b9ee"],
  ["india", "Tricolour Wave", "#ff8517", "#08893f"],
  ["speed", "Speed Lines", "#1665ed"],
  ["track", "Railway Track", "#8499b4"],
  ["royal", "Royal Gold", "#efb91d"],
  ["angles", "Geometric Corners", "#2462ee"],
  ["train", "Train Silhouette", "#ffffff"],
  ["sweep", "Aerodynamic Sweep", "#ff8517", "#08893f"],
  ["diamond", "Diamond V", "#ffffff"],
  ["minimal", "Minimal Border", "#e9b324"],
] as const;
export const preset = (id?: string) =>
  designs.find((d) => d[0] === id) ?? designs[0];
const positions = (count: number) => Array.from({ length: count }, (_, i) => i);
function ends(shape: React.ReactNode) {
  return (
    <>
      {shape}
      <g transform="translate(1220 0) scale(-1 1)">{shape}</g>
    </>
  );
}
type Params = Record<string, number>;
function Train({ windows, v }: { windows: string; v: Params }) {
  const engine = v.engine / 100,
    start = 171 * engine + v.space + 5,
    pitch = Math.min(
      (199 * v.length) / 100 + v.space,
      (600 - start + v.space) / v.cars,
    );
  const ratio = (pitch - v.space) / 199;

  return ends(
    <g transform="scale(1.0166666667 1)" stroke="none">
      <path d="M0 -7H600V-3H0Z" />
      {positions(30).map((i) => (
        <rect key={i} x={i * 20 + 2} y={-v.rail} width={13} height={v.rail} />
      ))}
      <g transform={`translate(0 -7) scale(${engine}) translate(0 7)`}>
        <path d="M9 -21L17 -41Q20 -47 29 -47H158L177 -37V-15H9Z M16 -50H160L153 -54H28Z" />
        <path
          d="M41 -54L68 -65L36 -73H80M111 -54L138 -65L106 -73H150"
          stroke="currentColor"
          strokeWidth={3}
          fill="none"
        />
        <path
          fill={windows}
          d="M25 -42H43V-32H21ZM146 -42H156L168 -32H146ZM13 -27H177V-24H13Z"
        />
        {positions(9).map((i) => (
          <rect
            key={i}
            x={54 + i * 9}
            y={-41}
            width={3}
            height={10}
            fill={windows}
            opacity=".65"
          />
        ))}
      </g>
      {positions(v.cars + 1).map((i) => (
        <g
          key={i}
          transform={`translate(${i ? start + 23 * ratio + (i - 1) * pitch : 0} 0) scale(${i ? ratio : engine} 1)`}
        >
          <path d="M171 -22H187V-18H171Z" />
          {[33, 48, 131, 146].map((x) => (
            <circle key={x} cx={x} cy={-14} r={7} />
          ))}
        </g>
      ))}
      {positions(v.cars).map((i) => (
        <g
          key={i}
          transform={`translate(${start + i * pitch} 0) scale(${ratio} ${v.free ? 1 : ratio})`}
        >
          <rect y={-46} width={199} height={31} rx={4} />
          <path d="M3 -47L12 -51H187L196 -47Z" />
          <path fill={windows} d="M6 -41H16V-20H6ZM183 -41H193V-20H183Z" />
          {positions(10).map((k) => (
            <rect
              key={k}
              x={22 + 16 * k + (100 - v.window) * 0.06}
              y={-39 + (100 - v.window) * 0.055}
              width={(12 * v.window) / 100}
              height={(11 * v.window) / 100}
              rx={1.5}
              fill={windows}
            />
          ))}
        </g>
      ))}
    </g>,
  );
}
function pattern(
  id: string,
  ink: string,
  accent: string,
  third: string,
  gap: number,
  v: Params,
) {
  const bend = (v.straight ? 0 : (v.bend ?? 100)) / 100;
  const stripe = (i: number) =>
    (v.band / 100) * (v.unequal ? v[["orange", "white", "green"][i]] / 100 : 1);
  const main = (8 * v.main) / 100,
    wave = main + (11 * v.second) / 100;
  const line = `M0 ${-main - (19 - gap) * bend} C225 ${-main - (85 - gap) * bend} 390 ${-main} 610 ${-main} S995 ${-main - (85 - gap) * bend} 1220 ${-main - (19 - gap) * bend}`;
  switch (id) {
    case "wave":
      return (
        <>
          <path
            fill={accent}
            d={`M0 ${-wave - 35 * bend} C210 ${-wave - 126 * bend} 383 ${-wave} 610 ${-wave} S1010 ${-wave - 126 * bend} 1220 ${-wave - 35 * bend}V0H0Z`}
          />
          <path fill={ink} d={line + "V0H0Z"} />
          <path
            fill="none"
            stroke="white"
            strokeWidth={(gap * v.line) / 100}
            d={line}
          />
        </>
      );
    case "india":
      return (
        <>
          <path
            d={`M0 ${-27 - 18 * bend}C230 ${-27 - 85 * bend} 390 -27 610 -27S990 ${-27 - 85 * bend} 1220 ${-27 - 18 * bend}V0H0Z`}
          />
          {[accent, "#ffffff", third].map((c, i) => (
            <path
              key={i}
              transform={`translate(0 ${(i - 1) * (v.equal ? 15 * stripe(0) : ((14 + gap) * stripe(1)) / 2 + 7 * stripe(i))})`}
              d={`M0 ${-38 - 17 * bend}C230 ${-38 - 77 * bend} 390 -38 610 -38S990 ${-38 - 77 * bend} 1220 ${-38 - 17 * bend}`}
              fill="none"
              stroke={c}
              strokeWidth={
                v.equal ? 15 * stripe(0) : (i === 1 ? 14 + gap : 15) * stripe(i)
              }
            />
          ))}
        </>
      );
    case "speed":
      return ends(
        <>
          {positions(v.count).map((i) => (
            <path
              key={i}
              fill={i ? accent : ink}
              opacity={1 - i * 0.07}
              d={`M0 ${-16 - (76 * v.slope) / 100 + (i * (19 + gap * 0.6) * 3) / (v.count - 1)}L${((545 - (i * 126) / (v.count - 1)) * v.span) / 100} ${-16 + (i * 15) / (v.count - 1)} v${v.tip} L0 ${-16 - (76 * v.slope) / 100 + (i * (19 + gap * 0.6) * 3) / (v.count - 1) + v.weight}Z`}
            />
          ))}
        </>,
      );
    case "track":
      return (
        <>
          {positions(v.ties).map((i) => {
            const x = ((i + 0.5) * 1220) / v.ties,
              t = x / 610 - 1;
            return (
              <rect
                key={i}
                x={-v.tieW / 2}
                y={-v.tieH / 2}
                width={v.tieW}
                height={v.tieH}
                rx={1.5}
                transform={`translate(${x} ${-33 - 32 * t * t * bend}) rotate(${-t * 19 * bend})`}
              />
            );
          })}
          {[-1, 1].map((i) => (
            <g key={i} transform={`translate(0 ${i * (13 + gap)})`}>
              <path
                d={`M0 ${-33 - 32 * bend}Q610 ${-33 + 32 * bend} 1220 ${-33 - 32 * bend}`}
                fill="none"
                stroke={ink}
                strokeWidth={v.rail}
              />
              <path
                d={`M0 ${-35 - 32 * bend}Q610 ${-35 + 32 * bend} 1220 ${-35 - 32 * bend}`}
                fill="none"
                stroke={accent}
                strokeWidth={v.rail * 0.4}
              />
            </g>
          ))}
        </>
      );
    case "royal":
      return (
        <>
          <path
            d={`M0 ${-31.5 - 55.5 * bend} Q610 ${-31.5 + 55.5 * bend} 1220 ${-31.5 - 55.5 * bend}V0H0Z`}
          />
          <path
            d={`M0 ${-31.5 - 55.5 * bend}Q610 ${-31.5 + 55.5 * bend} 1220 ${-31.5 - 55.5 * bend}`}
            transform={`translate(0 ${-gap - 3})`}
            stroke={accent}
            fill="none"
            strokeWidth={v.gold}
          />
          {ends(
            <g fill={accent}>
              <path
                transform={`scale(${v.hideCorner ? 0 : v.corner / 100})`}
                d="M12 -8 Q32 -73 70 -48 C94 -31 59 -16 57 -35 C72 -29 72 -45 57 -46 Q33 -48 12 -8ZM31 -9Q55 -38 89 -26T142 -15Q133 -7 94 -14T31 -9ZM15 -34Q-3 -69 24 -68T15 -34Z"
              />
              <path d="M187 -17L567 -20V-14Z" />
            </g>,
          )}
          <g
            transform={`translate(610 -17) scale(${v.hideFlower ? 0 : v.flower / 100})`}
            fill={accent}
          >
            {positions(8).map((i) => (
              <ellipse
                key={i}
                cy={-10}
                rx={3}
                ry={5.5}
                transform={`rotate(${45 * i})`}
              />
            ))}
            <circle r={3} />
          </g>
        </>
      );
    case "angles":
      return ends(
        <g transform={`scale(${v.span / 100} ${v.angle / 100})`}>
          <path d="M0 -100L515 0H0Z" fill={accent} />
          <path d="M0 -100L192 -43L0 0Z" fill="white" opacity={v.shine / 100} />
          <path
            d={`M0 ${(-62 * v.inner) / 100}L${((381 - gap * 7) * v.inner) / 100} 0H0Z`}
          />
          <path d="M0 0L192 -43L515 0Z" fill={accent} opacity=".64" />
        </g>,
      );
    case "train":
      return <Train windows={accent} v={v} />;
    case "sweep": {
      const end = Math.min(610, ((610 - v.centre / 2) * v.span) / 100);
      const bottom = -37,
        green = bottom - 24 * stripe(2),
        white = green - (v.equal ? 24 : 22) * stripe(1),
        orange = v.equal ? white : white + 15 - gap,
        top = orange - (v.equal ? 24 : 26) * stripe(0);
      const edges = [top, white, green, bottom];
      function edge(i: number, reverse = false) {
        const y = i === 1 && reverse ? orange : edges[i],
          tip = -9 + ((i - 1.5) * v.tip) / 3;
        const control =
          i === 1 && reverse && !v.equal
            ? -18 - gap
            : [-23 - gap, -32, -14, -6][i];
        const c1 = y + (control - y) * bend,
          c2 = -9 + ([-23, -20, -18, -7][i] + 9) * bend;
        const x1 = [99, 112, 128, 137][i],
          x2 = [325, 337, 337, 340][i];
        return reverse
          ? `${v.tip ? "L596 " + tip : ""} C${x2} ${c2} ${x1} ${c1} 0 ${y}`
          : `M0 ${y} C${x1} ${c1} ${x2} ${c2} 596 ${tip}`;
      }
      return (
        <>
          <path d="M0 -33 C138 -1 350 -6 610 -6 S1082 -1 1220 -33 V0 H0Z" />
          {ends(
            <g transform={`scale(${end / 596} 1)`}>
              {[2, 1, 0].map((i) => (
                <path
                  key={i}
                  fill={[accent, "white", third][i]}
                  d={edge(i) + edge(i + 1, true) + "Z"}
                />
              ))}
            </g>,
          )}
        </>
      );
    }
    case "diamond": {
      const tip = 9 + gap - v.offset,
        rise = (108 * v.v) / 100;
      return (
        <>
          <path d={`M0 ${-4 - rise}L610 -4L1220 ${-4 - rise}V0H0Z`} />
          <path
            fill={accent}
            opacity=".8"
            d={`M0 ${-4 - rise}L610 -4L1220 ${-4 - rise}v${v.stripe}L610 ${-4 + v.stripe * 0.4} L0 ${-4 - rise + v.stripe}Z`}
          />
          {!v.hideDiamond && (
            <g
              transform={`translate(610 ${-tip}) scale(${v.dw / 100} ${v.dh / 100})`}
            >
              <path d="M-305 -49L0 -98L305 -49L0 0Z" />
              <path
                fill={accent}
                opacity={1 - v.tone / 100}
                d="M-305 -49L0 -98L305 -49L0 0Z"
              />
            </g>
          )}
        </>
      );
    }
    case "minimal":
      return (
        <>
          <rect y={-v.bar} width={1220} height={v.bar} />
          {positions(v.count).map((i) => (
            <rect
              key={i}
              fill={accent}
              x={(100 - v.length) * 6.1}
              width={12.2 * v.length}
              y={-v.bar - (i + 1) * (v.line + gap + 2)}
              height={v.line}
            />
          ))}
        </>
      );
  }
}

export function PanelFooter({
  style: b,
  ink,
  base,
  preview = false,
}: {
  style: Style;
  ink: string;
  base: number;
  preview?: boolean;
}) {
  const [id, , accent, third] = preset(b.decoration);
  const v = values(b, id, base),
    colors = b.footerColors?.[id];
  ink = colors?.[2] ?? ink;
  const h = base === 40 ? 34 : 72;
  const scale = preview
    ? 1.22
    : id === "classic"
      ? v.scale / 100
      : (h * v.scale) / 10000;
  const depth = v.depth,
    t = v.thickness,
    edge = Math.max(0, depth - 5 + t + v.edge);
  const classic = () => {
    const x = (610 * (1 - v.round / 50)) / 3;
    return (
      <path
        d={
          v.round === 50
            ? `M0 0V${-edge}Q610 ${edge - 2 * t} 1220 ${-edge}V0Z`
            : `M0 0V${-edge}C${203 + x} ${(-edge - 2 * t) / 3} ${407 + x} ${-t} 610 ${-t} S${1017 - x} ${(-edge - 2 * t) / 3} 1220 ${-edge}V0Z`
        }
      />
    );
  };
  const body =
    id === "classic"
      ? classic()
      : pattern(
          id,
          ink,
          colors?.[0] ?? accent,
          colors?.[1] ?? third ?? ink,
          v.spacing ?? 5,
          v,
        );
  const art = v.base ? (
    <>
      <rect y={-v.base} width="1220" height={v.base} />
      <g transform={`translate(0 ${-v.base})`}>{body}</g>
    </>
  ) : (
    body
  );
  return (
    <g data-design={id} fill={ink} color={ink} transform={`scale(1 ${scale})`}>
      {v.right === 100
        ? art
        : [0, 610].map((x) => (
            <svg
              key={x}
              x={x}
              y={-600}
              width={610}
              height={600}
              overflow="hidden"
            >
              <g
                transform={`translate(${-x} 600) scale(1 ${x ? v.right / 100 : 1})`}
              >
                {art}
              </g>
            </svg>
          ))}
    </g>
  );
}
