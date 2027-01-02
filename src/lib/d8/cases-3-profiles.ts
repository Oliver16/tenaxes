// The approved name, description and "matches when" line of each cases-3 profile. The sources behind them are in
// cases-3-profile-sources.json, which no page shows yet. Do not reword either file: cases-3-profiles.test.mjs holds both
// to what the owner approved.
import json from './cases-3-profile-texts.json'

/** `finding` is said on the card when the profile shows as a narrow finding. */
export type ProfileText = { name: string; description: string; matches_when: string; finding?: string }
export const texts: Record<string, ProfileText> = json
export const names: Record<string, string> = Object.fromEntries(Object.entries(texts).map(([id, t]) => [id, t.name]))
