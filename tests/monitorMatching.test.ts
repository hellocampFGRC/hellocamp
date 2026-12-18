import { test } from "node:test";
import assert from "node:assert/strict";
import {
  completudeMonitor,
  compatibilidadeMonitorCampo,
} from "../lib/monitorMatching.ts";

test("completude monitor: perfil vazio vs completo", () => {
  const vazio = completudeMonitor({});
  assert.ok(vazio.percentagem < 30);
  assert.ok(vazio.proximoPasso);
  const completo = completudeMonitor({
    fotografia_url: "https://x.pt/f.jpg",
    bio: "Monitor de surf com experiência em campos de férias para crianças.",
    areas_atuacao: ["Lisboa"],
    disponibilidade: ["Verão"],
    calendario_disponibilidade: ["2027-07-01"],
    certificacoes: ["IPDJ"],
    cv_url: "https://x.pt/cv.pdf",
    telefone: "910000000",
    data_nascimento: "2000-01-01",
  });
  assert.equal(completo.percentagem, 100);
  assert.equal(completo.faltas.length, 0);
});

test("matching monitor-campo: região e modalidade pontuam", () => {
  const monitor = {
    areas_atuacao: ["Lisboa"],
    modalidades: ["Desporto"],
    calendario_disponibilidade: ["2027-07-01"],
    certificacoes: ["Surf_Nautica"],
    experiencia_anos: 3,
  };
  const campo = { categoria: "Desporto", Distrito: "Lisboa", pais: "Portugal" };
  const r = compatibilidadeMonitorCampo(monitor, campo);
  assert.ok(r.score >= 70, `score ${r.score}`);
  assert.ok(r.motivos.length >= 3);
  const longe = compatibilidadeMonitorCampo(
    { areas_atuacao: ["Faro"] },
    { categoria: "Línguas", Distrito: "Porto", pais: "Portugal" }
  );
  assert.equal(longe.score, 0);
});
