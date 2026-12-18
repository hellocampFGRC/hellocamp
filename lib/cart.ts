/**
 * Carrinho HelloCamp (Fase 3) — persistência local no browser.
 * Cada item guarda o campo e os parâmetros de checkout já escolhidos
 * na ficha (pacote/datas/quantidade), para finalizar no fluxo de
 * checkout existente, um campo de cada vez, sem o partir.
 */

export interface CartItem {
  campoId: string;
  nome: string;
  imagem?: string | null;
  precoTotal: number;
  /** Query string do checkout (turno, quantidade, extras...). */
  checkoutParams: string;
  adicionadoEm: string;
}

const KEY = "hellocamp-carrinho-v1";
export const CART_EVENT = "hellocamp-carrinho-alterado";

let cacheRaw: string | null = null;
let cacheItems: CartItem[] = [];

export function lerCarrinho(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === cacheRaw) return cacheItems;
    const parsed = raw ? JSON.parse(raw) : [];
    cacheRaw = raw;
    cacheItems = Array.isArray(parsed) ? parsed : [];
    return cacheItems;
  } catch {
    return [];
  }
}

function gravar(items: CartItem[]) {
  window.localStorage.setItem(KEY, JSON.stringify(items));
  window.dispatchEvent(new CustomEvent(CART_EVENT, { detail: items }));
}

export function adicionarAoCarrinho(item: Omit<CartItem, "adicionadoEm">): CartItem[] {
  const items = lerCarrinho().filter(
    (i) => !(i.campoId === item.campoId && i.checkoutParams === item.checkoutParams)
  );
  items.push({ ...item, adicionadoEm: new Date().toISOString() });
  gravar(items);
  return items;
}

export function removerDoCarrinho(campoId: string, checkoutParams: string): CartItem[] {
  const items = lerCarrinho().filter(
    (i) => !(i.campoId === campoId && i.checkoutParams === checkoutParams)
  );
  gravar(items);
  return items;
}

export function limparCarrinho() {
  gravar([]);
}

export function totalCarrinho(items: CartItem[]): number {
  return items.reduce((acc, i) => acc + (Number(i.precoTotal) || 0), 0);
}
