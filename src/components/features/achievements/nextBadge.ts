import type {BadgeStatus} from '../../../domain/achievements';

/** 아직 못 딴 배지 중 가장 가까운 것. 다 땄으면 null */
export const nextBadge = (badges: BadgeStatus[]): BadgeStatus | null =>
  badges
    .filter(b => !b.earned)
    .sort((a, b) => b.progress - a.progress || a.badge.target - b.badge.target)[0] ?? null;
