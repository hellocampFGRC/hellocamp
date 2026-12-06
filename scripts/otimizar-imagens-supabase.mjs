import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";
import dotenv from "dotenv";

dotenv.config({ path: ".env.local" });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error("Faltam NEXT_PUBLIC_SUPABASE_URL ou SUPABASE_SERVICE_ROLE_KEY no .env.local");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey);
const BUCKET = "campos-imagens";

async function otimizarUrl(url) {
  if (!url || !url.includes(`/storage/v1/object/public/${BUCKET}/`)) {
    return url;
  }

  const pathOriginal = decodeURIComponent(
    url.split(`/storage/v1/object/public/${BUCKET}/`)[1].split("?")[0]
  );

  // Baixa o ficheiro atual
  const res = await fetch(url);
  if (!res.ok) return url;
  const arrayBuffer = await res.arrayBuffer();
  const bufferOriginal = Buffer.from(arrayBuffer);

  // Se já for .webp e tiver menos de 450 KB, salta
  if (pathOriginal.endsWith(".webp") && bufferOriginal.length <= 450 * 1024) {
    console.log(`⏭️  Já otimizada (${Math.round(bufferOriginal.length / 1024)} KB): ${pathOriginal}`);
    return url;
  }

  // Converte para WebP Full HD (1920px, qualidade 86%)
  const bufferWebp = await sharp(bufferOriginal)
    .rotate() // Respeita orientação EXIF do telemóvel
    .resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 86, effort: 5 })
    .toBuffer();

  if (bufferWebp.length >= bufferOriginal.length) {
    console.log(`⏭️  Original já é mais leve: ${pathOriginal}`);
    return url;
  }

  const novoPath = pathOriginal.replace(/\.[^/.]+$/, "") + `_opt_${Date.now()}.webp`;

  const { error: upErr } = await supabase.storage
    .from(BUCKET)
    .upload(novoPath, bufferWebp, {
      contentType: "image/webp",
      cacheControl: "31536000",
      upsert: true,
    });

  if (upErr) {
    console.error(`❌ Erro upload ${novoPath}:`, upErr.message);
    return url;
  }

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(novoPath);

  // Remove o ficheiro pesado antigo para libertar espaço no Supabase
  await supabase.storage.from(BUCKET).remove([pathOriginal]);

  const poupanca = Math.round((1 - bufferWebp.length / bufferOriginal.length) * 100);
  console.log(
    `✅ ${pathOriginal} -> ${Math.round(bufferOriginal.length / 1024)} KB → ${Math.round(
      bufferWebp.length / 1024
    )} KB (-${poupanca}%)`
  );

  return pub.publicUrl;
}

async function main() {
  console.log("🚀 A iniciar otimização das imagens existentes no Supabase...\n");

  // 1. Otimizar tabela public.campos
  const { data: campos, error } = await supabase
    .from("campos")
    .select("id, nome, imagem, galeria");

  if (error) throw error;

  for (const campo of campos || []) {
    let mudou = false;
    const novaCapa = await otimizarUrl(campo.imagem);
    if (novaCapa !== campo.imagem) mudou = true;

    const novaGaleria = [];
    if (Array.isArray(campo.galeria)) {
      for (const imgUrl of campo.galeria) {
        const opt = await otimizarUrl(imgUrl);
        if (opt !== imgUrl) mudou = true;
        novaGaleria.push(opt);
      }
    }

    if (mudou) {
      await supabase
        .from("campos")
        .update({ imagem: novaCapa, galeria: novaGaleria })
        .eq("id", campo.id);
      console.log(`💾 Campo atualizado: ${campo.nome}\n`);
    }
  }

  // 2. Otimizar capas da tabela public.institucional_iniciativas (Autarquias)
  const { data: iniciativas } = await supabase
    .from("institucional_iniciativas")
    .select("id, titulo, imagem_capa_url");

  for (const inst of iniciativas || []) {
    if (!inst.imagem_capa_url) continue;
    const novaCapa = await otimizarUrl(inst.imagem_capa_url);
    if (novaCapa !== inst.imagem_capa_url) {
      await supabase
        .from("institucional_iniciativas")
        .update({ imagem_capa_url: novaCapa })
        .eq("id", inst.id);
      console.log(`💾 Iniciativa autárquica atualizada: ${inst.titulo}\n`);
    }
  }

  console.log("🎉 Concluído! Todas as imagens existentes foram otimizadas.");
}

main().catch(console.error);