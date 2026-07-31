import { Profile } from "@/types/Profile";
import NavbarExportMenu from "./NavbarExportMenu";
import ProfileSwitcher from "./ProfileSwitcher";
import SemestreSwitcher from "./SemestreSwitcher";

interface ScheduleToolbarProps {
  activeSemestreId: number;
  onSelectSemestre: (id: number) => void;
  profiles: Profile[];
  activeProfile: Profile | null;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => void;
  onRenameProfile: (id: string, name: string) => void;
  onDuplicateProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  hasSelectedMaterias: boolean;
  onExportPng: (strategy: string) => void;
}

/**
 * Controles de alcance del horario: qué cuatrimestre y qué perfil se está
 * viendo, más la exportación. Viven acá y no en la navbar porque no aplican a
 * la vista de consultas, y porque en mobile la navbar no tiene lugar para
 * todos ellos.
 */
export default function ScheduleToolbar({
  activeSemestreId,
  onSelectSemestre,
  profiles,
  activeProfile,
  onSelectProfile,
  onCreateProfile,
  onRenameProfile,
  onDuplicateProfile,
  onDeleteProfile,
  hasSelectedMaterias,
  onExportPng,
}: ScheduleToolbarProps) {
  return (
    <div className="flex shrink-0 flex-row items-center gap-2 border-b border-border px-2 py-2 sm:px-4">
      <SemestreSwitcher
        activeSemestreId={activeSemestreId}
        onSelectSemestre={onSelectSemestre}
      />
      <ProfileSwitcher
        profiles={profiles}
        activeProfile={activeProfile}
        activeSemestreId={activeSemestreId}
        onSelectProfile={onSelectProfile}
        onCreateProfile={onCreateProfile}
        onRenameProfile={onRenameProfile}
        onDuplicateProfile={onDuplicateProfile}
        onDeleteProfile={onDeleteProfile}
      />
      <div className="ml-auto shrink-0">
        <NavbarExportMenu
          hasSelectedMaterias={hasSelectedMaterias}
          onExportPng={onExportPng}
        />
      </div>
    </div>
  );
}
