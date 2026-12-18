// Brochura/apresentação do campo (PDF): validação de upload e
// normalização dos registos guardados em campos.programas_pdf.

export const BROCHURA_MAX_BYTES = 10 * 1024 * 1024; // 10 MB
export const BROCHURA_MAX_FICHEIROS = 5;

export interface FicheiroBrochura {
  name: string;
  size: number;
  type?: string;
}

/** Erro em PT/EN ou null se válido. Só PDF, até 10 MB. */
export function validarBrochura(
  ficheiro: FicheiroBrochura,
  isEn = false
): string | null {
  const nome = ficheiro.name || "";
  const ehPdf =
    nome.toLowerCase().endsWith(".pdf") &&
    (!ficheiro.type || ficheiro.type === "application/pdf");
  if (!ehPdf) {
    return isEn
      ? `“${nome}” is not a PDF. The camp brochure must be a PDF file.`
      : `“${nome}” não é um PDF. A brochura do campo tem de ser um ficheiro PDF.`;
  }
  if (ficheiro.size > BROCHURA_MAX_BYTES) {
    return isEn
      ? `“${nome}” is larger than 10 MB. Please compress the PDF and try again.`
      : `“${nome}” tem mais de 10 MB. Comprima o PDF e tente novamente.`;
  }
  if (ficheiro.size === 0) {
    return isEn ? `“${nome}” is empty.` : `“${nome}” está vazio.`;
  }
  return null;
}

/** Confirma a assinatura %PDF nos primeiros bytes (anti-renomeação). */
export async function temAssinaturaPdf(ficheiro: Blob): Promise<boolean> {
  try {
    const cabeca = new Uint8Array(await ficheiro.slice(0, 5).arrayBuffer());
    return (
      cabeca.length === 5 &&
      cabeca[0] === 0x25 && // %
      cabeca[1] === 0x50 && // P
      cabeca[2] === 0x44 && // D
      cabeca[3] === 0x46 && // F
      cabeca[4] === 0x2d // -
    );
  } catch {
    return false;
  }
}

export interface BrochuraCampo {
  nome: string;
  url: string;
}

/** Aceita {nome,url}, {name,url} ou string; só URLs https. */
export function normalizarBrochuras(valor: unknown): BrochuraCampo[] {
  if (!Array.isArray(valor)) return [];
  const resultado: BrochuraCampo[] = [];
  for (const item of valor) {
    let nome = "";
    let url = "";
    if (typeof item === "string") {
      url = item;
    } else if (item && typeof item === "object") {
      const registo = item as Record<string, unknown>;
      url = typeof registo.url === "string" ? registo.url : "";
      nome =
        typeof registo.nome === "string"
          ? registo.nome
          : typeof registo.name === "string"
            ? registo.name
            : "";
    }
    if (!/^https:\/\//i.test(url.trim())) continue;
    resultado.push({ nome: nome.trim(), url: url.trim() });
  }
  return resultado;
}
