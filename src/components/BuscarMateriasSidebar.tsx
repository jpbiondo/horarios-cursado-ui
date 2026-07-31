import { CalendarSearch } from "lucide-react";
import { MateriaByComisionDTO } from "../types/MateriaByComisionDTO";
import { Button } from "./ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "./ui/sheet";
import BuscarMaterias from "./BuscarMaterias";

interface BuscarMateriasSidebarProps {
  selectedMaterias: MateriaByComisionDTO[];
  semestreId: number;
  pushToMateriasSeleccionadas: (nuevaMateria: MateriaByComisionDTO) => void;
  pushManyToMateriasSeleccionadas: (
    nuevasMaterias: MateriaByComisionDTO[],
  ) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function BuscarMateriasSidebar({
  selectedMaterias,
  semestreId,
  pushToMateriasSeleccionadas,
  pushManyToMateriasSeleccionadas,
  open,
  onOpenChange,
}: BuscarMateriasSidebarProps) {
  return (
    <>
      <Button
        variant="default"
        size="icon-lg"
        shape="circle"
        className="fixed bottom-4 right-4 z-20 lg:hidden h-14 w-14 shadow-lg hover:shadow-xl"
        aria-label="Buscar Materias"
        onClick={() => onOpenChange(true)}
      >
        <CalendarSearch className="size-5" />
      </Button>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" forceMount={true}>
          <SheetHeader>
            <SheetTitle>Buscar materias</SheetTitle>
            <SheetDescription>
              Selecciona tu carrera y comisión para consultar las materias
            </SheetDescription>
          </SheetHeader>
          <BuscarMaterias
            variant="inline"
            selectedMaterias={selectedMaterias}
            semestreId={semestreId}
            pushManyToMateriasSeleccionadas={pushManyToMateriasSeleccionadas}
            pushToMateriasSeleccionadas={pushToMateriasSeleccionadas}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
