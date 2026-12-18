# Campo flexível + Plano Destaque (2026-12-18)

## Criar/editar campo — antes/depois
- Antes: wizard de 3 passos com calendário de um só intervalo, um preço de
  transporte, sinal fixo 50/100, sem rascunho (fechar a página perdia tudo).
- Depois: mesmo wizard e todas as opções, mais editor partilhado
  (`admin/_components/FlexibilidadeCampo`, parceiro criar/editar e
  superadmin) em linguagem simples PT/EN, mobile: turnos múltiplos,
  check-in com/sem dormida, transporte por ponto de recolha, logística por
  regime, sinal 30/50/100. Rascunho automático local + barra de completude
  em criar campo.

## Flexibilidades (lib/campoFlexivel.ts, com testes)
- Turnos independentes por campo; `data_inicio/data_fim` legados = min/max.
- Check-in diferente internato vs externato por turno, mostrado no checkout.
- Transporte: vários pontos (aeroporto/cidade) com preço fixo/dia/semana;
  pais escolhem no checkout; legado `extra_transporte` continua a funcionar.
- Logística separada com/sem dormida (alimentação, alojamento, supervisão,
  o que levar).
- Sinal configurável 30/50/100 por campo (sobrepõe parceiro/contrato);
  checkout e Stripe derivam a % no servidor a partir do campo, não do
  browser. Inconsistência 30% vs 50% corrigida nos textos e contratos
  (convite, contrato parceiro, assinatura inicial ganharam opção 30%).
- Armazenamento retrocompatível em `calendario_funcionamento.flexibilidade`
  até a migration `20261218000004` ser executada (colunas dedicadas).

## Reservas / link externo
- Banner de validação mensal Art. 8.º com contagens (mês atual + atrasadas).
- Ponto de recolha de transporte registado em `extras_escolhidos`.
- Portal já tinha reservas/fichas, exportação CSV, mensagens, finanças e
  recrutamento; esta fase liga o destaque e a validação a esse fluxo.

## Plano Destaque pago
- Proposta: **49€/mês por parceiro, até 3 campos** no topo das pesquisas
  (selo "Destaque", orgânicos logo a seguir, nada escondido) **+ 1 post e
  2 stories/mês no Instagram**; campo extra +15€/mês. Sem fidelização.
- Racional: concorrentes diretos não publicam preços de destaque/comissão
  (verificado 2026-12-18), por isso o preço ancora na economia do parceiro:
  uma semana típica de 250–400€ com margem saudável paga o mês com uma
  única reserva extra; abaixo de campanhas pagas equivalentes em redes
  sociais e muito abaixo de mensalidades de software de gestão. Comissão
  de 12% mantém-se só em reservas concretizadas.
- Configurável por env: `NEXT_PUBLIC_DESTAQUE_PRECO_MENSAL`,
  `NEXT_PUBLIC_DESTAQUE_CAMPOS_INCLUIDOS`,
  `NEXT_PUBLIC_DESTAQUE_PRECO_CAMPO_EXTRA`.
- Fluxo: `/[lang]/parceiro/destaque` (pública) → `/[lang]/admin/destaque`
  (escolher campos) → `POST /api/destaque/checkout` (parceiro autenticado,
  campos próprios validados no servidor, subscrição Stripe) → webhook
  ativa `destaque_*`/`plano_destaque_*` por 31 dias; cancelamento da
  subscrição desativa. Sem migration, degrada sem erro e ninguém aparece
  em destaque.
- Ordenação: pesquisa, categoria, distrito e país usam
  `ordenarComDestaque` (terminados nunca sobem).

## Decisões para o utilizador
1. Preço final do Destaque (proposto 49€/3 campos + Instagram).
2. Executar migration 20261218000004 (e as anteriores pendentes).
3. Confirmar evento `customer.subscription.deleted` no webhook Stripe.
