"use client";

import SelectCustom from "@/app/_components/SelectCustom";

// Editor partilhado das flexibilidades do campo (turnos, check-in por
// regime, transporte por ponto de recolha, logística com/sem dormida,
// sinal configurável). Usado em criar/editar (parceiro) e superadmin.
// Linguagem simples, mobile-first, sem tirar nenhuma opção existente.

import React from "react";
import {
  FlexibilidadeCampo as Flex,
  SINAIS_PERMITIDOS,
  validarTurnos,
} from "@/lib/campoFlexivel";

const input =
  "w-full rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100";
const label = "block text-xs font-semibold text-slate-600 mb-1";
const card = "rounded-lg border border-slate-200 bg-white p-4 sm:p-5 space-y-4";
const btnGhost =
  "rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";
const btnRemove =
  "rounded-md border border-rose-200 bg-white px-3 py-2 text-sm font-semibold text-rose-600 hover:bg-rose-50";

const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

export default function FlexibilidadeCampo({
  value,
  onChange,
  isEn,
}: {
  value: Flex;
  onChange: (v: Flex) => void;
  isEn: boolean;
}) {
  const t = (pt: string, en: string) => (isEn ? en : pt);
  const erros = validarTurnos(value.turnos);

  const setTurno = (i: number, patch: Partial<Flex["turnos"][number]>) =>
    onChange({
      ...value,
      turnos: value.turnos.map((x, j) => (j === i ? { ...x, ...patch } : x)),
    });
  const setTransporte = (i: number, patch: Partial<Flex["opcoes_transporte"][number]>) =>
    onChange({
      ...value,
      opcoes_transporte: value.opcoes_transporte.map((x, j) =>
        j === i ? { ...x, ...patch } : x
      ),
    });
  const setLogistica = (
    regime: "residencial" | "externato",
    campo: string,
    v: string
  ) =>
    onChange({
      ...value,
      logistica: {
        ...value.logistica,
        [regime]: { ...value.logistica[regime], [campo]: v },
      },
    });

  return (
    <div className="space-y-4">
      {/* Turnos */}
      <section className={card} aria-label={t("Turnos e datas", "Sessions and dates")}>
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {t("Turnos (semanas ou períodos)", "Sessions (weeks or periods)")}
          </h3>
          <p className="text-sm text-slate-500">
            {t(
              "Adicione cada período em que o campo funciona. Pode ter vários turnos separados — não precisa de bloquear dias um a um.",
              "Add each period your camp runs. You can have several separate sessions — no need to block days one by one."
            )}
          </p>
        </div>
        {value.turnos.map((turno, i) => (
          <div key={turno.id} className="rounded-md bg-slate-50 p-3 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={label}>{t("Nome (opcional)", "Name (optional)")}</label>
                <input
                  className={input}
                  placeholder={t("Ex.: Semana 1 — Julho", "E.g. Week 1 — July")}
                  value={turno.nome}
                  onChange={(e) => setTurno(i, { nome: e.target.value })}
                />
              </div>
              <div>
                <label className={label}>{t("Começa", "Starts")}</label>
                <input
                  type="date"
                  className={input}
                  value={turno.data_inicio}
                  onChange={(e) => setTurno(i, { data_inicio: e.target.value })}
                />
              </div>
              <div>
                <label className={label}>{t("Termina", "Ends")}</label>
                <input
                  type="date"
                  className={input}
                  value={turno.data_fim}
                  onChange={(e) => setTurno(i, { data_fim: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={label}>
                  {t("Chegada com dormida", "Arrival — overnight")}
                </label>
                <input
                  className={input}
                  placeholder={t("Ex.: Domingo, 16h–18h", "E.g. Sunday, 4–6pm")}
                  value={turno.checkin_residencial || ""}
                  onChange={(e) => setTurno(i, { checkin_residencial: e.target.value })}
                />
              </div>
              <div>
                <label className={label}>
                  {t("Entrada sem dormida", "Arrival — day camp")}
                </label>
                <input
                  className={input}
                  placeholder={t("Ex.: Segunda, 9h", "E.g. Monday, 9am")}
                  value={turno.checkin_externato || ""}
                  onChange={(e) => setTurno(i, { checkin_externato: e.target.value })}
                />
              </div>
            </div>
            <button
              type="button"
              className={btnRemove}
              onClick={() =>
                onChange({ ...value, turnos: value.turnos.filter((_, j) => j !== i) })
              }
            >
              {t("Remover turno", "Remove session")}
            </button>
          </div>
        ))}
        {erros.includes("turnos_sobrepostos") && (
          <p role="alert" className="text-sm font-semibold text-rose-600">
            {t(
              "Há turnos sobrepostos. Ajuste as datas para não se cruzarem.",
              "Some sessions overlap. Adjust the dates so they do not cross."
            )}
          </p>
        )}
        {erros.includes("datas_invalidas") && (
          <p role="alert" className="text-sm font-semibold text-rose-600">
            {t(
              "Verifique as datas: o fim tem de ser depois do início.",
              "Check the dates: the end must be after the start."
            )}
          </p>
        )}
        <button
          type="button"
          className={btnGhost}
          onClick={() =>
            onChange({
              ...value,
              turnos: [
                ...value.turnos,
                { id: uid(), nome: "", data_inicio: "", data_fim: "" },
              ],
            })
          }
        >
          + {t("Adicionar turno", "Add session")}
        </button>
      </section>

      {/* Transporte */}
      <section className={card} aria-label={t("Transporte", "Transport")}>
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {t("Transporte por ponto de recolha", "Transport by pickup point")}
          </h3>
          <p className="text-sm text-slate-500">
            {t(
              "Um preço por ponto (aeroporto, cidade, estação). Os pais escolhem no checkout. Deixe vazio se não oferece transporte.",
              "One price per point (airport, city, station). Parents choose at checkout. Leave empty if you do not offer transport."
            )}
          </p>
        </div>
        {value.opcoes_transporte.map((op, i) => (
          <div key={op.id} className="grid grid-cols-1 sm:grid-cols-[1fr_110px_130px_auto] gap-3 items-end">
            <div>
              <label className={label}>{t("Ponto de recolha", "Pickup point")}</label>
              <input
                className={input}
                placeholder={t("Ex.: Aeroporto de Lisboa", "E.g. Lisbon Airport")}
                value={op.ponto}
                onChange={(e) => setTransporte(i, { ponto: e.target.value })}
              />
            </div>
            <div>
              <label className={label}>{t("Preço (€)", "Price (€)")}</label>
              <input
                type="number"
                min={0}
                className={input}
                value={op.preco}
                onChange={(e) => setTransporte(i, { preco: Number(e.target.value) || 0 })}
              />
            </div>
            <div>
              <label className={label}>{t("Como cobra", "Charged")}</label>
              <SelectCustom
                className={input}
                tamanho="compacto"
                value={op.tipo}
                onChange={(v) =>
                  setTransporte(i, { tipo: v as typeof op.tipo })
                }
                options={[
                  { value: "fixo", label: t("Valor fixo", "Fixed") },
                  { value: "diario", label: t("Por dia", "Per day") },
                  { value: "semana", label: t("Por semana", "Per week") },
                ]}
              />
            </div>
            <button
              type="button"
              className={btnRemove}
              onClick={() =>
                onChange({
                  ...value,
                  opcoes_transporte: value.opcoes_transporte.filter((_, j) => j !== i),
                })
              }
            >
              {t("Remover", "Remove")}
            </button>
          </div>
        ))}
        <button
          type="button"
          className={btnGhost}
          onClick={() =>
            onChange({
              ...value,
              opcoes_transporte: [
                ...value.opcoes_transporte,
                { id: uid(), ponto: "", preco: 0, tipo: "fixo" },
              ],
            })
          }
        >
          + {t("Adicionar ponto de recolha", "Add pickup point")}
        </button>
      </section>

      {/* Logística por regime */}
      <section className={card} aria-label={t("Logística", "Logistics")}>
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {t("Logística com e sem dormida", "Logistics — overnight vs day")}
          </h3>
          <p className="text-sm text-slate-500">
            {t(
              "Só preencha o que for diferente entre quem dorme e quem vai a casa. O resto continua nos campos gerais.",
              "Only fill in what differs between overnight and day participants. Everything else stays in the general fields."
            )}
          </p>
        </div>
        {(["residencial", "externato"] as const).map((regime) => (
          <fieldset key={regime} className="rounded-md bg-slate-50 p-3 space-y-3">
            <legend className="text-sm font-bold text-slate-800 px-1">
              {regime === "residencial"
                ? t("Com dormida", "Overnight")
                : t("Sem dormida", "Day camp")}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(
                [
                  ["alimentacao", t("Alimentação", "Meals")],
                  ["alojamento", t("Alojamento / instalações", "Accommodation / facilities")],
                  ["supervisao", t("Supervisão", "Supervision")],
                  ["o_que_levar", t("O que levar", "What to bring")],
                ] as const
              ).map(([campo, rotulo]) => (
                <div key={campo}>
                  <label className={label}>{rotulo}</label>
                  <input
                    className={input}
                    value={value.logistica[regime][campo] || ""}
                    onChange={(e) => setLogistica(regime, campo, e.target.value)}
                  />
                </div>
              ))}
            </div>
          </fieldset>
        ))}
      </section>

      {/* Sinal */}
      <section className={card} aria-label={t("Sinal", "Deposit")}>
        <div>
          <h3 className="text-base font-bold text-slate-900">
            {t("Quanto pagam os pais ao reservar?", "How much do parents pay when booking?")}
          </h3>
          <p className="text-sm text-slate-500">
            {t(
              "O restante é pago até 7 dias antes do início. A comissão HelloCamp aplica-se proporcionalmente ao que for cobrado.",
              "The rest is due up to 7 days before the start. The HelloCamp commission applies proportionally to what is charged."
            )}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2" role="radiogroup">
          {SINAIS_PERMITIDOS.map((pct) => (
            <button
              key={pct}
              type="button"
              role="radio"
              aria-checked={value.sinal_percentagem === pct}
              onClick={() => onChange({ ...value, sinal_percentagem: pct })}
              className={`rounded-md border px-3 py-3 text-sm font-bold ${
                value.sinal_percentagem === pct
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {pct === 100
                ? t("100% (tudo)", "100% (full)")
                : t(`${pct}% de sinal`, `${pct}% deposit`)}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
