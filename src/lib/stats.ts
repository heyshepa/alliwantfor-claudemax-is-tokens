import { api } from '@/lib/api'

export type StatEvent =
  | 'page_view'
  | 'egg_found'
  | 'gift_click'
  | 'gift_open'
  | 'santa_shot'
  | 'santa_hit'
  | 'fouettard_shot'
  | 'fouettard_hit'
  | 'pole_game'
  | 'pole_gift'
  | 'casino_hand'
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
  activity: Record<StatEvent, number>
  mine: null | {
    families: number
    organized: number
    riddles: number
    attempts: number
    solved: number
    gifts_ready: number
    notifications: number
  }
}

// Les compteurs ludiques sont facultatifs : un souci réseau ne gêne jamais le jeu.
export function trackStat(key: StatEvent) {
  void api('POST', '/api/stats/event', { key }).catch(() => {})
}
