import { test } from "node:test";
import assert from "node:assert/strict";
import {
  epocasExplicitas,
  epocaCorresponde,
  filtrarCamposMapa,
  filtrosDeQuery,
  queryDeFiltros,
  agruparPins,
  coordenadasValidas,
  coordenadasDoCampo,
  pinsParaEnquadrar,
  opcoesDistrito,
  FILTROS_VAZIOS,
} from "../lib/mapaFiltros.ts";
import {
  categoriaCorresponde, paisCorresponde, idadeCorresponde,
} from "../lib/campos.ts";
import { precoDoCampo } from "../lib/preco.ts";

const matchers = {
  categoriaCorresponde,
  paisCorresponde,
  idadeCorresponde,
  precoMinimo: (c: never) => precoDoCampo(c).preco,
};

const campo = (extra: Record<string, unknown> = {}) => ({
  id: 1,
  nome: "Campo Surf",
  categoria: "Surf",
  pais: "Portugal",
  Distrito: "Lisboa",
  local: "Cascais",
  idade_min: 7,
  idade_max: 12,
  preco: 250,
  latitude: 38.7,
  longitude: -9.3,
  ...extra,
});

test("época: texto explícito e datas do calendário", () => {
  assert.deepEqual([...epocasExplicitas(campo({ nome: "Campo de Natal" }))], ["natal"]);
  assert.ok(epocasExplicitas(campo({ descricao: "Programa de Páscoa" })).has("pascoa"));
  assert.ok(epocasExplicitas(campo({ descricao: "Easter camp" })).has("pascoa"));
  assert.ok(epocasExplicitas(campo({ nome: "Carnaval Aventura" })).has("carnaval"));
  const julho = campo({
    calendario_funcionamento: { data_inicio: "2027-07-05", data_fim: "2027-07-12" },
  });
  assert.ok(epocasExplicitas(julho).has("verao"));
  const dezembro = campo({ pacotes: [{ variantes: [], data: "2027-12-27" }] });
  assert.ok(epocasExplicitas(dezembro).has("natal"));
  // Março sozinho não inventa Páscoa/Carnaval.
  const marco = campo({ calendario_funcionamento: { data_inicio: "2027-03-10" } });
  assert.equal(epocasExplicitas(marco).size, 0);
});

test("época: verão é o defeito, outras épocas exigem sinal", () => {
  const generico = campo();
  assert.equal(epocaCorresponde(generico, "verao"), true);
  assert.equal(epocaCorresponde(generico, "natal"), false);
  const soNatal = campo({ nome: "Colónia de Natal" });
  assert.equal(epocaCorresponde(soNatal, "verao"), false);
  assert.equal(epocaCorresponde(soNatal, "natal"), true);
  const natalEVerao = campo({ nome: "Natal e Verão" });
  assert.equal(epocaCorresponde(natalEVerao, "verao"), true);
  assert.equal(epocaCorresponde(generico, ""), true);
});

test("filtros: categoria/país/distrito/idade/preço/texto combinados", () => {
  const campos = [
    campo({ id: 1 }),
    campo({ id: 2, nome: "Inglês em Malta", categoria: "Inglês", pais: "Malta", Distrito: "", local: "Valeta", preco: 900, idade_min: 13, idade_max: 17 }),
    campo({ id: 3, nome: "Surf Porto", Distrito: "Porto", local: "Matosinhos", preco: 0, pacotes: [{ variantes: [{ preco: 120 }] }], idade_min: 4, idade_max: 6 }),
  ];
  const ids = (f: Partial<typeof FILTROS_VAZIOS>) =>
    filtrarCamposMapa(campos, { ...FILTROS_VAZIOS, ...f }, matchers).map((c) => c.id);
  assert.deepEqual(ids({ categoria: "Línguas" }), [2]); // canónica: Inglês -> Línguas
  assert.deepEqual(ids({ pais: "Malta" }), [2]);
  assert.deepEqual(ids({ distrito: "porto" }), [3]);
  assert.deepEqual(ids({ idade: "3-6" }), [3]);
  assert.deepEqual(ids({ idade: "13-18" }), [2]);
  assert.deepEqual(ids({ precoMax: 300 }), [1, 3]); // preço do pacote conta
  assert.deepEqual(ids({ q: "cascais" }), [1]);
  assert.deepEqual(ids({ q: "surf", distrito: "Lisboa" }), [1]);
});

