import type { ChecklistEntry } from './briefing'
import { noteLimit, type TaskReminder } from './task-notes'

export function validDays(days: { day: string; done: string[]; open: number; blocked: number }[]) {
  return Array.isArray(days)
    ? days
        .filter(
          (d) =>
            d &&
            typeof d.day === 'string' &&
            /^\d{4}-\d{2}-\d{2}$/.test(d.day) &&
            Array.isArray(d.done) &&
            d.done.length <= 10 &&
            d.done.every((v: unknown) => typeof v === 'string' && v.length <= 60) &&
            Number.isInteger(d.open) &&
            Number.isInteger(d.blocked)
        )
        .slice(0, 7)
    : []
}

export type SavedTask = ChecklistEntry & TaskReminder
export const stages = [
  { value: 'idea', label: 'Ideas' },
  { value: 'next', label: 'To build' },
  { value: 'active', label: 'Building' },
  { value: 'stuck', label: 'Needs a decision' },
  { value: 'review', label: 'Ready to test' },
  { value: 'done', label: 'Verified' }
]
export function snapshot(tasks: readonly SavedTask[]): SavedTask[] {
  return tasks.map(
    ({ title, stage, verifiedDay, decision, nextCheck, featureId, requires, section, live }) => ({
      title,
      stage,
      featureId,
      ...(requires ? { requires } : {}),
      ...(section?.trim() ? { section } : {}),
      ...(live && stage === 'done' ? { live: true } : {}),
      ...(stage === 'done' && verifiedDay ? { verifiedDay } : {}),
      ...(decision?.trim() ? { decision } : {}),
      ...(nextCheck?.trim() ? { nextCheck } : {})
    })
  )
}

function validId(id: unknown) {
  return (
    id === undefined || (Number.isSafeInteger(id) && Number(id) > 0 && Number(id) < 1_000_000_000)
  )
}
export function validList(value: unknown): value is SavedTask[] {
  return (
    Array.isArray(value) &&
    value.length <= 10 &&
    new Set(value.map((t) => t?.featureId).filter(Boolean)).size ===
      value.filter((t) => t?.featureId).length &&
    value.every(
      (t) =>
        t &&
        typeof t.title === 'string' &&
        t.title.trim() &&
        t.title.length <= 60 &&
        validId(t.featureId) &&
        validId(t.requires) &&
        (t.live === undefined || (t.live === true && t.stage === 'done')) &&
        (t.section === undefined || (typeof t.section === 'string' && t.section.length <= 32)) &&
        [t.decision, t.nextCheck].every(
          (v) => v === undefined || (typeof v === 'string' && v.length <= noteLimit)
        ) &&
        (t.verifiedDay === undefined ||
          (typeof t.verifiedDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.verifiedDay))) &&
        stages.some((s) => s.value === t.stage)
    )
  )
}
