/**
 * Worlds shown as film: a still picture, sometimes a quiet loop over it, and a
 * visitor who comes by now and then. Every clip starts and ends on its still,
 * so it can appear and leave without a cut. Files live in /public/fg.
 */
export interface FilmScene {
  /** Picture that stays once the visitor has gone. */
  still: string
  /** Picture before the visitor comes, when the visit changes the place. */
  before?: string
  /** Quiet movement between two visits. */
  loop?: string
  visit?: string
}

export interface FilmWorld {
  scenes: FilmScene[]
  /** From one visit to the next. Several scenes take turns, and need `firstFocusMs`. */
  everyMs: number
  /**
   * When set, visits follow the focus clock of the running session instead of the
   * time the page has been open: the first at this point, the next ones every `everyMs`.
   * Pauses do not count, and each session starts again from the empty place.
   */
  firstFocusMs?: number
}

const MINUTE = 60_000

export const FILMS: Record<string, FilmWorld> = {
  street: {
    firstFocusMs: 5 * MINUTE,
    everyMs: 15 * MINUTE,
    scenes: [
      { still: 'street', before: 'street-bare', visit: 'street-visit' },
      { still: 'street-2', before: 'street-2-bare', visit: 'street-2-visit' },
    ],
  },
  jungle: { everyMs: 5 * MINUTE, scenes: [{ still: 'jungle', loop: 'jungle-loop', visit: 'jungle-visit' }] },
  sakura: { everyMs: Infinity, scenes: [{ still: 'sakura', loop: 'sakura-loop' }] },
  space: { everyMs: 2 * MINUTE, scenes: [{ still: 'space', loop: 'space-loop', visit: 'space-visit' }] },
  fire: { everyMs: Infinity, scenes: [{ still: 'fire', loop: 'fire-loop' }] },
  polar: { everyMs: MINUTE, scenes: [{ still: 'polar', loop: 'polar-loop', visit: 'polar-visit' }] },
  future: { everyMs: 30 * MINUTE, scenes: [{ still: 'future', loop: 'future-loop', visit: 'future-visit' }] },
  abyss: { everyMs: 30 * MINUTE, scenes: [{ still: 'abyss', loop: 'abyss-loop', visit: 'abyss-visit' }] },
  dragon: { everyMs: 10 * MINUTE, scenes: [{ still: 'dragon', loop: 'dragon-loop', visit: 'dragon-visit' }] },
}

/** The first visit comes soon after opening, so the world introduces itself. */
export const FIRST_VISIT_MS = 6_000
/** Street Art: how long the dark takes to fall before the next wall, then to lift. */
export const DUSK_MS = 20_000
export const DAWN_MS = 4_000

/** How many visits a session has earned after this much focus. */
export const visitsDue = ({ firstFocusMs = 0, everyMs }: FilmWorld, focusMs: number) =>
  focusMs < firstFocusMs ? 0 : 1 + Math.floor((focusMs - firstFocusMs) / everyMs)

export const picture = (name: string) => `/fg/${name}.webp`
