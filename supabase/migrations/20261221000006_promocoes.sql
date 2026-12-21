-- Promoções estilo Booking ao nível do campo (campos sem pacotes).
-- Promoções por pacote/variante vivem no JSON pacotes
-- (variante.promo_preco/promo_fim/promo_nome) e não precisam de migration.
-- Sem esta migration o site degrada: select * simplesmente não traz as
-- colunas e nenhuma promoção de campo é mostrada.
-- Expiração automática no código (lib/promocoes.ts): promo_fim é
-- obrigatório para a promoção aparecer; passado esse dia (Lisboa),
-- volta o preço normal em cards, página e checkout, sem cron.
alter table public.campos
  add column if not exists promo_preco numeric,
  add column if not exists promo_fim date,
  add column if not exists promo_nome text,
  add column if not exists promo_nome_en text;
