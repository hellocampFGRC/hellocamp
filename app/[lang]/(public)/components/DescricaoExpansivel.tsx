"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { parseDescricao, segmentosNegrito } from "@/lib/descricao";

interface DescricaoExpansivelProps {
  texto?: string | null;
  isEn?: boolean;
  linhasIniciais?: number;
}

function Inline({ texto }: { texto: string }) {
  return (
    <>
      {segmentosNegrito(texto).map((segmento, i) =>
        segmento.negrito ? (
          <strong key={i} className="font-semibold text-slate-900">
            {segmento.texto}
          </strong>
        ) : (
          <React.Fragment key={i}>{segmento.texto}</React.Fragment>
        )
      )}
    </>
  );
}

// Item de lista com rótulo curto ("08h30: Acolhimento", "Half Day Surf: ...")
// destaca só o rótulo, o resto fica em texto normal.
function ItemLista({ texto }: { texto: string }) {
  if (!texto.includes("**")) {
    const idx = texto.indexOf(":");
    if (idx > 0 && idx <= 45) {
      return (
        <>
          <strong className="font-semibold text-slate-900">
            {texto.slice(0, idx + 1)}
          </strong>
          {texto.slice(idx + 1)}
        </>
      );
    }
  }
  return <Inline texto={texto} />;
}

export default function DescricaoExpansivel({
  texto,
  isEn = false,
}: DescricaoExpansivelProps) {
  const [expandido, setExpandido] = useState(false);
  const blocos = parseDescricao(texto);

  if (!blocos.length) {
    return (
      <p className="text-slate-500 text-sm italic m-0">
        {isEn
          ? "No detailed description available."
          : "Sem descrição detalhada disponível."}
      </p>
    );
  }

  const isTextoLongo = (texto?.length || 0) > 900 || blocos.length > 8;

  return (
    <div className="relative">
      <div
        lang={isEn ? "en" : "pt"}
        className={`text-[15px] leading-7 text-slate-700 ${
          !expandido && isTextoLongo
            ? "max-h-[430px] overflow-hidden relative"
            : ""
        }`}
      >
        {blocos.map((bloco, idx) => {
          if (bloco.tipo === "titulo") {
            return (
              <h3
                key={idx}
                className="text-base font-bold text-slate-900 mt-6 mb-2 first:mt-0"
              >
                <Inline texto={bloco.texto} />
              </h3>
            );
          }
          if (bloco.tipo === "lista") {
            return (
              <ul
                key={idx}
                className="list-disc pl-5 my-3 space-y-1.5 marker:text-slate-400"
              >
                {bloco.itens.map((item, i) => (
                  <li key={i} className="pl-1 text-justify hyphens-auto">
                    <ItemLista texto={item} />
                  </li>
                ))}
              </ul>
            );
          }
          if (bloco.tipo === "campanha") {
            return (
              <p
                key={idx}
                className="my-4 border-l-[3px] border-emerald-600 bg-slate-50 px-4 py-3 text-justify hyphens-auto"
              >
                <Inline texto={bloco.texto} />
              </p>
            );
          }
          return (
            <p key={idx} className="my-3 first:mt-0 text-justify hyphens-auto">
              <Inline texto={bloco.texto} />
            </p>
          );
        })}

        {!expandido && isTextoLongo && (
          <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-white via-white/90 to-transparent pointer-events-none" />
        )}
      </div>

      {isTextoLongo && (
        <button
          type="button"
          onClick={() => setExpandido((prev) => !prev)}
          aria-expanded={expandido}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-900 bg-transparent border border-slate-300 hover:border-blue-300 px-4 py-2 rounded-md cursor-pointer transition-colors"
        >
          {expandido
            ? isEn
              ? "Show less"
              : "Mostrar menos"
            : isEn
              ? "Read full program"
              : "Ler programa completo"}
          {expandido ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      )}
    </div>
  );
}
