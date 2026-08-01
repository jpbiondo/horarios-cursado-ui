import { SEMESTRE_FIJO_ID, SEMESTRES_SELECCIONABLES } from "@/constants";
import { Switcher, SwitcherItem } from "./ui/switcher";

interface SemestreSwitcherProps {
  activeSemestreId: number;
  onSelectSemestre: (id: number) => void;
  className?: string;
}

/**
 * Control segmentado en vez de un desplegable: son pocas opciones fijas, así que
 * se cambia con un solo click y todas quedan a la vista.
 */
export default function SemestreSwitcher({
  activeSemestreId,
  onSelectSemestre,
  className,
}: SemestreSwitcherProps) {
  // Con un semestre fijado se ignora lo guardado. Si no, `activeSemestreId`
  // viene de localStorage, donde sólo se valida que sea un número: puede
  // apuntar a un id que ya no existe.
  const activeId =
    SEMESTRE_FIJO_ID ??
    (SEMESTRES_SELECCIONABLES.some((s) => s.id === activeSemestreId)
      ? activeSemestreId
      : SEMESTRES_SELECCIONABLES[0].id);

  const fijado = SEMESTRE_FIJO_ID !== null;
  const activeLabel = SEMESTRES_SELECCIONABLES.find(
    (s) => s.id === activeId,
  )?.label;

  return (
    <Switcher
      type="single"
      value={String(activeId)}
      // Radix emite "" al intentar deseleccionar: siempre hay un semestre activo.
      onValueChange={(value) => value && onSelectSemestre(Number(value))}
      aria-label="Semestre"
      disabled={fijado}
      title={
        fijado ? `Por ahora sólo está cargado el ${activeLabel}` : undefined
      }
      className={className}
    >
      {SEMESTRES_SELECCIONABLES.map((semestre) => (
        <SwitcherItem
          key={semestre.id}
          value={String(semestre.id)}
          aria-label={semestre.label}
          title={fijado ? undefined : semestre.label}
        >
          <span className="sm:hidden">{semestre.short}</span>
          <span className="hidden sm:inline">{semestre.label}</span>
        </SwitcherItem>
      ))}
    </Switcher>
  );
}
