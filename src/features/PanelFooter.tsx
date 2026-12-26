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
function Train({ windows }: { windows: string }) {
  return ends(
    <g transform="scale(1.0166666667 1)" stroke="none">
      <path d="M0 -7H600V-3H0Z" />
      {positions(30).map((i) => (
        <rect key={i} x={i * 20 + 2} y={-4} width={13} height={4} />
      ))}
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
      {positions(3).map((i) => (
        <g key={i} transform={`translate(${i * 206} 0)`}>
          <path d="M171 -22H187V-18H171Z" />
          {[33, 48, 131, 146].map((x) => (
            <circle key={x} cx={x} cy={-14} r={7} />
          ))}
        </g>
      ))}
      {positions(2).map((i) => (
        <g key={i} transform={`translate(${183 + i * 206} 0)`}>
          <rect y={-46} width={199} height={31} rx={4} />
          <path d="M3 -47L12 -51H187L196 -47Z" />
          <path fill={windows} d="M6 -41H16V-20H6ZM183 -41H193V-20H183Z" />
          {positions(10).map((k) => (
            <rect
              key={k}
              x={22 + 16 * k}
              y={-39}
              width={12}
              height={11}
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
) {
  switch (id) {
    case "wave":
      return (
        <>
          <path
            fill={accent}
            d="M0 -54 C210 -145 383 -19 610 -19 S1010 -145 1220 -54V0H0Z"
          />
          <path
            fill={ink}
            d={`M0 ${-27 + gap} C225 ${-93 + gap} 390 -8 610 -8 S995 ${-93 + gap} 1220 ${-27 + gap}V0H0Z`}
          />
          <path
            fill="none"
            stroke="white"
            strokeWidth={gap}
            d={`M0 ${-27 + gap} C225 ${-93 + gap} 390 -8 610 -8 S995 ${-93 + gap} 1220 ${-27 + gap}`}
          />
        </>
      );
    case "india":
      return (
        <>
          <path d="M0 -45C230 -112 390 -27 610 -27S990 -112 1220 -45V0H0Z" />
          {[accent, "#ffffff", third].map((c, i) => (
            <path
              key={i}
              transform={`translate(0 ${(i - 1) * (14 + gap * 0.5)})`}
              d="M0 -55C230 -115 390 -38 610 -38S990 -115 1220 -55"
              fill="none"
              stroke={c}
              strokeWidth={i === 1 ? 14 + gap : 15}
            />
          ))}
        </>
      );
    case "speed":
      return ends(
        <>
          {positions(4).map((i) => (
            <path
              key={i}
              fill={i ? accent : ink}
              opacity={1 - i * 0.07}
              d={`M0 ${-92 + i * (19 + gap * 0.6)}L${545 - i * 42} ${-16 + i * 5} L0 ${-76 + i * (19 + gap * 0.6)}Z`}
            />
          ))}
        </>,
      );
    case "track":
      return (
        <>
          {positions(48).map((i) => {
            const x = ((i + 0.5) * 1220) / 48,
              t = x / 610 - 1;
            return (
              <rect
                key={i}
                x={-7}
                y={-30}
                width={14}
                height={60}
                rx={1.5}
                transform={`translate(${x} ${-33 - 32 * t * t}) rotate(${-t * 19})`}
              />
            );
          })}
          {[-1, 1].map((i) => (
            <g key={i} transform={`translate(0 ${i * (13 + gap)})`}>
              <path
                d="M0 -65Q610 -1 1220 -65"
                fill="none"
                stroke={ink}
                strokeWidth={10}
              />
              <path
                d="M0 -67Q610 -3 1220 -67"
                fill="none"
                stroke={accent}
                strokeWidth={4}
              />
            </g>
          ))}
        </>
      );
    case "royal":
      return (
        <>
          <path d="M0 -87 Q610 24 1220 -87V0H0Z" />
          <path
            d="M0 -87Q610 24 1220 -87"
            transform={`translate(0 ${-gap - 3})`}
            stroke={accent}
            fill="none"
            strokeWidth={5}
          />
          {ends(
            <g fill={accent}>
              <path d="M12 -8 Q32 -73 70 -48 C94 -31 59 -16 57 -35 C72 -29 72 -45 57 -46 Q33 -48 12 -8ZM31 -9Q55 -38 89 -26T142 -15Q133 -7 94 -14T31 -9ZM15 -34Q-3 -69 24 -68T15 -34Z" />
              <path d="M187 -17L567 -20V-14Z" />
            </g>,
          )}
          <g transform="translate(610 -17)" fill={accent}>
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
        <g>
          <path d="M0 -100L515 0H0Z" fill={accent} />
          <path d="M0 -100L192 -43L0 0Z" fill="white" opacity=".26" />
          <path d={`M0 -62L${381 - gap * 7} 0H0Z`} />
          <path d="M0 0L192 -43L515 0Z" fill={accent} opacity=".64" />
        </g>,
      );
    case "train":
      return <Train windows={accent} />;
    case "sweep":
      return (
        <>
          <path d="M0 -33 C138 -1 350 -6 610 -6 S1082 -1 1220 -33 V0 H0Z" />
          {ends(
            <>
              <path
                fill={third}
                d="M0 -61 C128 -14 337 -18 596 -9 C340 -7 137 -6 0 -37Z"
              />
              <path
                fill="white"
                d="M0 -83 C112 -32 337 -20 596 -9 C337 -18 128 -14 0 -61Z"
              />
              <path
                fill={accent}
                d={`M0 ${-94 - gap} C99 ${-23 - gap} 325 -23 596 -9 C337 -20 112 ${-18 - gap} 0 ${-68 - gap}Z`}
              />
            </>,
          )}
        </>
      );
    case "diamond": {
      const tip = 9 + gap;
      return (
        <>
          <path d="M0 -112L610 -4L1220 -112V0H0Z" />
          <path
            fill={accent}
            opacity=".8"
            d="M0 -112L610 -4L1220 -112V-102L610 0L0 -102Z"
          />
          <g transform={`translate(610 ${-tip})`}>
            <path d="M-305 -49L0 -98L305 -49L0 0Z" />
            <path fill={accent} opacity=".8" d="M-305 -49L0 -98L305 -49L0 0Z" />
          </g>
        </>
      );
    }
    case "minimal":
      return (
        <>
          <rect y={-39} width={1220} height={39} />
          <rect fill={accent} y={-48 - gap} width={1220} height={7} />
        </>
      );
  }
}
export function PanelFooter({
  style: b,
  ink,
  base,
}: {
  style: Style;
  ink: string;
  base: number;
}) {
  const [id, , accent, third] = preset(b.decoration);
  if (id === "classic") {
    const depth = b.depth ?? base,
      thickness = b.thickness ?? 5,
      edge = depth - 5 + thickness;
    return (
      <path
        fill={ink}
        d={`M0 0V${-edge} Q610 ${edge - 2 * thickness} 1220 ${-edge} V0Z`}
      />
    );
  }
  const colors = b.footerColors?.[id];
  const h = base === 40 ? 34 : 72;
  return (
    <g
      data-design={id}
      fill={ink}
      color={ink}
      transform={`scale(1 ${(h * (b.footerScale ?? 100)) / 10000})`}
    >
      {pattern(
        id,
        ink,
        colors?.[0] ?? accent,
        colors?.[1] ?? third ?? ink,
        b.footerGap ?? 5,
      )}
    </g>
  );
}
