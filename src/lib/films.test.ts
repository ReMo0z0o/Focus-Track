import { describe, expect, it } from 'vitest'
import { FILMS, visitsDue } from '@/lib/films'

const at = (minutes: number) => visitsDue(FILMS.street!, minutes * 60_000)

describe('Street Art follows the focus clock', () => {
  it('leaves the wall bare for five minutes of focus', () => {
    expect([0, 2, 4.99].map(at)).toEqual([0, 0, 0])
  })
  it('tags at 5 minutes, then every 15', () => {
    expect([5, 19.99, 20, 34.99, 35, 50].map(at)).toEqual([1, 1, 2, 2, 3, 4])
  })
})
