// Fonte única de cores, curvas e molas. Nada de hex ou easing solto nos componentes.
import { Easing } from "remotion";

export type Pal = { bg: string; bg2: string; a: string; b: string; c: string; text: string; dim: string };

export const PALS = {
  kankao: { bg: "#0B0B45", bg2: "#14147a", a: "#2D2DFF", b: "#FAFA1B", c: "#ff7a3d", text: "#FFFFFF", dim: "#b9bcff" } as Pal,
  night: { bg: "#07070d", bg2: "#12121c", a: "#7C3AED", b: "#22D3EE", c: "#F472B6", text: "#F4F4F5", dim: "#9a9aae" } as Pal,
  sun: { bg: "#1b0f08", bg2: "#2c1810", a: "#FF6A1A", b: "#FFD23F", c: "#EE4266", text: "#FFF6E8", dim: "#d9b99b" } as Pal,
  mint: { bg: "#06201d", bg2: "#0b2f2a", a: "#2DD4BF", b: "#D9F99D", c: "#38BDF8", text: "#ECFEFF", dim: "#8fc9c1" } as Pal,
  paper: { bg: "#F4EFE6", bg2: "#E9E1D2", a: "#1F33C8", b: "#E0453A", c: "#111111", text: "#111111", dim: "#6b655a" } as Pal,
};

export const ease = {
  out: Easing.bezier(0.16, 1, 0.3, 1), // entradas (easeOutExpo)
  inOut: Easing.bezier(0.83, 0, 0.17, 1), // movimentos de câmera
  in: Easing.bezier(0.7, 0, 0.84, 0), // saídas
  back: Easing.bezier(0.34, 1.56, 0.64, 1),
};
export const spr = {
  snappy: { damping: 14, stiffness: 160, mass: 0.6 },
  smooth: { damping: 20, stiffness: 90, mass: 1 },
  bouncy: { damping: 10, stiffness: 170, mass: 0.7 },
  slam: { damping: 9, stiffness: 260, mass: 0.5 },
};
export const FONT = "KankaoDisplay, Montserrat, Inter, sans-serif";
