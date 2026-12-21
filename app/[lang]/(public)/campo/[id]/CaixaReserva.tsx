"use client";

import { Clock } from "lucide-react";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { adicionarAoCarrinho } from "@/lib/cart";
import { opcoesTransporte, custoTransporte } from "@/lib/campoFlexivel";
import PreReservaForm from "../../components/PreReservaForm";
import { precoEfetivoCampo, precoEfetivoVariante, promocaoDaVariante } from "@/lib/promocoes";

interface Variante {
  nome: string;
  preco: number;
  nome_en?: string;
  taxa_comissao?: number | null;
  meses?: number[];
  promo_preco?: number | null;
  promo_fim?: string | null;
  promo_nome?: string | null;
  promo_nome_en?: string | null;
}

interface Pacote {
  id: string;
  titulo: string;
  tipo: "semana" | "dia";
  quantidade: number;
  dias_equivalentes?: number;
  variantes: Variante[];
  titulo_en?: string;
}

interface OpcaoAlojamento {
  id: string;
  nome: string;
  nome_en?: string;
  preco: number;
  tipo: "semana" | "dia" | "fixo";
  taxa_comissao?: number;
}

interface Desconto {
  id: string;
  nome: string;
  nome_en?: string;
  percentagem?: number;
  preco_por_dia?: number;
  acumulavel?: boolean;
  ativo?: boolean;
  min_criancas?: number;
  min_dias?: number;
  data_inicio?: string;
  data_fim?: string;
}

const ReservaContext = createContext<any>(null);


function PrecoVariante({ v, isEn, cor }: { v: Variante; isEn?: boolean; cor: string }) {
  const promo = promocaoDaVariante(v);
  if (!promo) return <span className={`text-sm font-black ${cor} shrink-0`}>{v.preco}€</span>;
  return (
    <span className="inline-flex items-baseline gap-1.5 shrink-0">
      <s className="text-xs font-bold text-slate-400 decoration-red-500 decoration-2">{promo.precoOriginal}€</s>
      <span className="text-sm font-black text-red-600">{promo.precoPromo}€</span>
      <span className="bg-red-600 text-white text-[9px] font-black px-1 py-0.5 rounded-sm">-{promo.descontoPercent}%</span>
      <span className="sr-only">{isEn ? promo.nomeEn : promo.nome}</span>
    </span>
  );
}

function parseIsoLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

function formatDateIso(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysIso(iso: string, days: number): string {
  const dt = parseIsoLocal(iso);
  dt.setDate(dt.getDate() + days);
  return formatDateIso(dt);
}

function getLisbonNowParts(): {
  todayLisbonISO: string;
  currentMinutes: number;
} {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Lisbon",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(now);

    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value || "00";
    const todayLisbonISO = `${get("year")}-${get("month")}-${get("day")}`;
    const hour = parseInt(get("hour"), 10) % 24;
    const minute = parseInt(get("minute"), 10);
    return { todayLisbonISO, currentMinutes: hour * 60 + minute };
  } catch {
    const now = new Date();
    return {
      todayLisbonISO: formatDateIso(now),
      currentMinutes: now.getHours() * 60 + now.getMinutes(),
    };
  }
}

