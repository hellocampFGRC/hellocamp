import type { PrecoCampo } from "@/lib/preco";

/**
 * Preço estilo Booking: original cortado, preço promocional em destaque
 * e selo com a percentagem de desconto. Sem promoção ativa mostra só o
 * preço normal. A expiração é automática (lib/promocoes.ts): mal passa
 * promo_fim, todos os cartões voltam ao preço normal sem cron manual.
 */
export default function PrecoPromo({
  info,
  isEn = false,
  tamanho = "lg",
  corPreco = "text-[#2563EB]",
}: {
  info: PrecoCampo;
  isEn?: boolean;
  tamanho?: "lg" | "sm";
  corPreco?: string;
}) {
  const promo = info.promocao;
  const classePreco =
    tamanho === "lg" ? "text-2xl font-black" : "text-sm font-black";
  if (!promo) {
    return <span className={`${classePreco} ${corPreco}`}>{info.texto}</span>;
  }
  const fimFormatado = new Date(`${promo.fim}T12:00:00`).toLocaleDateString(
    isEn ? "en-GB" : "pt-PT",
    { day: "numeric", month: "short" }
  );
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <s
        className={`${tamanho === "lg" ? "text-base" : "text-[11px]"} font-bold text-slate-400 decoration-red-500 decoration-2`}
        aria-label={`${isEn ? "was" : "antes"} ${info.textoOriginal}`}
      >
        {info.textoOriginal}
      </s>
      <span className={`${classePreco} text-red-600`}>{info.texto}</span>
      <span className="bg-red-600 text-white text-[10px] font-black px-1.5 py-0.5 rounded-sm uppercase tracking-wide">
        -{promo.descontoPercent}%
      </span>
      <span className="block w-full text-[10px] font-black uppercase tracking-widest text-red-600">
        {isEn ? promo.nomeEn : promo.nome} · {isEn ? "until" : "até"} {fimFormatado}
      </span>
    </span>
  );
}
