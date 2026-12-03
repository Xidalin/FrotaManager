import type { RequestHandler } from "express";

type RegistroTentativas = {
  contagem: number;
  reiniciaEm: number;
};

type OpcoesRateLimit = {
  limiteEnv: string;
  janelaEnv: string;
  limitePadrao: number;
  janelaPadraoMs: number;
  mensagem: string;
};

const MAX_ENTRADAS_MEMORIA = 10_000;

function lerInteiroNaoNegativo(valor: string | undefined, padrao: number): number {
  if (valor === undefined || valor.trim() === "") return padrao;
  const numero = Number(valor);
  return Number.isInteger(numero) && numero >= 0 ? numero : padrao;
}

/**
 * Rate limiter simples em memória por IP com limpeza automática de janelas expiradas.
 * Configurar o limite como 0 na variável de ambiente desativa a restrição.
 */
export function criarRateLimiter(opcoes: OpcoesRateLimit): RequestHandler {
  const registros = new Map<string, RegistroTentativas>();

  return (req, res, next) => {
    const limite = lerInteiroNaoNegativo(process.env[opcoes.limiteEnv], opcoes.limitePadrao);
    if (limite === 0) {
      next();
      return;
    }

    const janelaMs = Math.max(
      1_000,
      lerInteiroNaoNegativo(process.env[opcoes.janelaEnv], opcoes.janelaPadraoMs),
    );
    const agora = Date.now();
    const chave = req.ip || req.socket.remoteAddress || "desconhecido";

    if (registros.size >= MAX_ENTRADAS_MEMORIA) {
      for (const [ip, item] of registros) {
        if (item.reiniciaEm <= agora) registros.delete(ip);
      }
      if (registros.size >= MAX_ENTRADAS_MEMORIA) {
        registros.clear();
      }
    }

    const atual = registros.get(chave);
    if (!atual || atual.reiniciaEm <= agora) {
      registros.set(chave, { contagem: 1, reiniciaEm: agora + janelaMs });
      next();
      return;
    }

    atual.contagem += 1;
    if (atual.contagem > limite) {
      const segundosRestantes = Math.max(1, Math.ceil((atual.reiniciaEm - agora) / 1000));
      res.setHeader("Retry-After", String(segundosRestantes));
      res.status(429).json({ erro: opcoes.mensagem });
      return;
    }

    next();
  };
}

export const limitarTentativasLogin = criarRateLimiter({
  limiteEnv: "LOGIN_RATE_LIMIT_MAX",
  janelaEnv: "LOGIN_RATE_LIMIT_WINDOW_MS",
  limitePadrao: 20,
  janelaPadraoMs: 15 * 60 * 1000,
  mensagem: "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.",
});
