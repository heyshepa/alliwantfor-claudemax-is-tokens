import { api } from '@/lib/api'

export type StatEvent =
  | 'page_view'
  | 'button_click'
  | 'link_click'
  | 'form_submit'
  | 'field_change'
  | 'choice_change'
  | 'time_home'
  | 'time_account'
  | 'time_families'
  | 'time_games'
  | 'time_extras'
  | 'egg_found'
  | 'gift_click'
  | 'gift_open'
  | 'envelope_open'
  | 'slot_spin'
  | 'hell_toggle'
  | 'star_click'
  | 'armory_open'
  | 'weapon_pick'
  | 'trinket_catch'
  | 'sleigh_summon'
  | 'advent_opened'
  | 'bunny_summon'
  | 'bunny_fire'
  | 'credits_music'
  | 'credits_sound'
  | 'credits_pause'
  | 'credits_fullscreen'
  | 'santa_shot'
  | 'santa_hit'
  | 'fouettard_shot'
  | 'fouettard_hit'
  | 'pole_game'
  | 'pole_gift'
  | 'casino_hand'
  | 'casino_chip'
  | 'casino_hit'
  | 'casino_stand'
  | 'casino_double'
  | 'casino_win'
  | 'casino_push'
  | 'casino_loss'
  | 'bunny_kill'
  | 'advent_open'

export type SiteStats = {
  community: {
    users: number
    families: number
    members: number
    riddles: number
    draws: number
    attempts: number
    solved: number
    gifts_ready: number
    notifications: number
    archives: number
  }
  activity: Record<string, number>
  mine: null | {
    activity: Record<string, number>
    families: number
    organized: number
    riddles: number
    attempts: number
    solved: number
    gifts_ready: number
    notifications: number
  }
}

// Les compteurs sont facultatifs : un souci réseau ne gêne jamais le site.
export function trackStat(key: StatEvent, amount = 1, beacon = false) {
  if (beacon && navigator.sendBeacon) {
    navigator.sendBeacon(
      '/api/stats/event',
      new Blob([JSON.stringify({ key, amount })], { type: 'application/json' }),
    )
    return
  }
  void api('POST', '/api/stats/event', { key, amount }).catch(() => {})
}

export function timeCategory(pathname: string): StatEvent {
  if (pathname === '/') return 'time_home'
  if (pathname === '/connexion' || pathname === '/inscription') return 'time_account'
  if (
    pathname.startsWith('/familles') ||
    pathname.startsWith('/rejoindre') ||
    pathname === '/notifications' ||
    pathname === '/atelier'
  )
    return 'time_families'
  if (pathname === '/pole-nord' || pathname === '/casino') return 'time_games'
  return 'time_extras'
}