function parseCutoffMinutes(horaStr?: string | null): number | null {
  if (!horaStr || typeof horaStr !== "string") return null;
  const match = horaStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function calcularJanelaLisboa(horaLimiteVespera: string | null) {
  const cutoffMinutes = parseCutoffMinutes(horaLimiteVespera);
  const { todayLisbonISO, currentMinutes } = getLisbonNowParts();
  const jaPassouHoraLimiteHoje =
    cutoffMinutes !== null && currentMinutes >= cutoffMinutes;

  const dataMinimaReservavelISO =
    cutoffMinutes !== null
      ? jaPassouHoraLimiteHoje
        ? addDaysIso(todayLisbonISO, 2)
        : addDaysIso(todayLisbonISO, 1)
      : todayLisbonISO;

  return {
    todayLisbonISO,
    jaPassouHoraLimiteHoje,
    dataMinimaReservavelISO,
  };
}

function getMondayIso(iso: string): string {
  const dt = parseIsoLocal(iso);
  const day = dt.getDay();
  const diff = day === 0 ? 6 : day - 1;
  dt.setDate(dt.getDate() - diff);
  return formatDateIso(dt);
}

function formatShortDate(iso: string, isEn: boolean): string {
  const dt = parseIsoLocal(iso);
  const meses = isEn
    ? [
        "Jan", "Feb", "Mar", "Apr", "May", "Jun",
        "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
      ]
    : [
        "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
        "Jul", "Ago", "Set", "Out", "Nov", "Dez",
      ];
  return `${dt.getDate()} ${meses[dt.getMonth()]}`;
}

function inferirMesesDaVariante(v: Variante): number[] | null {
  if (Array.isArray(v.meses) && v.meses.length > 0) {
    return v.meses.map(Number);
  }
  const txt = `${v.nome || ""} ${v.nome_en || ""}`
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (
    /setembro\s*(a|ate|-|–)\s*junho/.test(txt) ||
    /september\s*(to|-|–)\s*june/.test(txt) ||
    /epoca\s*normal|regular\s*season|low\s*season|epoca\s*baixa/.test(txt)
  ) {
    return [9, 10, 11, 12, 1, 2, 3, 4, 5, 6];
  }

  if (
    /julho\s*(e|a|-|–)\s*agosto/.test(txt) ||
    /july\s*(and|&|to|-|–)\s*august/.test(txt) ||
    /epoca\s*alta|high\s*season|peak\s*season/.test(txt)
  ) {
    return [7, 8];
  }

  if (/junho\s*(a|-|–)\s*setembro|jun\s*-\s*set|jun\s*-\s*sep/.test(txt)) {
    return [6, 7, 8, 9];
  }

  return null;
}

function isPacoteComTarifaSazonal(pac: Pacote | null): boolean {
  if (!pac || !Array.isArray(pac.variantes) || pac.variantes.length < 2) {
    return false;
  }
  return pac.variantes.every((v) => inferirMesesDaVariante(v) !== null);
}

function resolverVarianteParaMes(pac: Pacote, mes1a12: number): Variante {
  for (const v of pac.variantes) {
    const meses = inferirMesesDaVariante(v);
    if (meses && meses.includes(mes1a12)) {
      return v;
    }
  }
  return pac.variantes[0];
}

export function ReservaProvider({
  children,
  campo,
  lang,
}: {
  children: React.ReactNode;
  campo: any;
  lang: string;
}) {
  const router = useRouter();
  const isEn = lang === "en";

  const isEmBreve = Boolean(campo?.em_breve);

  const contratoData = campo?.contrato_dados || {};
  const modalidadeReserva =
    contratoData.modalidadeReserva || campo?.modalidade_reserva || "direta";
  const isEmailMode = modalidadeReserva === "email";
  const isExternalLinkMode = modalidadeReserva === "link_externo";
  const externalLinkUrl =
    contratoData.linkExternoReserva || campo?.link_externo_reserva || "";

  const pacotes: Pacote[] = Array.isArray(campo.pacotes) ? campo.pacotes : [];
  const opcoesAlojamento: OpcaoAlojamento[] = Array.isArray(
    campo.opcoes_alojamento
  )
    ? campo.opcoes_alojamento
    : [];
  const descontosCampo: Desconto[] = Array.isArray(campo.descontos)
    ? campo.descontos
    : [];

  const calendario = campo.calendario_funcionamento || {
    data_inicio: "",
    data_fim: "",
    dias_semana: [1, 2, 3, 4, 5],
    dias_fechados: [],
  };

  const horaLimiteVespera: string | null =
    calendario.hora_limite_vespera || null;

  const [janelaTempo, setJanelaTempo] = useState(() =>
    calcularJanelaLisboa(horaLimiteVespera)
  );

  useEffect(() => {
    if (!horaLimiteVespera) return;
    const interval = setInterval(() => {
      setJanelaTempo((prev) => {
        const atual = calcularJanelaLisboa(horaLimiteVespera);
        if (
          atual.dataMinimaReservavelISO !== prev.dataMinimaReservavelISO ||
          atual.jaPassouHoraLimiteHoje !== prev.jaPassouHoraLimiteHoje
        ) {
          return atual;
        }
        return prev;
      });
    }, 15000);
    return () => clearInterval(interval);
  }, [horaLimiteVespera]);

  const { todayLisbonISO, jaPassouHoraLimiteHoje, dataMinimaReservavelISO } =
    janelaTempo;

  const [pacoteSelecionado, setPacoteSelecionado] = useState<Pacote | null>(
    pacotes[0] || null
  );
  const [varianteSelecionada, setVarianteSelecionada] =
    useState<Variante | null>(pacotes[0]?.variantes?.[0] || null);
  const [alojamentoSelecionado, setAlojamentoSelecionado] =
    useState<OpcaoAlojamento | null>(null);

  const [quantidade, setQuantidade] = useState(1);
  const [diasSelecionados, setDiasSelecionados] = useState<string[]>([]);

  useEffect(() => {
    setDiasSelecionados((prev) => {
      const filtrados = prev.filter((d) => d >= dataMinimaReservavelISO);
      return filtrados.length === prev.length ? prev : filtrados;
    });
  }, [dataMinimaReservavelISO]);

  const dataInicialCalendario =
    calendario.data_inicio && calendario.data_inicio > dataMinimaReservavelISO
      ? parseIsoLocal(calendario.data_inicio)
      : parseIsoLocal(dataMinimaReservavelISO);

  const [mesAtual, setMesAtual] = useState<Date>(
    new Date(
      dataInicialCalendario.getFullYear(),
      dataInicialCalendario.getMonth(),
      1
    )
  );

  const [extraSeguro, setExtraSeguro] = useState(false);
  const [extraTransporte, setExtraTransporte] = useState(false);

  const [showLeadModal, setShowLeadModal] = useState(false);
  const [submittingLead, setSubmittingLead] = useState(false);
  const [leadForm, setLeadForm] = useState({
    nome: "",
    email: "",
    telefone: "",
    nomeCrianca: "",
    idadeCrianca: "",
  });

  const rawPerguntas =
    isEn &&
    Array.isArray(campo.perguntas_customizadas_en) &&
    campo.perguntas_customizadas_en.length > 0
      ? campo.perguntas_customizadas_en
      : campo.perguntas_customizadas || [];

  const perguntasParsed = rawPerguntas
    .map((p: string) => {
      if (p.startsWith("ESCOLHA|")) {
        const parts = p.split("|");
        if (parts.length >= 3) {
          return {
            id: p,
            tipo: "escolha",
            titulo: parts[1].trim(),
            opcoes: parts[2]
              .split(",")
              .map((o) => o.trim())
              .filter(Boolean),
          };
        }
      }
      return null;
    })
    .filter(Boolean);

  const [opcoesParticipantes, setOpcoesParticipantes] = useState<
    Record<number, Record<string, string>>
  >({});

  useEffect(() => {
    if (perguntasParsed.length === 0) return;
    setOpcoesParticipantes((prev) => {
      const newOpcoes = { ...prev };
      for (let i = 1; i <= quantidade; i++) {
        if (!newOpcoes[i]) {
          newOpcoes[i] = {};
          perguntasParsed.forEach((p: any) => {
            newOpcoes[i][p.titulo] = p.opcoes[0] || "";
          });
        }
      }
      return newOpcoes;
    });
  }, [quantidade, campo.perguntas_customizadas]);

  const handleOpcaoChange = (
    partIndex: number,
    titulo: string,
    valor: string
  ) => {
    setOpcoesParticipantes((prev) => ({
      ...prev,
      [partIndex]: { ...(prev[partIndex] || {}), [titulo]: valor },
    }));
  };

  const datasDisponiveis = React.useMemo(() => {
    const inicioStr = calendario.data_inicio || dataMinimaReservavelISO;
    const fimStr =
      calendario.data_fim ||
      formatDateIso(new Date(Date.now() + 180 * 86400000));
    const diasSemanaAtivos = Array.isArray(calendario.dias_semana)
      ? calendario.dias_semana
      : [1, 2, 3, 4, 5];
    const fechados = Array.isArray(calendario.dias_fechados)
      ? calendario.dias_fechados
      : [];

    const lista: string[] = [];
    const cur = parseIsoLocal(inicioStr);
    const fim = parseIsoLocal(fimStr);
    if (isNaN(cur.getTime()) || isNaN(fim.getTime())) return lista;

    while (cur <= fim) {
      const iso = formatDateIso(cur);
      if (
        iso >= dataMinimaReservavelISO &&
        diasSemanaAtivos.includes(cur.getDay()) &&
        !fechados.includes(iso)
      ) {
        lista.push(iso);
      }
      cur.setDate(cur.getDate() + 1);
    }
    return lista;
  }, [calendario, dataMinimaReservavelISO]);

  const semanasDisponiveisMap = React.useMemo(() => {
    const mapa = new Map<string, string[]>();
    datasDisponiveis.forEach((iso) => {
      const mon = getMondayIso(iso);
      if (!mapa.has(mon)) mapa.set(mon, []);
      mapa.get(mon)!.push(iso);
    });
    return mapa;
  }, [datasDisponiveis]);

  const totalSemanasDisponiveis = semanasDisponiveisMap.size;

  const isModoSemana = pacoteSelecionado?.tipo === "semana";
  const isSazonalAuto = isPacoteComTarifaSazonal(pacoteSelecionado);

  const matchPackVariante =
    !isModoSemana && !isSazonalAuto
      ? (varianteSelecionada?.nome || "").match(
          /\b(?:pack\s+)?([2-9])\s+dias?\b/i
        )
      : null;
  const diasDaVarianteFixa = matchPackVariante
    ? parseInt(matchPackVariante[1], 10)
    : null;

  const quantPacote =
    !isModoSemana && diasDaVarianteFixa
      ? diasDaVarianteFixa
      : pacoteSelecionado?.quantidade || 1;

  const isDiaAvulsoFlexivel = !isModoSemana && quantPacote === 1;
  const isPackDiasFixo = !isModoSemana && quantPacote > 1;

  const calcularSelecaoInicial = (pac: Pacote | null): string[] => {
    if (!pac || datasDisponiveis.length === 0) return [];
    if (
      pac.tipo === "semana" &&
      totalSemanasDisponiveis > 0 &&
      (pac.quantidade || 1) >= totalSemanasDisponiveis
    ) {
      return [...datasDisponiveis];
    }
    return [];
  };

  useEffect(() => {
    if (
      pacoteSelecionado?.tipo === "semana" &&
      totalSemanasDisponiveis > 0 &&
      (pacoteSelecionado.quantidade || 1) >= totalSemanasDisponiveis &&
      diasSelecionados.length === 0
    ) {
      setDiasSelecionados([...datasDisponiveis]);
    }
  }, [pacoteSelecionado, totalSemanasDisponiveis, datasDisponiveis]);

  const trocarPacote = (novoPac: Pacote) => {
    setPacoteSelecionado(novoPac);
    setVarianteSelecionada(novoPac.variantes?.[0] || null);
    setDiasSelecionados(calcularSelecaoInicial(novoPac));
  };

  const trocarVariante = (novaVar: Variante) => {
    setVarianteSelecionada(novaVar);
    if (pacoteSelecionado?.tipo === "dia") {
      setDiasSelecionados([]);
    }
  };

  const getSemanasSelecionadas = () => {
    const segundas = new Set<string>();
    diasSelecionados.forEach((d) => {
      segundas.add(getMondayIso(d));
    });
    return Array.from(segundas).sort();
  };

  const resumoDatasSelecionadas = React.useMemo(() => {
    if (diasSelecionados.length === 0) return [];
    const sorted = [...diasSelecionados].sort();

    if (isModoSemana) {
      const porSemana = new Map<string, string[]>();
      sorted.forEach((iso) => {
        const mon = getMondayIso(iso);
        if (!porSemana.has(mon)) porSemana.set(mon, []);
        porSemana.get(mon)!.push(iso);
      });

      return Array.from(porSemana.values()).map((dias) => {
        const inicio = formatShortDate(dias[0], isEn);
        const fim = formatShortDate(dias[dias.length - 1], isEn);
        const labelIntervalo =
          dias.length > 1 ? `${inicio} – ${fim}` : inicio;
        return `${labelIntervalo} (${dias.length} ${
          isEn
            ? dias.length === 1
              ? "day"
              : "days"
            : dias.length === 1
            ? "dia"
            : "dias"
        })`;
      });
    }

    return sorted.map((iso) => formatShortDate(iso, isEn));
  }, [diasSelecionados, isModoSemana, isEn]);

  const handleDiaClick = (data: string) => {
    if (isEmBreve) return;

    const janelaAtual = calcularJanelaLisboa(horaLimiteVespera);
    setJanelaTempo(janelaAtual);

    if (!pacoteSelecionado) return;
    if (data < janelaAtual.dataMinimaReservavelISO) return;
    if (!datasDisponiveis.includes(data)) return;

    const startMondayStr = getMondayIso(data);
    const diasDestaSemana = semanasDisponiveisMap.get(startMondayStr) || [];

    if (!isModoSemana) {
      if (isPackDiasFixo && diasDestaSemana.length === quantPacote) {
        const semanaJaSelecionada = diasDestaSemana.every((d) =>
          diasSelecionados.includes(d)
        );
        if (semanaJaSelecionada) setDiasSelecionados([]);
        else setDiasSelecionados([...diasDestaSemana].sort());
        return;
      }

      if (diasSelecionados.includes(data)) {
        setDiasSelecionados((prev) => prev.filter((d) => d !== data));
      } else {
        if (isPackDiasFixo && diasSelecionados.length >= quantPacote) return;
        setDiasSelecionados((prev) => [...prev, data].sort());
      }
    } else {
      const limiteSemanas = Math.min(
        pacoteSelecionado.quantidade || 1,
        totalSemanasDisponiveis || pacoteSelecionado.quantidade || 1
      );
      const semanasAtuais = getSemanasSelecionadas();
      if (diasDestaSemana.length === 0) return;

      if (semanasAtuais.includes(startMondayStr)) {
        setDiasSelecionados((prev) =>
          prev.filter((d) => !diasDestaSemana.includes(d))
        );
      } else if (limiteSemanas === 1) {
        setDiasSelecionados([...diasDestaSemana].sort());
      } else if (semanasAtuais.length < limiteSemanas) {
        setDiasSelecionados((prev) =>
          Array.from(new Set([...prev, ...diasDestaSemana])).sort()
        );
      } else {
        const semanaARemover = semanasAtuais[0];
        const diasARemover = semanasDisponiveisMap.get(semanaARemover) || [];
        setDiasSelecionados((prev) =>
          Array.from(
            new Set([
              ...prev.filter((d) => !diasARemover.includes(d)),
              ...diasDestaSemana,
            ])
          ).sort()
        );
      }
    }
  };

  const nextMonth = () =>
    setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() + 1, 1));
  const prevMonth = () =>
    setMesAtual(new Date(mesAtual.getFullYear(), mesAtual.getMonth() - 1, 1));

  const gerarGrelhaMes = () => {
    const ano = mesAtual.getFullYear();
    const mes = mesAtual.getMonth();
    const primeiroDia = new Date(ano, mes, 1).getDay();
    const offset = primeiroDia === 0 ? 6 : primeiroDia - 1;
    const diasNoMes = new Date(ano, mes + 1, 0).getDate();

    const celulas: {
      vazio?: boolean;
      dia?: number;
      iso?: string;
      disponivel?: boolean;
      selecionado?: boolean;
    }[] = [];

    for (let i = 0; i < offset; i++) celulas.push({ vazio: true });
    for (let d = 1; d <= diasNoMes; d++) {
      const iso = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(
        d
      ).padStart(2, "0")}`;
      celulas.push({
        dia: d,
        iso,
        disponivel: datasDisponiveis.includes(iso),
        selecionado: diasSelecionados.includes(iso),
      });
    }
    return celulas;
  };

  const calculoSazonal = React.useMemo(() => {
    if (!isSazonalAuto || !pacoteSelecionado) return null;

    if (diasSelecionados.length === 0) {
      const mesCalendario = mesAtual.getMonth() + 1;
      const varMes = resolverVarianteParaMes(pacoteSelecionado, mesCalendario);
      return {
        precoUnitarioTotalPorCrianca: precoEfetivoVariante(varMes),
        varianteAtual: varMes,
        variantesUsadas: [varMes],
        detalheEpocas: [] as { variante: Variante; count: number }[],
      };
    }

    const unidadesDatas = isModoSemana
      ? getSemanasSelecionadas()
      : [...diasSelecionados].sort();

    let somaPorCrianca = 0;
    const mapaContagem = new Map<
      string,
      { variante: Variante; count: number }
    >();

    unidadesDatas.forEach((iso) => {
      const mes = parseIsoLocal(iso).getMonth() + 1;
      const v = resolverVarianteParaMes(pacoteSelecionado, mes);
      somaPorCrianca += precoEfetivoVariante(v);
      const prev = mapaContagem.get(v.nome);
      if (prev) prev.count += 1;
      else mapaContagem.set(v.nome, { variante: v, count: 1 });
    });

    const listaUsadas = Array.from(mapaContagem.values());
    return {
      precoUnitarioTotalPorCrianca: somaPorCrianca,
      varianteAtual: listaUsadas[0]?.variante || pacoteSelecionado.variantes[0],
      variantesUsadas: listaUsadas.map((x) => x.variante),
      detalheEpocas: listaUsadas,
    };
  }, [
    isSazonalAuto,
    pacoteSelecionado,
    diasSelecionados,
    mesAtual,
    isModoSemana,
  ]);

  const varianteEfetiva = isSazonalAuto
    ? calculoSazonal?.varianteAtual || varianteSelecionada
    : varianteSelecionada;

  const precoBase = isSazonalAuto
    ? calculoSazonal?.precoUnitarioTotalPorCrianca || 0
    : varianteSelecionada?.preco !== undefined &&
      varianteSelecionada?.preco !== null
    ? precoEfetivoVariante(varianteSelecionada)
    : precoEfetivoCampo(campo);

  const multiplicadorPrecoBase = isSazonalAuto
    ? 1
    : isModoSemana
    ? 1
    : isDiaAvulsoFlexivel
    ? Math.max(1, diasSelecionados.length)
    : 1;

  const totalUnidadesTempo = isModoSemana
    ? quantPacote
    : isDiaAvulsoFlexivel
    ? Math.max(1, diasSelecionados.length)
    : quantPacote;

  const diasReferenciaSemana = React.useMemo(() => {
    const semanas = Array.from(semanasDisponiveisMap.values());
    if (semanas.length === 0) return 5;
    const alvo = Math.min(quantPacote, semanas.length);
    return semanas
      .slice(0, alvo)
      .reduce((acc, lista) => acc + lista.length, 0);
  }, [semanasDisponiveisMap, quantPacote]);

  const totalDiasReais =
    diasSelecionados.length > 0
      ? diasSelecionados.length
      : pacoteSelecionado?.dias_equivalentes
      ? Number(pacoteSelecionado.dias_equivalentes)
      : isModoSemana
      ? diasReferenciaSemana
      : quantPacote;

  const subtotalPrograma = precoBase * multiplicadorPrecoBase * quantidade;

  const promocoesAtivasHoje = descontosCampo.filter((d) => {
    if (d.ativo === false) return false;
    if (d.data_inicio && todayLisbonISO < d.data_inicio) return false;
    if (d.data_fim && todayLisbonISO > d.data_fim) return false;
    return true;
  });

  let valorDesconto = 0;
  let nomeDescontoAplicado = "";

  const candidatosDesconto = promocoesAtivasHoje
    .map((d) => {
      const minCriancas =
        d.min_criancas !== undefined
          ? Number(d.min_criancas)
          : !d.min_dias && !d.data_fim
          ? 2
          : 1;
      const minDias = d.min_dias !== undefined ? Number(d.min_dias) : 1;

      if (quantidade < minCriancas) return null;
      if (totalDiasReais < minDias) return null;

      let poupanca = 0;
      if (d.preco_por_dia !== undefined && d.preco_por_dia !== null) {
        const novoSubtotal =
          Number(d.preco_por_dia) * totalDiasReais * quantidade;
        poupanca = Math.max(0, subtotalPrograma - novoSubtotal);
      } else if (Number(d.percentagem) > 0) {
        poupanca = subtotalPrograma * (Number(d.percentagem) / 100);
      }

      if (poupanca <= 0.009) return null;

      return {
        regra: d,
        poupanca,
        label: isEn && d.nome_en ? d.nome_en : d.nome,
      };
    })
    .filter(Boolean) as { regra: Desconto; poupanca: number; label: string }[];

  if (candidatosDesconto.length > 0) {
    const melhor = candidatosDesconto.reduce((best, curr) =>
      curr.poupanca > best.poupanca ? curr : best
    );
    valorDesconto = melhor.poupanca;
    nomeDescontoAplicado = melhor.label;
  }

  const promoDesbloqueavel =
    valorDesconto === 0
      ? promocoesAtivasHoje.find(
          (d) =>
            (d.min_criancas ?? 1) > quantidade &&
            (Boolean(d.data_fim) ||
              Boolean(d.preco_por_dia) ||
              Number(d.percentagem) > 0)
        ) || null
      : null;

  let custoAlojamentoUnit = 0;
  if (alojamentoSelecionado) {
    const pAloj = Number(alojamentoSelecionado.preco) || 0;
    custoAlojamentoUnit =
      alojamentoSelecionado.tipo === "fixo" ? pAloj : pAloj * totalUnidadesTempo;
  }

  const valSeguro = Number(campo.extra_seguro) || 0;
  const custoSeguroUnit = extraSeguro
    ? campo.tipo_extra_seguro === "diario"
      ? valSeguro * totalUnidadesTempo
      : valSeguro
    : 0;

  // Mesma opção de transporte que o checkout/servidor cobram (pontos de
  // recolha da flexibilidade, com fallback legado extra_transporte).
  const opcaoTransportePadrao = opcoesTransporte(campo)[0];
  const valTransporte = Number(opcaoTransportePadrao?.preco) || 0;
  const custoTransporteUnit = extraTransporte
    ? custoTransporte(opcaoTransportePadrao, totalUnidadesTempo)
    : 0;

  const taxaMatriculaUnit = Number(campo.taxa_matricula) || 0;
  const taxaMaterialUnit = Number(campo.taxa_material) || 0;

  const totalExtrasPorCrianca =
    custoAlojamentoUnit +
    custoSeguroUnit +
    custoTransporteUnit +
    taxaMatriculaUnit +
    taxaMaterialUnit;

  const precoTotal = Math.max(
    0,
    subtotalPrograma - valorDesconto + totalExtrasPorCrianca * quantidade
  );

  const SemanasCount = getSemanasSelecionadas().length;
  const semanasAlvo = Math.min(
    quantPacote,
    totalSemanasDisponiveis || quantPacote
  );
  const escolhasCompletas =
    datasDisponiveis.length === 0
      ? true
      : !isModoSemana
      ? isDiaAvulsoFlexivel
        ? diasSelecionados.length >= 1
        : diasSelecionados.length === quantPacote
      : SemanasCount === semanasAlvo;

  const vagasTotais = campo.vagas_totais;
  const isEsgotado = vagasTotais !== null && Number(vagasTotais) <= 0;
  const disabledReserva =
    isEmBreve ||
    !pacoteSelecionado ||
    !varianteEfetiva ||
    isEsgotado ||
    !escolhasCompletas;

  const tituloPacoteLocal =
    isEn && pacoteSelecionado?.titulo_en
      ? pacoteSelecionado.titulo_en
      : pacoteSelecionado?.titulo;

  const nomeProgramaCompleto = React.useMemo(() => {
    if (!pacoteSelecionado) return "";
    if (isSazonalAuto && calculoSazonal) {
      const nomesEpocas = calculoSazonal.variantesUsadas
        .map((v) => (isEn && v.nome_en ? v.nome_en : v.nome))
        .join(" + ");
      return `${tituloPacoteLocal || ""} (${nomesEpocas})`.trim();
    }
    const nomeVarLocal =
      isEn && varianteSelecionada?.nome_en
        ? varianteSelecionada.nome_en
        : varianteSelecionada?.nome;
    return `${tituloPacoteLocal || ""} ${
      (pacoteSelecionado?.variantes?.length || 0) > 1 && varianteSelecionada
        ? `(${nomeVarLocal})`
        : ""
    }`.trim();
  }, [
    pacoteSelecionado,
    isSazonalAuto,
    calculoSazonal,
    tituloPacoteLocal,
    varianteSelecionada,
    isEn,
  ]);

  const buildCheckoutParams = () => {
    const params = new URLSearchParams();
    params.set("quantidade_criancas", quantidade.toString());
    params.set(
      "turno",
      JSON.stringify({
        id: pacoteSelecionado?.id,
        nome: nomeProgramaCompleto,
        dias_soltos: diasSelecionados,
        data_inicio:
          diasSelecionados[0] ||
          calendario.data_inicio ||
          calcularJanelaLisboa(horaLimiteVespera).dataMinimaReservavelISO,
        preco: precoBase,
        variante_nome: varianteSelecionada?.nome || null,
        tipo: pacoteSelecionado?.tipo,
        quantidade: totalUnidadesTempo,
        multiplicador: multiplicadorPrecoBase,
      })
    );

    if (alojamentoSelecionado) {
      params.set(
        "alojamento",
        JSON.stringify({
          id: alojamentoSelecionado.id,
          nome:
            isEn && alojamentoSelecionado.nome_en
              ? alojamentoSelecionado.nome_en
              : alojamentoSelecionado.nome,
          custoUnit: custoAlojamentoUnit,
        })
      );
    }

    if (extraSeguro) params.set("ext_seguro", "true");
    if (extraTransporte) params.set("ext_transporte", "true");
    if (valorDesconto > 0) {
      params.set("desconto_valor", valorDesconto.toFixed(2));
      params.set("desconto_nome", nomeDescontoAplicado);
    }
    if (isEmailMode) params.set("modo", "email");

    if (perguntasParsed.length > 0) {
      params.set("opcoes_participantes", JSON.stringify(opcoesParticipantes));
    }

    return params;
  };

  const [carrinhoAdicionado, setCarrinhoAdicionado] = useState(false);
  const adicionarCarrinho = () => {
    if (disabledReserva || isEmBreve || isExternalLinkMode) return;
    adicionarAoCarrinho({
      campoId: campo.id,
      nome: isEn && campo.nome_en ? campo.nome_en : campo.nome,
      imagem: campo.imagem || null,
      precoTotal,
      checkoutParams: buildCheckoutParams().toString(),
    });
    setCarrinhoAdicionado(true);
  };

  const handleReservar = () => {
    if (disabledReserva || isEmBreve) return;

    const janelaAtual = calcularJanelaLisboa(horaLimiteVespera);
    setJanelaTempo(janelaAtual);

    const algumDiaExpirou = diasSelecionados.some(
      (d) => d < janelaAtual.dataMinimaReservavelISO
    );
    if (algumDiaExpirou) {
      setDiasSelecionados((prev) =>
        prev.filter((d) => d >= janelaAtual.dataMinimaReservavelISO)
      );
      return;
    }

    if (isExternalLinkMode) {
      if (!externalLinkUrl) {
        alert(
          isEn
            ? "External link not configured."
            : "O organizador ainda não configurou o link externo."
        );
        return;
      }
      setShowLeadModal(true);
      return;
    }

    const params = buildCheckoutParams();
    router.push(`/${lang}/checkout/${campo.id}?${params.toString()}`);
  };

  const submitExternalLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isEmBreve || !leadForm.nome || !leadForm.email || !externalLinkUrl) return;
    setSubmittingLead(true);
    let newWindow: Window | null = null;
    try {
      newWindow = window.open("about:blank", "_blank");
    } catch {}
    try {
      // Registo + validação forte server-side; só depois sai para fora.
      const res = await fetch("/api/leads-externas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campoId: campo.id,
          nome: leadForm.nome,
          email: leadForm.email,
          telefone: leadForm.telefone,
          turno: nomeProgramaCompleto,
          datas: resumoDatasSelecionadas.join(", "),
          dataFim: diasSelecionados[diasSelecionados.length - 1] || calendario.data_fim || undefined,
          precoTotal,
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (newWindow) newWindow.close();
        alert(data.error || (isEn ? "Please check your details." : "Verifique os seus dados."));
        return;
      }
      fetch("/api/notificar-reserva", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead: leadForm,
          campoNome: campo.nome,
          parceiroEmail: contratoData.emailReservas || "info@hellocamp.pt",
          lang,
        }),
      }).catch(() => {});
      const destino = data.url || externalLinkUrl;
      if (newWindow) newWindow.location.href = destino;
      else window.location.href = destino;
      setShowLeadModal(false);
    } catch {
      if (newWindow) newWindow.close();
      alert(isEn ? "Something went wrong. Please try again." : "Algo correu mal. Tente novamente.");
    } finally {
      setSubmittingLead(false);
    }
  };

  return (
    <ReservaContext.Provider
      value={{
        isEn,
        isEmBreve,
        campo,
        pacotes,
        pacoteSelecionado,
        setPacoteSelecionado: trocarPacote,
        varianteSelecionada: varianteEfetiva,
        setVarianteSelecionada: trocarVariante,
        isSazonalAuto,
        calculoSazonal,
        opcoesAlojamento,
        alojamentoSelecionado,
        setAlojamentoSelecionado,
        custoAlojamentoUnit,
        quantidade,
        setQuantidade,
        diasSelecionados,
        setDiasSelecionados,
        resumoDatasSelecionadas,
        isModoSemana,
        mesAtual,
        nextMonth,
        prevMonth,
        handleDiaClick,
        extraSeguro,
        setExtraSeguro,
        valSeguro,
        custoSeguro: custoSeguroUnit * quantidade,
        extraTransporte,
        setExtraTransporte,
        valTransporte,
        custoTransporte: custoTransporteUnit * quantidade,
        taxaMatriculaTotal: taxaMatriculaUnit * quantidade,
        taxaMaterialTotal: taxaMaterialUnit * quantidade,
        valorDesconto,
        nomeDescontoAplicado,
        promoDesbloqueavel,
        subtotalPrograma,
        precoTotal,
        precoBase,
        isEsgotado,
        disabledReserva,
        handleReservar,
        adicionarCarrinho,
        carrinhoAdicionado,
        lang,
        isEmailMode,
        isExternalLinkMode,
        externalLinkUrl,
        getSemanasSelecionadas,
        grelhaDias: gerarGrelhaMes(),
        nomesDiasCurto: isEn
          ? ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
          : ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"],
        escolhasCompletas,
        showLeadModal,
        setShowLeadModal,
        leadForm,
        setLeadForm,
        submitExternalLead,
        submittingLead,
        isDiaAvulsoFlexivel,
        multiplicadorPrecoBase,
        isPackDiasFixo,
        quantPacote: isModoSemana ? semanasAlvo : quantPacote,
        nomeProgramaCompleto,
        perguntasParsed,
        opcoesParticipantes,
        handleOpcaoChange,
        horaLimiteVespera,
        jaPassouHoraLimiteHoje,
        dataMinimaReservavelISO,
      }}
    >
      {children}
    </ReservaContext.Provider>
  );
}

// =========================================================================
// COMPONENTE: ZONA INTERATIVA DE SELEÇÃO DE PREÇOS, DATAS E OPÇÕES
// =========================================================================
export function SeletorOpcoes() {
  const ctx = useContext(ReservaContext);
  const [openCustomDropdown, setOpenCustomDropdown] = useState<string | null>(
    null
  );

  if (!ctx) return null;

  // Se estiver em modo Pré-Lançamento sem pacotes definidos, mostra cartão informativo
  if (ctx.isEmBreve && ctx.pacotes.length === 0) {
    return (
      <div
        className="bg-amber-50 p-6 md:p-8 rounded-2xl border-2 border-amber-300 relative z-20 space-y-3"
        id="reserva"
      >
        <span className="inline-block bg-amber-500 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-md">
           {ctx.isEn ? "Registrations Opening Soon" : "Inscrições em Breve"}
        </span>
        <h2 className="text-xl md:text-2xl font-black text-slate-900 m-0">
          {ctx.isEn
            ? "Dates & Pricing Coming Soon"
            : "Datas e Valores Brevemente Disponíveis"}
        </h2>
        <p className="text-xs md:text-sm text-slate-700 leading-relaxed m-0 font-medium">
          {ctx.isEn
            ? "The organizer is currently finalizing the official schedule and fees for this program. Save this camp to your favorites or send a message below to be notified as soon as registrations open."
            : "A entidade organizadora está a ultimar os turnos e valores oficiais para esta edição. Guarde este campo nos seus favoritos ou envie uma mensagem no formulário abaixo para ser avisado assim que abrirem as inscrições."}
        </p>
        <PreReservaForm campoId={ctx.campo.id} lang={ctx.lang} />
      </div>
    );
  }

  if (ctx.pacotes.length === 0) return null;

  const escolhasFeitas =
    ctx.pacoteSelecionado?.tipo === "dia"
      ? ctx.diasSelecionados.length
      : ctx.getSemanasSelecionadas().length;

  const faltam = Math.max(0, ctx.quantPacote - escolhasFeitas);

  const mesesNomes = ctx.isEn
    ? [
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
      ]
    : [
        "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
        "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
      ];

  return (
    <div
      className="bg-white p-6 md:p-8 rounded-[2rem] shadow-sm border border-slate-200 relative z-20 space-y-8"
      id="reserva"
    >
      {ctx.isEmBreve && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex items-center gap-3">
          <Clock className="h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="text-xs font-bold text-amber-950 m-0">
            {ctx.isEn
              ? "Preview Mode: Registrations are not open yet. You can explore the program details and save it to your favorites."
              : "Modo Pré-Visualização: As inscrições ainda não estão abertas. Pode consultar o programa e guardar nos seus favoritos."}
          </p>
        </div>
      )}
      {ctx.isEmBreve && <PreReservaForm campoId={ctx.campo.id} lang={ctx.lang} />}

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <h2 className="text-2xl font-black text-slate-900 m-0 tracking-tight">
          {ctx.isEn ? "Configure your Booking" : "Configurar Inscrição e Preços"}
        </h2>

        {/* QUANTIDADE DE PARTICIPANTES */}
        <div className="flex items-center gap-3 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
          <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
             {ctx.isEn ? "Children:" : "Participantes:"}
          </span>
          <button
            type="button"
            onClick={() => ctx.setQuantidade(Math.max(1, ctx.quantidade - 1))}
            className="w-7 h-7 rounded-lg bg-white border border-slate-200 font-black text-slate-700 cursor-pointer"
          >
            -
          </button>
          <span className="font-black text-sm text-[#0E3A68] w-4 text-center">
            {ctx.quantidade}
          </span>
          <button
            type="button"
            onClick={() => ctx.setQuantidade(ctx.quantidade + 1)}
            className="w-7 h-7 rounded-lg bg-white border border-slate-200 font-black text-slate-700 cursor-pointer"
          >
            +
          </button>
        </div>
      </div>

      {ctx.valorDesconto > 0 ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <span className="text-xs font-black text-[#167524]">
            ✓ {ctx.nomeDescontoAplicado}{" "}
            {ctx.isEn ? "applied automatically!" : "aplicado automaticamente!"}
          </span>
          <span className="bg-[#167524] text-white text-xs font-black px-3 py-1 rounded-lg shrink-0">
            -{ctx.valorDesconto.toFixed(2)}€
          </span>
        </div>
      ) : ctx.promoDesbloqueavel ? (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl px-4 py-3 text-xs font-bold text-amber-950">
          {ctx.isEn && ctx.promoDesbloqueavel.nome_en
            ? ctx.promoDesbloqueavel.nome_en
            : ctx.promoDesbloqueavel.nome}{" "}
          —{" "}
          {ctx.isEn
            ? `Automatically applied for ${ctx.promoDesbloqueavel.min_criancas}+ children.`
            : `Aplicado automaticamente a partir de ${ctx.promoDesbloqueavel.min_criancas} participantes.`}
        </div>
      ) : null}

      {/* 1. ESCOLHA DO PACOTE DE DURAÇÃO */}
      <div>
        <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3">
          1.{" "}
          {ctx.isEn
            ? "Select Package / Duration"
            : "Escolha a Modalidade / Duração"}
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ctx.pacotes.map((pac: Pacote) => {
            const isSel = ctx.pacoteSelecionado?.id === pac.id;
            const titulo =
              ctx.isEn && pac.titulo_en ? pac.titulo_en : pac.titulo;
            const precoMinPac = Math.min(
              ...pac.variantes.map((v) => precoEfetivoVariante(v))
            );
            const pacSazonal = isPacoteComTarifaSazonal(pac);
            return (
              <button
                key={pac.id}
                type="button"
                onClick={() => ctx.setPacoteSelecionado(pac)}
                className={`p-4 rounded-2xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isSel
                    ? "border-[#0E3A68] bg-blue-50/40 shadow-sm"
                    : "border-slate-200 hover:border-slate-300 bg-white"
                }`}
              >
                <div>
                  <span className="block text-sm font-black text-slate-900">
                    {titulo}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                    {pac.tipo === "semana"
                      ? `${pac.quantidade} ${
                          ctx.isEn ? "Week(s)" : "Semana(s)"
                        }`
                      : `${pac.quantidade} ${ctx.isEn ? "Day(s)" : "Dia(s)"}`}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  {pacSazonal && (
                    <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      {ctx.isEn ? "From" : "Desde"}
                    </span>
                  )}
                  <span className="text-lg font-black text-[#0E3A68]">
                    {precoMinPac === 0
                      ? ctx.isEn
                        ? "Free"
                        : "0€"
                      : `${precoMinPac}€`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. TABELA DE ÉPOCAS OU OPÇÕES DE ESCOLHA */}
      {ctx.pacoteSelecionado &&
        ctx.pacoteSelecionado.variantes &&
        ctx.pacoteSelecionado.variantes.length > 1 && (
          <div>
            {ctx.isSazonalAuto ? (
              <>
                <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3">
                  2.{" "}
                  {ctx.isEn
                    ? "Seasonal Rates (Applied Automatically by Calendar Date)"
                    : "Tarifário por Época (Aplicado Automaticamente pelo Calendário)"}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ctx.pacoteSelecionado.variantes.map(
                    (v: Variante, idx: number) => {
                      const nomeV =
                        ctx.isEn && v.nome_en ? v.nome_en : v.nome;
                      const isAtiva = ctx.calculoSazonal?.variantesUsadas?.some(
                        (vu: Variante) => vu.nome === v.nome
                      );
                      return (
                        <div
                          key={idx}
                          className={`p-3.5 rounded-xl border flex items-center justify-between gap-2 transition-colors ${
                            isAtiva
                              ? "border-[#0E3A68] bg-blue-50/40"
                              : "border-slate-200 bg-slate-50/70"
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                isAtiva ? "bg-[#0E3A68]" : "bg-slate-300"
                              }`}
                            />
                            <span className="text-xs font-bold text-slate-700">
                              {nomeV}
                            </span>
                          </div>
                          <PrecoVariante v={v} isEn={ctx.isEn} cor="text-[#0E3A68]" />
                        </div>
                      );
                    }
                  )}
                </div>
              </>
            ) : (
              <>
                <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3">
                  2. {ctx.isEn ? "Select Option" : "Escolha a Opção"}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ctx.pacoteSelecionado.variantes.map(
                    (v: Variante, idx: number) => {
                      const isVarSel = ctx.varianteSelecionada?.nome === v.nome;
                      const nomeV = ctx.isEn && v.nome_en ? v.nome_en : v.nome;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => ctx.setVarianteSelecionada(v)}
                          className={`p-3.5 rounded-xl border text-left cursor-pointer flex items-center justify-between gap-2 ${
                            isVarSel
                              ? "border-[#167524] bg-emerald-50/50 font-black"
                              : "border-slate-200 bg-slate-50 hover:bg-white font-bold"
                          }`}
                        >
                          <span className="text-xs text-slate-800">{nomeV}</span>
                          <PrecoVariante v={v} isEn={ctx.isEn} cor="text-[#167524]" />
                        </button>
                      );
                    }
                  )}
                </div>
              </>
            )}
          </div>
        )}

      {/* 3. CALENDÁRIO INTERATIVO DE SELEÇÃO DE SEMANAS / DIAS */}
      {!ctx.isEmBreve && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <label className="text-[11px] font-black uppercase tracking-widest text-slate-400">
              {" "}
              {ctx.isEn
                ? "Select Your Dates on the Calendar"
                : "Selecione os Dias / Semanas no Calendário"}
            </label>
            <span
              className={`text-xs font-black px-3 py-1 rounded-lg ${
                ctx.escolhasCompletas
                  ? "bg-emerald-50 text-[#167524] border border-emerald-200"
                  : "bg-amber-50 text-amber-800 border border-amber-200"
              }`}
            >
              {ctx.escolhasCompletas
                ? ctx.isEn
                  ? `✓ ${ctx.diasSelecionados.length} Day(s) Selected`
                  : `✓ ${ctx.diasSelecionados.length} Dia(s) Selecionado(s)`
                : ctx.isEn
                ? `Select ${faltam} ${
                    ctx.pacoteSelecionado?.tipo === "semana"
                      ? "week(s)"
                      : "day(s)"
                  }`
                : `Selecione ${faltam} ${
                    ctx.pacoteSelecionado?.tipo === "semana"
                      ? "semana(s)"
                      : "dia(s)"
                  }`}
            </span>
          </div>

          {ctx.pacoteSelecionado?.tipo === "semana" && (
            <p className="text-[11px] font-bold text-slate-500 mt-0 mb-3">
              {ctx.isEn
                ? "Tip: Clicking any day automatically selects the entire week."
                : "Dica: Ao clicar num dia, toda a semana correspondente é selecionada automaticamente."}
            </p>
          )}

          <div className="bg-slate-50 p-5 rounded-2xl border border-slate-200">
            <div className="flex items-center justify-between mb-4">
              <button
                type="button"
                onClick={ctx.prevMonth}
                className="w-9 h-9 rounded-xl bg-white border border-slate-200 font-black text-slate-700 cursor-pointer hover:bg-slate-100"
              >
                &larr;
              </button>
              <span className="text-sm font-black uppercase tracking-widest text-slate-900">
                {mesesNomes[ctx.mesAtual.getMonth()]}{" "}
                {ctx.mesAtual.getFullYear()}
              </span>
              <button
                type="button"
                onClick={ctx.nextMonth}
                className="w-9 h-9 rounded-xl bg-white border border-slate-200 font-black text-slate-700 cursor-pointer hover:bg-slate-100"
              >
                &rarr;
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center mb-2">
              {ctx.nomesDiasCurto.map((d: string) => (
                <span
                  key={d}
                  className="text-[10px] font-black uppercase text-slate-400"
                >
                  {d}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {ctx.grelhaDias.map((cel: any, i: number) => {
                if (cel.vazio) return <div key={`v-${i}`} className="h-10" />;
                return (
                  <button
                    key={cel.iso}
                    type="button"
                    disabled={!cel.disponivel}
                    onClick={() => ctx.handleDiaClick(cel.iso)}
                    className={`h-10 rounded-xl text-xs font-black transition-all ${
                      cel.selecionado
                        ? "bg-[#0E3A68] text-white shadow-md scale-105 cursor-pointer"
                        : cel.disponivel
                        ? "bg-white border border-slate-200 text-slate-800 hover:border-[#0E3A68] cursor-pointer"
                        : "bg-slate-100 text-slate-300 cursor-not-allowed line-through"
                    }`}
                  >
                    {cel.dia}
                  </button>
                );
              })}
            </div>

            {ctx.horaLimiteVespera && (
              <p className="text-[11px] font-medium text-slate-500 mt-3 mb-0 text-right">
                ⏰{" "}
                {ctx.isEn
                  ? `Bookings close at ${ctx.horaLimiteVespera} (Lisbon time) on the day before.`
                  : `Reservas até às ${ctx.horaLimiteVespera} (hora de Lisboa) da véspera.`}
              </p>
            )}
          </div>
        </div>
      )}

      {/* 4. OPÇÕES DE ALOJAMENTO EXTRA */}
      {ctx.opcoesAlojamento && ctx.opcoesAlojamento.length > 0 && (
        <div className="pt-4 border-t border-slate-100">
          <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400 mb-3">
            {" "}
            {ctx.isEn
              ? "Accommodation Option (Optional)"
              : "Opção de Alojamento (Opcional)"}
          </label>
          <div className="space-y-2.5">
            <label
              onClick={() => ctx.setAlojamentoSelecionado(null)}
              className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer ${
                !ctx.alojamentoSelecionado
                  ? "border-[#0E3A68] bg-blue-50/30 font-black"
                  : "border-slate-200 bg-slate-50 font-bold"
              }`}
            >
              <span className="text-xs text-slate-800">
                {ctx.isEn
                  ? "Day Camp Only (No extra accommodation)"
                  : "Sem alojamento extra (Regime Base)"}
              </span>
              <span className="text-xs text-slate-500">0€</span>
            </label>

            {ctx.opcoesAlojamento.map((aloj: OpcaoAlojamento) => {
              const isAlojSel = ctx.alojamentoSelecionado?.id === aloj.id;
              const nomeAloj =
                ctx.isEn && aloj.nome_en ? aloj.nome_en : aloj.nome;
              return (
                <label
                  key={aloj.id}
                  onClick={() => ctx.setAlojamentoSelecionado(aloj)}
                  className={`flex items-center justify-between p-3.5 rounded-xl border cursor-pointer ${
                    isAlojSel
                      ? "border-[#0E3A68] bg-blue-50/40 font-black"
                      : "border-slate-200 bg-white font-bold"
                  }`}
                >
                  <span className="text-xs text-slate-900">{nomeAloj}</span>
                  <span className="text-xs font-black text-[#0E3A68]">
                    +{aloj.preco}€ /{" "}
                    {aloj.tipo === "semana"
                      ? ctx.isEn
                        ? "week"
                        : "semana"
                      : aloj.tipo === "dia"
                      ? ctx.isEn
                        ? "night"
                        : "noite"
                      : "fixo"}
                  </span>
                </label>
              );
            })}
          </div>
        </div>
      )}

      {/* 5. PERGUNTAS DE ESCOLHA MÚLTIPLA */}
      {ctx.perguntasParsed && ctx.perguntasParsed.length > 0 && (
        <div className="pt-4 border-t border-slate-100 space-y-5">
          <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400">
            {" "}
            {ctx.isEn ? "Participant Preferences" : "Opções por Participante"}
          </label>
          {Array.from({ length: ctx.quantidade }).map((_, idx) => {
            const pNum = idx + 1;
            return (
              <div
                key={pNum}
                className="bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3"
              >
                <span className="block text-xs font-black text-[#0E3A68]">
                   {ctx.isEn ? `Participant ${pNum}` : `Participante ${pNum}`}
                </span>
                {ctx.perguntasParsed.map((perg: any, pIdx: number) => {
                  const valorAtual =
                    ctx.opcoesParticipantes[pNum]?.[perg.titulo] ||
                    perg.opcoes[0];
                  const dropKey = `p_${pNum}_${pIdx}`;
                  return (
                    <div key={pIdx} className="relative">
                      <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
                        {perg.titulo}
                      </label>
                      <div
                        onClick={() =>
                          setOpenCustomDropdown(
                            openCustomDropdown === dropKey ? null : dropKey
                          )
                        }
                        className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-800 cursor-pointer flex justify-between items-center"
                      >
                        <span>{valorAtual}</span>
                        <span className="text-[10px] text-slate-400">▼</span>
                      </div>
                      {openCustomDropdown === dropKey && (
                        <div className="absolute top-[calc(100%+4px)] left-0 w-full bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
                          {perg.opcoes.map((op: string) => (
                            <div
                              key={op}
                              onClick={() => {
                                ctx.handleOpcaoChange(pNum, perg.titulo, op);
                                setOpenCustomDropdown(null);
                              }}
                              className="p-3 text-xs font-bold hover:bg-blue-50 cursor-pointer border-b border-slate-50 last:border-0"
                            >
                              {op}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {/* 6. SUPLEMENTOS OPCIONAIS */}
      {(ctx.valSeguro > 0 || ctx.valTransporte > 0) && (
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <label className="block text-[11px] font-black uppercase tracking-widest text-slate-400">
             {ctx.isEn ? "Optional Supplements" : "Suplementos Opcionais"}
          </label>
          {ctx.valSeguro > 0 && (
            <label className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={ctx.extraSeguro}
                  onChange={(e) => ctx.setExtraSeguro(e.target.checked)}
                  className="w-4 h-4 accent-[#0E3A68]"
                />
                <span className="text-xs font-black text-slate-800">
                   {ctx.isEn ? "Extra Insurance" : "Seguro Opcional"}
                </span>
              </div>
              <span className="text-xs font-black text-[#0E3A68]">
                +{ctx.valSeguro}€
              </span>
            </label>
          )}
          {ctx.valTransporte > 0 && (
            <label className="flex items-center justify-between p-4 rounded-2xl border border-slate-200 bg-slate-50 cursor-pointer">
              <div className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={ctx.extraTransporte}
                  onChange={(e) => ctx.setExtraTransporte(e.target.checked)}
                  className="w-4 h-4 accent-[#0E3A68]"
                />
                <span className="text-xs font-black text-slate-800">
                   {ctx.isEn ? "Transport / Transfer" : "Transporte / Transfer"}
                </span>
              </div>
              <span className="text-xs font-black text-[#0E3A68]">
                +{ctx.valTransporte}€
              </span>
            </label>
          )}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// COMPONENTE: CAIXA DE RESUMO LATERAL (STICKY)
// =========================================================================
export function CaixaResumo() {
  const ctx = useContext(ReservaContext);
  if (!ctx) return null;

  let textoBotao = ctx.isEn ? "Book & Pay Now" : "Reservar Vaga Agora";
  if (ctx.isEmailMode)
    textoBotao = ctx.isEn ? "Request Booking" : "Pedir Reserva ao Campo";
  if (ctx.isExternalLinkMode)
    textoBotao = ctx.isEn
      ? "Go to Official Form ↗"
      : "Ir para Formulário Oficial ↗";
  if (ctx.isEmBreve)
    textoBotao = ctx.isEn
      ? "Registrations Opening Soon"
      : "Inscrições em Breve";

  return (
    <div className="bg-white p-6 md:p-8 rounded-[2rem] shadow-lg border border-slate-200">
      {ctx.isEmBreve && (
        <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 mb-5">
          <span className="block text-[10px] font-black uppercase tracking-widest text-amber-800 mb-0.5">
             {ctx.isEn ? "Coming Soon" : "Pré-Lançamento"}
          </span>
          <p className="text-xs font-bold text-amber-950 m-0">
            {ctx.isEn
              ? "Official dates and bookings will open shortly."
              : "As datas e inscrições oficiais abrirão em breve."}
          </p>
        </div>
      )}

      <div className="flex items-baseline justify-between border-b border-slate-100 pb-5 mb-5">
        <div>
          <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
            {ctx.isEn ? "Total Price" : "Valor Total"}
          </span>
          <div className="flex items-baseline gap-2">
            {ctx.isEmBreve && ctx.precoTotal <= 0 ? (
              <span className="text-2xl font-black text-amber-600">
                {ctx.isEn ? "TBD / Coming Soon" : "A Definir"}
              </span>
            ) : (
              <>
                <span className="text-3xl font-black text-[#0E3A68]">
                  {ctx.precoTotal.toFixed(2)}€
                </span>
                {ctx.valorDesconto > 0 && (
                  <span className="text-sm font-bold text-slate-400 line-through">
                    {(ctx.precoTotal + ctx.valorDesconto).toFixed(2)}€
                  </span>
                )}
              </>
            )}
          </div>
        </div>
        {!ctx.isEmBreve && (
          <span className="text-xs font-bold text-slate-500">
            {ctx.quantidade}{" "}
            {ctx.quantidade === 1
              ? ctx.isEn
                ? "child"
                : "participante"
              : ctx.isEn
              ? "children"
              : "participantes"}
          </span>
        )}
      </div>

      {ctx.pacotes.length > 0 && (
        <div className="space-y-3 text-xs mb-6">
          <div className="flex justify-between gap-2 font-bold text-slate-700">
            <div>
              <span className="block">{ctx.nomeProgramaCompleto}</span>
              {ctx.isSazonalAuto &&
              ctx.calculoSazonal?.detalheEpocas?.length > 0 ? (
                <span className="block text-[10px] font-semibold text-slate-400 mt-0.5">
                  {ctx.calculoSazonal.detalheEpocas
                    .map(
                      (item: any) =>
                        `${precoEfetivoVariante(item.variante).toFixed(2)}€ × ${
                          item.count
                        } ${
                          ctx.isModoSemana
                            ? ctx.isEn
                              ? "wk"
                              : "sem"
                            : ctx.isEn
                            ? "day(s)"
                            : "dia(s)"
                        }`
                    )
                    .join(" + ")}
                  {ctx.quantidade > 1
                    ? `× ${ctx.quantidade} ${
                        ctx.isEn ? "children" : "participantes"
                      }`
                    : ""}
                </span>
              ) : (
                <span className="text-[10px] font-semibold text-slate-400">
                  {ctx.isDiaAvulsoFlexivel && ctx.diasSelecionados.length > 0
                    ? `${ctx.precoBase.toFixed(2)}€ × ${
                        ctx.diasSelecionados.length
                      } ${ctx.isEn ? "day(s)" : "dia(s)"}`
                    : `${ctx.precoBase.toFixed(2)}€ / ${
                        ctx.isEn ? "participant" : "participante"
                      }`}
                  {ctx.quantidade > 1
                    ? `× ${ctx.quantidade} ${
                        ctx.isEn ? "children" : "participantes"
                      }`
                    : ""}
                </span>
              )}
            </div>
            <span className="shrink-0">{ctx.subtotalPrograma.toFixed(2)}€</span>
          </div>

          {ctx.resumoDatasSelecionadas.length > 0 && (
            <div className="bg-blue-50/50 border border-blue-100 rounded-xl p-3 space-y-1.5">
              <span className="block text-[10px] font-black uppercase tracking-widest text-[#0E3A68]">
                {" "}
                {ctx.isModoSemana
                  ? ctx.isEn
                    ? "Selected Week(s)"
                    : "Semana(s) Selecionada(s)"
                  : ctx.isEn
                  ? "Selected Dates"
                  : "Datas Selecionadas"}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {ctx.resumoDatasSelecionadas.map((label: string, idx: number) => (
                  <span
                    key={idx}
                    className="bg-white border border-blue-200 text-[#0E3A68] text-[11px] font-black px-2.5 py-1 rounded-lg"
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>
          )}

          {ctx.perguntasParsed && ctx.perguntasParsed.length > 0 && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2">
              <span className="block text-[10px] font-black uppercase tracking-widest text-slate-400">
                 {ctx.isEn ? "Selected Options" : "Opções Selecionadas"}
              </span>
              {Array.from({ length: ctx.quantidade }).map((_, idx) => {
                const pNum = idx + 1;
                const respostas = ctx.opcoesParticipantes[pNum] || {};
                return (
                  <div key={pNum} className="space-y-1 text-[11px]">
                    {ctx.quantidade > 1 && (
                      <span className="block font-black text-[#0E3A68]">
                        {" "}
                        {ctx.isEn
                          ? `Participant ${pNum}`
                          : `Participante ${pNum}`}
                      </span>
                    )}
                    {ctx.perguntasParsed.map((perg: any, pIdx: number) => {
                      const val = respostas[perg.titulo] || perg.opcoes[0] || "";
                      return (
                        <div
                          key={pIdx}
                          className="flex flex-col gap-0.5 text-slate-600"
                        >
                          <span className="text-[10px] font-semibold text-slate-400 leading-tight">
                            {perg.titulo}
                          </span>
                          <span className="font-black text-slate-800">
                            {val}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}

          {ctx.alojamentoSelecionado && (
            <div className="flex justify-between font-bold text-slate-600">
              <span> {ctx.alojamentoSelecionado.nome}</span>
              <span>
                +{(ctx.custoAlojamentoUnit * ctx.quantidade).toFixed(2)}€
              </span>
            </div>
          )}

          {ctx.extraSeguro && (
            <div className="flex justify-between font-bold text-slate-600">
              <span> Seguro</span>
              <span>+{ctx.custoSeguro.toFixed(2)}€</span>
            </div>
          )}

          {ctx.extraTransporte && (
            <div className="flex justify-between font-bold text-slate-600">
              <span> Transporte</span>
              <span>+{ctx.custoTransporte.toFixed(2)}€</span>
            </div>
          )}

          {ctx.taxaMatriculaTotal > 0 && (
            <div className="flex justify-between font-bold text-slate-600">
              <span> Taxa de Matrícula</span>
              <span>+{ctx.taxaMatriculaTotal.toFixed(2)}€</span>
            </div>
          )}

          {ctx.taxaMaterialTotal > 0 && (
            <div className="flex justify-between font-bold text-slate-600">
              <span> Taxa de Material</span>
              <span>+{ctx.taxaMaterialTotal.toFixed(2)}€</span>
            </div>
          )}

          {ctx.valorDesconto > 0 && (
            <div className="flex justify-between gap-2 font-black text-[#167524] bg-emerald-50 p-2.5 rounded-xl border border-emerald-200">
              <span> {ctx.nomeDescontoAplicado || "Desconto"}</span>
              <span className="shrink-0">-{ctx.valorDesconto.toFixed(2)}€</span>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        disabled={ctx.disabledReserva}
        onClick={ctx.handleReservar}
        className="w-full py-4 px-6 rounded-2xl font-black uppercase tracking-widest text-xs bg-[#e2a41d] hover:bg-[#d4991b] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed text-white shadow-md cursor-pointer transition-all"
      >
        {ctx.isEmBreve
          ? textoBotao
          : ctx.isEsgotado
          ? ctx.isEn
            ? "Sold Out"
            : "Esgotado"
          : !ctx.escolhasCompletas
          ? ctx.isEn
            ? "Select Dates on Calendar"
            : "Selecione as Datas no Calendário"
          : textoBotao}
      </button>

      {!ctx.isEmBreve && !ctx.isExternalLinkMode && (
        <button
          type="button"
          disabled={ctx.disabledReserva}
          onClick={ctx.adicionarCarrinho}
          className="w-full py-3.5 px-6 rounded-2xl font-black uppercase tracking-widest text-xs bg-white border-2 border-[#2563EB] text-[#2563EB] hover:bg-blue-50 disabled:opacity-40 cursor-pointer transition-all mt-3"
        >
          {ctx.carrinhoAdicionado
            ? ctx.isEn
              ? "✓ Added to cart"
              : "✓ Adicionado ao carrinho"
            : ctx.isEn
              ? "Add to cart"
              : "Adicionar ao carrinho"}
        </button>
      )}

      {/* MODAL PARA CAMPOS DE LINK EXTERNO */}
      {ctx.showLeadModal && !ctx.isEmBreve && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => ctx.setShowLeadModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 md:p-8 shadow-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-xl font-black text-slate-900 m-0 mb-2">
              {ctx.isEn
                ? "Continue to Official Registration"
                : "Avançar para o Formulário Oficial"}
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              {ctx.isEn
                ? "Enter your contact details to be redirected to the organizer's official form."
                : "Indique os seus dados de contacto para ser reencaminhado imediatamente para o formulário oficial do organizador."}
            </p>
            <form onSubmit={ctx.submitExternalLead} className="space-y-4">
              <input
                type="text"
                required
                placeholder={ctx.isEn ? "Parent Full Name *" : "Nome do Encarregado de Educação *"}
                value={ctx.leadForm.nome}
                onChange={(e) =>
                  ctx.setLeadForm({ ...ctx.leadForm, nome: e.target.value })
                }
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
              />
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  type="text"
                  placeholder={ctx.isEn ? "Child's Name" : "Nome do Participante"}
                  value={ctx.leadForm.nomeCrianca}
                  onChange={(e) =>
                    ctx.setLeadForm({
                      ...ctx.leadForm,
                      nomeCrianca: e.target.value,
                    })
                  }
                  className="col-span-2 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
                />
                <input
                  type="number"
                  min="3"
                  max="25"
                  placeholder={ctx.isEn ? "Age" : "Idade"}
                  value={ctx.leadForm.idadeCrianca}
                  onChange={(e) =>
                    ctx.setLeadForm({
                      ...ctx.leadForm,
                      idadeCrianca: e.target.value,
                    })
                  }
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-center"
                />
              </div>
              <input
                type="email"
                required
                placeholder="E-mail *"
                value={ctx.leadForm.email}
                onChange={(e) =>
                  ctx.setLeadForm({ ...ctx.leadForm, email: e.target.value })
                }
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
              />
              <input
                type="tel"
                required
                placeholder={ctx.isEn ? "Phone *" : "Telemóvel *"}
                value={ctx.leadForm.telefone}
                onChange={(e) =>
                  ctx.setLeadForm({ ...ctx.leadForm, telefone: e.target.value })
                }
                className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold"
              />
              <button
                type="submit"
                disabled={ctx.submittingLead}
                className="w-full py-4 bg-[#0E3A68] text-white font-black uppercase tracking-widest text-xs rounded-xl cursor-pointer"
              >
                {ctx.submittingLead
                  ? "..."
                  : ctx.isEn
                  ? "Open External Form ↗"
                  : "Abrir Formulário Oficial ↗"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}