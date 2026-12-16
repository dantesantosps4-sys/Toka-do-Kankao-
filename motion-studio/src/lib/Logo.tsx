import React from "react";
import { AbsoluteFill, Img, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, spr } from "./theme";
import { prog } from "./Layers";
import { Shockwave } from "./Shapes";

// Revelação de logo: anéis + estouro + escala com mola + brilho que varre
export const LogoReveal: React.FC<{ src?: string; size?: number; accent: string; at?: number; rings?: string }> = ({ src = "img/logo.png", size = 380, accent, at = 0, rings }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const p = spring({ frame: f - at - 8, fps, config: spr.bouncy });
  const glint = prog(f, at + 26, at + 50, ease.inOut);
  return (
    <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
      <Shockwave at={at + 6} color={rings ?? accent} max={1300} />
      <div style={{ position: "relative", width: size, height: size, transform: `scale(${0.2 + p * 0.8}) rotate(${(1 - p) * -25}deg)`, opacity: Math.min(1, p * 2.5), filter: `drop-shadow(0 0 ${30 * p}px ${accent}88)` }}>
        <Img src={staticFile(src)} style={{ width: "100%", height: "100%", borderRadius: size * 0.5 }} />
        <div style={{ position: "absolute", inset: 0, borderRadius: size * 0.5, overflow: "hidden", mixBlendMode: "overlay" }}>
          <div style={{ position: "absolute", top: "-20%", bottom: "-20%", width: "26%", left: `${-30 + glint * 150}%`, background: "linear-gradient(90deg, transparent, rgba(255,255,255,.95), transparent)", transform: "skewX(-20deg)" }} />
        </div>
      </div>
    </AbsoluteFill>
  );
};
