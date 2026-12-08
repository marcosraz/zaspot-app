/**
 * Hand-over of a roaming site from the map to the eRoaming screen.
 *
 * The map can ask "which charge point?" itself only for as many as a native
 * dialog has buttons for (Android: three in total, "Cancel" included). For a
 * bigger site its "Charge" button opens the eRoaming screen, whose start sheet
 * offers any number — and passes the site along here, so that sheet opens for
 * the site the user tapped instead of leaving them to find it in the list.
 *
 * A module variable is enough: the hand-over is taken by the screen that opens
 * next and is meant for that one navigation only. Should that screen never
 * open, the hand-over lapses, so it cannot surface on a later, unrelated visit.
 */
import type { EmpStation } from './v2Features';

const VALID_FOR_MS = 10_000;

let handedOver: { site: EmpStation; at: number } | null = null;

export function handOverEmpSite(site: EmpStation): void {
  handedOver = { site, at: Date.now() };
}

/** The site the map has just handed over, if any. Taking it clears it. */
export function takeHandedOverEmpSite(): EmpStation | null {
  const current = handedOver;
  handedOver = null;
  if (!current) return null;
  const age = Date.now() - current.at;
  return age >= 0 && age <= VALID_FOR_MS ? current.site : null;
}
