import "dotenv/config";
import { iniciarPgliteLocal } from "./database/pgliteLocal.js";

async function rodarSeedLocal() {
  const local = await iniciarPgliteLocal();
  const { prisma } = await import("./database/prisma.js");
  const { executarSeed } = await import("../prisma/seed.js");

  try {
    const resumo = await executarSeed(prisma);
    console.log("Seed concluído (PGlite local):", resumo);
    console.log(`Dados persistidos em: ${local.dataDir}`);
  } finally {
    await prisma.$disconnect();
    await local.encerrar();
  }
}

rodarSeedLocal().catch(erro => {
  console.error("Falha ao executar seed no PGlite local:", erro);
  process.exit(1);
});
