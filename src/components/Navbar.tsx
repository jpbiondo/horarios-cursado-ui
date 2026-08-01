import { CalendarDays, MessagesSquare } from "lucide-react";
import { Link, NavLink } from "react-router";
import logo from "../assets/logo.png";
import { cn } from "@/lib/utils";
import { CONSULTAS_HABILITADO } from "@/constants";

interface NavbarProps {
  rightContent?: React.ReactNode;
}

interface NavItemProps {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Marca el link activo solo en la ruta exacta, sin incluir rutas anidadas. */
  end?: boolean;
  /** La sección existe pero todavía no está disponible. */
  disabled?: boolean;
  /** Por qué está deshabilitada; se muestra al pasar el mouse. */
  disabledReason?: string;
}

function NavItem({
  to,
  label,
  icon: Icon,
  end,
  disabled,
  disabledReason,
}: NavItemProps) {
  // Un `span` y no un link apagado: sin `href` no hay rol de link, no recibe
  // foco y no se puede clickear, pero el ítem sigue anunciándose y a la vista.
  if (disabled) {
    return (
      <span
        aria-disabled="true"
        aria-label={label}
        title={disabledReason}
        className="flex min-h-10 cursor-not-allowed select-none items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground/50 sm:px-3"
      >
        <Icon className="size-4 shrink-0" />
        <span className="hidden sm:inline">{label}</span>
      </span>
    );
  }

  return (
    <NavLink
      to={to}
      end={end}
      aria-label={label}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-1.5 rounded-md px-2 sm:px-3 min-h-10 text-sm font-medium transition-colors touch-manipulation",
          isActive
            ? "bg-secondary text-secondary-foreground"
            : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground",
        )
      }
    >
      <Icon className="size-4 shrink-0" />
      <span className="hidden sm:inline">{label}</span>
    </NavLink>
  );
}

export default function Navbar({ rightContent }: NavbarProps) {
  return (
    <header className="z-10 flex-shrink-0 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-14 items-center justify-between gap-2 px-1 sm:px-4">
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">
          <Link to="/" aria-label="Inicio" className="shrink-0">
            <img src={logo} className="block h-10 sm:h-14 dark:invert" alt="" />
          </Link>
          <nav aria-label="Secciones" className="flex items-center gap-1">
            <NavItem to="/" label="Horarios" icon={CalendarDays} end />
            <NavItem
              to="/consultas"
              label="Consultas"
              icon={MessagesSquare}
              disabled={!CONSULTAS_HABILITADO}
              disabledReason="Todavía no disponible"
            />
          </nav>
        </div>

        <nav className="flex shrink-0 items-center gap-2">{rightContent}</nav>
      </div>
    </header>
  );
}
