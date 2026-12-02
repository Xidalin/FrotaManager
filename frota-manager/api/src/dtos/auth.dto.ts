import { ErroApi } from "../errors/erroApi.js";
import type { PlataformaAcesso } from "../utils/jwt.js";

const REGEX_CPF = /^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/;
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type TipoIdentificador = "CPF" | "EMAIL";

export type DadosLogin = {
  tipoIdentificador: TipoIdentificador;
  identificador: string;
  senha: string;
  plataforma: PlataformaAcesso;
};

export type DadosAlteracaoSenha = {
  senhaAtual: string;
  novaSenha: string;
};

function validarSenhaTexto(valor: unknown, mensagemErro: string, tamanhoMinimo = 1): string {
  if (typeof valor !== "string" || valor.length < tamanhoMinimo || valor.length > 128) {
    throw new ErroApi(400, mensagemErro);
  }
  return valor;
}

export function validarLogin(body: unknown): DadosLogin {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ErroApi(400, "Informe um objeto JSON.");
  }

  const dados = body as Record<string, unknown>;
  const permitidos = new Set(["cpf", "email", "identificador", "senha", "plataforma"]);
  for (const campo of Object.keys(dados)) {
    if (!permitidos.has(campo)) {
      throw new ErroApi(400, `Campo desconhecido: ${campo}`);
    }
  }

  let cpfNormalizado: string | undefined;
  if (dados["cpf"] !== undefined) {
    const cpf = typeof dados["cpf"] === "string" ? dados["cpf"].trim() : "";
    if (!REGEX_CPF.test(cpf)) {
      throw new ErroApi(400, "CPF inválido.");
    }
    cpfNormalizado = cpf.replace(/\D/g, "");
  }

  let emailNormalizado: string | undefined;
  if (dados["email"] !== undefined) {
    const email = typeof dados["email"] === "string" ? dados["email"].trim().toLowerCase() : "";
    if (!email || email.length > 254 || !REGEX_EMAIL.test(email)) {
      throw new ErroApi(400, "E-mail inválido.");
    }
    emailNormalizado = email;
  }

  let identificadorTipo: TipoIdentificador | undefined;
  let identificadorValor: string | undefined;
  if (dados["identificador"] !== undefined) {
    const texto = typeof dados["identificador"] === "string" ? dados["identificador"].trim() : "";
    if (REGEX_CPF.test(texto)) {
      identificadorTipo = "CPF";
      identificadorValor = texto.replace(/\D/g, "");
    } else if (texto && texto.length <= 254 && REGEX_EMAIL.test(texto)) {
      identificadorTipo = "EMAIL";
      identificadorValor = texto.toLowerCase();
    } else {
      throw new ErroApi(400, "Informe um CPF ou e-mail válido.");
    }
  }

  // Prioriza CPF (campo obrigatório no cadastro do funcionário) antes do e-mail.
  let tipoIdentificador: TipoIdentificador;
  let identificador: string;
  if (cpfNormalizado !== undefined) {
    tipoIdentificador = "CPF";
    identificador = cpfNormalizado;
  } else if (identificadorTipo === "CPF" && identificadorValor !== undefined) {
    tipoIdentificador = "CPF";
    identificador = identificadorValor;
  } else if (emailNormalizado !== undefined) {
    tipoIdentificador = "EMAIL";
    identificador = emailNormalizado;
  } else if (identificadorTipo === "EMAIL" && identificadorValor !== undefined) {
    tipoIdentificador = "EMAIL";
    identificador = identificadorValor;
  } else {
    throw new ErroApi(400, "Informe o CPF ou e-mail para login.");
  }

  const senha = validarSenhaTexto(dados["senha"], "Informe a senha.", 1);

  const plataformaBruta =
    typeof dados["plataforma"] === "string" ? dados["plataforma"].trim().toUpperCase() : "";
  if (plataformaBruta !== "WEB" && plataformaBruta !== "MOBILE") {
    throw new ErroApi(400, "Informe a plataforma de acesso: WEB ou MOBILE.");
  }

  return {
    tipoIdentificador,
    identificador,
    senha,
    plataforma: plataformaBruta,
  };
}

export function validarAlteracaoSenha(body: unknown): DadosAlteracaoSenha {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new ErroApi(400, "Informe um objeto JSON.");
  }

  const dados = body as Record<string, unknown>;
  const permitidos = new Set(["senhaAtual", "novaSenha"]);
  for (const campo of Object.keys(dados)) {
    if (!permitidos.has(campo)) {
      throw new ErroApi(400, `Campo desconhecido: ${campo}`);
    }
  }

  const senhaAtual = validarSenhaTexto(dados["senhaAtual"], "Informe a senha atual.", 1);
  const novaSenha = validarSenhaTexto(
    dados["novaSenha"],
    "A nova senha deve conter entre 6 e 128 caracteres.",
    6,
  );

  if (senhaAtual === novaSenha) {
    throw new ErroApi(400, "A nova senha deve ser diferente da senha atual.");
  }

  return { senhaAtual, novaSenha };
}
