import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client.js";

const connectionString = process.env["DATABASE_URL"];
if (!connectionString) {
  throw new Error("Configure DATABASE_URL no .env da API.");
}
if (!/^postgres(ql)?:\/\//i.test(connectionString)) {
  throw new Error(
    "DATABASE_URL inválida: use o protocolo postgresql:// (ou postgres://). URLs prisma+postgres:// não são suportadas pelo @prisma/adapter-pg.",
  );
}
export const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
