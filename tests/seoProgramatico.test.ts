import { test } from "node:test";
import assert from "node:assert/strict";
import {
  caminhoCanonicoCombinacao,
  caminhoCanonicoLocal,
  campoCorrespondeCategoria,
  campoCorrespondeLocal,
  camposReais,
  combinacaoIndexavel,
  combinacoesIndexaveis,
  distritosIndexaveis,
  hubsIndexaveis,
  paisesIndexaveis,
  slugifySeo,
} from "../lib/seoProgramatico.ts";

// Fixtures no formato real da BD (categorias/locais de 2026-12-18).
const campo = (extra: Record<string, unknown>) => ({
  nome: "Campo",
  categoria: "Línguas",
  Distrito: null,
  local: "",
  pais: "Portugal",
  idade_min: 6,
  idade_max: 17,
  ...extra,
});

const surfLisboa = campo({
  nome: "Aulas de Surf em Lisboa",
  categoria: "Surf",
  Distrito: "Lisboa",
  local: "Carcavelos, Praia da Torre (Lisboa)",
});
const desportoLisboa1 = campo({
  nome: "Férias Desportivas Decathlon",
  categoria: "Desporto",
  Distrito: "Lisboa",
  local: "Monte da Cabreira",
});
const desportoLisboa2 = campo({
  nome: "Férias desportivas de Judo",
  categoria: "Desporto",
  Distrito: "Lisboa",
  local: "Monte da Cabreira",
});
const linguasMalta = (nome: string) =>
  campo({ nome, local: "St. Julian's, Malta", pais: "Malta" });
const inglesMalta = linguasMalta("GSE Malta: Junior English Camp");
const espanholEspanha = campo({
  nome: "ISC Spain - Alicante Summer Camp (Spanish & Watersports)",
  local: "Alicante, Spain",
  pais: "Espanha",
});
const adultoCambridge = campo({
  nome: "Studio Cambridge - General English (Adults 18+)",
  Distrito: "Cambridge",
  local: "Station Road, Cambridge",
  pais: "Reino Unido",
  idade_min: 18,
  idade_max: 99,
});

test("slugifySeo: minúsculas, sem acentos nem apóstrofos", () => {
  assert.equal(slugifySeo("África do Sul"), "africa-do-sul");
  assert.equal(slugifySeo("Castelo Branco"), "castelo-branco");
  assert.equal(slugifySeo("St. Julian's"), "st-julians");
  assert.equal(slugifySeo("Évora"), "evora");
});

test("categoria real: descrição não chega, subconjuntos são estritos", () => {
  const praiaSemSurf = campo({
    nome: "Campo na praia",
    categoria: "Aventura & Natureza",
    descricao: "dias de praia e ondas",
  });
  assert.equal(campoCorrespondeCategoria(praiaSemSurf, "surf"), false);
  assert.equal(campoCorrespondeCategoria(surfLisboa, "surf"), true);
  // Desporto genérico não é futebol.
  assert.equal(campoCorrespondeCategoria(desportoLisboa1, "futebol"), false);
  assert.equal(campoCorrespondeCategoria(desportoLisboa1, "desporto"), true);
  // Línguas espanhol não é inglês; inglês em Malta é os dois.
  assert.equal(campoCorrespondeCategoria(espanholEspanha, "linguas"), true);
  assert.equal(campoCorrespondeCategoria(espanholEspanha, "ingles"), false);
  assert.equal(campoCorrespondeCategoria(inglesMalta, "ingles"), true);
  // Natureza e aventura são a mesma categoria real.
  assert.equal(campoCorrespondeCategoria(praiaSemSurf, "natureza"), true);
  assert.equal(campoCorrespondeCategoria(praiaSemSurf, "aventura"), true);
});

test("local real: local/distrito/país, não nome nem descrição", () => {
  const mencionaLisboa = campo({
    nome: "Inglês para lisboetas",
    descricao: "perto de Lisboa",
    local: "Porto",
    Distrito: "Porto",
  });
  assert.equal(campoCorrespondeLocal(mencionaLisboa, "lisboa"), false);
  assert.equal(campoCorrespondeLocal(surfLisboa, "lisboa"), true);
  assert.equal(campoCorrespondeLocal(surfLisboa, "cascais"), true); // Carcavelos
  assert.equal(campoCorrespondeLocal(surfLisboa, "anadia"), false);
  assert.equal(campoCorrespondeLocal(inglesMalta, "malta"), true);
  assert.equal(campoCorrespondeLocal(inglesMalta, "st-julians"), true);
  // Campo online com distrito antigo não está nesse distrito.
  const online = campo({
    nome: "Inglês Online",
    Distrito: "St. Julian's",
    local: "Online (Aulas em Direto)",
    pais: "Online",
  });
  assert.equal(campoCorrespondeLocal(online, "st-julians"), false);
  assert.equal(campoCorrespondeLocal(online, "online"), true);
});

