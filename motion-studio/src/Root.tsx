import React from "react";
import { Composition } from "remotion";
import "./lib/fonts";
import * as A from "./gallery/g1";
import * as B from "./gallery/g2";
import * as C from "./gallery/g3";
import { ObraDoRisco } from "./obra/ObraDoRisco";
import { WorldDebug } from "./film/Debug";
import T from "./film/timings.json";
import { Film } from "./film/Film";
import { Film916 } from "./film/Film916";

export const LIST: { id: string; c: React.FC; d: number }[] = [
  { id: "01-tipografia-cinetica", c: A.KineticType, d: 150 },
  { id: "02-editorial-mascara", c: A.EditorialMask, d: 150 },
  { id: "03-titulo-cinematografico", c: A.CinematicTitle, d: 180 },
  { id: "04-numeros-animados", c: A.AnimatedNumbers, d: 150 },
  { id: "05-logo-reveal", c: A.LogoRevealComp, d: 120 },
  { id: "06-morphing", c: A.Morphing, d: 160 },
  { id: "07-transicoes", c: B.ShapeTransitions, d: 150 },
  { id: "08-parallax", c: B.ParallaxScene, d: 150 },
  { id: "09-particulas", c: B.ParticlesScene, d: 150 },
  { id: "10-infografico", c: B.Infographic, d: 150 },
  { id: "11-diagrama", c: B.DiagramScene, d: 150 },
  { id: "12-ui-celular", c: C.PhoneUI, d: 170 },
  { id: "13-sync-musica", c: C.MusicSync, d: 240 },
  { id: "14-showcase-produtos", c: C.ProductShowcase, d: 150 },
  { id: "15-storytelling", c: C.Story, d: 270 },
  { id: "16-tunel-tipografico", c: C.TypeTunnel, d: 150 },
  { id: "17-lower-third-legendas", c: C.LowerThird, d: 130 },
  { id: "18-outro-cta", c: C.Outro, d: 150 },
];
export const Root: React.FC = () => (
  <>{LIST.map((x) => <Composition key={x.id} id={x.id} component={x.c} durationInFrames={x.d} fps={30} width={1280} height={720} />)}
    <Composition id="film" component={Film} durationInFrames={T.total} fps={30} width={1280} height={720} defaultProps={{ audio: false, narracao: false }} />
    <Composition id="film-9x16" component={Film916} durationInFrames={T.total} fps={30} width={720} height={1280} defaultProps={{ audio: false, narracao: false }} />
    <Composition id="film-world" component={WorldDebug} durationInFrames={660} fps={30} width={1280} height={720} />
    <Composition id="obra-do-risco" component={ObraDoRisco} durationInFrames={720} fps={30} width={1280} height={720} /></>
);
