// Petites briques visuelles partagées par toutes les pages (charte « Veillée sous la neige »).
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
  return <section className={cn('card-snow p-6 sm:p-8', className)} {...p} />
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
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {kicker && <p className="mb-2 text-sm font-medium text-moon">{kicker}</p>}
        <h1 className="font-display text-4xl leading-[1.02] font-bold tracking-[-0.02em] text-christmas-snow sm:text-6xl">
          {children}
        </h1>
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
    <label className={cn('grid gap-1.5', className)}>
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
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-[transform,filter,box-shadow,background-color] duration-200 ease-(--ease-out-quint) outline-none select-none focus-visible:ring-4 focus-visible:ring-christmas-gold/50 active:translate-y-px disabled:pointer-events-none disabled:opacity-45',
        size === 'lg' && 'h-12 px-6 text-base',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'sm' && 'h-8 rounded-lg px-3 text-[13px]',
        tone === 'red' && 'glow-red hover:brightness-110',
        tone === 'gold' && 'glow-gold hover:brightness-105',
        tone === 'ghost' && 'border border-ink/15 bg-white/60 text-ink hover:bg-white',
        tone === 'quiet' && 'text-ink-soft hover:bg-ink/6 hover:text-ink',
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
      className={cn(p.className, armed && 'animate-pop ring-4 ring-christmas-red/30')}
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

/** Case à cocher habillée en pastille (envies, refus). */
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
        'inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-[background-color,border-color,color,box-shadow] duration-200 ease-(--ease-out-quint) has-focus-visible:ring-4 has-focus-visible:ring-christmas-gold/40',
        checked
          ? tone === 'green'
            ? 'border-christmas-green bg-christmas-green text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.2),0_6px_16px_-8px_var(--color-christmas-green)]'
            : 'border-christmas-red bg-christmas-red text-white shadow-[inset_0_1px_0_oklch(1_0_0/0.2),0_6px_16px_-8px_var(--color-christmas-red)]'
          : 'border-ink/12 bg-white/60 text-ink hover:border-ink/30',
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
        'grid size-10 shrink-0 place-items-center rounded-full font-display text-base font-bold text-white',
        className,
      )}
      style={{
        background: `linear-gradient(in oklch 180deg, oklch(0.62 0.13 ${hue}), oklch(0.5 0.13 ${hue}))`,
        boxShadow: `inset 0 1px 0 oklch(1 0 0 / .3), 0 6px 14px -6px oklch(0.45 0.13 ${hue})`,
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

/** Tuile d'icône bombée (icône pleine posée sur un dégradé tonal). */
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
      'text-white bg-[linear-gradient(in_oklch_180deg,oklch(0.52_0.11_155),oklch(0.42_0.11_155))] shadow-[inset_0_1px_0_oklch(1_0_0/0.25),0_8px_18px_-8px_var(--color-christmas-green)]',
    night:
      'text-christmas-gold bg-[linear-gradient(in_oklch_180deg,oklch(0.33_0.05_260),oklch(0.25_0.05_260))] shadow-[inset_0_1px_0_oklch(1_0_0/0.1)]',
  }[tone]
  return (
    <span
      className={cn('grid size-11 shrink-0 place-items-center rounded-2xl', bg, className)}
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
    <div className="flex flex-col items-start gap-3 py-2">
      <IconTile icon={icon} tone="night" />
      <p className="font-display text-xl font-semibold">{title}</p>
      {children && <div className="max-w-prose text-ink-soft">{children}</div>}
    </div>
  )
}

export function ErrorText({ children }: { children?: ReactNode }) {
  if (!children) return null
  return (
    <p
      role="alert"
      className="animate-shake rounded-xl bg-christmas-red/8 px-3.5 py-2.5 text-sm font-medium text-christmas-red"
    >
      {children}
    </p>
  )
}
