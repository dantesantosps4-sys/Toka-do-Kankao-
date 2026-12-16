import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame } from "remotion";
import { C, S, W, prog, eio } from "./common";
import { World } from "./World";
import { Scene1, Scene5, BrickWipe, PaintFlood } from "./Scenes1";
import { Scene6, Scene7, Scene8, TapeWipe } from "./Scenes2";

export type FilmProps = { audio?: boolean; narracao?: boolean };

export const Film: React.FC<FilmProps> = ({ audio = false, narracao = false }) => {
  const f = useCurrentFrame();
  const tp = prog(f, S.s7.start - 18, S.s7.start + 18, eio);
  const tapeX = W - tp * (W + 140);
  const inTape = f > S.s6.start + 222 && f < S.s7.start + 18;
  return (
    <AbsoluteFill style={{ background: C.navy }}>
      {f < S.s2.start && <Scene1 f={f} />}
      {f >= S.s2.start && f < S.s5.start && <World f={f} />}
      {f >= S.s5.start && f < S.s6.start + 6 && <Scene5 f={f} />}
      {f >= S.s6.start + 6 && f < S.s7.start + 18 && (
        <AbsoluteFill style={inTape ? { clipPath: `inset(0 ${Math.max(0, W - tapeX)}px 0 0)` } : undefined}>
          <Scene6 f={f} />
        </AbsoluteFill>
      )}
      {f >= S.s6.start + 222 && f < S.s8.start && (
        <AbsoluteFill style={inTape ? { clipPath: `inset(0 0 0 ${Math.max(0, tapeX + 110)}px)` } : undefined}>
          <Scene7 f={f} />
        </AbsoluteFill>
      )}
      {f >= S.s8.start && <Scene8 f={f} />}
      <BrickWipe f={f} at={S.s5.start} />
      <PaintFlood f={f} at={(S.s6.start - 32)} />
      <TapeWipe f={f} at={S.s7.start} />
      {audio && <Audio src={staticFile("audio/film.wav")} />}
      {narracao && <Audio src={staticFile("audio/narracao.mp3")} />}
    </AbsoluteFill>
  );
};
