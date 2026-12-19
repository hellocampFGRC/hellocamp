"use client";

import { useEffect, useRef, useMemo, useState, useCallback } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed } from "lucide-react";
import { getCampoUrl } from "@/lib/campoSlug";
import { precoDoCampo, textoIdades } from "@/lib/preco";
import { rotuloCategoria, paisCanonico } from "@/lib/campos";
import { agruparPins, coordenadasDoCampo } from "@/lib/mapaFiltros";

// Leaflet raster OpenStreetMap (grátis, sem chave, sem WebGL).
// O MapLibre GL renderizava branco no Safari (canvas WebGL/worker),
// por isso o mapa usa tiles raster simples e robustos em qualquer browser.
// Vista inicial: enquadrar Portugal · Espanha · França o mais perto que
// o contentor permite (fitBounds), em vez de um zoom fixo — zoom 6 fixo
// cortava Portugal em telemóvel e zoom 5 afastava demais em desktop.
// Centro/zoom são só o ponto de partida antes do fitBounds.
const VISTA_INICIAL: L.LatLngExpression = [42.9, -2.1];
const ZOOM_INICIAL = 5;
const LIMITES_INICIAIS: L.LatLngBoundsExpression = [
  [36.8, -10.2], // sudoeste de Portugal/Espanha
  [49.0, 6.0], // norte de França
];
const OPCOES_ENQUADRAMENTO: L.FitBoundsOptions = { padding: [18, 18], maxZoom: 6.5 };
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

export interface MapaLeafletProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  campos: any[];
  lang: string;
  ajusteKey?: string;
  selecionadoId?: string | number | null;
  destacadoId?: string | number | null;
  onSelecionar?: (id: string | number | null) => void;
}

