"use client";

import { useState, type FormEvent } from "react";
import { Truck } from "lucide-react";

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

  async function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    setErro(null);
    if (!identificador.trim() || !senha) {
      setErro("Informe o CPF ou e-mail e a senha.");
      return;
    }
    setEnviando(true);
    try {
      // Em caso de sucesso, o AppShell leva para o Dashboard.
      await entrar(identificador, senha);
    } catch (e) {
      // 401: "CPF/e-mail ou senha inválidos." · 403: motorista deve usar o aplicativo.
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  const mensagem = erro ?? aviso;

  return (
    <main className="flex min-h-svh items-center justify-center bg-background p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Truck className="size-6" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground">FrotaManager</h1>
            <p className="text-sm text-muted-foreground">Gestão de frotas · acesso do gestor</p>
          </div>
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
        </form>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Motoristas acessam pelo aplicativo FrotaManager no celular.
        </p>
      </div>
    </main>
  );
}
