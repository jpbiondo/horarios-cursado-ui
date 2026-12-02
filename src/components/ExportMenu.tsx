import { CropIcon, ImageIcon, Share } from "lucide-react";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

interface ExportMenuProps {
  hasSelectedMaterias: boolean;
  onExportPng: (strategy: string) => void;
  /** En la barra contraída sólo entra el ícono. */
  iconOnly?: boolean;
}

export default function ExportMenu({
  hasSelectedMaterias,
  onExportPng,
  iconOnly,
}: ExportMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {iconOnly ? (
          <Button
            variant="ghost"
            size="icon"
            shape="circle"
            disabled={!hasSelectedMaterias}
            aria-label="Exportar horario"
          >
            <Share />
          </Button>
        ) : (
          <Button
            variant="ghost"
            className="flex-1 justify-start"
            disabled={!hasSelectedMaterias}
          >
            <Share />
            Exportar
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="end">
        <DropdownMenuItem onClick={() => onExportPng("recortado")}>
          <CropIcon />
          PNG · Mis horas
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExportPng("completo")}>
          <ImageIcon />
          PNG · Día completo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
