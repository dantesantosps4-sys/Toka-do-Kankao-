import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { C, S, K, prog, eo, eio, L, dims } from "./common";
import T from "./timings.json";
import { FONT } from "../lib/theme";
import { World } from "./World";
import { Scene1, Scene5, BrickWipe, PaintFlood } from "./Scenes1";
import { Scene6, Scene7, Scene8, TapeWipe } from "./Scenes2";

export type FilmProps = { audio?: boolean; narracao?: boolean; vertical?: boolean };

export const Film: React.FC<FilmProps> = ({ audio = false, narracao = false, vertical = false }) => {
  L.v = vertical; const { W, H } = dims();
  const f = useCurrentFrame();
  const tp = prog(f, S.s7.start - 18, S.s7.start + 18, eio);
  const tapeX = W - tp * (W + 140), tapeY = H - tp * (H + 140);
  const clipOld = vertical ? `inset(0 0 ${Math.max(0, H - tapeY)}px 0)` : `inset(0 ${Math.max(0, W - tapeX)}px 0 0)`;
  const clipNew = vertical ? `inset(${Math.max(0, tapeY + 110)}px 0 0 0)` : `inset(0 0 0 ${Math.max(0, tapeX + 110)}px)`;
  const line = vertical ? T.lines.find((l) => f >= l.t0 - 4 && f <= l.t1 + 14) : undefined;
  const capA = line ? Math.min(prog(f, line.t0 - 4, line.t0 + 6, eo), 1 - prog(f, line.t1 + 4, line.t1 + 14)) : 0;
  const inTape = f > S.s6.start + 222 && f < S.s7.start + 18;
  // "punch": antecipação (puxa para dentro) antes do corte + impacto com tremor que decai depois
  const hits = [S.s2.start, S.s5.start, S.s6.start + 6, S.s7.start, S.s8.start, K("toca") + 6];
  let zoom = 1, dx = 0, dy = 0, flash = 0;
  for (const h of hits) {
    const pre = prog(f, h - 10, h, eio), post = f >= h ? Math.exp(-(f - h) / 5) : 0;
    zoom += 0.035 * pre * (f < h ? 1 : 0) + 0.045 * post;
    dx += Math.sin((f - h) * 2.3) * 7 * post; dy += Math.cos((f - h) * 2.9) * 5 * post;
    flash = Math.max(flash, f >= h ? 0.5 * Math.exp(-(f - h) / 2.5) : 0);
  }
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      <AbsoluteFill style={{ transform: `translate(${dx}px, ${dy}px) scale(${zoom})`, transformOrigin: "50% 50%" }}>
      {f < S.s2.start && <Scene1 f={f} />}
      {f >= S.s2.start && f < S.s5.start && <World f={f} />}
      {f >= S.s5.start && f < S.s6.start + 6 && <Scene5 f={f} />}
      {f >= S.s6.start + 6 && f < S.s7.start + 18 && (
        <AbsoluteFill style={inTape ? { clipPath: clipOld } : undefined}>
          <Scene6 f={f} />
        </AbsoluteFill>
      )}
      {f >= S.s6.start + 222 && f < S.s8.start && (
        <AbsoluteFill style={inTape ? { clipPath: clipNew } : undefined}>
          <Scene7 f={f} />
        </AbsoluteFill>
      )}
      {f >= S.s8.start && <Scene8 f={f} />}
      <BrickWipe f={f} at={S.s5.start} />
      <PaintFlood f={f} at={(S.s6.start - 32)} />
      <TapeWipe f={f} at={S.s7.start} />
      </AbsoluteFill>
      {flash > 0.01 && <AbsoluteFill style={{ background: "#fff", opacity: flash, pointerEvents: "none" }} />}
      {vertical && line && (
        <AbsoluteFill style={{ pointerEvents: "none", opacity: capA }}>
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 330, background: "linear-gradient(180deg,rgba(7,7,45,0),rgba(7,7,45,.88))" }} />
          <div style={{ position: "absolute", left: 50, right: 50, bottom: 118, fontFamily: FONT, fontWeight: 800, fontSize: 40, lineHeight: 1.18, color: "#fff", textAlign: "center", textShadow: "0 2px 12px rgba(0,0,0,.5)", transform: `translateY(${(1 - capA) * 14}px)`, textWrap: "balance" as any }}>{line.texto}</div>
        </AbsoluteFill>
      )}
      {audio && <Audio src={staticFile("audio/film.wav")} volume={narracao ? 0.5 : 1} />}
      {narracao && <Audio src={staticFile("audio/narracao.mp3")} />}
    </AbsoluteFill>
  );
};
