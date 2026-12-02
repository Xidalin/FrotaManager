-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'FUNCIONARIO', 'MOTORISTA');

-- AlterTable
ALTER TABLE "funcionarios"
ADD COLUMN "senha_hash" VARCHAR(255),
ADD COLUMN "role" "Role" NOT NULL DEFAULT 'FUNCIONARIO';

-- CreateIndex
CREATE INDEX "funcionarios_role_ativo_idx" ON "funcionarios"("role", "ativo");
