import { useEffect, useRef } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Bell, LogOut, TreePine, Wrench } from 'lucide-react'
import { AuthProvider, useAuth } from '@/components/AuthProvider'
import { Toaster, useToast } from '@/components/Toaster'
import { Snow } from '@/components/Snow'
import { SchoolTrinkets } from '@/components/SchoolTrinkets'
import { EasterEggs } from '@/components/EasterEggs'
import { HellDealer } from '@/components/HellDealer'
import { LogoWord } from '@/components/LogoWord'
import { HellText } from '@/components/HellText'
import { HellTransition } from '@/components/HellTransition'
import { ChaseGift } from '@/components/ChaseGift'
import { useHellMode } from '@/lib/hellMode'
import { useHunt } from '@/lib/hunt'
import { cn } from '@/lib/utils'
import { SantaOfTheDay } from '@/components/SantaOfTheDay'
import { EggCounter } from '@/components/EggCounter'
import { SiteStats } from '@/components/SiteStats'
import { timeCategory, trackStat } from '@/lib/stats'

export function Layout() {
  return (
    <AuthProvider>
      <Toaster>
        <Shell />
      </Toaster>
    </AuthProvider>
  )
}

function Shell() {
  const { pathname } = useLocation()
  const isHome = pathname === '/'
  // le casino des Enfers occupe toute la largeur de l'écran
  const fullBleed = pathname === '/casino'
  const hell = useHellMode()
  // Chasse infernale : le site disparaît, il ne reste que les lapins et l'armurerie
  const hunt = useHunt()
  const countedPath = useRef<string | null>(null)
  useEffect(() => {
    if (countedPath.current === pathname) return
    countedPath.current = pathname
    trackStat('page_view')
  }, [pathname])
  useEffect(() => {
    const category = timeCategory(pathname)
    let since = document.hidden ? 0 : performance.now()
    const flush = (beacon = false) => {
      if (!since) return
      const now = performance.now()
      const seconds = Math.min(30, Math.floor((now - since) / 1000))
      if (seconds > 0) trackStat(category, seconds, beacon)
      since = seconds === 30 ? now : since + seconds * 1000
    }
    const onVisibility = () => {
      if (document.hidden) {
        flush(true)
        since = 0
      } else since = performance.now()
    }
    const onPageHide = () => {
      flush(true)
      since = 0
    }
    const onPageShow = () => {
      if (!document.hidden) since = performance.now()
    }
    const interval = window.setInterval(() => flush(), 10000)
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', onPageHide)
    window.addEventListener('pageshow', onPageShow)
    return () => {
      flush()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', onPageHide)
      window.removeEventListener('pageshow', onPageShow)
    }
  }, [pathname])
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const control = target.closest('button, a[href], [role="button"]')
      if (!control || control.matches(':disabled, [aria-disabled="true"]')) return
      trackStat(control.matches('a[href]') ? 'link_click' : 'button_click')
    }
    const onSubmit = () => trackStat('form_submit')
    const onChange = (event: Event) => {
      const target = event.target
      if (!(target instanceof HTMLElement)) return
      if (target.matches('input[type="checkbox"], input[type="radio"], select'))
        trackStat('choice_change')
      else if (target.matches('input, textarea')) trackStat('field_change')
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', onSubmit, true)
    document.addEventListener('change', onChange, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', onSubmit, true)
      document.removeEventListener('change', onChange, true)
    }
  }, [])
  return (
    <div
      className="relative flex min-h-svh flex-col bg-christmas-night text-christmas-snow"
      style={{
        // Lumière de lune venant d'en haut, puis la nuit
        // (mode enfer : la lueur du brasier vient d'en bas)
        backgroundImage: hell
          ? 'radial-gradient(130% 60% at 50% 115%, oklch(0.5 0.2 35 / .85), transparent 70%), linear-gradient(in oklch 180deg, oklch(0.12 0.03 20), oklch(0.2 0.07 28))'
          : 'radial-gradient(120% 55% at 50% -10%, oklch(0.36 0.06 255), transparent 70%), linear-gradient(in oklch 180deg, oklch(0.25 0.05 260), oklch(0.2 0.045 262))',
      }}
    >
      <Snow />
      <SchoolTrinkets />
      <EasterEggs />
      <HellDealer />
      <HellText />
      <HellTransition />
      {!hunt && <Header showGift={pathname !== '/credits' && pathname !== '/casino'} />}
      <main
        hidden={hunt}
        className={cn(
          'relative z-10 mx-auto w-full flex-1',
          fullBleed
            ? 'max-w-none'
            : isHome
              ? 'max-w-5xl px-4 pt-6 pb-20 sm:px-6'
              : 'max-w-5xl px-3 pt-2 pb-8 sm:px-5',
        )}
      >
        <Outlet />
      </main>
      <footer
        hidden={hunt}
        className="relative z-10 border-t border-white/8 px-3 py-2 text-center font-mono text-xs text-moon/70"
      >
        <SantaOfTheDay /> · <EggCounter /> · <SiteStats /> · Escape Santa Corp™ ·{' '}
        <Link
          to="/credits"
          className="underline-offset-4 hover:text-christmas-gold hover:underline"
        >
          Crédits
        </Link>
      </footer>
    </div>
  )
}

