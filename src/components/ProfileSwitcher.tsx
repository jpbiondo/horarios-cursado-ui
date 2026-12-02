import {
  Check,
  ChevronDown,
  Copy,
  Pencil,
  Plus,
  Settings,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Profile } from "@/types/Profile";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Label } from "./ui/label";
import { SEMESTRES } from "@/constants";

interface ProfileSwitcherProps {
  profiles: Profile[];
  activeProfile: Profile | null;
  /** Los perfiles se guardan por semestre; se usa para decir de cuál son. */
  activeSemestreId: number;
  onSelectProfile: (id: string) => void;
  onCreateProfile: () => void;
  onRenameProfile: (id: string, name: string) => void;
  onDuplicateProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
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
}: ProfileSwitcherProps) {
  // Cada semestre guarda sus propios perfiles, así que la lista cambia entera
  // al cambiar de semestre. Sin decirlo, parece que se perdieron.
  const semestreLabel = SEMESTRES.find(
    (semestre) => semestre.id === activeSemestreId,
  )?.label;

  const [manageOpen, setManageOpen] = useState(false);
  const [renameProfileState, setRenameProfileState] = useState<Profile | null>(
    null,
  );
  const [renameInputValue, setRenameInputValue] = useState("");

  useEffect(() => {
    if (renameProfileState) {
      setRenameInputValue(renameProfileState.name);
    }
  }, [renameProfileState]);

  const handleRename = (profile: Profile) => {
    setRenameProfileState(profile);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = renameInputValue.trim();
    if (trimmed && renameProfileState) {
      onRenameProfile(renameProfileState.id, trimmed);
      setRenameProfileState(null);
    }
  };

  const handleRenameClose = () => {
    setRenameProfileState(null);
    setRenameInputValue("");
  };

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
            onClick={onCreateProfile}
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
      <Dialog open={manageOpen} onOpenChange={setManageOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Perfiles</DialogTitle>
            {semestreLabel && (
              <DialogDescription>
                Estás viendo los perfiles de {semestreLabel}. Cada semestre
                guarda los suyos por separado.
              </DialogDescription>
            )}
          </DialogHeader>
          <div className="flex flex-col gap-2 overflow-y-auto py-4">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/30 p-3"
              >
                <span className="truncate flex-1 font-medium">
                  {profile.name}
                </span>
                <span className="text-sm text-muted-foreground shrink-0">
                  {profile.materias.length} materias
                </span>
                <div className="flex shrink-0 gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 touch-manipulation"
                    aria-label="Renombrar"
                    onClick={() => {
                      // setManageOpen(false);
                      handleRename(profile);
                    }}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 touch-manipulation"
                    aria-label="Duplicar"
                    onClick={() => onDuplicateProfile(profile.id)}
                  >
                    <Copy className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-10 w-10 touch-manipulation text-destructive"
                    aria-label="Eliminar"
                    disabled={profiles.length <= 1}
                    onClick={() => onDeleteProfile(profile.id)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <Dialog
        open={!!renameProfileState}
        onOpenChange={(open) => !open && handleRenameClose()}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Renombrar perfil</DialogTitle>
            <DialogDescription>
              Escribe el nuevo nombre para el perfil.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleRenameSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Nombre</Label>
              <input
                id="profile-name"
                type="text"
                value={renameInputValue}
                onChange={(e) => setRenameInputValue(e.target.value)}
                className="border-input bg-background w-full rounded-md border px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:border-ring focus:outline-none focus:ring-2 focus:ring-ring/20"
                placeholder="Nombre del perfil"
                autoFocus
                autoComplete="off"
              />
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={handleRenameClose}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={!renameInputValue.trim()}>
                Guardar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
