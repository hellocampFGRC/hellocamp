"use client";

// Dropdown customizado partilhado da HelloCamp — substitui TODOS os
// <select> nativos (o do mapa, em app/[lang]/(public)/mapa/, adota este
// componente quando a correção em curso nesse ecrã terminar).
//
// API: value/defaultValue + onChange(value) + options[{value,label,
// disabled?,group?}], name/id/className como num <select>. Com `name`,
// emite um input escondido para o submit de formulários (GET/POST)
// continuar a funcionar sem alterações. Sem `value`, é não-controlado
// (defaultValue), como os selects de pesquisa da home/pesquisa por país.
//
// Acessibilidade: botão + listbox/option (ARIA), foco sempre no botão com
// aria-activedescendant, setas/Home/End/Enter/Espaço/Esc/Tab e typeahead
// sem acentos. Fecha com clique fora, scroll da página e resize. A lista
// é position:fixed (não é cortada por overflow de cartões/modais) e abre
// para cima quando não há espaço em baixo. Sem emojis; ícones Lucide.

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  OpcaoSelect,
  indiceDoValor,
  indiceTypeahead,
  normalizarTexto,
  primeiroIndiceAtivo,
  proximoIndiceAtivo,
  ultimoIndiceAtivo,
} from "@/lib/selectCustom";

export type { OpcaoSelect };

export interface SelectCustomProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  options: OpcaoSelect[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  /** Rótulo acessível quando não há <label htmlFor> associado. */
  ariaLabel?: string;
  /** Classes do botão (substituem o aspeto por omissão da variante). */
  className?: string;
  /** Classes do contentor (por omissão ocupa a largura toda). */
  wrapperClassName?: string;
  /** "compacto" para filtros, "normal" (omissão) para formulários. */
  tamanho?: "normal" | "compacto";
}

interface PosicaoLista {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
}

const ALTURA_MAX_LISTA = 320;
const MARGEM_VIEWPORT = 8;

/** Posição fixa da lista a partir do retângulo do controlo, com flip. */
function calcularPosicao(rect: DOMRect): PosicaoLista {
  const espacoAbaixo = window.innerHeight - rect.bottom - MARGEM_VIEWPORT;
  const espacoAcima = rect.top - MARGEM_VIEWPORT;
  const abrirParaCima = espacoAbaixo < 180 && espacoAcima > espacoAbaixo;
  const width = Math.min(
    Math.max(rect.width, 180),
    window.innerWidth - MARGEM_VIEWPORT * 2
  );
  const left = Math.max(
    MARGEM_VIEWPORT,
    Math.min(rect.left, window.innerWidth - width - MARGEM_VIEWPORT)
  );
  if (abrirParaCima) {
    return {
      left,
      width,
      maxHeight: Math.min(ALTURA_MAX_LISTA, Math.max(espacoAcima - 4, 80)),
      bottom: window.innerHeight - rect.top + 4,
    };
  }
  return {
    left,
    width,
    maxHeight: Math.min(ALTURA_MAX_LISTA, Math.max(espacoAbaixo - 4, 80)),
    top: rect.bottom + 4,
  };
}

/**
 * Estado partilhado de abertura/fecho: clique fora, scroll da página
 * (não o da própria lista) e resize fecham a lista.
 */
