"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

import { ErroDaApi } from "@/lib/api";
import { buscarPerfilAtual, fazerLoginWeb, type UsuarioSessao } from "@/lib/auth";
import { EVENTO_SESSAO_ENCERRADA, lerToken, limparToken, salvarToken } from "@/lib/sessao";

type ContextoAuth = {
  /** Usuário logado, ou null se ninguém entrou. */
  usuario: UsuarioSessao | null;
  /** true enquanto confere, ao abrir o site, se o token guardado ainda vale. */
  carregando: boolean;
  /** Mensagem para a tela de login (ex.: sessão expirada). */
  aviso: string | null;
  entrar: (identificador: string, senha: string) => Promise<void>;
  sair: () => void;
};

const Contexto = createContext<ContextoAuth | null>(null);

// Guarda quem está logado e deixa essa informação disponível para todas as telas (useAuth).
export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSessao | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  // Ao abrir o site: se há token guardado, pergunta à API quem é o usuário (GET /auth/me).
  useEffect(() => {
    let ativo = true;
    const token = lerToken();
    (token ? buscarPerfilAtual() : Promise.resolve(null))
      .then((perfil) => {
        if (ativo) setUsuario(perfil);
      })
      .catch((erro: unknown) => {
        // Só descarta o token se a API recusar explicitamente a sessão (401/403).
        // Em falhas temporárias de rede ou cold start do servidor (0/5xx), preserva o token.
        if (erro instanceof ErroDaApi && (erro.status === 401 || erro.status === 403)) {
          limparToken();
        } else if (ativo) {
          setAviso(
            "Não foi possível conectar ao servidor para validar sua sessão. Se a API estiver acordando na nuvem, aguarde alguns segundos e tente novamente.",
          );
        }
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, []);

  // Se qualquer chamada receber 401 (lib/api.ts dispara o evento), encerra a sessão.
  useEffect(() => {
    function encerrar() {
      setUsuario(null);
      setAviso("Sua sessão expirou ou foi encerrada. Entre novamente.");
    }
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, encerrar);
    return () => window.removeEventListener(EVENTO_SESSAO_ENCERRADA, encerrar);
  }, []);

  async function entrar(identificador: string, senha: string) {
    const resposta = await fazerLoginWeb(identificador, senha);
    salvarToken(resposta.token);
    setAviso(null);
    setUsuario(resposta.usuario);
  }

  function sair() {
    limparToken();
    setAviso(null);
    setUsuario(null);
  }

  return (
    <Contexto.Provider value={{ usuario, carregando, aviso, entrar, sair }}>
      {children}
    </Contexto.Provider>
  );
}

export function useAuth() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useAuth precisa estar dentro de <AuthProvider>.");
  return contexto;
}
