// Parser puro das descrições de campo (texto simples gravado na BD).
// Converte em blocos limpos — parágrafos, títulos, listas e campanhas —
// sem HTML do utilizador (renderização segura no componente).

export type BlocoDescricao =
  | { tipo: "paragrafo"; texto: string }
  | { tipo: "titulo"; texto: string }
  | { tipo: "lista"; itens: string[] }
  | { tipo: "campanha"; texto: string };

const EMOJI_INICIAL =
  /^[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\s]+/u;

export function limparLinha(linha: string): string {
  return linha.replace(EMOJI_INICIAL, "").trim();
}

function isTitulo(linha: string): boolean {
  const t = linha.trim();
  if (!t || t.length > 120) return false;
  if (/^#{1,3}\s+/.test(t)) return true;
  // "1. ELEMENTOS-CHAVE DO PROGRAMA:" / "2. HORÁRIO GERAL (08h30...):"
  if (/^\d+\.\s+[\p{Lu}][\p{Lu}\s&\-/()0-9:.,|–—]{5,}$/u.test(t)) return true;
  // Linha em maiúsculas terminada em ":" — "PROGRAMAS DISPONÍVEIS:"
  if (
    t.endsWith(":") &&
    t === t.toUpperCase() &&
    /[\p{Lu}]{3,}/u.test(t) &&
    !/[.!?]\s/.test(t)
  ) {
    return true;
  }
  return false;
}

function isCampanha(linha: string): boolean {
  const upper = limparLinha(linha).toUpperCase();
  return (
    upper.startsWith("CAMPANHA ") ||
    upper.startsWith("EARLY BIRD") ||
    upper.startsWith("PROMOÇÃO") ||
    upper.startsWith("PROMOCAO") ||
    upper.startsWith("DESCONTO ")
  );
}

const ITEM_LISTA = /^[•\-*▪■·]\s+/;

const MESES: Record<string, number> = {
  janeiro: 1, jan: 1, january: 1, fevereiro: 2, fev: 2, february: 2, feb: 2,
  marco: 3, mar: 3, march: 3, abril: 4, abr: 4, april: 4, apr: 4,
  maio: 5, mai: 5, may: 5, junho: 6, jun: 6, june: 6,
  julho: 7, jul: 7, july: 7, agosto: 8, ago: 8, august: 8, aug: 8,
  setembro: 9, set: 9, september: 9, sep: 9, sept: 9,
  outubro: 10, out: 10, october: 10, oct: 10,
  novembro: 11, nov: 11, november: 11, dezembro: 12, dez: 12, december: 12, dec: 12,
};

/** Campanha com data-limite já passada não deve ser destacada. */
export function campanhaExpirada(linha: string, hoje = new Date()): boolean {
  const norm = linha
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
  const datas: Date[] = [];
  for (const m of norm.matchAll(/\b(\d{1,2})\s+(?:de\s+)?([a-z]{3,9})\s+(?:de\s+)?(\d{4})\b/g)) {
    if (MESES[m[2]]) datas.push(new Date(+m[3], MESES[m[2]] - 1, +m[1]));
  }
  for (const m of norm.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\b/g)) {
    datas.push(new Date(+m[3], +m[2] - 1, +m[1]));
  }
  if (!datas.length) return false;
  const limite = new Date(hoje);
  limite.setHours(0, 0, 0, 0);
  return datas.every((d) => d < limite);
}

export function parseDescricao(
  texto?: string | null,
  hoje = new Date()
): BlocoDescricao[] {
  if (!texto || !texto.trim()) return [];
  const normalizado = texto.replace(/\\n/g, "\n").replace(/\r\n?/g, "\n");
  const blocos: BlocoDescricao[] = [];
  let paragrafo: string[] = [];
  let lista: string[] = [];

  const fecharParagrafo = () => {
    if (paragrafo.length) {
      blocos.push({ tipo: "paragrafo", texto: paragrafo.join(" ") });
      paragrafo = [];
    }
  };
  const fecharLista = () => {
    if (lista.length) {
      blocos.push({ tipo: "lista", itens: lista });
      lista = [];
    }
  };
  const fecharTudo = () => {
    fecharParagrafo();
    fecharLista();
  };

  for (const raw of normalizado.split("\n")) {
    const linha = limparLinha(raw);
    if (!linha) {
      fecharTudo();
      continue;
    }
    if (isCampanha(linha) && !campanhaExpirada(linha, hoje)) {
      fecharTudo();
      blocos.push({ tipo: "campanha", texto: linha });
      continue;
    }
    if (isTitulo(linha)) {
      fecharTudo();
      blocos.push({
        tipo: "titulo",
        texto: linha.replace(/^#{1,3}\s+/, "").replace(/:$/, ""),
      });
      continue;
    }
    if (ITEM_LISTA.test(linha)) {
      fecharParagrafo();
      lista.push(linha.replace(ITEM_LISTA, "").trim());
      continue;
    }
    fecharLista();
    paragrafo.push(linha);
  }
  fecharTudo();
  return blocos;
}

/** Segmentos **negrito** seguros (sem HTML). */
export function segmentosNegrito(
  texto: string
): { texto: string; negrito: boolean }[] {
  return texto
    .split(/(\*\*[^*]+\*\*)/g)
    .filter(Boolean)
    .map((parte) =>
      parte.startsWith("**") && parte.endsWith("**")
        ? { texto: parte.slice(2, -2), negrito: true }
        : { texto: parte, negrito: false }
    );
}
