import { useEffect, useState } from "react";
import { Copy, MoreHorizontal, Pencil, Plus, Share, Trash2 } from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { SEMESTRE_FIJO_ID } from "@/constants";
import { formatDuration, getWeeklyMinutes } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { Profile } from "@/types/Profile";
import SemestreSwitcher from "../SemestreSwitcher";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Switcher, SwitcherItem } from "../ui/switcher";
import BottomSheet from "./BottomSheet";

interface ProfileSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profiles: Profile[];
  activeProfile: Profile | null;
  activeSemestreId: number;
  onSelectSemestre: (id: number) => void;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => Profile;
  onRenameProfile: (id: string, name: string) => void;
  onDuplicateProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onRestoreProfile: (profile: Profile, index: number) => void;
  /** Exporta ese perfil: lo activa y abre Exportar. */
  onExportProfile: (id: string) => void;
}

const resumen = (profile: Profile) => {
  const n = profile.materias.length;
  if (n === 0) return "Sin materias";
  return `${n} ${n === 1 ? "materia" : "materias"} · ${formatDuration(getWeeklyMinutes(profile.materias))}`;
};

function ThemeSwitcher() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (
    <Switcher
      type="single"
      value={mounted ? (theme ?? "system") : "system"}
      onValueChange={(v) => v && setTheme(v)}
      aria-label="Tema"
      className="h-10 w-full"
    >
      <SwitcherItem value="system">Sistema</SwitcherItem>
      <SwitcherItem value="light">Claro</SwitcherItem>
      <SwitcherItem value="dark">Oscuro</SwitcherItem>
    </Switcher>
  );
}

/** Perfil y cuatrimestre en mobile: lo de ProfileSwitcher, en una hoja. */
export default function ProfileSheet({
  open,
  onOpenChange,
  profiles,
  activeProfile,
  activeSemestreId,
  onSelectSemestre,
  onSelectProfile,
  onCreateProfile,
  onRenameProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onRestoreProfile,
  onExportProfile,
}: ProfileSheetProps) {
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(
    null,
  );

  const handleOpenChange = (next: boolean) => {
    if (!next) setEditing(null);
    onOpenChange(next);
  };

  const submitRename = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!editing) return;
    const trimmed = editing.value.trim();
    if (trimmed) onRenameProfile(editing.id, trimmed);
    setEditing(null);
  };

  const remove = (profile: Profile) => {
    const index = profiles.findIndex((p) => p.id === profile.id);
    onDeleteProfile(profile.id);
    toast(`Eliminaste “${profile.name}”`, {
      action: {
        label: "Deshacer",
        onClick: () => onRestoreProfile(profile, index),
      },
    });
  };

  const create = () => {
    const created = onCreateProfile();
    // Un perfil nuevo casi siempre se quiere nombrar: arranca renombrando.
    setEditing({ id: created.id, value: created.name });
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={handleOpenChange}
      title="Perfil y cuatrimestre"
      srDescription="Cambiar de perfil o de cuatrimestre, y el tema"
      footer={
        <div className="flex items-center gap-3">
          <span className="shrink-0 text-[13px] font-medium">Tema</span>
          <ThemeSwitcher />
        </div>
      }
    >
      <div className="flex flex-col gap-1.5 pb-4">
        <SemestreSwitcher
          activeSemestreId={activeSemestreId}
          onSelectSemestre={onSelectSemestre}
          className="h-10 w-full"
        />
        <p className="text-[13px] text-muted-foreground">
          {SEMESTRE_FIJO_ID !== null
            ? "Por ahora sólo está cargado este cuatrimestre. "
            : ""}
          Cada cuatrimestre guarda sus propios perfiles.
        </p>
      </div>

      <h3 className="pb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
        Perfiles
      </h3>
      <ul className="-mx-2 flex flex-col">
        {profiles.map((profile) => {
          const isActive = profile.id === activeProfile?.id;
          const isEditing = editing?.id === profile.id;
          return (
            <li key={profile.id} className="flex min-h-[60px] items-center gap-1">
              {isEditing ? (
                <form
                  onSubmit={submitRename}
                  className="flex min-w-0 flex-1 items-center gap-2 px-2"
                >
                  <input
                    aria-label="Nombre del perfil"
                    value={editing.value}
                    onChange={(e) =>
                      setEditing({ id: profile.id, value: e.target.value })
                    }
                    onFocus={(e) => e.target.select()}
                    onBlur={submitRename}
                    autoFocus
                    autoComplete="off"
                    maxLength={40}
                    className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-base font-semibold outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  />
                  <Button type="submit" variant="outline" className="h-11">
                    Listo
                  </Button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => {
                      onSelectProfile(profile.id);
                      handleOpenChange(false);
                    }}
                    className={cn(
                      "flex min-h-[56px] min-w-0 flex-1 items-center gap-3 rounded-lg px-2 text-left outline-none touch-manipulation",
                      "transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 motion-reduce:transition-none",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full border-2",
                        isActive ? "border-foreground" : "border-input",
                      )}
                    >
                      {isActive && (
                        <span className="size-2.5 rounded-full bg-foreground" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-[15px] font-semibold leading-snug tracking-[-0.011em]">
                        {profile.name}
                      </span>
                      <span className="text-[13px] tabular-nums text-muted-foreground">
                        {resumen(profile)}
                      </span>
                    </span>
                  </button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        shape="circle"
                        className="size-11 shrink-0 text-muted-foreground touch-manipulation"
                        aria-label={`Opciones de ${profile.name}`}
                      >
                        <MoreHorizontal className="size-5" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="min-w-48">
                      <DropdownMenuItem
                        className="min-h-11"
                        onSelect={() =>
                          setEditing({ id: profile.id, value: profile.name })
                        }
                      >
                        <Pencil />
                        Renombrar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="min-h-11"
                        onSelect={() => onDuplicateProfile(profile.id)}
                      >
                        <Copy />
                        Duplicar
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        className="min-h-11"
                        disabled={profile.materias.length === 0}
                        onSelect={() => onExportProfile(profile.id)}
                      >
                        <Share />
                        Exportar este perfil
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        variant="destructive"
                        className="min-h-11"
                        onSelect={() => remove(profile)}
                      >
                        <Trash2 />
                        Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-2 flex flex-col gap-2">
        <Button
          variant="outline"
          className="h-11 justify-start touch-manipulation"
          onClick={create}
        >
          <Plus />
          Nuevo perfil vacío
        </Button>
        {activeProfile && (
          <Button
            variant="outline"
            className="h-11 justify-start touch-manipulation"
            onClick={() => onDuplicateProfile(activeProfile.id)}
          >
            <Copy />
            <span className="truncate">Duplicar “{activeProfile.name}”</span>
          </Button>
        )}
      </div>
    </BottomSheet>
  );
}
