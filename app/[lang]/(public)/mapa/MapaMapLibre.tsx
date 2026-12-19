"use client";

import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { LocateFixed } from "lucide-react";
import { getCampoUrl } from "@/lib/campoSlug";
import { precoDoCampo, textoIdades } from "@/lib/preco";
import { rotuloCategoria, paisCanonico } from "@/lib/campos";
import { agruparPins, coordenadasDoCampo, pinsParaEnquadrar } from "@/lib/mapaFiltros";

// MapLibre GL (grátis, sem chave): estilo vetorial CARTO Positron
// (dados OpenStreetMap, atribuição incluída no estilo). Se o estilo
// falhar a carregar, cai para tiles raster OSM.
const ESTILO_PRINCIPAL = "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";
const estiloFallback: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors',
    },
  },
  layers: [{ id: "osm-layer", type: "raster", source: "osm", minzoom: 0, maxzoom: 19 }],
};

// Vista inicial: Península Ibérica (Portugal + Espanha + envolvente).
const VISTA_INICIAL: { center: [number, number]; zoom: number } = {
  center: [-4.6, 39.85],
  zoom: 4.4,
};
// Recentrar: Portugal continental.
const PORTUGAL: { center: [number, number]; zoom: number } = {
  center: [-8.5, 39.6],
  zoom: 6.2,
};

const FALLBACK_IMG = "/og-image.jpg";

interface PinItem {
  id: string | number;
  url: string;
  nome: string;
  imagem: string;
  categoria: string;
  local: string;
  idades: string;
  preco: number;
  precoTexto: string;
  latitude: number;
  longitude: number;
}

export interface MapaMapLibreProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  campos: any[];
  lang: string;
  /** Muda quando os filtros mudam: reajusta a vista aos resultados. */
  ajusteKey?: string;
  selecionadoId?: string | number | null;
  destacadoId?: string | number | null;
  onSelecionar?: (id: string | number | null) => void;
}