function Header({ showGift }: { showGift: boolean }) {
  const { user, unread, logout: signOut } = useAuth()
  const headerRef = useRef<HTMLElement>(null)
  const navigate = useNavigate()
  const toast = useToast()
  const clicks = useRef<number[]>([])

  // 7 clics rapides sur l'étoile : le bureau secret des lutins
  const onStar = () => {
    trackStat('star_click')
    const now = Date.now()
    clicks.current = [...clicks.current.filter((t) => now - t < 3000), now]
    if (clicks.current.length >= 7) {
      clicks.current = []
      navigate('/pole-nord')
    }
  }

  const logout = async () => {
    await signOut()
    toast('Tu es déconnecté. À bientôt sous le sapin.')
    navigate('/')
  }

  const link = ({ isActive }: { isActive: boolean }) =>
    cn(
      'rounded-none border border-transparent px-2 py-2 font-mono text-xs font-bold uppercase hover:border-christmas-gold sm:px-3 sm:text-sm',
      isActive ? 'bg-white/10 text-white' : 'text-moon hover:text-white',
    )

  return (
    <header ref={headerRef} className="relative z-20">
      <nav className="mx-auto flex max-w-5xl items-center gap-1 px-2 py-4 sm:gap-2 sm:px-6">
        <div className="mr-auto flex items-center gap-1 sm:gap-2.5">
          <button
            onClick={onStar}
            aria-label="Étoile du sapin"
            className="group rounded-full p-0.5 outline-none focus-visible:ring-4 focus-visible:ring-christmas-gold/40 sm:p-1"
          >
            <svg
              viewBox="0 0 24 24"
              className="size-6 drop-shadow-[0_0_10px_oklch(0.82_0.15_85/0.7)] transition-transform duration-300 ease-(--ease-back-out) group-hover:rotate-[24deg] group-active:scale-90 sm:size-7"
            >
              <path
                d="M12 2.5l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.5l-5.7 3.2 1.4-6.3-4.8-4.3 6.4-.7z"
                fill="oklch(0.84 0.15 85)"
                stroke="oklch(0.95 0.08 90)"
                strokeWidth="0.8"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <Link
            to={user ? '/familles' : '/'}
            className="font-display text-[15px] leading-none font-bold tracking-tight whitespace-nowrap text-white sm:text-xl"
          >
            <span className="hidden min-[400px]:inline">Super </span>Secret{' '}
          </Link>
          <LogoWord />
        </div>
        {user ? (
          <>
            <NavLink to="/familles" className={link} aria-label="Mes familles">
              <TreePine className="size-[18px] sm:hidden" strokeWidth={2.4} />
              <span className="hidden sm:inline">Mes familles</span>
            </NavLink>
            {user.is_superadmin && (
              <NavLink to="/atelier" className={link} aria-label="Atelier du Grand Lutin">
                <Wrench className="size-4 sm:hidden" strokeWidth={2.4} />
                <span className="hidden sm:inline">Atelier</span>
              </NavLink>
            )}
            <NavLink
              to="/notifications"
              className={(s) => cn(link(s), 'relative')}
              aria-label={`Notifications${unread ? ` (${unread} non lues)` : ''}`}
            >
              <Bell className="size-[18px]" strokeWidth={2.4} />
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid min-w-5 animate-pop place-items-center rounded-full bg-christmas-red px-1 text-[11px] font-bold text-white tabular-nums shadow-[0_0_0_2px_var(--color-christmas-night)]">
                  {unread}
                </span>
              )}
            </NavLink>
            <button
              onClick={logout}
              className="rounded-none border border-transparent p-2 text-moon hover:border-christmas-gold hover:text-white"
              aria-label="Se déconnecter"
              title="Se déconnecter"
            >
              <LogOut className="size-[18px]" strokeWidth={2.4} />
            </button>
          </>
        ) : (
          <>
            <NavLink to="/connexion" className={link}>
              Connexion
            </NavLink>
            <Link
              to="/inscription"
              className="glow-red rounded-none px-2 py-2 font-mono text-xs font-bold whitespace-nowrap uppercase sm:px-4 sm:text-sm"
            >
              <span className="sm:hidden">S’inscrire</span>
              <span className="hidden sm:inline">Créer un compte</span>
            </Link>
          </>
        )}
      </nav>
      {showGift && <ChaseGift containerRef={headerRef} />}
    </header>
  )
}
