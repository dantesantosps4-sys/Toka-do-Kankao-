import React from "react";
import { Film, FilmProps } from "./Film";

// Versão 9:16 (720×1280, render ×1.5 → 1080×1920): as mesmas cenas, recompostas para o quadro vertical.
export const Film916: React.FC<FilmProps> = (props) => <Film {...props} vertical />;