function useFechoDropdown(
  aberto: boolean,
  fechar: () => void,
  refs: React.RefObject<HTMLElement | null>[]
) {
  useEffect(() => {
    if (!aberto) return;
    const aoClicarFora = (e: PointerEvent) => {
      const alvo = e.target as Node;
      if (refs.some((r) => r.current?.contains(alvo))) return;
      fechar();
    };
    const aoFazerScroll = (e: Event) => {
      const alvo = e.target as Node | Document;
      // Scroll dentro da lista não fecha; qualquer outro fecha (a lista é
      // fixa e deixaria de estar alinhada com o controlo).
      if (alvo instanceof Node && refs.some((r) => r.current?.contains(alvo))) {
        return;
      }
      fechar();
    };
    document.addEventListener("pointerdown", aoClicarFora);
    window.addEventListener("scroll", aoFazerScroll, true);
    window.addEventListener("resize", fechar);
    return () => {
      document.removeEventListener("pointerdown", aoClicarFora);
      window.removeEventListener("scroll", aoFazerScroll, true);
      window.removeEventListener("resize", fechar);
    };
    // refs é estável na prática (useRef); fechar é memoizado pelos chamadores.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto, fechar]);
}

const classesBaseBotao =
  "flex w-full items-center justify-between gap-2 text-left cursor-pointer " +
  "disabled:cursor-not-allowed disabled:opacity-50 " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-1";

function classesPorTamanho(tamanho: "normal" | "compacto"): string {
  return tamanho === "compacto"
    ? "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm transition-colors hover:border-slate-400"
    : "rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-bold text-slate-800 shadow-sm transition-colors hover:border-slate-400";
}

export default function SelectCustom({
  id,
  name,
  value,
  defaultValue = "",
  onChange,
  options,
  placeholder,
  disabled = false,
  required = false,
  ariaLabel,
  className,
  wrapperClassName,
  tamanho = "normal",
}: SelectCustomProps) {
  const idAutomatico = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const idBotao = id ?? `select-custom-${idAutomatico}`;
  const idLista = `${idBotao}-lista`;

  const [valorInterno, setValorInterno] = useState(defaultValue);
  const valorAtual = value !== undefined ? value : valorInterno;

  const [aberto, setAberto] = useState(false);
  const [posicao, setPosicao] = useState<PosicaoLista | null>(null);
  const [indiceAtivo, setIndiceAtivo] = useState(-1);

  const botaoRef = useRef<HTMLButtonElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const typeaheadRef = useRef<{ texto: string; instante: number }>({
    texto: "",
    instante: 0,
  });

  const indiceSelecionado = indiceDoValor(options, valorAtual);
  const rotuloSelecionado =
    indiceSelecionado >= 0 ? options[indiceSelecionado].label : null;

  const fechar = useCallback(() => setAberto(false), []);
  useFechoDropdown(aberto, fechar, [botaoRef, listaRef]);

  const abrir = useCallback(
    (indiceInicial?: number) => {
      if (disabled) return;
      const rect = botaoRef.current?.getBoundingClientRect();
      if (rect) setPosicao(calcularPosicao(rect));
      setIndiceAtivo(
        indiceInicial !== undefined
          ? indiceInicial
          : indiceSelecionado >= 0 && !options[indiceSelecionado]?.disabled
            ? indiceSelecionado
            : primeiroIndiceAtivo(options)
      );
      setAberto(true);
    },
    [disabled, indiceSelecionado, options]
  );

  const escolher = useCallback(
    (indice: number) => {
      const opcao = options[indice];
      if (!opcao || opcao.disabled) return;
      if (value === undefined) setValorInterno(opcao.value);
      onChange?.(opcao.value);
      setAberto(false);
      botaoRef.current?.focus();
    },
    [options, value, onChange]
  );

  // Manter a opção ativa visível dentro da lista.
  useEffect(() => {
    if (!aberto || indiceAtivo < 0) return;
    document
      .getElementById(`${idLista}-opcao-${indiceAtivo}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [aberto, indiceAtivo, idLista]);

  const aoTeclar = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        if (!aberto) abrir();
        else setIndiceAtivo((i) => proximoIndiceAtivo(options, i, 1));
        return;
      case "ArrowUp":
        e.preventDefault();
        if (!aberto) abrir(ultimoIndiceAtivo(options));
        else setIndiceAtivo((i) => proximoIndiceAtivo(options, i, -1));
        return;
      case "Home":
        if (aberto) {
          e.preventDefault();
          setIndiceAtivo(primeiroIndiceAtivo(options));
        }
        return;
      case "End":
        if (aberto) {
          e.preventDefault();
          setIndiceAtivo(ultimoIndiceAtivo(options));
        }
        return;
      case "Enter":
      case " ":
        e.preventDefault();
        if (!aberto) abrir();
        else if (indiceAtivo >= 0) escolher(indiceAtivo);
        return;
      case "Escape":
        if (aberto) {
          e.preventDefault();
          setAberto(false);
        }
        return;
      case "Tab":
        if (aberto) setAberto(false);
        return;
      default:
        break;
    }
    // Typeahead: letras/números saltam para a opção seguinte que começa
    // pelo texto escrito (buffer de 600ms, como o select nativo).
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const agora = Date.now();
      const anterior = typeaheadRef.current;
      const texto =
        agora - anterior.instante < 600 ? anterior.texto + e.key : e.key;
      typeaheadRef.current = { texto, instante: agora };
      const base = aberto ? indiceAtivo : indiceSelecionado;
      // Repetir a mesma letra percorre as opções com essa inicial.
      const repetida =
        texto.length > 1 && [...texto].every((c) => c === texto[0]);
      const indice = indiceTypeahead(options, repetida ? texto[0] : texto, base);
      if (indice >= 0) {
        e.preventDefault();
        if (!aberto) abrir(indice);
        else setIndiceAtivo(indice);
      }
    }
  };

  return (
    <div className={`relative ${wrapperClassName ?? "w-full"}`}>
      {name !== undefined &&
        (required ? (
          // Input real (não type=hidden) para a validação required do
          // browser continuar a bloquear o submit sem valor.
          <input
            type="text"
            name={name}
            value={valorAtual}
            required
            readOnly
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
          />
        ) : (
          <input type="hidden" name={name} value={valorAtual} />
        ))}
      <button
        ref={botaoRef}
        type="button"
        id={idBotao}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={aberto}
        aria-controls={aberto ? idLista : undefined}
        aria-activedescendant={
          aberto && indiceAtivo >= 0
            ? `${idLista}-opcao-${indiceAtivo}`
            : undefined
        }
        onClick={() => (aberto ? setAberto(false) : abrir())}
        onKeyDown={aoTeclar}
        className={`${classesBaseBotao} ${className ?? classesPorTamanho(tamanho)}`}
      >
        <span
          className={`min-w-0 flex-1 truncate ${
            rotuloSelecionado === null ? "text-slate-400" : ""
          }`}
        >
          {rotuloSelecionado ?? placeholder ?? ""}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${
            aberto ? "rotate-180" : ""
          }`}
        />
      </button>

      {aberto && posicao && (
        <ul
          ref={listaRef}
          id={idLista}
          role="listbox"
          aria-labelledby={idBotao}
          className="fixed z-[100] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10"
          style={{
            left: posicao.left,
            width: posicao.width,
            maxHeight: posicao.maxHeight,
            top: posicao.top,
            bottom: posicao.bottom,
          }}
        >
          {options.map((opcao, i) => {
            const cabecalhoGrupo =
              opcao.group && opcao.group !== options[i - 1]?.group
                ? opcao.group
                : null;
            const selecionada = opcao.value === valorAtual;
            const ativa = i === indiceAtivo;
            return (
              <React.Fragment key={`${opcao.value}-${i}`}>
                {cabecalhoGrupo && (
                  <li
                    role="presentation"
                    className="px-3 pb-1 pt-2.5 text-[11px] font-black uppercase tracking-wider text-slate-400"
                  >
                    {cabecalhoGrupo}
                  </li>
                )}
                <li
                  id={`${idLista}-opcao-${i}`}
                  role="option"
                  aria-selected={selecionada}
                  aria-disabled={opcao.disabled || undefined}
                  onMouseEnter={() => {
                    if (!opcao.disabled) setIndiceAtivo(i);
                  }}
                  onClick={() => escolher(i)}
                  className={`flex cursor-pointer items-center gap-2 rounded-lg border-l-4 px-3 py-2.5 text-sm ${
                    opcao.disabled
                      ? "cursor-not-allowed text-slate-300"
                      : ativa
                        ? "border-[#F59E0B] bg-blue-50 text-slate-900"
                        : "border-transparent text-slate-700"
                  } ${selecionada ? "font-bold" : "font-medium"}`}
                >
                  <span className="min-w-0 flex-1">{opcao.label}</span>
                  {selecionada && (
                    <Check
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-[#2563EB]"
                    />
                  )}
                </li>
              </React.Fragment>
            );
          })}
          {options.length === 0 && (
            <li role="presentation" className="px-3 py-2.5 text-sm text-slate-400">
              {placeholder ?? "—"}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// InputSugestoes: substitui <input list> + <datalist> nativos mantendo o
// texto livre — escreve-se qualquer valor, as sugestões são só atalhos.
// ---------------------------------------------------------------------------

export interface InputSugestoesProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  sugestoes: string[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  ariaLabel?: string;
  className?: string;
  wrapperClassName?: string;
}

export function InputSugestoes({
  id,
  name,
  value,
  onChange,
  sugestoes,
  placeholder,
  disabled = false,
  required = false,
  ariaLabel,
  className,
  wrapperClassName,
}: InputSugestoesProps) {
  const idAutomatico = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const idInput = id ?? `input-sugestoes-${idAutomatico}`;
  const idLista = `${idInput}-lista`;

  const [aberto, setAberto] = useState(false);
  const [posicao, setPosicao] = useState<PosicaoLista | null>(null);
  const [indiceAtivo, setIndiceAtivo] = useState(-1);

  const inputRef = useRef<HTMLInputElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);

  const filtradas = useMemo(() => {
    const termo = normalizarTexto(value);
    const lista = termo
      ? sugestoes.filter((s) => normalizarTexto(s).includes(termo))
      : sugestoes;
    // Não sugerir o valor já escrito por completo.
    return lista.filter((s) => s !== value);
  }, [sugestoes, value]);

  const fechar = useCallback(() => setAberto(false), []);
  useFechoDropdown(aberto, fechar, [inputRef, listaRef]);

  const abrir = useCallback(() => {
    if (disabled) return;
    const rect = inputRef.current?.getBoundingClientRect();
    if (rect) setPosicao(calcularPosicao(rect));
    setAberto(true);
  }, [disabled]);

  const escolher = (sugestao: string) => {
    onChange(sugestao);
    setAberto(false);
    setIndiceAtivo(-1);
    inputRef.current?.focus();
  };

  const aoTeclar = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!aberto) {
        abrir();
        setIndiceAtivo(e.key === "ArrowDown" ? 0 : filtradas.length - 1);
      } else if (filtradas.length > 0) {
        setIndiceAtivo((i) => {
          const delta = e.key === "ArrowDown" ? 1 : -1;
          return (((i + delta) % filtradas.length) + filtradas.length) %
            filtradas.length;
        });
      }
    } else if (e.key === "Enter" && aberto && indiceAtivo >= 0) {
      e.preventDefault();
      escolher(filtradas[indiceAtivo]);
    } else if (e.key === "Escape" && aberto) {
      e.preventDefault();
      setAberto(false);
    } else if (e.key === "Tab") {
      setAberto(false);
    }
  };

  const mostrarLista = aberto && posicao && filtradas.length > 0;

  return (
    <div className={`relative ${wrapperClassName ?? "w-full"}`}>
      <input
        ref={inputRef}
        type="text"
        id={idInput}
        name={name}
        value={value}
        disabled={disabled}
        required={required}
        placeholder={placeholder}
        aria-label={ariaLabel}
        role="combobox"
        aria-expanded={Boolean(mostrarLista)}
        aria-controls={mostrarLista ? idLista : undefined}
        aria-activedescendant={
          mostrarLista && indiceAtivo >= 0
            ? `${idLista}-opcao-${indiceAtivo}`
            : undefined
        }
        aria-autocomplete="list"
        autoComplete="off"
        onChange={(e) => {
          onChange(e.target.value);
          setIndiceAtivo(-1);
          abrir();
        }}
        onFocus={abrir}
        onKeyDown={aoTeclar}
        className={
          className ??
          "w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition-colors placeholder:text-slate-400 focus:border-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        }
      />
      {mostrarLista && (
        <ul
          ref={listaRef}
          id={idLista}
          role="listbox"
          aria-labelledby={idInput}
          className="fixed z-[100] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl shadow-slate-900/10"
          style={{
            left: posicao.left,
            width: posicao.width,
            maxHeight: posicao.maxHeight,
            top: posicao.top,
            bottom: posicao.bottom,
          }}
        >
          {filtradas.map((sugestao, i) => (
            <li
              key={sugestao}
              id={`${idLista}-opcao-${i}`}
              role="option"
              aria-selected={i === indiceAtivo}
              onMouseEnter={() => setIndiceAtivo(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => escolher(sugestao)}
              className={`cursor-pointer rounded-lg border-l-4 px-3 py-2.5 text-sm font-medium ${
                i === indiceAtivo
                  ? "border-[#F59E0B] bg-blue-50 text-slate-900"
                  : "border-transparent text-slate-700"
              }`}
            >
              {sugestao}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
