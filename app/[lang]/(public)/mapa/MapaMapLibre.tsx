"use client";

import { useEffect, useRef, useMemo } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { getCampoUrl } from "@/lib/campoSlug";

if (typeof window !== "undefined") {
  try {
    // @ts-ignore
    if (typeof (maplibregl as any).setWorkerUrl === "function") {
      (maplibregl as any).setWorkerUrl(
        "https://cdn.jsdelivr.net/npm/maplibre-gl@5.0.1/dist/maplibre-gl-csp-worker.js"
      );
    }
  } catch (e) {
    console.warn("[MAPA] setWorkerUrl falhou:", e);
  }
}

interface CampoMarkerItem {
  id: string | number;
  url: string;
  nome: string;
  imagem?: string;
  categoria?: string;
  preco: number;
  latitude: number;
  longitude: number;
}

interface MapaMapLibreProps {
  campos: any[];
  lang: string;
  hasActiveFilter?: boolean;
}

const FALLBACK_IMG =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 200'%3E%3Crect fill='%23f1f5f9' width='400' height='200'/%3E%3Ctext x='50%25' y='50%25' font-family='sans-serif' font-size='16' font-weight='bold' fill='%2394a3b8' text-anchor='middle' dy='.3em'%3EHelloCamp%3C/text%3E%3C/svg%3E";

