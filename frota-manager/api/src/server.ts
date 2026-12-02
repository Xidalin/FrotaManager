import { app } from "./app.js";
import { prisma } from "./database/prisma.js";

const porta = Number(process.env["PORT"] ?? 3001);
const host = process.env["HOST"] ?? "0.0.0.0";

const servidor = app.listen(porta, host, () => {
  console.log(`API ouvindo em http://${host}:${porta}`);
});

let encerrando = false;

async function encerrarComSeguranca(sinal: NodeJS.Signals) {
  if (encerrando) return;
  encerrando = true;
  console.log(`Sinal ${sinal} recebido. Encerrando API com segurança...`);

  const temporizadorForcado = setTimeout(() => {
    console.error("Tempo limite ao encerrar conexões. Finalizando processo.");
    process.exit(1);
  }, 10_000);
  temporizadorForcado.unref();

  try {
    await new Promise<void>((resolve, reject) => {
      servidor.close(erro => (erro ? reject(erro) : resolve()));
    });
    await prisma.$disconnect();
    clearTimeout(temporizadorForcado);
    process.exit(0);
  } catch (erro) {
    console.error("Erro durante o encerramento da API:", erro);
    clearTimeout(temporizadorForcado);
    process.exit(1);
  }
}

process.on("SIGINT", () => void encerrarComSeguranca("SIGINT"));
process.on("SIGTERM", () => void encerrarComSeguranca("SIGTERM"));

