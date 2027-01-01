// Some profiles fit most people whatever their politics. Their grades stay as they are. When this is on, the results page
// shows them in a group of their own, outside the matches and not counted among them. The owner decides when to turn it on.
export const GROUP_WIDELY_HELD = false

type Profiles = Record<string, { widely_held?: boolean }>
export const widelyHeld = (catalog: object, on: boolean = GROUP_WIDELY_HELD): string[] =>
  on ? Object.entries((catalog as { profiles?: Profiles }).profiles ?? {}).filter(([, p]) => p.widely_held).map(([id]) => id) : []
