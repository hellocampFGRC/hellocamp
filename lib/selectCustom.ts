// Lógica pura do dropdown customizado partilhado (SelectCustom).
// Separada do componente para poder ser testada sem DOM.

export interface OpcaoSelect {
  value: string;
  label: string;
  disabled?: boolean;
  /** Cabeçalho de grupo (equivalente a <optgroup>), não selecionável. */
  group?: string;
}

/** Remove acentos e baixa a caixa, para typeahead e pesquisa de sugestões. */
export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

/** Primeiro índice selecionável, ou -1 se não houver nenhum. */
export function primeiroIndiceAtivo(opcoes: OpcaoSelect[]): number {
  return opcoes.findIndex((o) => !o.disabled);
}

/** Último índice selecionável, ou -1 se não houver nenhum. */
export function ultimoIndiceAtivo(opcoes: OpcaoSelect[]): number {
  for (let i = opcoes.length - 1; i >= 0; i--) {
    if (!opcoes[i].disabled) return i;
  }
  return -1;
}

/**
 * Índice ativo seguinte na direção dada (1 = baixo, -1 = cima), saltando
 * opções desativadas e fazendo wrap nas pontas, como o <select> nativo.
 * Devolve -1 quando não há nenhuma opção selecionável.
 */
export function proximoIndiceAtivo(
  opcoes: OpcaoSelect[],
  atual: number,
  direcao: 1 | -1
): number {
  const n = opcoes.length;
  if (n === 0 || primeiroIndiceAtivo(opcoes) === -1) return -1;
  let i = atual;
  for (let passo = 0; passo < n; passo++) {
    i = (((i + direcao) % n) + n) % n;
    if (!opcoes[i].disabled) return i;
  }
  return -1;
}

/**
 * Typeahead: procura a próxima opção (a partir de `atual`, exclusive, com
 * wrap) cujo rótulo começa pelo texto escrito, ignorando acentos/caixa.
 * Devolve -1 se não houver correspondência.
 */
export function indiceTypeahead(
  opcoes: OpcaoSelect[],
  texto: string,
  atual: number
): number {
  const alvo = normalizarTexto(texto);
  if (!alvo || opcoes.length === 0) return -1;
  const n = opcoes.length;
  for (let passo = 1; passo <= n; passo++) {
    const i = (((atual + passo) % n) + n) % n;
    if (!opcoes[i].disabled && normalizarTexto(opcoes[i].label).startsWith(alvo)) {
      return i;
    }
  }
  return -1;
}

/** Índice da opção com o valor dado, ou -1. */
export function indiceDoValor(opcoes: OpcaoSelect[], valor: string): number {
  return opcoes.findIndex((o) => o.value === valor);
}
