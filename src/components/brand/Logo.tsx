import { cn } from "@/lib/utils";

/**
 * El conejo señalando un reloj-engranaje (canvas "Logo conejo", silueta). Se
 * dibuja con `currentColor`, así que toma el color del texto y se invierte
 * solo en modo oscuro. Los huecos (ojo, esfera del reloj) se pintan con
 * `--logo-paper`, que tiene que coincidir con el fondo donde va el logo.
 */
export function LogoMark({
  className,
  title,
}: {
  className?: string;
  /** Sin título es decorativo (cuando va al lado del nombre). */
  title?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <g fill="currentColor">
        <ellipse cx="46" cy="20" rx="5.5" ry="17" transform="rotate(-20 46 20)" />
        <ellipse cx="55" cy="18" rx="5.5" ry="17" transform="rotate(-8 55 18)" />
        <ellipse cx="58" cy="42" rx="13" ry="11" />
        <circle cx="67" cy="45" r="6.5" />
        <ellipse cx="52" cy="76" rx="16" ry="22" />
        <ellipse cx="48" cy="100" rx="8" ry="5" />
        <ellipse cx="62" cy="101" rx="9" ry="4.5" />
        <circle cx="36" cy="84" r="6" />
        <circle cx="88" cy="84" r="12" />
        <rect x="85.5" y="66" width="5" height="5" rx="1" />
      </g>
      {/* Los dientes del engranaje: el guiño a la ingeniería. */}
      <circle
        cx="88"
        cy="84"
        r="14"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeDasharray="3.6 3.73"
      />
      <g stroke="currentColor" strokeLinecap="round" fill="none">
        <path d="M58 74L78 84" strokeWidth="6" />
        <path d="M60 62L72 64" strokeWidth="6" />
        <path d="M72 64L77 69" strokeWidth="3.5" />
        <circle cx="88" cy="63" r="2.5" strokeWidth="2" />
      </g>
      <circle cx="88" cy="84" r="8.5" fill="var(--logo-paper, var(--background))" />
      <path
        d="M88 84V78M88 84l4 3"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="62" cy="40" r="2" fill="var(--logo-paper, var(--background))" />
    </svg>
  );
}

/** Conejo + nombre: para cuando hay lugar (barra abierta, header mobile). */
export function LogoLockup({ className }: { className?: string }) {
  return (
    <span
      role="img"
      aria-label="Horarios UTN"
      className={cn("flex items-center gap-1.5 text-foreground", className)}
    >
      <LogoMark className="size-10" />
      <span
        aria-hidden="true"
        className="whitespace-nowrap text-[15px] font-bold leading-none tracking-[0.04em]"
      >
        HORARIOS UTN
      </span>
    </span>
  );
}
