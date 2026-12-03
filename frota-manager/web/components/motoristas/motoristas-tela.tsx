"use client";

import { useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { InativarMotoristaDialog } from "@/components/motoristas/inativar-motorista-dialog";
import { MotoristaFormDialog } from "@/components/motoristas/motorista-form-dialog";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { mensagemDeErro } from "@/lib/api";
import { formatarCpf, listarFuncionarios, type Funcionario } from "@/lib/funcionarios";
import { listarMotoristas, type Motorista } from "@/lib/motoristas";

// Estado do modal de cadastro/edição: fechado, novo ou editando um motorista.
type Formulario = { aberto: false } | { aberto: true; motorista?: Motorista; chave: number };

// Tela "Motoristas" (RF-01): lista, cadastro, edição da habilitação e inativação.
export function MotoristasTela() {
  const { usuario } = useAuth();
  const [motoristas, setMotoristas] = useState<Motorista[]>([]);
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [formulario, setFormulario] = useState<Formulario>({ aberto: false });
  const [paraInativar, setParaInativar] = useState<Motorista | null>(null);

  // Cada vez que este número muda, as listas são buscadas de novo na API.
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true; // ignora respostas que chegam depois de sair da página
    Promise.all([listarMotoristas(), listarFuncionarios()])
      .then(([listaMotoristas, listaFuncionarios]) => {
        if (!ativo) return;
        setMotoristas(listaMotoristas);
        setFuncionarios(listaFuncionarios);
        setErro(null);
      })
      .catch((e: unknown) => {
        if (ativo) setErro(mensagemDeErro(e));
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });
    return () => {
      ativo = false;
    };
  }, [versao]);

  function atualizar() {
    setCarregando(true);
    setVersao((v) => v + 1);
  }

  function abrirFormulario(motorista?: Motorista) {
    setFormulario({ aberto: true, motorista, chave: Date.now() });
  }

  function aoSalvar(salvo: Motorista) {
    setMotoristas((lista) => {
      const existe = lista.some((m) => m.id === salvo.id);
      return existe ? lista.map((m) => (m.id === salvo.id ? salvo : m)) : [...lista, salvo];
    });
    setFuncionarios((lista) =>
      lista.map((f) => (f.id === salvo.funcionarioId ? { ...f, possuiMotorista: true } : f)),
    );
    setFormulario({ aberto: false });
  }

  function aoCriarFuncionario(criado: Funcionario) {
    setFuncionarios((lista) => [...lista, criado]);
  }

  function aoInativar(id: string) {
    const inativado = motoristas.find((m) => m.id === id);
    setMotoristas((lista) => lista.filter((m) => m.id !== id));
    if (inativado) {
      setFuncionarios((lista) =>
        lista.map((f) => (f.id === inativado.funcionarioId ? { ...f, possuiMotorista: true } : f)),
      );
    }
    setParaInativar(null);
  }

  // Funcionários ativos que nunca tiveram cadastro de motorista (ativo ou inativo).
  const idsComMotorista = new Set(motoristas.map((m) => m.funcionarioId));
  // Fora da lista: administradores (a API responde 409) e o próprio usuário logado,
  // porque virar motorista tira o acesso ao site (motorista só entra pelo aplicativo).
  const funcionariosLivres = funcionarios.filter(
    (f) =>
      !f.possuiMotorista &&
      !idsComMotorista.has(f.id) &&
      f.role !== "ADMIN" &&
      f.id !== usuario?.id,
  );

  const indicadores = [
    { rotulo: "Motoristas ativos", valor: motoristas.length },
    { rotulo: "Funcionários sem habilitação cadastrada", valor: funcionariosLivres.length },
  ];

  return (
    <>
      <PageHeader
        titulo="Motoristas"
        descricao="Cadastro, edição e inativação dos motoristas e de suas habilitações (RF-01)."
        acoes={
          <>
            <Button variant="outline" onClick={atualizar} disabled={carregando}>
              <RefreshCw aria-hidden="true" />
              Atualizar
            </Button>
            <Button onClick={() => abrirFormulario()} disabled={carregando || erro !== null}>
              <Plus aria-hidden="true" />
              Novo motorista
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {indicadores.map((item) => (
          <div key={item.rotulo} className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {item.rotulo}
            </p>
            <p className="mt-2 text-3xl font-bold text-foreground">
              {carregando || erro ? "–" : item.valor}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        {erro ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">Não foi possível carregar os motoristas</p>
            <p className="max-w-md text-sm text-muted-foreground">{erro}</p>
            <Button variant="outline" onClick={atualizar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregando ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Carregando motoristas...
          </p>
        ) : motoristas.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">Nenhum motorista cadastrado</p>
            <p className="text-sm text-muted-foreground">
              Cadastre o primeiro motorista para poder alocá-lo em viagens.
            </p>
            <Button onClick={() => abrirFormulario()}>
              <Plus aria-hidden="true" />
              Novo motorista
            </Button>
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Motorista</TableHead>
                <TableHead>CNH</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="pr-4 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {motoristas.map((motorista) => (
                <TableRow key={motorista.id}>
                  <TableCell className="pl-4">
                    <p className="font-semibold text-foreground">{motorista.funcionario.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      CPF {formatarCpf(motorista.funcionario.cpf)}
                    </p>
                  </TableCell>
                  <TableCell className="tabular-nums">{motorista.cnh}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">{motorista.categoriaCnh}</Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className="border-emerald-200 bg-emerald-50 text-emerald-700"
                    >
                      {motorista.status === "ATIVO" ? "Ativo" : "Inativo"}
                    </Badge>
                  </TableCell>
                  <TableCell className="pr-4">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => abrirFormulario(motorista)}
                        aria-label={`Editar ${motorista.funcionario.nome}`}
                      >
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setParaInativar(motorista)}
                        aria-label={`Inativar ${motorista.funcionario.nome}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {formulario.aberto ? (
        <MotoristaFormDialog
          key={formulario.chave}
          aberto
          motorista={formulario.motorista}
          funcionariosLivres={funcionariosLivres}
          onFechar={() => setFormulario({ aberto: false })}
          onSalvo={aoSalvar}
          onFuncionarioCriado={aoCriarFuncionario}
        />
      ) : null}

      <InativarMotoristaDialog
        key={paraInativar?.id ?? "nenhum"}
        motorista={paraInativar}
        onFechar={() => setParaInativar(null)}
        onInativado={aoInativar}
      />
    </>
  );
}
