import { Bug, Info, Lightbulb } from "lucide-react";
import { REPO_URL } from "@/constants";
import { GithubIcon } from "./brand/GithubIcon";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

const LINKS = [
  {
    href: REPO_URL,
    icon: GithubIcon,
    title: "Código fuente",
    description: "El proyecto en GitHub",
  },
  {
    href: `${REPO_URL}/issues/new?labels=bug`,
    icon: Bug,
    title: "Reportar un problema",
    description: "Algo no anda o un horario está mal",
  },
  {
    href: `${REPO_URL}/issues/new?labels=enhancement`,
    icon: Lightbulb,
    title: "Sugerir una mejora",
    description: "Ideas para sumar a la app",
  },
] as const;

/**
 * Info y contacto: links al repo y a sus issues. Vive en el pie de la barra
 * lateral junto a Exportar y el tema, para no competir con las acciones del
 * horario.
 */
export default function InfoMenu() {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              shape="circle"
              aria-label="Información y contacto"
              className="data-[state=open]:bg-accent"
            >
              <Info />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="right">Información y contacto</TooltipContent>
      </Tooltip>
      <DropdownMenuContent side="right" align="end" sideOffset={12} className="w-72">
        <DropdownMenuLabel className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
          Horarios UTN
        </DropdownMenuLabel>
        <p className="px-2 pb-2 text-[12.5px] text-muted-foreground">
          Proyecto de código abierto. Si encontrás un error o tenés una idea,
          contanos en GitHub.
        </p>
        <DropdownMenuSeparator />
        {LINKS.map(({ href, icon: Icon, title, description }) => (
          <DropdownMenuItem key={title} asChild className="min-h-11 gap-3 py-2">
            <a href={href} target="_blank" rel="noopener noreferrer">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                <Icon className="size-4 text-foreground" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{title}</span>
                <span className="text-xs text-muted-foreground">
                  {description}
                </span>
              </span>
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
