// Promoções estilo Booking: preço original cortado + preço promocional.
//
// Fonte de verdade (estruturada, nunca texto livre):
// - Variante de pacote: { preco: 70, promo_preco: 55, promo_fim: "2026-12-25",
//   promo_nome: "Promoção de Natal", promo_nome_en: "Christmas offer" }
// - Campo sem pacotes: colunas promo_preco/promo_fim/promo_nome (migration
//   20261221000006; sem migration os campos simplesmente não existem e
//   nada parte).
//
// Expiração automática: a promoção só está ativa enquanto
// agora < fim do dia de promo_fim (Europe/Lisbon). Sem promo_fim, a
// promoção NÃO é mostrada — uma promoção sem data de fim nunca expira
// sozinha, e o requisito é voltar ao preço normal mal acabe. Quem
// configura tem de indicar o fim; a interface do editor exige-o.

export interface Promocao {
  precoOriginal: number;
  precoPromo: number;
  descontoPercent: number;
  nome: string;
  nomeEn: string;
  fim: string; // YYYY-MM-DD
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Obj = any;

/** Fim do dia em Lisboa para uma data YYYY-MM-DD, como instante UTC. */
export function fimDoDiaLisboa(dataIso: string): number | null {
  const m = String(dataIso || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [, y, mo, d] = m;
  // Lisboa é UTC+0 (inverno) ou UTC+1 (verão). O fim do dia local cai
  // entre as 23:00 e as 24:00 UTC; usar 23:59:59Z cobre o inverno e
  // antecipa o fim no máximo 1h no verão — aceitável e seguro
  // (nunca mostra promoção já expirada em Lisboa no inverno).
  // Para exatidão total calculamos o offset real:
  const base = Date.UTC(+y, +mo - 1, +d, 12, 0, 0);
  const offsetMin = offsetLisboaMin(base);
  return Date.UTC(+y, +mo - 1, +d, 23, 59, 59) - offsetMin * 60000;
}

function offsetLisboaMin(instanteUtc: number): number {
  try {
    const partes = new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Lisbon",
      hour12: false,
      year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit",
    }).formatToParts(new Date(instanteUtc));
    const p: Record<string, number> = {};
    for (const parte of partes) p[parte.type] = parseInt(parte.value, 10);
    const comoUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
    return Math.round((comoUtc - instanteUtc) / 60000);
  } catch {
    return 0;
  }
}

export function promocaoAtiva(
  precoOriginal: number,
  promoPreco: unknown,
  promoFim: unknown,
  agora: Date = new Date()
): boolean {
  const promo = Number(promoPreco) || 0;
  if (!(precoOriginal > 0) || !(promo > 0) || promo >= precoOriginal) return false;
  const fim = fimDoDiaLisboa(String(promoFim || ""));
  if (fim === null) return false; // sem data de fim não há promoção
  return agora.getTime() <= fim;
}

function montarPromocao(
  precoOriginal: number,
  fonte: Obj,
  agora: Date
): Promocao | null {
  if (!promocaoAtiva(precoOriginal, fonte?.promo_preco, fonte?.promo_fim, agora)) {
    return null;
  }
  const precoPromo = Number(fonte.promo_preco);
  return {
    precoOriginal,
    precoPromo,
    descontoPercent: Math.round((1 - precoPromo / precoOriginal) * 100),
    nome: String(fonte.promo_nome || "Promoção"),
    nomeEn: String(fonte.promo_nome_en || fonte.promo_nome || "Special offer"),
    fim: String(fonte.promo_fim).slice(0, 10),
  };
}

/** Promoção de uma variante de pacote, se ativa agora. */
export function promocaoDaVariante(variante: Obj, agora: Date = new Date()): Promocao | null {
  return montarPromocao(Number(variante?.preco) || 0, variante, agora);
}

/** Preço que o cliente paga por uma variante agora (promo ou normal). */
export function precoEfetivoVariante(variante: Obj, agora: Date = new Date()): number {
  const promo = promocaoDaVariante(variante, agora);
  return promo ? promo.precoPromo : Number(variante?.preco) || 0;
}

/** Promoção ao nível do campo (colunas promo_*), se ativa agora. */
export function promocaoDoCampo(campo: Obj, agora: Date = new Date()): Promocao | null {
  return montarPromocao(Number(campo?.preco) || 0, campo, agora);
}

/** Preço efetivo do campo (sem pacotes) agora. */
export function precoEfetivoCampo(campo: Obj, agora: Date = new Date()): number {
  const promo = promocaoDoCampo(campo, agora);
  return promo ? promo.precoPromo : Number(campo?.preco) || 0;
}