function escapar(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

export default function MapaLeaflet({
  campos,
  lang,
  ajusteKey = "",
  selecionadoId = null,
  destacadoId = null,
  onSelecionar,
}: MapaLeafletProps) {
  const isEn = lang === "en";
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const map = useRef<L.Map | null>(null);
  const camadaPins = useRef<L.LayerGroup | null>(null);
  const [zoom, setZoom] = useState(ZOOM_INICIAL);
  const [pronto, setPronto] = useState(false);
  const ultimoAjuste = useRef<string | null>(null);
  const onSelecionarRef = useRef(onSelecionar);
  useEffect(() => { onSelecionarRef.current = onSelecionar; }, [onSelecionar]);

  const pins = useMemo<PinItem[]>(() => {
    const lista: PinItem[] = [];
    for (const c of campos || []) {
      const coords = coordenadasDoCampo(c);
      if (!coords) continue;
      const preco = precoDoCampo(c, isEn);
      const pais = paisCanonico(c.pais || c.Pais, isEn);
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
        local: [c.Distrito || c.local, pais].filter(Boolean).join(" · "),
        idades: textoIdades(c, isEn),
        preco: preco.preco,
        precoTexto: preco.texto,
        latitude: coords.lat,
        longitude: coords.lng,
      });
    }
    return lista;
  }, [campos, lang, isEn]);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;
    const instance = L.map(mapContainer.current, {
      center: VISTA_INICIAL,
      zoom: ZOOM_INICIAL,
      minZoom: 2,
      maxZoom: 18,
      // Zoom fracionário: sem isto o fitBounds inicial arredondava para
      // baixo (5,8 -> 5) e perdia-se o enquadramento mais perto.
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      worldCopyJump: true,
      zoomControl: true,
    });
    instance.fitBounds(LIMITES_INICIAIS, OPCOES_ENQUADRAMENTO);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(instance);
    camadaPins.current = L.layerGroup().addTo(instance);
    instance.on("zoomend", () => setZoom(instance.getZoom()));
    instance.on("click", () => onSelecionarRef.current?.(null));
    map.current = instance;
    // O fitBounds acima foi antes do listener: sincronizar o zoom do
    // clustering com o zoom real do enquadramento inicial.
    setZoom(instance.getZoom());
    setPronto(true);
    const ro = new ResizeObserver(() => instance.invalidateSize());
    ro.observe(mapContainer.current);
    const t = setTimeout(() => instance.invalidateSize(), 300);
    return () => {
      clearTimeout(t);
      ro.disconnect();
      instance.remove();
      map.current = null;
      camadaPins.current = null;
    };
  }, []);

  const popupHtml = useCallback((pin: PinItem) => `
    <div class="hc-popup">
      <img src="${escapar(pin.imagem)}" alt="" class="hc-popup-img" onerror="this.src='${FALLBACK_IMG}'" />
      <div class="hc-popup-body">
        <span class="hc-popup-badge">${escapar(pin.categoria)}</span>
        <h3 class="hc-popup-title">${escapar(pin.nome)}</h3>
        <p class="hc-popup-meta">${escapar([pin.local, pin.idades].filter(Boolean).join(" · "))}</p>
        <div class="hc-popup-footer">
          <span class="hc-popup-price">${pin.precoTexto ? `${isEn ? "From" : "Desde"} ${escapar(pin.precoTexto)}` : isEn ? "Price on request" : "Preço sob consulta"}</span>
          <a href="${escapar(pin.url)}" class="hc-popup-cta">${isEn ? "View camp" : "Ver campo"}</a>
        </div>
      </div>
    </div>`, [isEn]);

  useEffect(() => {
    const instance = map.current;
    const camada = camadaPins.current;
    if (!instance || !camada || !pronto) return;
    camada.clearLayers();
    for (const grupo of agruparPins(pins, zoom)) {
      let icon: L.DivIcon;
      if (grupo.itens.length > 1) {
        icon = L.divIcon({ className: "", html: `<button type="button" class="hc-cluster" aria-label="${grupo.itens.length} ${isEn ? "camps in this area" : "campos nesta zona"}">${grupo.itens.length}</button>`, iconSize: [36, 36], iconAnchor: [18, 18] });
      } else {
        const pin = grupo.itens[0];
        const ativo = String(pin.id) === String(selecionadoId) || String(pin.id) === String(destacadoId);
        icon = pin.preco > 0
          ? L.divIcon({ className: "", html: `<button type="button" class="hc-pin-preco${ativo ? " hc-pin-ativo" : ""}">${Math.round(pin.preco)}€</button>`, iconSize: [56, 28], iconAnchor: [28, 14] })
          : L.divIcon({ className: "", html: `<button type="button" class="hc-pin-ponto${ativo ? " hc-pin-ativo" : ""}" aria-label="${escapar(pin.nome)}"></button>`, iconSize: [16, 16], iconAnchor: [8, 8] });
      }
      const marker = L.marker([grupo.latitude, grupo.longitude], { icon }).addTo(camada);
      if (grupo.itens.length > 1) {
        marker.on("click", () => {
          const z = instance.getZoom();
          if (z >= 11) {
            const linhas = grupo.itens.slice(0, 8).map((p) =>
              `<a class="hc-popup-linha" href="${escapar(p.url)}">${escapar(p.precoTexto ? `${p.nome} — ${p.precoTexto}` : p.nome)}</a>`).join("");
            marker.bindPopup(`<div class="hc-popup hc-popup-grupo"><h3 class="hc-popup-title">${grupo.itens.length} ${isEn ? "camps here" : "campos neste local"}</h3>${linhas}</div>`, { maxWidth: 280 }).openPopup();
          } else {
            instance.flyTo([grupo.latitude, grupo.longitude], Math.min(z + 2.2, 12), { duration: 0.6 });
          }
        });
      } else {
        const pin = grupo.itens[0];
        marker.bindPopup(popupHtml(pin), { maxWidth: 280, offset: [0, -8] });
        marker.on("click", () => onSelecionarRef.current?.(pin.id));
      }
    }
  }, [pins, zoom, pronto, selecionadoId, destacadoId, popupHtml, isEn]);

  useEffect(() => {
    const instance = map.current;
    if (!instance || !pronto) return;
    if (ajusteKey && pins.length === 0) return;
    const chave = ajusteKey || "inicial";
    if (ultimoAjuste.current === chave) return;
    ultimoAjuste.current = chave;
    if (!ajusteKey) {
      instance.flyToBounds(LIMITES_INICIAIS, { ...OPCOES_ENQUADRAMENTO, duration: 0.7 });
    } else if (pins.length === 1) {
      instance.flyTo([pins[0].latitude, pins[0].longitude], 9, { duration: 0.7 });
    } else if (pins.length > 1) {
      instance.flyToBounds(L.latLngBounds(pins.map((p) => [p.latitude, p.longitude] as L.LatLngExpression)), { padding: [50, 50], maxZoom: 9, duration: 0.7 });
    }
  }, [ajusteKey, pins, pronto]);

  const selecaoAnterior = useRef<string | number | null>(null);
  useEffect(() => {
    const instance = map.current;
    if (!instance || !pronto || selecionadoId == null) return;
    if (selecaoAnterior.current === selecionadoId) return;
    selecaoAnterior.current = selecionadoId;
    const pin = pins.find((p) => String(p.id) === String(selecionadoId));
    if (pin) instance.flyTo([pin.latitude, pin.longitude], Math.max(instance.getZoom(), 9), { duration: 0.6 });
  }, [selecionadoId, pins, pronto]);

  return (
    <div className="relative w-full h-full">
      <style>{`
        .leaflet-container { font-family: inherit; background: #e8eef4; }
        .hc-pin-preco { background:#fff; color:#0f172a; border:1px solid #cbd5e1; border-radius:999px; padding:4px 10px; font-size:12px; font-weight:800; box-shadow:0 2px 8px rgba(15,23,42,.25); cursor:pointer; white-space:nowrap; width:100%; }
        .hc-pin-preco:hover { transform:scale(1.12); }
        .hc-pin-ponto { width:16px; height:16px; border-radius:999px; background:#f59e0b; border:2.5px solid #fff; box-shadow:0 2px 6px rgba(15,23,42,.35); cursor:pointer; padding:0; }
        .hc-pin-ativo { background:#2563eb !important; color:#fff !important; border-color:#2563eb !important; }
        .hc-cluster { min-width:36px; height:36px; padding:0 8px; border-radius:999px; background:#2563eb; color:#fff; border:2.5px solid #fff; font-size:13px; font-weight:900; box-shadow:0 3px 10px rgba(37,99,235,.45); cursor:pointer; }
        .leaflet-popup-content-wrapper { border-radius:14px; padding:0; overflow:hidden; }
        .leaflet-popup-content { margin:0; width:260px !important; }
        .hc-popup { width:260px; }
        .hc-popup-img { width:100%; height:130px; object-fit:cover; display:block; background:#f1f5f9; }
        .hc-popup-body { padding:12px 14px 14px; display:flex; flex-direction:column; gap:4px; }
        .hc-popup-badge { align-self:flex-start; background:#eff6ff; color:#2563eb; font-size:9px; font-weight:900; text-transform:uppercase; letter-spacing:.08em; padding:3px 8px; border-radius:999px; }
        .hc-popup-title { margin:2px 0 0; font-size:15px; font-weight:900; color:#0f172a; line-height:1.3; }
        .hc-popup-meta { margin:0; font-size:12px; font-weight:600; color:#64748b; }
        .hc-popup-footer { display:flex; justify-content:space-between; align-items:center; gap:10px; margin-top:10px; padding-top:10px; border-top:1px solid #f1f5f9; }
        .hc-popup-price { font-size:14px; font-weight:900; color:#0f172a; }
        .hc-popup-cta { background:#2563eb; color:#fff !important; font-size:11px; font-weight:900; padding:9px 14px; border-radius:9px; text-decoration:none; text-transform:uppercase; }
        .hc-popup-grupo { padding:14px; display:flex; flex-direction:column; gap:6px; width:240px; }
        .hc-popup-linha { display:block; background:#f8fafc; border:1px solid #e2e8f0; border-radius:9px; padding:8px 10px; font-size:12px; font-weight:700; color:#0f172a !important; text-decoration:none; }
      `}</style>
      <div ref={mapContainer} className="absolute inset-0" />
      <button
        type="button"
        onClick={() => map.current?.flyToBounds(LIMITES_INICIAIS, { ...OPCOES_ENQUADRAMENTO, duration: 0.7 })}
        className="absolute left-14 top-3 z-[1000] inline-flex items-center gap-1.5 bg-white text-[#0F172A] border border-slate-200 shadow-md rounded-md px-3 py-2 text-[11px] font-black uppercase tracking-widest cursor-pointer hover:border-[#2563EB] hover:text-[#2563EB]"
      >
        <LocateFixed size={14} aria-hidden />
        {isEn ? "Portugal · Spain · France" : "Portugal · Espanha · França"}
      </button>
    </div>
  );
}
