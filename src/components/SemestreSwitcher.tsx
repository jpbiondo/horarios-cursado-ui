import { Check, ChevronDown, CalendarRange } from "lucide-react";
import type { Semestre } from "@/types/Semestre";
import { Button } from "./ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";

interface SemestreSwitcherProps {
  semestres: Semestre[];
  activeSemestreId: number;
  onSelectSemestre: (id: number) => void;
}

export default function SemestreSwitcher({
  semestres,
  activeSemestreId,
  onSelectSemestre,
}: SemestreSwitcherProps) {
  // Con un solo cuatrimestre cargado el selector no ofrece nada: se oculta
  // hasta que exista más de uno en la base de datos.
  if (semestres.length < 2) return null;

  const activeSemestre =
    semestres.find((s) => s.id === activeSemestreId) ?? semestres[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="min-w-0 gap-1.5 px-2 sm:px-3 touch-manipulation min-h-10"
          aria-label="Cambiar semestre"
        >
          <CalendarRange className="size-4 shrink-0" />
          <span className="sm:hidden">{activeSemestre.short}</span>
          <span className="hidden sm:inline truncate max-w-[10rem]">
            {activeSemestre.label}
          </span>
          <ChevronDown className="size-4 shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="bottom"
        className="w-[min(calc(100vw-2rem),16rem)]"
      >
        {semestres.map((semestre) => {
          const isActive = semestre.id === activeSemestre.id;
          return (
            <DropdownMenuItem
              key={semestre.id}
              className="py-2.5 min-h-11 touch-manipulation"
              onClick={() => onSelectSemestre(semestre.id)}
              aria-current={isActive ? "true" : undefined}
            >
              <span className="w-4 shrink-0">
                {isActive && <Check className="size-4" />}
              </span>
              <span className="truncate flex-1">{semestre.label}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
