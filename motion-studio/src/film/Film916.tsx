import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import { FONT } from "../lib/theme";
import { C, W, H, prog, eo } from "./common";
import { Film, FilmProps } from "./Film";
import T from "./timings.json";

// Versão vertical 720×1280 (render ×1.5 → 1080×1920): o filme 16:9 inteiro numa faixa central,
// marca da loja no topo e legenda da narração embaixo (para quem assiste sem som).
const VW = 720, VH = 1280, SC = VW / W, BH = H * SC, BY = 330;
export const Film916: React.FC<FilmProps> = (props) => {
  const f = useCurrentFrame();
  const line = T.lines.find((l) => f >= l.t0 - 4 && f <= l.t1 + 14);
  const a = line ? Math.min(prog(f, line.t0 - 4, line.t0 + 6, eo), 1 - prog(f, line.t1 + 4, line.t1 + 14)) : 0;
  const words = line ? line.texto.split(" ") : [];
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${C.bp2} 0%, ${C.navy} 55%, #07072d 100%)` }}>
      <div style={{ position: "absolute", top: 70, left: 0, width: VW, textAlign: "center" }}>
        <Img src={staticFile("img/logo.png")} style={{ height: 150, objectFit: "contain" }} />
        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: 26, color: "#fff", opacity: 0.85, marginTop: 14 }}>Monsenhor Tabosa · CE</div>
      </div>
      <div style={{ position: "absolute", top: BY, left: 0, width: VW, height: BH, overflow: "hidden", boxShadow: "0 24px 60px rgba(0,0,0,.45)" }}>
        <div style={{ width: W, height: H, transform: `scale(${SC})`, transformOrigin: "0 0" }}>
          <Film {...props} />
        </div>
      </div>
      <div style={{ position: "absolute", top: BY + BH + 70, left: 48, width: VW - 96, minHeight: 330, opacity: a, transform: `translateY(${(1 - a) * 14}px)` }}>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 54, lineHeight: 1.15, color: "#fff", textAlign: "center", textWrap: "balance" as any }}>
          {words.map((w, i) => <span key={i}>{w}{" "}</span>)}
        </div>
      </div>
      <div style={{ position: "absolute", bottom: 56, left: 0, width: VW, textAlign: "center", fontFamily: FONT, fontWeight: 600, fontSize: 24, color: C.yellow, letterSpacing: 0.5 }}>toka-do-kankao.vercel.app</div>
    </AbsoluteFill>
  );
};
