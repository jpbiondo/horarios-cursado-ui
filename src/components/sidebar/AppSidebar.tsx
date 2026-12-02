import { PanelLeftClose, PanelLeftOpen, Plus } from "lucide-react";
import { LogoLockup, LogoMark } from "../brand/Logo";
import { cn } from "@/lib/utils";
import { Button } from "../ui/button";
import { ThemeToggle } from "../ui/ThemeToggle";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";

import { SIDEBAR_WIDTH_PX, shortcutLabel } from "./constants";

interface AppSidebarProps {
  /** `sheet`: dentro del Sheet de mobile, sin botón para contraer. */
  variant?: "desktop" | "sheet";
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  profileSlot: React.ReactNode;
  /** El listado de materias; ocupa todo el alto que sobra y scrollea solo. */
  children: React.ReactNode;
  onAgregar: () => void;
  agregarExpanded?: boolean;
  renderExport: (iconOnly: boolean) => React.ReactNode;
  className?: string;
}

export default function AppSidebar({
  variant = "desktop",
  collapsed = false,
  onToggleCollapsed,
  profileSlot,
  children,
  onAgregar,
  agregarExpanded,
  renderExport,
  className,
}: AppSidebarProps) {
  if (variant === "desktop" && collapsed) {
    return (
      <aside
        aria-label="Barra lateral"
        className={cn(
          "flex w-14 shrink-0 flex-col items-center gap-2 border-r border-border bg-sidebar py-3 [--logo-paper:var(--sidebar)]",
          className,
        )}
      >
        <LogoMark title="Horarios UTN" className="mb-1 size-9 text-foreground" />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              shape="circle"
              aria-label="Expandir barra lateral"
              onClick={onToggleCollapsed}
            >
              <PanelLeftOpen />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">Expandir barra lateral</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              size="icon"
              shape="circle"
              variant={agregarExpanded ? "secondary" : "default"}
              aria-label={`Agregar materias (${shortcutLabel()})`}
              aria-expanded={agregarExpanded}
              onClick={onAgregar}
            >
              <Plus />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="right">
            Agregar materias · {shortcutLabel()}
          </TooltipContent>
        </Tooltip>
        <div className="mt-auto flex flex-col items-center gap-1 border-t border-border pt-2">
          {renderExport(true)}
          <ThemeToggle />
        </div>
      </aside>
    );
  }

  return (
    <aside
      aria-label="Barra lateral"
      className={cn(
        "flex shrink-0 flex-col bg-sidebar p-3 [--logo-paper:var(--sidebar)]",
        variant === "desktop" && "border-r border-border",
        variant === "sheet" && "h-full",
        className,
      )}
      style={variant === "desktop" ? { width: SIDEBAR_WIDTH_PX } : undefined}
    >
      <div className="flex items-center justify-between pb-2.5 pl-1">
        <LogoLockup />
        {variant === "desktop" && (
          <Button
            variant="ghost"
            size="icon-sm"
            shape="circle"
            className="text-muted-foreground"
            aria-label="Contraer barra lateral"
            onClick={onToggleCollapsed}
          >
            <PanelLeftClose />
          </Button>
        )}
      </div>

      {profileSlot}

      {/* La única acción primary de la vista. Con el panel abierto, la primary
          pasa a ser la del panel y este botón cede. */}
      <Button
        variant={agregarExpanded ? "secondary" : "default"}
        className="mt-3 h-10 w-full"
        onClick={onAgregar}
        aria-expanded={agregarExpanded}
      >
        <Plus />
        Agregar materias
        {variant === "desktop" && (
          <kbd
            className={cn(
              "rounded-sm px-1.5 py-px font-sans text-[11px] font-semibold",
              agregarExpanded ? "bg-foreground/10" : "bg-primary-foreground/15",
            )}
          >
            {shortcutLabel()}
          </kbd>
        )}
      </Button>

      {children}

      <div className="mt-2 flex items-center gap-1 border-t border-border pt-2.5">
        {renderExport(false)}
        <ThemeToggle />
      </div>
    </aside>
  );
}
