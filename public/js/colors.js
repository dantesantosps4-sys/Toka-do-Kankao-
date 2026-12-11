// Amostras de cor ILUSTRATIVAS, derivadas do nome escrito na descrição do produto.
// A loja não possui a tabela oficial de cores do fabricante; quando ela existir, os códigos
// e nomes oficiais devem substituir este mapeamento (ver README, "Pendências").
const BASE = { BRANCO:'#FFFFFF',BRANCA:'#FFFFFF',PRETO:'#15151A',PRETA:'#15151A',CINZA:'#9AA0A8',AZUL:'#2F5DE0',VERDE:'#2E9E4F',AMARELO:'#F5D21B',AMARELA:'#F5D21B',VERMELHO:'#D32F2F',VERMELHA:'#D32F2F',LARANJA:'#F2800F',ROSA:'#F48FB1',MARROM:'#6D4C41',BEGE:'#D9C3A0',CREME:'#F3E9CF',MARFIM:'#F4EBD0',AREIA:'#D8C39A',PALHA:'#E3D3A1',PEROLA:'#EDE8DC',PESSEGO:'#F8C9A8',LILAS:'#C8A2E0',VIOLETA:'#7B3FA0',ROXO:'#6A1B9A',ROXA:'#6A1B9A',OCRE:'#C98B1C',TERRACOTA:'#C0623B',TELHA:'#B5532F',CHOCOLATE:'#5B3A29',PRATA:'#C0C4CC',DOURADO:'#D4AF37',DOURADA:'#D4AF37',GRAFITE:'#4A4F57',MOGNO:'#5A2E1E',IMBUIA:'#7A5230',CANELA:'#A0622D',CONCRETO:'#A8A9A4',FERRUGEM:'#A44A1F',ABOBORA:'#E8821A',CEREJA:'#9E1B32',VINHO:'#6B1426',TABACO:'#7B5B2E',CARAMELO:'#B5782C',CAMURCA:'#B89F7A' };
const FULL = { 'BRANCO GELO':'#F1F4F6','BRANCO NEVE':'#FAFBFC','AMARELO CANARIO':'#FFE135','VERDE LIMAO':'#A8D72E','AZUL CELESTE':'#7EC8F2','AZUL ROYAL':'#2B4BDB','AZUL FRANCA':'#1F3D99','AZUL DEL REY':'#1B3A8C','AZUL PROFUNDO':'#16307A','ROSA PINK':'#F0509A','ROSA SUAVE':'#F8D3E0','ROSA ACAI':'#7A3A86','VERMELHO CARDEAL':'#A8171F','VERDE FOLHA':'#4FA84A','VERDE PRIMAVERA':'#7FC241','VERDE CARIBE':'#17B3A3','OCRE COLONIAL':'#C99A3C','OCRE MARAJO':'#C08A2A' };
const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
function shade(hex, f) { const n = parseInt(hex.slice(1), 16); const m = f > 0 ? 255 : 0, p = Math.abs(f); return '#' + [16, 8, 0].map(s => clamp(((n >> s) & 255) + (m - ((n >> s) & 255)) * p).toString(16).padStart(2, '0')).join(''); }
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
export function swatch(name) {
  const k = String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
  let hex = FULL[k];
  if (!hex) {
    const w = k.split(' '); hex = BASE[w[0]];
    if (!hex) return null;
    if (w.includes('CLARO')) hex = shade(hex, .4); if (w.includes('ESCURO') || w.includes('PROFUNDO')) hex = shade(hex, -.35);
  }
  return { hex, check: lum(hex) > 0.62 ? '#111' : '#fff' };
}
