import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ease, FONT, spr } from "./theme";
import { prog } from "./Layers";

export const Phone: React.FC<{ children: React.ReactNode; w?: number; h?: number; tilt?: number; color?: string }> = ({ children, w = 340, h = 680, tilt = 0, color = "#111" }) => (
  <div style={{ width: w, height: h, borderRadius: 52, background: color, padding: 12, boxShadow: "0 40px 90px rgba(0,0,0,.55), inset 0 0 0 2px rgba(255,255,255,.12)", transform: `perspective(1400px) rotateY(${tilt}deg) rotateX(${tilt * -0.3}deg)` }}>
    <div style={{ width: "100%", height: "100%", borderRadius: 42, overflow: "hidden", background: "#0b141a", position: "relative" }}>{children}</div>
  </div>
);
export type Msg = { from: "me" | "them"; text: string; at: number };
export const Chat: React.FC<{ msgs: Msg[]; head: string; bubbleMe: string; bubbleThem: string }> = ({ msgs, head, bubbleMe, bubbleThem }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  return (
    <div style={{ fontFamily: FONT, color: "#fff", height: "100%", display: "flex", flexDirection: "column" }}>
      <div style={{ background: "#202c33", padding: "34px 18px 14px", fontWeight: 800, fontSize: 21 }}>{head}</div>
      <div style={{ flex: 1, padding: 14, display: "flex", flexDirection: "column", justifyContent: "flex-end", gap: 10 }}>
        {msgs.map((m, i) => {
          const p = spring({ frame: f - m.at, fps, config: spr.snappy });
          const typing = f >= m.at - 14 && f < m.at && m.from === "them";
          if (f < m.at - (m.from === "them" ? 14 : 0)) return null;
          if (typing) return <div key={i} style={{ alignSelf: "flex-start", background: bubbleThem, borderRadius: 18, padding: "10px 16px", display: "flex", gap: 5 }}>{[0, 1, 2].map((d) => <i key={d} style={{ width: 8, height: 8, borderRadius: 4, background: "#9ab", display: "block", transform: `translateY(${Math.sin((f + d * 3) / 2.2) * 3}px)` }} />)}</div>;
          return <div key={i} style={{ alignSelf: m.from === "me" ? "flex-end" : "flex-start", maxWidth: "82%", background: m.from === "me" ? bubbleMe : bubbleThem, borderRadius: 18, padding: "10px 14px", fontSize: 20, lineHeight: 1.25, fontWeight: 600, opacity: Math.min(1, p * 3), transform: `translateY(${(1 - p) * 28}px) scale(${0.85 + p * 0.15})`, transformOrigin: m.from === "me" ? "bottom right" : "bottom left" }}>{m.text}</div>;
        })}
      </div>
    </div>
  );
};
export const Badge: React.FC<{ at: number; n: number; color: string }> = ({ at, n, color }) => {
  const f = useCurrentFrame(); const { fps } = useVideoConfig();
  const p = spring({ frame: f - at, fps, config: spr.slam });
  return <div style={{ width: 54, height: 54, borderRadius: 27, background: color, color: "#0B0B45", display: "grid", placeItems: "center", fontFamily: FONT, fontWeight: 900, fontSize: 28, transform: `scale(${p})` }}>{n}</div>;
};
export const _p = prog; export const _e = ease;
