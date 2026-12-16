import React from "react";
import { AbsoluteFill } from "remotion";
// Camada com fator de profundidade: câmera desloca cada camada em proporção diferente
export const Layer: React.FC<{ depth: number; cam: number; children: React.ReactNode; y?: number; scale?: number }> = ({ depth, cam, children, y = 0, scale = 1 }) => (
  <AbsoluteFill style={{ transform: `translate3d(${-cam * depth}px, ${y}px, 0) scale(${scale})` }}>{children}</AbsoluteFill>
);
