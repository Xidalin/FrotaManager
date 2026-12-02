"use client";

import { useEffect, useState } from "react";
import { KeyRound, Pencil, Plus, RefreshCw, UserX } from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import { FuncionarioFormDialog } from "@/components/funcionarios/funcionario-form-dialog";
import { InativarFuncionarioDialog } from "@/components/funcionarios/inativar-funcionario-dialog";
import { RedefinirSenhaDialog } from "@/components/funcionarios/redefinir-senha-dialog";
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
import { rotuloRole, type Role } from "@/lib/auth";
import {
  formatarCpf,
  formatarDataContrato,
  listarFuncionarios,
  type Funcionario,
} from "@/lib/funcionarios";

// Cores das etiquetas de perfil. O texto sempre acompanha a cor.
const estiloRole: Record<Role, string> = {
  ADMIN: "bg-violet-50 text-violet-700 border-violet-200",
  FUNCIONARIO: "bg-blue-50 text-blue-700 border-blue-200",
  MOTORISTA: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

type Filtro = Role | "TODOS";
const filtros: { valor: Filtro; rotulo: string }[] = [
  { valor: "TODOS", rotulo: "Todos" },
  { valor: "ADMIN", rotulo: "Administradores" },
  { valor: "FUNCIONARIO", rotulo: "Funcionários" },
  { valor: "MOTORISTA", rotulo: "Motoristas" },
];

type Modal =
  | null
  | { tipo: "form"; funcionario?: Funcionario; chave: number }
  | { tipo: "senha"; funcionario: Funcionario }
  | { tipo: "inativar"; funcionario: Funcionario };

// Tela "Funcionários" (só ADMIN): cadastro, edição, perfil de acesso, redefinição de senha e inativação.
export function FuncionariosTela() {
  const { usuario } = useAuth();
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("TODOS");
  const [modal, setModal] = useState<Modal>(null);
  const [versao, setVersao] = useState(0);

  useEffect(() => {
    let ativo = true; // ignora respostas que chegam depois de sair da página
    listarFuncionarios()
      .then((lista) => {
        if (!ativo) return;
        setFuncionarios(lista);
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

  function aoSalvar(salvo: Funcionario) {
    setFuncionarios((lista) => {
      const existe = lista.some((f) => f.id === salvo.id);
      return existe
        ? lista.map((f) => (f.id === salvo.id ? { ...f, ...salvo } : f))
        : [...lista, salvo];
    });
    setModal(null);
  }

  function aoInativar(id: string) {
    setFuncionarios((lista) => lista.filter((f) => f.id !== id));
    setModal(null);
  }

  const ordenados = [...funcionarios].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const visiveis = filtro === "TODOS" ? ordenados : ordenados.filter((f) => f.role === filtro);
  const contar = (role: Role) => funcionarios.filter((f) => f.role === role).length;
  const semDados = carregando || erro !== null;

  const indicadores = [
    { rotulo: "Pessoas ativas", valor: funcionarios.length },
    { rotulo: "Administradores", valor: contar("ADMIN") },
    { rotulo: "Funcionários", valor: contar("FUNCIONARIO") },
    { rotulo: "Motoristas", valor: contar("MOTORISTA") },
  ];

  return (
    <>
      <PageHeader
        titulo="Funcionários"
        descricao="Cadastro das pessoas que acessam o sistema e dos seus perfis de acesso."
        acoes={
          <>
            <Button variant="outline" onClick={atualizar} disabled={carregando}>
              <RefreshCw aria-hidden="true" />
              Atualizar
            </Button>
            <Button
              onClick={() => setModal({ tipo: "form", chave: Date.now() })}
              disabled={semDados}
            >
              <Plus aria-hidden="true" />
              Novo funcionário
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {indicadores.map((item) => (
          <div key={item.rotulo} className="rounded-xl border bg-card p-4">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {item.rotulo}
            </p>
            <p className="mt-2 text-3xl font-bold text-foreground tabular-nums">
              {semDados ? "–" : item.valor}
            </p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border bg-card">
        <div
          className="flex flex-wrap gap-2 border-b p-3"
          role="group"
          aria-label="Filtrar por perfil"
        >
          {filtros.map((f) => (
            <Button
              key={f.valor}
              size="sm"
              variant={filtro === f.valor ? "default" : "ghost"}
              aria-pressed={filtro === f.valor}
              onClick={() => setFiltro(f.valor)}
            >
              {f.rotulo}
              {!semDados ? (
                <span className="tabular-nums opacity-70">
                  {f.valor === "TODOS" ? funcionarios.length : contar(f.valor)}
                </span>
              ) : null}
            </Button>
          ))}
        </div>

        {erro ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <p className="font-medium text-foreground">Não foi possível carregar os funcionários</p>
            <p className="max-w-md text-sm text-muted-foreground">{erro}</p>
            <Button variant="outline" onClick={atualizar}>
              Tentar novamente
            </Button>
          </div>
        ) : carregando ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Carregando funcionários...
          </p>
        ) : visiveis.length === 0 ? (
          <p className="px-6 py-12 text-center text-sm text-muted-foreground">
            Ninguém com esse perfil.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Nome</TableHead>
                <TableHead>CPF</TableHead>
                <TableHead>Cargo</TableHead>
                <TableHead>Perfil</TableHead>
                <TableHead>Início do contrato</TableHead>
                <TableHead className="pr-4 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visiveis.map((f) => {
                const ehVoce = f.id === usuario?.id;
                return (
                  <TableRow key={f.id}>
                    <TableCell className="pl-4">
                      <p className="font-semibold text-foreground">
                        {f.nome}
                        {ehVoce ? (
                          <span className="ml-2 text-xs font-normal text-muted-foreground">
                            (você)
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground">{f.email ?? "sem e-mail"}</p>
                    </TableCell>
                    <TableCell className="tabular-nums">{formatarCpf(f.cpf)}</TableCell>
                    <TableCell className="whitespace-normal">{f.cargo}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={estiloRole[f.role]}>
                        {rotuloRole[f.role]}
                      </Badge>
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatarDataContrato(f.inicioContrato)}
                    </TableCell>
                    <TableCell className="pr-4">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() =>
                            setModal({ tipo: "form", funcionario: f, chave: Date.now() })
                          }
                          aria-label={`Editar ${f.nome}`}
                          title="Editar"
                        >
                          <Pencil aria-hidden="true" />
                        </Button>
                        {!ehVoce ? (
                          <>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setModal({ tipo: "senha", funcionario: f })}
                              aria-label={`Redefinir senha de ${f.nome}`}
                              title="Redefinir senha"
                            >
                              <KeyRound aria-hidden="true" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => setModal({ tipo: "inativar", funcionario: f })}
                              aria-label={`Inativar ${f.nome}`}
                              title="Inativar"
                            >
                              <UserX aria-hidden="true" />
                            </Button>
                          </>
                        ) : null}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>

      {modal?.tipo === "form" ? (
        <FuncionarioFormDialog
          key={modal.chave}
          funcionario={modal.funcionario}
          ehOProprioUsuario={modal.funcionario?.id === usuario?.id}
          onFechar={() => setModal(null)}
          onSalvo={aoSalvar}
        />
      ) : null}

      {modal?.tipo === "senha" ? (
        <RedefinirSenhaDialog
          key={modal.funcionario.id}
          funcionario={modal.funcionario}
          onFechar={() => setModal(null)}
        />
      ) : null}

      {modal?.tipo === "inativar" ? (
        <InativarFuncionarioDialog
          key={modal.funcionario.id}
          funcionario={modal.funcionario}
          onFechar={() => setModal(null)}
          onInativado={aoInativar}
        />
      ) : null}
    </>
  );
}
