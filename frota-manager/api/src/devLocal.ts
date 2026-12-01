import "dotenv/config";
import { iniciarPgliteLocal } from "./database/pgliteLocal.js";

async function iniciar() {
  const local = await iniciarPgliteLocal();

  const { app } = await import("./app.js");
  const { prisma } = await import("./database/prisma.js");

  if (process.argv.includes("--seed")) {
    const { executarSeed } = await import("../prisma/seed.js");
    const resumo = await executarSeed(prisma);
    console.log("Seed aplicado (PGlite local):", resumo);
  }

  const porta = Number(process.env["PORT"] ?? 3001);
  const host = process.env["HOST"] ?? "127.0.0.1";

  const servidor = app.listen(porta, host, () => {
    console.log(`API local (PGlite) ouvindo em http://${host}:${porta}`);
    console.log(`Dados persistidos em: ${local.dataDir}`);
  });

  const encerrar = async () => {
    servidor.close();
    await prisma.$disconnect();
    await local.encerrar();
    process.exit(0);
  };

  process.on("SIGINT", encerrar);
  process.on("SIGTERM", encerrar);
}

iniciar().catch(erro => {
  console.error("Falha ao iniciar API local com PGlite:", erro);
  process.exit(1);
});
