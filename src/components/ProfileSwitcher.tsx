import { Check, ChevronDown, Plus, Settings } from "lucide-react";
import { useState } from "react";
import { Profile } from "@/types/Profile";
import ProfileManageDialog from "./ProfileManageDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { SEMESTRES } from "@/constants";

interface ProfileSwitcherProps {
  profiles: Profile[];
  activeProfile: Profile | null;
  /** Los perfiles se guardan por semestre; se usa para decir de cuál son. */
  activeSemestreId: number;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => Profile;
  onRenameProfile: (id: string, name: string) => void;
  onDuplicateProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onRestoreProfile: (profile: Profile, index: number) => void;
  onMoveProfile: (id: string, toIndex: number) => void;
}

export default function ProfileSwitcher({
  profiles,
  activeProfile,
  activeSemestreId,
  onSelectProfile,
  onCreateProfile,
  onRenameProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onRestoreProfile,
  onMoveProfile,
}: ProfileSwitcherProps) {
  // Cada semestre guarda sus propios perfiles, así que la lista cambia entera
  // al cambiar de semestre. Sin decirlo, parece que se perdieron.
  const semestreLabel = SEMESTRES.find(
    (semestre) => semestre.id === activeSemestreId,
  )?.label;

  const [manageOpen, setManageOpen] = useState(false);

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {/* Tarjeta y no botón ghost: es el contexto de todo lo que está
              debajo (qué perfil y qué cuatrimestre se está viendo). */}
          <button
            type="button"
            className="group flex w-full min-w-0 items-center gap-2.5 rounded-lg border border-border bg-background px-2.5 py-2 text-left outline-none touch-manipulation transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 data-[state=open]:bg-accent motion-reduce:transition-none"
            aria-label={`Perfil ${activeProfile?.name ?? ""}${semestreLabel ? `, ${semestreLabel}` : ""}. Cambiar perfil`}
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-sm font-semibold leading-snug tracking-[-0.011em]">
                {activeProfile?.name ?? "Perfil"}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {semestreLabel}
                {semestreLabel && " · "}
                {profiles.length === 1
                  ? "1 perfil"
                  : `${profiles.length} perfiles`}
              </span>
            </span>
            <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          side="bottom"
          className="w-(--radix-dropdown-menu-trigger-width) min-w-[15rem] max-h-[70vh] overflow-y-auto"
        >
          {semestreLabel && (
            <DropdownMenuLabel className="text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">
              Perfiles de {semestreLabel}
            </DropdownMenuLabel>
          )}
          {profiles.map((profile) => {
            const isActive = profile.id === activeProfile?.id;
            return (
              <DropdownMenuItem
                key={profile.id}
                className="py-2.5 min-h-11 touch-manipulation"
                onClick={() => onSelectProfile(profile.id)}
                aria-current={isActive ? "true" : undefined}
              >
                <span className="w-4 shrink-0">
                  {isActive && <Check className="size-4" />}
                </span>
                <span className="truncate flex-1">{profile.name}</span>
                <span className="text-xs text-muted-foreground shrink-0">
                  {profile.materias.length}
                </span>
              </DropdownMenuItem>
            );
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="py-2.5 min-h-11 touch-manipulation"
            onClick={() => onCreateProfile()}
          >
            <Plus className="size-4" />
            Nuevo perfil
          </DropdownMenuItem>
          <DropdownMenuItem
            className="py-2.5 min-h-11 touch-manipulation"
            onSelect={() => setManageOpen(true)}
          >
            <Settings className="size-4" />
            Gestionar perfiles
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ProfileManageDialog
        open={manageOpen}
        onOpenChange={setManageOpen}
        profiles={profiles}
        activeProfileId={activeProfile?.id ?? null}
        semestreLabel={semestreLabel}
        onCreateProfile={onCreateProfile}
        onRenameProfile={onRenameProfile}
        onDuplicateProfile={onDuplicateProfile}
        onDeleteProfile={onDeleteProfile}
        onRestoreProfile={onRestoreProfile}
        onMoveProfile={onMoveProfile}
      />
    </>
  );
}
