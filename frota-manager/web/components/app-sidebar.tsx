"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Car,
  FileChartColumn,
  LayoutGrid,
  Route,
  TriangleExclamationPoint,
  UserCog,
  Users,
  Wrench,
  type LucideIcon,
} from "lucide-react";

import { useAuth } from "@/components/auth/auth-provider";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

type ItemMenu = {
  titulo: string;
  href: string;
  icone: LucideIcon;
  /** true = só aparece para o ADMIN (a API também bloqueia os outros perfis). */
  soAdmin?: boolean;
};

type GrupoMenu = {
  rotulo: string;
  itens: ItemMenu[];
};

// Itens do menu, na ordem do protótipo (Figma).
// Cada página aponta para o requisito que a justifica (REQUISITOS.md).
const grupos: GrupoMenu[] = [
  {
    rotulo: "Visão geral",
    itens: [{ titulo: "Dashboard Executivo", href: "/", icone: LayoutGrid }],
  },
  {
    rotulo: "Operação e cadastro",
    itens: [
      { titulo: "Frota e Veículos", href: "/veiculos", icone: Car }, // RF-01
      { titulo: "Motoristas", href: "/motoristas", icone: Users }, // RF-01
      {
        titulo: "Funcionários",
        href: "/funcionarios",
        icone: UserCog,
        soAdmin: true,
      },
      { titulo: "Viagens", href: "/viagens", icone: Route }, // UC-01
    ],
  },
  {
    rotulo: "Serviços e manutenção",
    itens: [
      { titulo: "Manutenções", href: "/manutencoes", icone: Wrench }, // RF-02
      {
        titulo: "Ocorrências",
        href: "/ocorrencias",
        icone: TriangleExclamationPoint,
      }, // HU-01
      {
        titulo: "Relatórios",
        href: "/relatorios",
        icone: FileChartColumn,
        soAdmin: true,
      }, // RF-03
    ],
  },
];

// O endereço da página pode vir com ou sem barra no final ("/veiculos" ou "/veiculos/").
function estaAtivo(pathname: string, href: string) {
  const atual = pathname.replace(/\/$/, "") || "/";
  return atual === href;
}

export function AppSidebar() {
  const pathname = usePathname();
  const { usuario } = useAuth();
  const ehAdmin = usuario?.role === "ADMIN";

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
        {/* Marca do FrotaManager (identidade visual do grupo) */}
        <Link
          href="/"
          aria-label="FrotaManager, ir para o início"
          className="block w-fit"
        >
          <Image
            src="/marca/marca-frota.png"
            alt="FrotaManager"
            width={482}
            height={178}
            priority
            className="h-11 w-auto"
          />
        </Link>
      </SidebarHeader>

      <SidebarContent className="px-2 py-2">
        {grupos.map((grupo) => (
          <SidebarGroup key={grupo.rotulo}>
            <SidebarGroupLabel className="text-[11px] tracking-wide uppercase">
              {grupo.rotulo}
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {grupo.itens
                  .filter((item) => !item.soAdmin || ehAdmin)
                  .map((item) => {
                    const ativo = estaAtivo(pathname, item.href);
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton
                          asChild
                          className={
                            ativo
                              ? "bg-sidebar-primary font-medium text-sidebar-primary-foreground hover:bg-sidebar-primary/90 hover:text-sidebar-primary-foreground"
                              : undefined
                          }
                        >
                          <Link
                            href={item.href}
                            aria-current={ativo ? "page" : undefined}
                          >
                            <item.icone aria-hidden="true" />
                            <span>{item.titulo}</span>
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
    </Sidebar>
  );
}
