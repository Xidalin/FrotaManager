import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const TAMANHO_SALT = 16;
const TAMANHO_CHAVE = 64;
const PREFIXO = "scrypt";

/**
 * Gera um hash seguro usando scrypt nativo do Node.js no formato:
 * scrypt$<salt_hex>$<hash_hex>
 */
export async function gerarHashSenha(senha: string): Promise<string> {
  const salt = randomBytes(TAMANHO_SALT).toString("hex");
  const derivada = (await scrypt(senha, salt, TAMANHO_CHAVE)) as Buffer;
  return `${PREFIXO}$${salt}$${derivada.toString("hex")}`;
}

/**
 * Compara a senha em texto puro com o hash armazenado em tempo constante.
 */
export async function verificarSenha(
  senha: string,
  hashArmazenado: string | null | undefined,
): Promise<boolean> {
  if (!hashArmazenado) return false;
  const partes = hashArmazenado.split("$");
  if (partes.length !== 3 || partes[0] !== PREFIXO) return false;

  const [, salt, hashHex] = partes;
  if (!salt || !hashHex || hashHex.length !== TAMANHO_CHAVE * 2) return false;

  const esperado = Buffer.from(hashHex, "hex");
  if (esperado.length !== TAMANHO_CHAVE) return false;

  const obtido = (await scrypt(senha, salt, TAMANHO_CHAVE)) as Buffer;
  return timingSafeEqual(esperado, obtido);
}
