import type { TestContext } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { once } from "node:events";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import type { PapelUsuario, PlataformaAcesso } from "../src/utils/jwt.js";

export type SessaoTeste = {
  token: string;
  headers: Record<string, string>;
  usuario: {
    id: string;
    nome: string;
    cpf: string;
    email: string | null;
    cargo: string;
    role: PapelUsuario;
    plataforma: PlataformaAcesso;
    motoristaId: string | null;
  };
};

export async function iniciarApi(t: TestContext) {
  const db = await PGlite.create();
  t.after(() => db.close());
  const migrationsDir = new URL("../prisma/migrations/", import.meta.url);
  const migrations = (await readdir(migrationsDir, { withFileTypes: true }))
    .filter(entry => entry.isDirectory())
    .map(entry => entry.name)
    .sort();
  for (const migration of migrations) {
    const sql = await readFile(new URL(`${migration}/migration.sql`, migrationsDir), "utf8");
    await db.exec(sql);
  }
  const socket = new PGLiteSocketServer({ db, host: "127.0.0.1", port: 0 });
  await socket.start();
  t.after(() => socket.stop());
  process.env["DATABASE_URL"] =
    "postgresql://postgres:postgres@" + socket.getServerConn() + "/postgres";
  process.env["DATABASE_POOL_MAX"] = "1";
  process.env["JWT_SECRET"] = "test-jwt-secret-frotamanager";
  const { app } = await import("../src/app.js");
  const { prisma } = await import("../src/database/prisma.js");
  t.after(() => prisma.$disconnect());
  const servidor = app.listen(0, "127.0.0.1");
  await once(servidor, "listening");
  t.after(
    () =>
      new Promise<void>((resolve, reject) =>
        servidor.close(e => (e ? reject(e) : resolve())),
      ),
  );
  const endereco = servidor.address();
  assert(endereco && typeof endereco === "object");
  return "http://127.0.0.1:" + endereco.port;
}

export async function criarUsuarioELogar(
  api: string,
  opcoes: {
    cpf: string;
    nome?: string;
    cargo?: string;
    email?: string | null;
    role: PapelUsuario;
    senha?: string;
    cnh?: string;
    categoriaCnh?: string;
  },
): Promise<SessaoTeste> {
  const { prisma } = await import("../src/database/prisma.js");
  const { gerarHashSenha } = await import("../src/utils/senha.js");

  const senha = opcoes.senha ?? "123456";
  const senhaHash = await gerarHashSenha(senha);
  const plataforma: PlataformaAcesso = opcoes.role === "MOTORISTA" ? "MOBILE" : "WEB";

  const funcionario = await prisma.funcionario.create({
    data: {
      nome: opcoes.nome ?? `Usuário ${opcoes.role}`,
      cpf: opcoes.cpf,
      cargo: opcoes.cargo ?? opcoes.role,
      ...(opcoes.email === undefined ? {} : { email: opcoes.email }),
      role: opcoes.role,
      senhaHash,
      inicioContrato: new Date("2025-01-01T00:00:00.000Z"),
    },
  });

  if (opcoes.role === "MOTORISTA") {
    await prisma.motorista.create({
      data: {
        funcionarioId: funcionario.id,
        cnh: opcoes.cnh ?? opcoes.cpf,
        categoriaCnh: opcoes.categoriaCnh ?? "B",
      },
    });
  }

  const resposta = await fetch(`${api}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      cpf: opcoes.cpf,
      senha,
      plataforma,
    }),
  });

  assert.equal(resposta.status, 200);
  const corpo = (await resposta.json()) as {
    token: string;
    usuario: SessaoTeste["usuario"];
  };

  return {
    token: corpo.token,
    headers: { Authorization: `Bearer ${corpo.token}` },
    usuario: corpo.usuario,
  };
}

export function autenticarComoAdmin(api: string, cpf = "99900011122") {
  return criarUsuarioELogar(api, {
    cpf,
    nome: "Administrador de Teste",
    cargo: "Gestor de Frota",
    email: `admin.${cpf}@frotamanager.local`,
    role: "ADMIN",
  });
}