export default function MapaMapLibre({
  campos,
  lang,
  ajusteKey = "",
  selecionadoId = null,
  destacadoId = null,
  onSelecionar,
}: MapaMapLibreProps) {
  const isEn = lang === "en";
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const popup = useRef<maplibregl.Popup | null>(null);
  const [zoom, setZoom] = useState(VISTA_INICIAL.zoom);
  const [pronto, setPronto] = useState(false);
  const ultimoAjuste = useRef<string | null>(null);
  const onSelecionarRef = useRef(onSelecionar);
  useEffect(() => {
    onSelecionarRef.current = onSelecionar;
  }, [onSelecionar]);

  const pins = useMemo<PinItem[]>(() => {
    const lista: PinItem[] = [];
    for (const c of campos || []) {
      const coords = coordenadasDoCampo(c);
      if (!coords) continue;
      const preco = precoDoCampo(c, isEn);
      const pais = paisCanonico(c.pais || c.Pais, isEn);
      const local = [c.Distrito || c.local, pais].filter(Boolean).join(" · ");
      lista.push({
        id: c.id,
        url: getCampoUrl(c, lang),
        nome: isEn && c.nome_en ? c.nome_en : c.nome,
        imagem:
          typeof c.imagem === "string" && c.imagem.startsWith("http")
            ? c.imagem
            : Array.isArray(c.galeria) && typeof c.galeria[0] === "string" && c.galeria[0].startsWith("http")
              ? c.galeria[0]
              : FALLBACK_IMG,
        categoria: rotuloCategoria(c, isEn),
        local,
        idades: textoIdades(c, isEn),
        preco: preco.preco,
        precoTexto: preco.texto,
        latitude: coords.lat,
        longitude: coords.lng,
      });
    }
    return lista;
  }, [campos, lang, isEn]);

  // Criação do mapa (uma vez).
  useEffect(() => {
    if (!mapContainer.current || map.current) return;
    const instance = new maplibregl.Map({
      container: mapContainer.current,
      style: ESTILO_PRINCIPAL,
      center: VISTA_INICIAL.center,
      zoom: VISTA_INICIAL.zoom,
      minZoom: 2.5,
      maxZoom: 19,
      attributionControl: { compact: true },
    });
    instance.dragRotate.disable();
    instance.touchZoomRotate.disableRotation();
    instance.keyboard.disableRotation();
    instance.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    instance.on("zoomend", () => setZoom(instance.getZoom()));
    let fallbackUsado = false;
    instance.on("error", (e) => {
      // Estilo/tiles principais indisponíveis: raster OSM, sem mapa em branco.
      if (!fallbackUsado && !instance.isStyleLoaded()) {
        fallbackUsado = true;
        try { instance.setStyle(estiloFallback); } catch { /* mantém */ }
      }
      void e;
    });
    instance.on("load", () => setPronto(true));
    // Se "load" demorar (tiles lentos), os pins entram na mesma.
    const prontoTimer = setTimeout(() => setPronto(true), 4000);
    // Clique no fundo fecha popup e limpa a seleção.
    instance.on("click", () => {
      popup.current?.remove();
      onSelecionarRef.current?.(null);
    });
    map.current = instance;
    const ro = new ResizeObserver(() => instance.resize());
    ro.observe(mapContainer.current);
    const raf = requestAnimationFrame(() => instance.resize());
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(prontoTimer);
      ro.disconnect();
      popup.current?.remove();
      instance.remove();
      map.current = null;
    };
  }, []);

  const abrirPopup = useCallback(
    (pin: PinItem) => {
      const instance = map.current;
      if (!instance) return;
      popup.current?.remove();

      // DOM construído com textContent (sem innerHTML com dados da BD).
      const raiz = document.createElement("div");
      raiz.className = "hc-popup";
      const img = document.createElement("img");
      img.src = pin.imagem;
      img.alt = pin.nome;
      img.loading = "lazy";
      img.className = "hc-popup-img";
      img.onerror = () => {
        img.src = FALLBACK_IMG;
      };
      raiz.appendChild(img);

      const corpo = document.createElement("div");
      corpo.className = "hc-popup-body";
      const badge = document.createElement("span");
      badge.className = "hc-popup-badge";
      badge.textContent = pin.categoria;
      const titulo = document.createElement("h3");
      titulo.className = "hc-popup-title";
      titulo.textContent = pin.nome;
      const meta = document.createElement("p");
      meta.className = "hc-popup-meta";
      meta.textContent = [pin.local, pin.idades].filter(Boolean).join(" · ");
      corpo.append(badge, titulo, meta);

      const rodape = document.createElement("div");
      rodape.className = "hc-popup-footer";
      const precoEl = document.createElement("span");
      precoEl.className = "hc-popup-price";
      precoEl.textContent = pin.precoTexto
        ? `${isEn ? "From" : "Desde"} ${pin.precoTexto}`
        : isEn
          ? "Price on request"
          : "Preço sob consulta";
      const cta = document.createElement("a");
      cta.href = pin.url;
      cta.className = "hc-popup-cta";
      cta.textContent = isEn ? "View camp" : "Ver campo";
      rodape.append(precoEl, cta);
      corpo.appendChild(rodape);
      raiz.appendChild(corpo);

      popup.current = new maplibregl.Popup({
        offset: 18,
        closeButton: true,
        maxWidth: "280px",
      })
        .setLngLat([pin.longitude, pin.latitude])
        .setDOMContent(raiz)
        .addTo(instance);
    },
    [isEn]
  );

  const abrirPopupGrupo = useCallback(
    (itens: PinItem[], lng: number, lat: number) => {
      const instance = map.current;
      if (!instance) return;
      popup.current?.remove();
      const raiz = document.createElement("div");
      raiz.className = "hc-popup hc-popup-grupo";
      const titulo = document.createElement("h3");
      titulo.className = "hc-popup-title";
      titulo.textContent = `${itens.length} ${isEn ? "camps here" : "campos neste local"}`;
      raiz.appendChild(titulo);
      for (const pin of itens.slice(0, 8)) {
        const linha = document.createElement("button");
        linha.type = "button";
        linha.className = "hc-popup-linha";
        linha.textContent = pin.precoTexto ? `${pin.nome} — ${pin.precoTexto}` : pin.nome;
        linha.addEventListener("click", () => {
          onSelecionarRef.current?.(pin.id);
          abrirPopup(pin);
        });
        raiz.appendChild(linha);
      }
      popup.current = new maplibregl.Popup({ offset: 18, closeButton: true, maxWidth: "280px" })
        .setLngLat([lng, lat])
        .setDOMContent(raiz)
        .addTo(instance);
    },
    [abrirPopup, isEn]
  );

  // Pins (preço estilo Booking / ponto sem preço) + clusters por grelha.
  useEffect(() => {
    const instance = map.current;
    if (!instance || !pronto) return;
    const grupos = agruparPins(pins, zoom);
    const markers: maplibregl.Marker[] = [];

    for (const grupo of grupos) {
      const el = document.createElement("button");
      el.type = "button";

      if (grupo.itens.length > 1) {
        el.className = "hc-cluster";
        el.textContent = String(grupo.itens.length);
        el.setAttribute(
          "aria-label",
          `${grupo.itens.length} ${isEn ? "camps in this area" : "campos nesta zona"}`
        );
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          const z = instance.getZoom();
          if (z >= 11) {
            abrirPopupGrupo(grupo.itens, grupo.longitude, grupo.latitude);
          } else {
            instance.flyTo({
              center: [grupo.longitude, grupo.latitude],
              zoom: Math.min(z + 2.2, 12),
              duration: 600,
            });
          }
        });
      } else {
        const pin = grupo.itens[0];
        const ativo = String(pin.id) === String(selecionadoId) || String(pin.id) === String(destacadoId);
        el.className = pin.preco > 0 ? `hc-pin-preco${ativo ? " hc-pin-ativo" : ""}` : `hc-pin-ponto${ativo ? " hc-pin-ativo" : ""}`;
        el.textContent = pin.preco > 0 ? `${Math.round(pin.preco)}€` : "";
        el.setAttribute(
          "aria-label",
          pin.precoTexto ? `${pin.nome} — ${isEn ? "from" : "desde"} ${pin.precoTexto}` : pin.nome
        );
        el.addEventListener("click", (e) => {
          e.stopPropagation();
          onSelecionarRef.current?.(pin.id);
          abrirPopup(pin);
        });
      }

      markers.push(
        new maplibregl.Marker({ element: el, anchor: "center" })
          .setLngLat([grupo.longitude, grupo.latitude])
          .addTo(instance)
      );
    }
    return () => markers.forEach((m) => m.remove());
  }, [pins, zoom, pronto, selecionadoId, destacadoId, abrirPopup, abrirPopupGrupo, isEn]);

  // Reajuste da vista quando os filtros (ajusteKey) mudam — não em cada render.
  useEffect(() => {
    const instance = map.current;
    if (!instance || !pronto) return;
    if (ultimoAjuste.current === ajusteKey && pins.length > 0 && ajusteKey) return;
    if (ultimoAjuste.current === ajusteKey && ajusteKey === "" && pins.length === 0) return;
    if (ultimoAjuste.current === `inicial:${pins.length}` && !ajusteKey) return;
    // Com filtro mas ainda sem pins (dados a carregar), não marcar:
    // o ajuste tem de acontecer quando os resultados chegarem.
    if (ajusteKey && pins.length === 0) return;
    ultimoAjuste.current = ajusteKey || `inicial:${pins.length}`;
    popup.current?.remove();
    if (pins.length === 0) {
      instance.flyTo({ ...VISTA_INICIAL, duration: 700 });
    } else if (!ajusteKey) {
      // Vista inicial: enquadrar a oferta europeia (PT + estrangeiro),
      // não só Portugal/Ibéria.
      const alvo = pinsParaEnquadrar(pins);
      const bounds = new maplibregl.LngLatBounds();
      alvo.forEach((p) => bounds.extend([p.longitude, p.latitude]));
      instance.fitBounds(bounds, { padding: 60, duration: 700, maxZoom: 6.5 });
    } else if (pins.length === 1) {
      instance.flyTo({ center: [pins[0].longitude, pins[0].latitude], zoom: 9, duration: 700 });
    } else {
      const bounds = new maplibregl.LngLatBounds();
      pins.forEach((p) => bounds.extend([p.longitude, p.latitude]));
      instance.fitBounds(bounds, { padding: 70, duration: 700, maxZoom: 9 });
    }
  }, [ajusteKey, pins, pronto]);

  // Seleção vinda da lista: centra no pin (sem abrir popup por cima da lista).
  const selecaoAnterior = useRef<string | number | null>(null);
  useEffect(() => {
    const instance = map.current;
    if (!instance || !pronto || selecionadoId == null) return;
    if (selecaoAnterior.current === selecionadoId) return;
    selecaoAnterior.current = selecionadoId;
    const pin = pins.find((p) => String(p.id) === String(selecionadoId));
    if (!pin) return;
    instance.flyTo({
      center: [pin.longitude, pin.latitude],
      zoom: Math.max(instance.getZoom(), 9),
      duration: 600,
    });
  }, [selecionadoId, pins, pronto]);

  const recentrar = () => {
    popup.current?.remove();
    map.current?.flyTo({ ...PORTUGAL, duration: 700 });
  };

  return (
    <div className="relative w-full h-full">
      <style>{`
        .hc-pin-preco {
          background: #fff; color: #0f172a; border: 1px solid #cbd5e1;
          border-radius: 999px; padding: 4px 10px; font-size: 12px; font-weight: 800;
          box-shadow: 0 2px 8px rgba(15,23,42,.25); cursor: pointer; white-space: nowrap;
          transition: transform .15s ease, background .15s ease, color .15s ease;
        }
        .hc-pin-preco:hover, .hc-pin-preco:focus-visible { transform: scale(1.12); z-index: 5; }
        .hc-pin-ponto {
          width: 16px; height: 16px; border-radius: 999px; background: #f59e0b;
          border: 2.5px solid #fff; box-shadow: 0 2px 6px rgba(15,23,42,.35); cursor: pointer;
          transition: transform .15s ease, background .15s ease;
        }
        .hc-pin-ponto:hover, .hc-pin-ponto:focus-visible { transform: scale(1.35); }
        .hc-pin-ativo { background: #2563eb !important; color: #fff !important; border-color: #2563eb !important; transform: scale(1.18); z-index: 6; }
        .hc-cluster {
          min-width: 36px; height: 36px; padding: 0 8px; border-radius: 999px;
          background: #2563eb; color: #fff; border: 2.5px solid #fff;
          font-size: 13px; font-weight: 900; box-shadow: 0 3px 10px rgba(37,99,235,.45);
          cursor: pointer; transition: transform .15s ease;
        }
        .hc-cluster:hover, .hc-cluster:focus-visible { transform: scale(1.12); }
        .maplibregl-popup-content { border-radius: 14px; padding: 0; overflow: hidden; box-shadow: 0 12px 32px rgba(15,23,42,.25); }
        .maplibregl-popup-close-button { font-size: 18px; width: 30px; height: 30px; color: #0f172a; z-index: 2; }
        .hc-popup { width: 260px; font-family: inherit; }
        .hc-popup-img { width: 100%; height: 130px; object-fit: cover; display: block; background: #f1f5f9; }
        .hc-popup-body { padding: 12px 14px 14px; display: flex; flex-direction: column; gap: 4px; }
        .hc-popup-badge { align-self: flex-start; background: #eff6ff; color: #2563eb; font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: .08em; padding: 3px 8px; border-radius: 999px; }
        .hc-popup-title { margin: 2px 0 0; font-size: 15px; font-weight: 900; color: #0f172a; line-height: 1.3; }
        .hc-popup-meta { margin: 0; font-size: 12px; font-weight: 600; color: #64748b; }
        .hc-popup-footer { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-top: 10px; padding-top: 10px; border-top: 1px solid #f1f5f9; }
        .hc-popup-price { font-size: 14px; font-weight: 900; color: #0f172a; }
        .hc-popup-cta { background: #2563eb; color: #fff; font-size: 11px; font-weight: 900; padding: 9px 14px; border-radius: 9px; text-decoration: none; text-transform: uppercase; letter-spacing: .05em; }
        .hc-popup-cta:hover { background: #1d4ed8; }
        .hc-popup-grupo { padding: 14px; display: flex; flex-direction: column; gap: 6px; }
        .hc-popup-linha { text-align: left; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 9px; padding: 8px 10px; font-size: 12px; font-weight: 700; color: #0f172a; cursor: pointer; }
        .hc-popup-linha:hover { border-color: #2563eb; color: #2563eb; }
      `}</style>
      <div ref={mapContainer} className="absolute inset-0 bg-[#f1f5f9]" />
      <button
        type="button"
        onClick={recentrar}
        className="absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 bg-white text-[#0F172A] border border-slate-200 shadow-md rounded-md px-3 py-2 text-[11px] font-black uppercase tracking-widest cursor-pointer hover:border-[#2563EB] hover:text-[#2563EB]"
      >
        <LocateFixed size={14} aria-hidden />
        {isEn ? "Portugal" : "Portugal"}
      </button>
    </div>
  );
}
