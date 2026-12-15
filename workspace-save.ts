import { atom, read, set, type Atom } from 'orca'

export const temporary = atom(false)
export const available = atom(false)
export const failed = atom(false)
export function saving() {
  return read(available) && !read(temporary)
}
export function keep<T>(target: Atom<T>, value: T) {
  if (!saving()) {
    return
  }
  try {
    set(target, value)
  } catch {
    set(failed, true)
  }
}