const esriRasterStyle: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    "esri-tiles": {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution:
        '&copy; <a href="https://www.esri.com/" target="_blank">Esri</a>, NAVTEQ, Garmin',
    },
  },
  layers: [
    {
      id: "esri-tiles-layer",
      type: "raster",
      source: "esri-tiles",
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

// Centro afastado sobre a Península Ibérica (Portugal + Espanha + envolvente)
const IBERIA_OVERVIEW_CENTER: [number, number] = [-4.6, 39.85];
const IBERIA_OVERVIEW_ZOOM = 4.4;

function calcularPrecoMinimo(c: any): number {
  let p = Number(c?.preco) || 0;
  if (!p && Array.isArray(c?.pacotes) && c.pacotes.length > 0) {
    const valores = c.pacotes
      .flatMap((pac: any) =>
        Array.isArray(pac?.variantes)
          ? pac.variantes.map((v: any) => Number(v?.preco) || 0)
          : []
      )
      .filter((n: number) => n > 0);
    if (valores.length > 0) p = Math.min(...valores);
  }
  return p;
}

export default function MapaMapLibre({
  campos,
  lang,
  hasActiveFilter = false,
}: MapaMapLibreProps) {
  const mapContainer = useRef<HTMLDivElement | null>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const isEn = lang === "en";

  const camposValidos = useMemo<CampoMarkerItem[]>(() => {
    const lista = campos || [];
    const contagemCoords: Record<string, number> = {};

    return lista
      .map((c): CampoMarkerItem | null => {
        const latBase = Number(c.latitude);
        const lngBase = Number(c.longitude);
        if (
          c.latitude == null ||
          c.longitude == null ||
          c.latitude === "" ||
          c.longitude === "" ||
          isNaN(latBase) ||
          isNaN(lngBase) ||
          latBase === 0 ||
          lngBase === 0
        ) {
          return null;
        }

        const chave = `${latBase.toFixed(4)},${lngBase.toFixed(4)}`;
        const ocorrencia = contagemCoords[chave] || 0;
        contagemCoords[chave] = ocorrencia + 1;

        let lat = latBase;
        let lng = lngBase;
        if (ocorrencia > 0) {
          const angulo = (ocorrencia * 2 * Math.PI) / 6;
          const raio = 0.00035 * Math.ceil(ocorrencia / 6);
          lat = latBase + Math.sin(angulo) * raio;
          lng = lngBase + Math.cos(angulo) * raio;
        }

        const imgFinal =
          c.imagem && String(c.imagem).startsWith("http")
            ? c.imagem
            : Array.isArray(c.galeria) &&
              c.galeria.length > 0 &&
              String(c.galeria[0]).startsWith("http")
            ? c.galeria[0]
            : FALLBACK_IMG;

        return {
          id: c.id,
          url: getCampoUrl(c, lang),
          nome: isEn && c.nome_en ? c.nome_en : c.nome,
          imagem: imgFinal,
          categoria: isEn && c.categoria_en ? c.categoria_en : c.categoria,
          preco: calcularPrecoMinimo(c),
          latitude: lat,
          longitude: lng,
        };
      })
      .filter((c): c is CampoMarkerItem => c !== null);
  }, [campos, lang, isEn]);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const instance = new maplibregl.Map({
      container: mapContainer.current,
      style: esriRasterStyle,
      center: IBERIA_OVERVIEW_CENTER,
      zoom: IBERIA_OVERVIEW_ZOOM,
      minZoom: 2.5,
      maxZoom: 19,
      attributionControl: { compact: true },
    });

    instance.dragRotate.disable();
    instance.touchZoomRotate.disableRotation();
    instance.keyboard.disableRotation();

    map.current = instance;

    instance.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "top-right"
    );

    const resizeObserver = new ResizeObserver(() => instance.resize());
    if (mapContainer.current) resizeObserver.observe(mapContainer.current);
    const raf = requestAnimationFrame(() => instance.resize());

    return () => {
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      instance.remove();
      map.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = map.current;
    if (!instance) return;

    const setupMarkers = () => {
      const existing = (instance as any)._hcMarkers as
        | maplibregl.Marker[]
        | undefined;
      if (existing) existing.forEach((m) => m.remove());
      (instance as any)._hcMarkers = [];

      if (camposValidos.length === 0) return;

      const newMarkers: maplibregl.Marker[] = [];

      camposValidos.forEach((c) => {
        const el = document.createElement("div");
        el.className = "hc-marker-root";

        el.addEventListener("mouseenter", () => {
          el.style.zIndex = "999";
        });
        el.addEventListener("mouseleave", () => {
          el.style.zIndex = "";
        });

        const precoHtml =
          c.preco > 0
            ? `<div>
                 <span class="hc-popup-from">${isEn ? "From" : "Desde"}</span>
                 <p class="hc-popup-price">${c.preco}€</p>
               </div>`
            : `<span class="hc-popup-from">${
                isEn ? "On Request" : "Sob Consulta"
              }</span>`;

        el.innerHTML = `
          <div class="hc-marker-container">
            <div class="hc-pin-svg">
              <svg viewBox="0 0 24 24" width="36" height="36" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#e2a41d" stroke="#ffffff" stroke-width="1.5"/>
              </svg>
            </div>

            <div class="hc-hover-bridge"></div>

            <div class="hc-hover-popup">
              <div class="hc-popup-img-wrap">
                <img src="${c.imagem || FALLBACK_IMG}" alt="${escapeHtml(
          c.nome
        )}" class="hc-popup-img" loading="lazy" onerror="this.src='${FALLBACK_IMG}'"/>
                ${
                  c.categoria
                    ? `<span class="hc-popup-badge">${escapeHtml(
                        c.categoria
                      )}</span>`
                    : ""
                }
              </div>
              <div class="hc-popup-body">
                <h3 class="hc-popup-title">${escapeHtml(c.nome)}</h3>
                <div class="hc-popup-footer">
                  ${precoHtml}
                  <a href="${escapeHtml(c.url)}" class="hc-popup-cta">
                    ${isEn ? "View Camp" : "Ver Campo"}
                  </a>
                </div>
              </div>
            </div>
          </div>
        `;

        const marker = new maplibregl.Marker({
          element: el,
          anchor: "bottom",
          offset: [0, 3],
        })
          .setLngLat([c.longitude, c.latitude])
          .addTo(instance);

        newMarkers.push(marker);
      });

      (instance as any)._hcMarkers = newMarkers;

      // Mantém vista ampla sobre Portugal & Espanha sem filtro; aproxima ao filtrar
      if (!hasActiveFilter) {
        instance.flyTo({
          center: IBERIA_OVERVIEW_CENTER,
          zoom: IBERIA_OVERVIEW_ZOOM,
          duration: 700,
        });
      } else if (camposValidos.length === 1) {
        instance.flyTo({
          center: [camposValidos[0].longitude, camposValidos[0].latitude],
          zoom: 9,
          duration: 800,
        });
      } else if (camposValidos.length > 1) {
        const bounds = new maplibregl.LngLatBounds();
        camposValidos.forEach((c) => bounds.extend([c.longitude, c.latitude]));
        instance.fitBounds(bounds, {
          padding: 90,
          duration: 800,
          maxZoom: 8,
        });
      }
    };

    setupMarkers();
    instance.once("load", setupMarkers);
  }, [camposValidos, hasActiveFilter, isEn]);

  return (
    <>
      <style>{`
        .maplibregl-marker.hc-marker-root {
          position: absolute !important;
          top: 0 !important;
          left: 0 !important;
          width: 36px;
          height: 36px;
          pointer-events: auto;
        }

        .hc-marker-container {
          position: relative;
          width: 36px;
          height: 36px;
          display: flex;
          justify-content: center;
          align-items: flex-end;
          cursor: pointer;
        }

        .hc-pin-svg {
          display: flex;
          transform-origin: bottom center;
          transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
          filter: drop-shadow(0px 4px 6px rgba(226, 164, 29, 0.4));
        }

        .hc-marker-container:hover .hc-pin-svg {
          transform: scale(1.15) translateY(-2px);
        }

        .hc-hover-bridge {
          position: absolute;
          bottom: 30px;
          left: 50%;
          transform: translateX(-50%);
          width: 60px;
          height: 20px;
          background: transparent;
        }

        .hc-hover-popup {
          position: absolute;
          bottom: 44px;
          left: 50%;
          transform: translateX(-50%) translateY(10px);
          width: 260px;
          background: white;
          border-radius: 16px;
          box-shadow: 0 10px 30px -5px rgba(0,0,0,0.2);
          opacity: 0;
          visibility: hidden;
          transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
          pointer-events: none;
          overflow: hidden;
          border: 1px solid #f1f5f9;
        }

        .hc-marker-container:hover .hc-hover-popup {
          opacity: 1;
          visibility: visible;
          transform: translateX(-50%) translateY(0);
          pointer-events: auto;
        }

        .hc-popup-img-wrap {
          position: relative;
          width: 100%;
          height: 140px;
          background: #f8fafc;
        }
        .hc-popup-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          margin: 0;
        }
        .hc-popup-badge {
          position: absolute;
          top: 12px;
          left: 12px;
          background: rgba(255,255,255,0.95);
          backdrop-filter: blur(4px);
          color: #0f172a;
          font-size: 9px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          padding: 6px 10px;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.05);
        }

        .hc-popup-body {
          padding: 16px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .hc-popup-title {
          margin: 0;
          font-size: 15px;
          font-weight: 900;
          color: #0f172a;
          line-height: 1.3;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
          text-align: left;
        }

        .hc-popup-footer {
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          margin-top: 4px;
          padding-top: 12px;
          border-top: 1px solid #f1f5f9;
        }

        .hc-popup-from {
          display: block;
          font-size: 9px;
          font-weight: 800;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          margin-bottom: 2px;
        }

        .hc-popup-price {
          margin: 0;
          font-size: 20px;
          font-weight: 900;
          color: #0f172a;
          text-align: left;
          line-height: 1;
        }

        .hc-popup-cta {
          background: #0f172a;
          color: white;
          font-size: 11px;
          font-weight: 900;
          padding: 10px 16px;
          border-radius: 10px;
          text-decoration: none;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          transition: background 0.15s ease;
        }

        .hc-popup-cta:hover {
          background: #e2a41d;
        }
      `}</style>
      <div
        ref={mapContainer}
        className="w-full h-full bg-[#f1f5f9]"
        style={{ minHeight: "400px" }}
      />
    </>
  );
}

function escapeHtml(str: string): string {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}