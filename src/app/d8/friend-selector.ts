import { comparisonVersion, isSharedPositions, type SharedPositions } from './genome-model'

type Friend = { id: string; label: string; snapshot: SharedPositions }

export function friendChoices(friends: Friend[], edition?: string) {
  const version = comparisonVersion(edition)
  const available: Friend[] = []
  const unavailable: string[] = []
  const values = new Map<string, string>()
  for (const friend of friends) {
    if (!isSharedPositions(friend.snapshot) || friend.snapshot.version !== version) {
      unavailable.push(friend.label)
      continue
    }
    // The renderer reserves person 0 for the viewer. Never use the unfiltered list index.
    values.set(friend.id, 'p:' + available.push(friend))
  }
  return { available, unavailable, values }
}

// Keep the generated renderer independent of invite IDs, codes and incompatible snapshots.
export function connectFriendSelector(host: HTMLElement, choices: ReturnType<typeof friendChoices>) {
  const select = host.querySelector<HTMLSelectElement>('#cmp')!
  const search = host.querySelector<HTMLInputElement>('#find')!
  const group = select.querySelector('option[value="p:1"]')?.closest('optgroup')
  if (group) group.label = 'Saved friends'
  select.options[0].text = 'No comparison'
  select.setAttribute('aria-label', 'Compare with a friend or profile')
  search.placeholder = choices.available.length ? 'Find friend or profile' : 'Search profiles'
  search.setAttribute('aria-label', search.placeholder)
  if (choices.unavailable.length) {
    const blocked = document.createElement('optgroup')
    blocked.label = 'Saved friends · different or unknown edition'
    blocked.disabled = true
    for (const name of choices.unavailable) {
      const option = new Option(name + ' · edition mismatch', '')
      option.disabled = true
      blocked.append(option)
    }
    const previous = group ?? select.options[0]
    previous.after(blocked)
  }
  const showGenome = () => {
    if (select.value.startsWith('p:')) {
      host.querySelector<HTMLButtonElement>('#seg [data-v="bands"][aria-pressed="false"]')?.click()
    }
  }
  select.addEventListener('change', showGenome)
  return {
    compare(id: string) {
      const value = choices.values.get(id)
      if (!value) return
      select.value = value
      select.dispatchEvent(new Event('change', { bubbles: true }))
      select.focus({ preventScroll: true })
      select.scrollIntoView({ block: 'center' })
    },
    disconnect() { select.removeEventListener('change', showGenome) },
  }
}