test("indexável só com >= 2 campos reais, sem só-adultos", () => {
  const campos = [surfLisboa, desportoLisboa1, desportoLisboa2];
  assert.equal(combinacaoIndexavel(campos, "surf", "lisboa"), false); // só 1
  assert.equal(combinacaoIndexavel(campos, "desporto", "lisboa"), true);
  assert.equal(combinacaoIndexavel(campos, "surf", "anadia"), false); // 0
  const cambridge = [
    adultoCambridge,
    campo({
      nome: "Studio Cambridge - Sir Michael Camp",
      Distrito: "Cambridge",
      local: "Cambridge",
      pais: "Reino Unido",
    }),
  ];
  // 1 jovem + 1 só-adultos não chega.
  assert.equal(camposReais(cambridge, "linguas", "cambridge").length, 1);
  assert.equal(combinacaoIndexavel(cambridge, "linguas", "cambridge"), false);
});

test("combinacoesIndexaveis: sem aliases nem intenções distrito/país", () => {
  const campos = [
    surfLisboa,
    desportoLisboa1,
    desportoLisboa2,
    inglesMalta,
    linguasMalta("GSE Malta: Family Programme"),
    campo({
      nome: "Ousar Crescer Natal",
      categoria: "Aventura & Natureza",
      Distrito: "Lisboa",
      local: "Algés",
    }),
    campo({
      nome: "Aventura no Porto",
      categoria: "Aventura & Natureza",
      Distrito: "Porto",
      local: "Porto",
    }),
  ];
  const combos = combinacoesIndexaveis(campos).map(
    (c) => `${c.categoria}/${c.localizacao}`
  );
  assert.ok(combos.includes("desporto/lisboa"));
  assert.ok(combos.includes("linguas/malta"));
  assert.ok(!combos.includes("surf/lisboa")); // 1 campo
  assert.ok(!combos.some((c) => c.startsWith("natureza/"))); // alias
  assert.ok(!combos.some((c) => c.startsWith("verao/"))); // alias
  assert.ok(!combos.includes("campos-de-ferias/lisboa")); // -> /distrito
  assert.ok(!combos.includes("campos-de-ferias/malta")); // -> /pesquisa/pais
  assert.ok(combos.includes("aventura/portugal")); // 2 aventura reais em PT
});

test("uma URL por intenção: canonical distrito/país/alias minúsculo", () => {
  assert.equal(caminhoCanonicoLocal("lisboa"), "/distrito/lisboa");
  assert.equal(caminhoCanonicoLocal("portugal"), "/pesquisa/pais/portugal");
  assert.equal(caminhoCanonicoLocal("cascais"), "/campos-de-ferias/cascais");
  assert.equal(
    caminhoCanonicoCombinacao("campos-de-ferias", "lisboa"),
    "/distrito/lisboa"
  );
  assert.equal(
    caminhoCanonicoCombinacao("verao", "portugal"),
    "/pesquisa/pais/portugal"
  );
  assert.equal(caminhoCanonicoCombinacao("natureza", "lisboa"), "/aventura/lisboa");
  assert.equal(caminhoCanonicoCombinacao("surf", "lisboa"), null);
  assert.equal(caminhoCanonicoCombinacao("linguas", "spain"), "/linguas/espanha");
});

test("distritos/países/hubs indexáveis seguem a mesma contagem", () => {
  const campos = [
    surfLisboa,
    desportoLisboa1,
    desportoLisboa2,
    inglesMalta,
    linguasMalta("GSE Malta: Family Programme"),
  ];
  assert.deepEqual(distritosIndexaveis(campos), ["lisboa"]);
  assert.deepEqual(paisesIndexaveis(campos).sort(), ["malta", "portugal"]);
  assert.deepEqual(hubsIndexaveis(campos).sort(), [
    "desporto",
    "ingles",
    "linguas",
    "surf",
  ]);
});
