import { continueRender, delayRender, staticFile } from "remotion";
const h = delayRender("fonts");
const f = new FontFace("KankaoDisplay", `url(${staticFile("fonts/montserrat.woff2")})`, { weight: "100 900" });
f.load().then((ff) => { document.fonts.add(ff); continueRender(h); }).catch(() => continueRender(h));
