import { test } from "node:test";
import assert from "node:assert/strict";
import {
  scaledDimensions,
  isOptimizableImage,
  outputName,
  invalidImageMessage,
  optimizeImages,
  DEFAULT_MAX_SIDE,
  AVATAR_MAX_SIDE,
  DEFAULT_QUALITY,
} from "../lib/imageOptimization.ts";

test("dimensões: reduz lado maior mantendo proporção", () => {
  assert.deepEqual(scaledDimensions(4000, 3000, 1600), { width: 1600, height: 1200 });
  assert.deepEqual(scaledDimensions(3000, 4000, 800), { width: 600, height: 800 });
  assert.deepEqual(scaledDimensions(1200, 900, 1600), { width: 1200, height: 900 });
});

test("defaults: 1600px galeria, 800px avatar, qualidade 0.8", () => {
  assert.equal(DEFAULT_MAX_SIDE, 1600);
  assert.equal(AVATAR_MAX_SIDE, 800);
  assert.equal(DEFAULT_QUALITY, 0.8);
});

test("só imagens raster são otimizadas; PDF/SVG/GIF intactos", () => {
  assert.equal(isOptimizableImage("image/jpeg"), true);
  assert.equal(isOptimizableImage("image/png"), true);
  assert.equal(isOptimizableImage("application/pdf"), false);
  assert.equal(isOptimizableImage("image/svg+xml"), false);
  assert.equal(isOptimizableImage("image/gif"), false);
});

test("nome de saída segue o mime real", () => {
  assert.equal(outputName("foto praia.jpg", "image/webp"), "foto praia.webp");
  assert.equal(outputName("logo.png", "image/jpeg"), "logo.jpg");
});

test("sem limite de tamanho: erro só para imagem inválida/corrompida", () => {
  assert.match(invalidImageMessage(false, "foto.jpg"), /não é uma imagem válida/);
  assert.match(invalidImageMessage(true, "foto.jpg"), /not a valid image/);
  assert.doesNotMatch(invalidImageMessage(false), /25 MB|demasiado grande/);
});

test("lote: documentos passam intactos, sem bloqueio por tamanho", async () => {
  const pdf = new File(["%PDF-1.7"], "brochura.pdf", { type: "application/pdf" });
  const svg = new File(["<svg/>"], "logo.svg", { type: "image/svg+xml" });
  const { files, errors } = await optimizeImages([pdf, svg]);
  assert.equal(files.length, 2);
  assert.equal(errors.length, 0);
});
