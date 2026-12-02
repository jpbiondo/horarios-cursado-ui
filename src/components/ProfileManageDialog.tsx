import { Copy, GripVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Profile } from "@/types/Profile";
import { getProfileMiniatura, getProfileResumen } from "@/lib/profileSummary";
import { cn } from "@/lib/utils";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";

interface ProfileManageDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profiles: Profile[];
  activeProfileId: string | null;
  semestreLabel?: string;
  onCreateProfile: () => Profile;
  onRenameProfile: (id: string, name: string) => void;
  onDuplicateProfile: (id: string) => void;
  onDeleteProfile: (id: string) => void;
  onRestoreProfile: (profile: Profile, index: number) => void;
  onMoveProfile: (id: string, toIndex: number) => void;
}

export default function ProfileManageDialog({
  open,
  onOpenChange,
  profiles,
  activeProfileId,
  semestreLabel,
  onCreateProfile,
  onRenameProfile,
  onDuplicateProfile,
  onDeleteProfile,
  onRestoreProfile,
  onMoveProfile,
}: ProfileManageDialogProps) {
  const [editing, setEditing] = useState<{ id: string; value: string } | null>(
    null,
  );
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  // El arrastre se arma sólo desde la manija: si la fila entera fuera
  // arrastrable, seleccionar texto del input al renombrar la movería.
  const [armedId, setArmedId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const resetRowStates = () => {
    setEditing(null);
    setConfirmingId(null);
  };

  const handleOpenChange = (next: boolean) => {
    if (!next) resetRowStates();
    onOpenChange(next);
  };

  const startRename = (profile: Profile) => {
    setConfirmingId(null);
    setEditing({ id: profile.id, value: profile.name });
  };

  const submitRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const trimmed = editing.value.trim();
    if (!trimmed) return;
    onRenameProfile(editing.id, trimmed);
    setEditing(null);
  };

  const handleCreate = () => {
    const created = onCreateProfile();
    // Un perfil nuevo casi siempre se quiere nombrar ("Plan B", "Sin
    // sábado"…): arranca ya en modo renombrar.
    setConfirmingId(null);
    setEditing({ id: created.id, value: created.name });
  };

  const confirmDelete = (profile: Profile) => {
    const index = profiles.findIndex((p) => p.id === profile.id);
    setConfirmingId(null);
    onDeleteProfile(profile.id);
    toast(`Eliminaste “${profile.name}”`, {
      action: {
        label: "Deshacer",
        onClick: () => onRestoreProfile(profile, index),
      },
    });
  };

  /** Mueve con el teclado y deja el foco en la manija del mismo perfil. */
  const moveWithKeyboard = (id: string, toIndex: number) => {
    if (toIndex < 0 || toIndex >= profiles.length) return;
    onMoveProfile(id, toIndex);
    requestAnimationFrame(() => {
      listRef.current
        ?.querySelector<HTMLElement>(`[data-handle="${CSS.escape(id)}"]`)
        ?.focus();
    });
  };

  const canReorder = profiles.length > 1;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="gap-0 overflow-hidden border-0 p-0 shadow-[0_24px_60px_rgba(0,0,0,.25)] sm:max-w-[600px] sm:rounded-2xl dark:border"
        onEscapeKeyDown={(e) => {
          // Esc primero cancela lo que esté a medio hacer en una fila.
          if (editing || confirmingId) {
            e.preventDefault();
            resetRowStates();
          }
        }}
      >
        <DialogHeader className="px-6 pt-5 pb-2 pr-14">
          <DialogTitle className="text-lg tracking-[-0.015em]">
            {semestreLabel ? `Perfiles del ${semestreLabel}` : "Perfiles"}
          </DialogTitle>
          <DialogDescription>
            Armá varias combinaciones y compará.
            {canReorder && " Arrastrá para ordenarlos."}
          </DialogDescription>
        </DialogHeader>

        <div
          ref={listRef}
          className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto px-5 py-3"
        >
          {profiles.map((profile, index) => {
            const isActive = profile.id === activeProfileId;
            const isEditing = editing?.id === profile.id;

            if (confirmingId === profile.id) {
              const n = profile.materias.length;
              return (
                <div
                  key={profile.id}
                  role="alertdialog"
                  aria-labelledby={`del-${profile.id}`}
                  className="flex flex-wrap items-center gap-3 rounded-xl bg-destructive/10 px-3.5 py-3 ring-1 ring-inset ring-destructive/30"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-destructive">
                    <span
                      id={`del-${profile.id}`}
                      className="truncate text-sm font-semibold"
                    >
                      ¿Eliminar “{profile.name}”?
                    </span>
                    <span className="text-[12.5px]">
                      {n === 0
                        ? "No tiene materias."
                        : n === 1
                          ? "Se pierde su materia."
                          : `Se pierden sus ${n} materias.`}{" "}
                      Vas a poder deshacerlo unos segundos.
                    </span>
                  </span>
                  <span className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      autoFocus
                      onClick={() => setConfirmingId(null)}
                    >
                      Cancelar
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => confirmDelete(profile)}
                    >
                      Eliminar
                    </Button>
                  </span>
                </div>
              );
            }

            return (
              <div
                key={profile.id}
                draggable={armedId === profile.id && !isEditing}
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", profile.id);
                  setDraggingId(profile.id);
                }}
                onDragEnter={() => {
                  // Reordena en vivo: la fila arrastrada ocupa el lugar
                  // sobre el que pasa.
                  if (draggingId && draggingId !== profile.id) {
                    onMoveProfile(draggingId, index);
                  }
                }}
                onDragOver={(e) => {
                  if (draggingId) e.preventDefault();
                }}
                onDrop={(e) => e.preventDefault()}
                onDragEnd={() => {
                  setDraggingId(null);
                  setArmedId(null);
                }}
                className={cn(
                  "flex items-center gap-3 rounded-xl py-2.5 pr-2.5 pl-1.5 ring-1 ring-inset transition-shadow",
                  isEditing
                    ? "ring-[#d5d7de] dark:ring-input"
                    : "ring-[#eef0f3] dark:ring-border",
                  draggingId === profile.id && "opacity-50",
                )}
              >
                <button
                  type="button"
                  data-handle={profile.id}
                  aria-label={`Mover ${profile.name}. Usá las flechas para cambiar su lugar`}
                  disabled={!canReorder}
                  onPointerDown={() => setArmedId(profile.id)}
                  onPointerUp={() => setArmedId(null)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowUp") {
                      e.preventDefault();
                      moveWithKeyboard(profile.id, index - 1);
                    } else if (e.key === "ArrowDown") {
                      e.preventDefault();
                      moveWithKeyboard(profile.id, index + 1);
                    }
                  }}
                  className="flex h-9 w-5 shrink-0 cursor-grab items-center justify-center rounded text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
                >
                  <GripVertical className="size-3.5" />
                </button>

                <Miniatura profile={profile} />

                {isEditing ? (
                  <form
                    onSubmit={submitRename}
                    className="flex min-w-0 flex-1 items-center gap-3"
                  >
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <input
                        aria-label="Nombre del perfil"
                        value={editing.value}
                        onChange={(e) =>
                          setEditing({ id: profile.id, value: e.target.value })
                        }
                        onFocus={(e) => e.target.select()}
                        autoFocus
                        autoComplete="off"
                        maxLength={40}
                        className="h-[34px] w-full rounded-lg border-[1.5px] border-foreground bg-background px-2.5 text-sm font-semibold outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      />
                      <span className="text-[12.5px] tabular-nums text-muted-foreground">
                        {getProfileResumen(profile.materias)}
                      </span>
                    </span>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={!editing.value.trim()}
                    >
                      Guardar
                    </Button>
                  </form>
                ) : (
                  <>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-sm font-semibold">
                          {profile.name}
                        </span>
                        {isActive && (
                          <span className="shrink-0 rounded-full bg-muted px-[7px] py-px text-[11.5px] font-semibold text-muted-foreground">
                            En uso
                          </span>
                        )}
                      </span>
                      <span className="truncate text-[12.5px] tabular-nums text-muted-foreground">
                        {getProfileResumen(profile.materias)}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-0.5">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Renombrar"
                        aria-label={`Renombrar ${profile.name}`}
                        onClick={() => startRename(profile)}
                      >
                        <Pencil className="size-[15px]" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Duplicar"
                        aria-label={`Duplicar ${profile.name}`}
                        onClick={() => onDuplicateProfile(profile.id)}
                      >
                        <Copy className="size-[15px]" />
                      </Button>
                      {/* El perfil en uso no se elimina: siempre queda uno
                          en pantalla. El hueco mantiene alineados los
                          botones de todas las filas. */}
                      {isActive ? (
                        <span className="size-9" aria-hidden="true" />
                      ) : (
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Eliminar"
                          aria-label={`Eliminar ${profile.name}`}
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setEditing(null);
                            setConfirmingId(profile.id);
                          }}
                        >
                          <Trash2 className="size-[15px]" />
                        </Button>
                      )}
                    </span>
                  </>
                )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleCreate}
            className="flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-dashed border-[#c9cbd3] text-[13.5px] font-semibold text-primary dark:border-input outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 touch-manipulation"
          >
            <Plus className="size-4" />
            Nuevo perfil
          </button>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#eef0f3] bg-[#fafafb] px-5 dark:border-border dark:bg-muted/40 py-3.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-[12.5px] text-muted-foreground">
            Se guardan en este navegador.
          </p>
          <DialogClose asChild>
            <Button variant="outline" className="shrink-0">
              Listo
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** La semana del perfil en chiquito, lun a sáb. */
function Miniatura({ profile }: { profile: Profile }) {
  const cols = getProfileMiniatura(profile.materias);
  return (
    <span
      aria-hidden="true"
      className="hidden h-[34px] w-[54px] shrink-0 gap-[2px] rounded-md bg-background p-[3px] ring-1 ring-inset ring-border sm:flex"
    >
      {cols.map((bloques, i) => (
        <span key={i} className="relative flex-1 rounded-[2px] bg-muted">
          {bloques.map((b, j) => (
            <span
              key={j}
              className="absolute inset-x-0 rounded-[2px] bg-muted-foreground/60"
              style={{ top: `${b.top}%`, height: `${b.height}%` }}
            />
          ))}
        </span>
      ))}
    </span>
  );
}
