import { mount, type MountOptions } from 'orca/testing'
import type * as panel from './panel'

export async function mountFull(target: typeof panel, options: MountOptions) {
  const view = await mount(target, options)
  const full = { text: 'Show full Guide' }
  if (view.find(full)) {
    await view.press(full)
  }
  return view
}
