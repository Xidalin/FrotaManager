"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";

import { useAuth } from "@/components/auth/auth-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { mensagemDeErro } from "@/lib/api";

// Tela de login do site (só ADMIN e FUNCIONARIO; motorista recebe aviso para usar o app).
export default function LoginPage() {
  const { entrar, aviso } = useAuth();
  const [identificador, setIdentificador] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aguardandoServidor, setAguardandoServidor] = useState(false);

  useEffect(() => {
    if (!enviando) return;
    const timer = window.setTimeout(() => setAguardandoServidor(true), 5_000);
    return () => window.clearTimeout(timer);
  }, [enviando]);

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    if (!identificador.trim() || !senha) {
      setErro("Informe o CPF ou e-mail e a senha.");
      return;
    }
    setAguardandoServidor(false);
    setEnviando(true);
    try {
      // Em caso de sucesso, o AppShell leva para o Dashboard.
      await entrar(identificador, senha);
    } catch (e) {
      // 401: "CPF/e-mail ou senha inválidos." · 403: motorista deve usar o aplicativo.
      setErro(mensagemDeErro(e));
      setEnviando(false);
      setAguardandoServidor(false);
    }
  }

  const mensagem = erro ?? aviso;

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <h1 className="sr-only">FrotaManager</h1>
          <Image
            src="/marca/logo-frota.png"
            alt="Logotipo do FrotaManager: caminhão com o nome Frota Manager"
            width={765}
            height={260}
            priority
            className="h-auto w-72"
          />
          <p className="text-sm text-muted-foreground">Gestão de frotas · acesso do gestor</p>
        </div>

        <form
          onSubmit={enviar}
          className="flex flex-col gap-4 rounded-xl border bg-card p-6"
          noValidate
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor="identificador">CPF ou e-mail</Label>
            <Input
              id="identificador"
              value={identificador}
              onChange={(e) => setIdentificador(e.target.value)}
              placeholder="000.000.000-00 ou email@empresa.com"
              autoComplete="username"
              autoFocus
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="senha">Senha</Label>
            <Input
              id="senha"
              type="password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          {mensagem ? (
            <p
              role="alert"
              className={
                erro
                  ? "rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive"
                  : "rounded-lg border px-3 py-2 text-sm text-muted-foreground"
              }
            >
              {mensagem}
            </p>
          ) : null}

          <Button type="submit" disabled={enviando}>
            {enviando ? "Entrando..." : "Entrar"}
          </Button>

          {aguardandoServidor ? (
            <p className="text-center text-xs text-muted-foreground">
              Conectando ao servidor na nuvem… no primeiro acesso após inatividade isso pode levar
              até 1 minuto.
            </p>
          ) : null}
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Motoristas acessam pelo aplicativo FrotaManager no celular.
        </p>
      </div>
    </main>
  );
}
