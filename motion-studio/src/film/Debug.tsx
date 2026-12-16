import React from "react";
import { useCurrentFrame } from "remotion";
import { World } from "./World";
import T from "./timings.json";
export const WorldDebug: React.FC = () => { const f = useCurrentFrame() + T.scenes.s2.start; return <World f={f} />; };