test("preço máximo exclui campos sem preço conhecido", () => {
  const semPreco = campo({ preco: 0, pacotes: [] });
  assert.equal(matchers.precoMinimo(semPreco as never), 0);
  assert.deepEqual(
    filtrarCamposMapa([semPreco], { ...FILTROS_VAZIOS, precoMax: 500 }, matchers),
    []
  );
  assert.equal(filtrarCamposMapa([semPreco], FILTROS_VAZIOS, matchers).length, 1);
});

test("query string: ida e volta, valores inválidos ignorados", () => {
  const f = { ...FILTROS_VAZIOS, q: "surf", categoria: "Surf", idade: "7-12", epoca: "verao", precoMax: 300 };
  assert.deepEqual(filtrosDeQuery(new URLSearchParams(queryDeFiltros(f))), f);
  assert.equal(queryDeFiltros(FILTROS_VAZIOS), "");
  const mau = filtrosDeQuery(new URLSearchParams("idade=99-100&epoca=outono&preco_max=-5"));
  assert.deepEqual([mau.idade, mau.epoca, mau.precoMax], ["", "", 0]);
});

test("clustering: grelha no zoom baixo, individual no zoom alto", () => {
  const pontos = [
    { id: 1, latitude: 38.72, longitude: -9.14 },
    { id: 2, latitude: 38.75, longitude: -9.1 },
    { id: 3, latitude: 41.15, longitude: -8.61 },
  ];
  const baixo = agruparPins(pontos, 5);
  assert.ok(baixo.some((g) => g.itens.length === 2));
  const alto = agruparPins(pontos, 12);
  assert.equal(alto.length, 3);
  const iguais = agruparPins(
    [
      { id: 1, latitude: 38.72, longitude: -9.14 },
      { id: 2, latitude: 38.72, longitude: -9.14 },
    ],
    14
  );
  assert.equal(iguais.length, 1);
  assert.equal(iguais[0].itens.length, 2);
});

test("coordenadas e distritos", () => {
  assert.deepEqual(coordenadasValidas(campo()), { lat: 38.7, lng: -9.3 });
  assert.equal(coordenadasValidas(campo({ latitude: 0 })), null);
  assert.equal(coordenadasValidas(campo({ longitude: null })), null);
  assert.equal(coordenadasValidas(campo({ latitude: "abc" })), null);
  assert.deepEqual(
    opcoesDistrito([campo(), campo({ Distrito: "Porto" }), campo({ Distrito: "lisboa" }), campo({ Distrito: "" })]),
    ["Lisboa", "Porto"]
  );
});

test("coordenadas aproximadas e enquadramento inicial", () => {
  // Sem coords na BD: centroide da localidade indicada no campo.
  const alges = coordenadasDoCampo(campo({ latitude: null, longitude: null, local: "Miraflores, Algés", pais: "Portugal" }));
  assert.ok(alges && alges.aproximada && alges.lat > 38 && alges.lat < 39.5);
  const chipre = coordenadasDoCampo(campo({ latitude: null, longitude: null, local: "Larnaca", pais: "Chipre" }));
  assert.ok(chipre && chipre.lng > 32);
  // Online nunca tem pin, mesmo com coords herdadas.
  assert.equal(coordenadasDoCampo(campo({ pais: "Online" })), null);
  // Reais têm prioridade.
  assert.deepEqual(coordenadasDoCampo(campo()), { lat: 38.7, lng: -9.3, aproximada: false });
  // Enquadramento inicial europeu ignora outlier intercontinental.
  const pins = [
    { id: 1, latitude: 38.7, longitude: -9.3 },
    { id: 2, latitude: 52.2, longitude: 0.13 },
    { id: 3, latitude: -33.9, longitude: 18.4 },
  ];
  assert.equal(pinsParaEnquadrar(pins).length, 2);
});
