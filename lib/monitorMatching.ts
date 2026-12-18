// Bolsa de Monitores: completude do perfil e matching monitor ↔ campo.
// Lógica pura/testável. Colunas novas (migration 20261218000005) são
// opcionais — tudo degrada com o schema atual.

export interface MonitorLike {
  nome_completo?: string | null;
  data_nascimento?: string | null;
  telefone?: string | null;
  email?: string | null;
  distrito_residencia?: string | null;
  experiencia_anos?: number | null;
  certificacoes?: unknown;
  disponibilidade?: unknown;
  bio?: string | null;
  fotografia_url?: string | null;
  cv_url?: string | null;
  areas_atuacao?: unknown;
  calendario_disponibilidade?: unknown;
  autorizacao_pais_url?: string | null;
  // Colunas novas (opcionais até à migration)
  titulo_profissional?: string | null;
  paises_trabalho?: unknown;
  raio_km?: number | null;
  valor_esperado_dia?: number | null;
  linguas?: unknown;
  idades_preferidas?: unknown;
  modalidades?: unknown;
  disponivel?: boolean | null;
}

export interface CampoLike {
  nome?: string | null;
  categoria?: string | null;
  Distrito?: string | null;
  local?: string | null;
  pais?: string | null;
  idade_min?: number | null;
  idade_max?: number | null;
  linguas_faladas?: string | null;
}

function lista(valor: unknown): string[] {
  if (Array.isArray(valor)) return valor.map(String).filter(Boolean);
  if (typeof valor === "string" && valor.trim()) {
    return valor.split(/[,;|]/).map((v) => v.trim()).filter(Boolean);
  }
  return [];
}

function normalizar(texto?: string | null): string {
  return (texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function idadeMonitor(
  dataNascimento?: string | null,
  hoje = new Date()
): number | null {
  if (!dataNascimento) return null;
  const nasc = new Date(dataNascimento);
  if (isNaN(nasc.getTime())) return null;
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const m = hoje.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) idade--;
  return idade;
}

export interface CompletudeMonitor {
  percentagem: number;
  faltas: string[];
  proximoPasso: string | null;
}

/** Completude do perfil (LinkedIn-style): o que falta para ser encontrado. */
export function completudeMonitor(
  monitor: MonitorLike,
  isEn = false
): CompletudeMonitor {
  const idade = idadeMonitor(monitor.data_nascimento);
  const itens: { ok: boolean; faltaPt: string; faltaEn: string }[] = [
    { ok: !!monitor.fotografia_url, faltaPt: "Fotografia de perfil", faltaEn: "Profile photo" },
    { ok: !!(monitor.bio && monitor.bio.trim().length >= 40), faltaPt: "Apresentação (bio)", faltaEn: "About section (bio)" },
    { ok: lista(monitor.areas_atuacao).length > 0 || !!monitor.distrito_residencia, faltaPt: "Regiões onde quer trabalhar", faltaEn: "Regions where you want to work" },
    { ok: lista(monitor.disponibilidade).length > 0, faltaPt: "Épocas de disponibilidade", faltaEn: "Availability seasons" },
    { ok: lista(monitor.calendario_disponibilidade).length > 0, faltaPt: "Calendário de dias disponíveis", faltaEn: "Available-days calendar" },
    { ok: lista(monitor.certificacoes).length > 0, faltaPt: "Certificações", faltaEn: "Certifications" },
    { ok: !!monitor.cv_url, faltaPt: "CV em PDF", faltaEn: "CV (PDF)" },
    { ok: !!monitor.telefone, faltaPt: "Telefone", faltaEn: "Phone" },
    {
      ok: idade === null || idade >= 18 || !!monitor.autorizacao_pais_url,
      faltaPt: "Autorização parental (menor de 18)",
      faltaEn: "Parental authorisation (under 18)",
    },
  ];
  const feitos = itens.filter((i) => i.ok).length;
  const faltas = itens
    .filter((i) => !i.ok)
    .map((i) => (isEn ? i.faltaEn : i.faltaPt));
  return {
    percentagem: Math.round((feitos / itens.length) * 100),
    faltas,
    proximoPasso: faltas[0] || null,
  };
}

export interface Compatibilidade {
  /** 0-100 */
  score: number;
  motivos: string[];
}

/** Matching simples e explicável entre monitor e campo. */
export function compatibilidadeMonitorCampo(
  monitor: MonitorLike,
  campo: CampoLike,
  isEn = false
): Compatibilidade {
  let score = 0;
  const motivos: string[] = [];
  const areas = lista(monitor.areas_atuacao).map(normalizar);
  const distritoCampo = normalizar(campo.Distrito || campo.local);
  const paisCampo = normalizar(campo.pais || "Portugal");
  const paises = lista(monitor.paises_trabalho).map(normalizar);

  if (
    areas.some((a) => a.includes("todo o pais") || a.includes("nationwide")) ||
    (distritoCampo && areas.some((a) => distritoCampo.includes(a) || a.includes(distritoCampo))) ||
    normalizar(monitor.distrito_residencia) === distritoCampo
  ) {
    score += 35;
    motivos.push(isEn ? "Works in this region" : "Trabalha nesta região");
  } else if (paises.length && paises.some((p) => paisCampo.includes(p) || p.includes(paisCampo))) {
    score += 25;
    motivos.push(isEn ? "Wants to work in this country" : "Quer trabalhar neste país");
  }

  const modalidades = lista(monitor.modalidades).map(normalizar);
  const categoria = normalizar(campo.categoria);
  if (categoria && modalidades.some((m) => categoria.includes(m) || m.includes(categoria))) {
    score += 25;
    motivos.push(isEn ? "Preferred activity type" : "Modalidade preferida");
  }

  const linguasMonitor = lista(monitor.linguas).map(normalizar);
  const linguasCampo = lista(campo.linguas_faladas).map(normalizar);
  if (linguasMonitor.length && linguasCampo.length &&
      linguasMonitor.some((l) => linguasCampo.includes(l))) {
    score += 15;
    motivos.push(isEn ? "Shared language" : "Língua em comum");
  }

  if (lista(monitor.calendario_disponibilidade).length > 0) {
    score += 10;
    motivos.push(isEn ? "Calendar availability set" : "Disponibilidade no calendário");
  }
  if (lista(monitor.certificacoes).length > 0) {
    score += 10;
    motivos.push(isEn ? "Has certifications" : "Tem certificações");
  }
  if ((monitor.experiencia_anos || 0) >= 2) {
    score += 5;
    motivos.push(isEn ? "2+ years of experience" : "2+ anos de experiência");
  }

  return { score: Math.min(100, score), motivos };
}

/** Ordena monitores por compatibilidade com um campo (desc). */
export function ordenarMonitoresParaCampo<T extends MonitorLike>(
  monitores: T[],
  campo: CampoLike,
  isEn = false
): { monitor: T; compatibilidade: Compatibilidade }[] {
  return monitores
    .map((monitor) => ({
      monitor,
      compatibilidade: compatibilidadeMonitorCampo(monitor, campo, isEn),
    }))
    .sort((a, b) => b.compatibilidade.score - a.compatibilidade.score);
}
