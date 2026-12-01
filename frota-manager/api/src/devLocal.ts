import "dotenv/config";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const dataDir = fileURLToPath(new URL("../.pglite", import.meta.url));
const migrationsDir = new URL("../prisma/migrations/", import.meta.url);

async function aplicarMigracoes(db: PGlite) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS _dev_local_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const aplicadas = await db.query<{ name: string }>("SELECT name FROM _dev_local_migrations");
  const nomesAplicados = new Set(aplicadas.rows.map(row => row.name));

  const entries = await readdir(migrationsDir, { withFileTypes: true });
  const migrations = entries
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();

  for (const migration of migrations) {
    if (nomesAplicados.has(migration)) continue;
    const sql = await readFile(new URL(`${migration}/migration.sql`, migrationsDir), "utf8");
    await db.exec(sql);
    await db.query("INSERT INTO _dev_local_migrations (name) VALUES ($1)", [migration]);
    console.log(`Migração aplicada (PGlite local): ${migration}`);
  }
}

async function iniciar() {
  const db = await PGlite.create(dataDir);
  await aplicarMigracoes(db);

  const socket = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
  await socket.start();

  process.env["DATABASE_URL"] = `postgresql://postgres:postgres@${socket.getServerConn()}/postgres`;
  // PGlite aceita 1 conexão ativa por vez; max=1 enfileira requisições simultâneas no pool do pg.
  process.env["DATABASE_POOL_MAX"] = "1";

  const { app } = await import("./app.js");
  const { prisma } = await import("./database/prisma.js");

  const porta = Number(process.env["PORT"] ?? 3001);
  const host = process.env["HOST"] ?? "127.0.0.1";

  const servidor = app.listen(porta, host, () => {
    console.log(`API local (PGlite) ouvindo em http://${host}:${porta}`);
    console.log(`Dados persistidos em: ${dataDir}`);
  });

  const encerrar = async () => {
    servidor.close();
    await prisma.$disconnect();
    await socket.stop();
    await db.close();
    process.exit(0);
  };

  process.on("SIGINT", encerrar);
  process.on("SIGTERM", encerrar);
}

iniciar().catch(erro => {
  console.error("Falha ao iniciar API local com PGlite:", erro);
  process.exit(1);
});
