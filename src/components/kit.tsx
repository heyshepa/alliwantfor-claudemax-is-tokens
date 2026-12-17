// Petites briques visuelles partagées par les pages intérieures.
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react'
import {
  Flame,
  ListChecks,
  LockKeyhole,
  LoaderCircle,
  Puzzle,
  ScrollText,
  Snowflake,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { RiddleType } from '@/lib/api'

export function Card({ className, ...p }: ComponentProps<'section'>) {
  return <section className={cn('retro-card p-3 sm:p-4', className)} {...p} />
}

export function PageTitle({
  kicker,
  children,
  aside,
}: {
  kicker?: ReactNode
  children: ReactNode
  aside?: ReactNode
}) {
  return (
    <header className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        {kicker && <p className="mb-1 text-xs font-medium text-moon">{kicker}</p>}
        <h1 className="retro-title text-3xl leading-none font-black sm:text-5xl">{children}</h1>
      </div>
      {aside}
    </header>
  )
}

export function Label({
  label,
  hint,
  children,
  className,
}: {
  label: ReactNode
  hint?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('grid gap-1', className)}>
      <span className="text-sm font-semibold">
        {label} {hint && <span className="font-normal text-ink-soft">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

type BtnProps = ComponentProps<'button'> & {
  loading?: boolean
  tone?: 'red' | 'gold' | 'ghost' | 'quiet'
  size?: 'md' | 'lg' | 'sm'
}
export function Btn({
  loading,
  tone = 'red',
  size = 'md',
  className,
  children,
  disabled,
  ...p
}: BtnProps) {
  return (
    <button
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-none border-2 border-christmas-night font-mono font-bold whitespace-nowrap uppercase shadow-[4px_4px_0_var(--color-christmas-gold)] outline-none select-none hover:brightness-110 focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-christmas-gold active:translate-x-1 active:translate-y-1 active:shadow-none disabled:pointer-events-none disabled:opacity-45',
        size === 'lg' && 'min-h-10 px-4 text-sm',
        size === 'md' && 'min-h-9 px-3 text-sm',
        size === 'sm' && 'min-h-7 px-2 text-xs',
        tone === 'red' && 'glow-red',
        tone === 'gold' && 'glow-gold',
        tone === 'ghost' && 'bg-white text-ink hover:bg-christmas-snow',
        tone === 'quiet' &&
          'border-christmas-gold bg-transparent text-ink-soft hover:bg-christmas-gold/15 hover:text-ink',
        className,
      )}
      {...p}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" strokeWidth={2.6} />}
      {children}
    </button>
  )
}

/**
 * Bouton en deux temps pour l'irréversible : le premier clic arme, le second confirme
 * (pas de boîte « Êtes-vous sûr ? » qui interrompt).
 */
export function ConfirmBtn({
  confirmLabel,
  onConfirm,
  children,
  ...p
}: Omit<BtnProps, 'onClick'> & { confirmLabel: string; onConfirm: () => void | Promise<void> }) {
  const [armed, setArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = setTimeout(() => setArmed(false), 4000)
    return () => clearTimeout(t)
  }, [armed])
  return (
    <Btn
      {...p}
      type="button"
      loading={busy}
      className={cn(p.className, armed && 'outline-4 outline-christmas-red')}
      onClick={async () => {
        if (!armed) return setArmed(true)
        setArmed(false)
        setBusy(true)
        try {
          await onConfirm()
        } finally {
          setBusy(false)
        }
      }}
    >
      {armed ? confirmLabel : children}
    </Btn>
  )
}

/** Case à cocher habillée en bouton carré (envies, refus). */
export function Chip({
  checked,
  onChange,
  children,
  tone = 'green',
}: {
  checked: boolean
  onChange: (v: boolean) => void
  children: ReactNode
  tone?: 'green' | 'red'
}) {
  return (
    <label
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded-none border-2 px-2 py-1 font-mono text-xs font-bold uppercase shadow-[2px_2px_0_var(--color-christmas-night)] has-focus-visible:outline-4 has-focus-visible:outline-christmas-gold',
        checked
          ? tone === 'green'
            ? 'border-christmas-night bg-christmas-green text-white'
            : 'border-christmas-night bg-christmas-red text-white'
          : 'border-ink bg-white text-ink hover:bg-christmas-gold/20',
      )}
    >
      <input
        type="checkbox"
        className="sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      {children}
    </label>
  )
}

export function Avatar({
  name,
  seed,
  className,
}: {
  name: string
  seed: number
  className?: string
}) {
  const hues = [27, 155, 85, 260, 340, 200]
  const hue = hues[seed % hues.length]
  return (
    <span
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-none border-2 border-christmas-night font-mono text-base font-bold text-white',
        className,
      )}
      style={{
        background: `oklch(0.54 0.13 ${hue})`,
        boxShadow: '3px 3px 0 var(--color-christmas-gold)',
      }}
      aria-hidden="true"
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  )
}

export const RIDDLE_ICONS: Record<RiddleType, LucideIcon> = {
  coin_du_feu: Flame,
  quiz_traineau: ListChecks,
  lettres_givrees: Snowflake,
  parchemin_chiffre: ScrollText,
  rebus_flocons: Puzzle,
  coffre_a_jouets: LockKeyhole,
}

/** Tuile d'icône à bordure épaisse. */
export function IconTile({
  icon: Icon,
  tone = 'red',
  className,
}: {
  icon: LucideIcon
  tone?: 'red' | 'green' | 'gold' | 'night'
  className?: string
}) {
  const bg = {
    red: 'glow-red',
    gold: 'glow-gold',
    green:
      'border-2 border-christmas-night bg-christmas-green text-white shadow-[3px_3px_0_var(--color-christmas-gold)]',
    night:
      'border-2 border-christmas-gold bg-christmas-night text-christmas-gold shadow-[3px_3px_0_var(--color-christmas-red)]',
  }[tone]
  return (
    <span
      className={cn('grid size-11 shrink-0 place-items-center rounded-none', bg, className)}
      aria-hidden="true"
    >
      <Icon className="size-5" strokeWidth={2.4} />
    </span>
  )
}

export function Empty({
  icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-start gap-1 py-1">
      <IconTile icon={icon} tone="night" />
      <p className="font-mono text-lg font-bold uppercase">{title}</p>
      {children && <div className="max-w-prose text-ink-soft">{children}</div>}
    </div>
  )
}

export function ErrorText({ children }: { children?: ReactNode }) {
  // vide si aucun texte (y compris un tableau d’enfants tous vides)
  if (!children || (Array.isArray(children) && !children.some(Boolean))) return null
  return (
    <p
      role="alert"
      className="animate-shake rounded-none border-2 border-christmas-red bg-christmas-red/8 px-3.5 py-2.5 font-mono text-sm font-bold text-christmas-red"
    >
      {children}
    </p>
  )
}
