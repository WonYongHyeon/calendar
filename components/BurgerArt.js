"use client";

export const INGREDIENTS = [
  { kind: "bottom", name: "아래 빵", width: 176, height: 29, mass: 1, supportRatio: 0.64 },
  { kind: "sauce", name: "소스", width: 158, height: 12, mass: 0.25, supportRatio: 0.90 },
  { kind: "patty", name: "고기", width: 174, height: 26, mass: 1.4, supportRatio: 0.68 },
  { kind: "tomato", name: "토마토", width: 162, height: 18, mass: 0.65, supportRatio: 0.70 },
  { kind: "lettuce", name: "양상추", width: 186, height: 21, mass: 0.4, supportRatio: 0.86 },
  { kind: "top", name: "위 빵", width: 180, height: 46, mass: 1.2, supportRatio: 0.80 },
];

export const supportHalfWidth = (ingredient) => ingredient.width * ingredient.supportRatio / 2;

export function BurgerDefs({ id }) {
  return <defs>
    <linearGradient id={id + "bread"} x2="0" y2="1">
      <stop stopColor="#ffcf70" /><stop offset=".55" stopColor="#e99a38" /><stop offset="1" stopColor="#bc5b22" />
    </linearGradient>
    <linearGradient id={id + "meat"} x2="0" y2="1">
      <stop stopColor="#a95c36" /><stop offset=".5" stopColor="#76351f" /><stop offset="1" stopColor="#492417" />
    </linearGradient>
    <linearGradient id={id + "tomato"} x2="0" y2="1">
      <stop stopColor="#ff7760" /><stop offset="1" stopColor="#c73128" />
    </linearGradient>
    <linearGradient id={id + "leaf"} x2="0" y2="1">
      <stop stopColor="#a6dd59" /><stop offset="1" stopColor="#418c35" />
    </linearGradient>
  </defs>;
}

export function Ingredient({ kind, id, x, bottom }) {
  let art;
  if (kind === "bottom") art = <>
    <path d="M-88 -19 Q-80 -28 -55 -28 H55 Q80 -28 88 -19 L85 -9 Q80 0 60 0 H-60 Q-80 0 -85 -9Z" fill={"url(#" + id + "bread)"} stroke="#a34d22" strokeWidth="2" />
    <path d="M-81 -20 Q0 -28 81 -20" fill="none" stroke="#ffe1a0" strokeWidth="5" strokeLinecap="round" />
    <path d="M-60 -7 Q0 -2 60 -7" fill="none" stroke="#d7792b" strokeWidth="2" />
  </>;
  if (kind === "sauce") art = <>
    <path d="M-79 -6 Q-76 -13 -55 -12 Q-32 -15 -10 -11 Q16 -15 41 -11 Q73 -15 79 -8 Q82 -3 69 -2 L44 -3 Q38 10 31 0 L4 -2 Q-5 8 -12 0 L-43 -3 Q-56 3 -65 -2 Q-78 0 -79 -6Z" fill="#ffbd39" stroke="#d98023" strokeWidth="1.5" />
    <path d="M-55 -9 Q-17 -12 10 -9" stroke="#ffe494" strokeWidth="2.5" fill="none" strokeLinecap="round" />
  </>;
  if (kind === "patty") art = <>
    <path d="M-87 -17 Q-80 -26 -58 -24 Q-31 -29 0 -24 Q30 -29 58 -24 Q82 -25 87 -16 L85 -7 Q78 0 60 -2 Q35 2 8 -1 Q-18 2 -40 -1 Q-71 2 -83 -6Z" fill={"url(#" + id + "meat)"} stroke="#542b19" strokeWidth="2" />
    {[-65,-43,-19,8,33,58].map((v, i) => <path key={v} d={"M" + v + " -15 l9 7"} stroke="#4d271a" strokeWidth="3" opacity=".7" strokeLinecap="round" />)}
    <path d="M-64 -21 Q-30 -25 4 -22" fill="none" stroke="#d38a53" strokeWidth="2" />
  </>;
  if (kind === "tomato") art = <>
    <path d="M-81 -13 Q-73 -20 -48 -18 Q0 -23 48 -18 Q76 -20 81 -13 L79 -5 Q69 2 0 -1 Q-69 2 -79 -5Z" fill={"url(#" + id + "tomato)"} stroke="#a92e25" strokeWidth="1.8" />
    <path d="M-73 -13 Q0 -21 73 -13" fill="none" stroke="#ff9e79" strokeWidth="3" />
    {[-55,-25,8,39].map(v => <ellipse key={v} cx={v} cy="-8" rx="5" ry="2" fill="#ffad75" />)}
  </>;
  if (kind === "lettuce") art = <>
    <path d="M-93 -9 Q-99 -19 -83 -20 Q-77 -27 -64 -20 Q-48 -28 -34 -21 Q-19 -28 -3 -21 Q15 -29 31 -21 Q49 -28 62 -20 Q81 -28 90 -17 Q101 -12 91 -5 Q83 2 72 -4 Q58 4 47 -3 Q32 3 19 -3 Q4 5 -10 -3 Q-26 4 -39 -3 Q-55 3 -68 -4 Q-86 2 -93 -9Z" fill={"url(#" + id + "leaf)"} stroke="#397b2d" strokeWidth="1.8" />
    <path d="M-77 -14 Q-50 -20 -30 -13 T14 -13 T58 -13 T82 -14" fill="none" stroke="#c5ef80" strokeWidth="2.5" />
  </>;
  if (kind === "top") art = <>
    <path d="M-90 -10 Q-84 -45 -42 -49 Q0 -57 42 -49 Q83 -44 90 -10 L87 -4 Q65 2 0 0 Q-65 2 -87 -4Z" fill={"url(#" + id + "bread)"} stroke="#a34d22" strokeWidth="2" />
    <path d="M-65 -31 Q-31 -49 18 -45" stroke="#ffe3a1" strokeWidth="4" strokeLinecap="round" fill="none" opacity=".8" />
    <path d="M-83 -6 Q0 -1 83 -6" stroke="#c86a26" strokeWidth="3" fill="none" />
    {[[-58,-33,-25],[-39,-39,20],[-19,-32,-35],[0,-42,15],[19,-34,-20],[39,-39,35],[58,-28,-30],[-42,-22,-15],[-8,-24,25],[34,-23,-20]].map(([a,b,r]) =>
      <ellipse key={a} cx={a} cy={b} rx="4" ry="1.8" fill="#fff0bb" stroke="#c78339" strokeWidth=".7" transform={"rotate(" + r + " " + a + " " + b + ")"} />)}
  </>;
  return <g transform={"translate(" + x + " " + bottom + ")"}>{art}</g>;
}
