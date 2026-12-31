import { useCallback, useEffect, useRef, useState } from 'react'
import { THEMES, isUnlocked } from '@/lib/rewards'
import type { Milestones } from '@/lib/rewards'

const Arrow = ({ d }: { d: string }) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
)

/**
 * The row of worlds. With a mouse: the wheel, the two arrows or the keyboard
 * move it. It stays open while trying several, and closes with a click outside.
 */
export function Worlds({ theme, milestones, onChoose, onClose }: { theme: string; milestones: Milestones; onChoose: (id: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null)
  const row = useRef<HTMLDivElement>(null)
  const [ends, setEnds] = useState({ left: true, right: false })

  const look = useCallback(() => {
    const r = row.current
    if (r) setEnds({ left: r.scrollLeft < 4, right: r.scrollLeft > r.scrollWidth - r.clientWidth - 4 })
  }, [])

  useEffect(() => {
    const r = row.current!
    // Open on the world in use
    const now = r.querySelector<HTMLElement>('[aria-pressed=true]')
    if (now) r.scrollLeft = now.offsetLeft - (r.clientWidth - now.offsetWidth) / 2
    look()
    // React listens to the wheel passively: the page would scroll too
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) || r.scrollWidth <= r.clientWidth) return
      e.preventDefault()
      r.scrollLeft += e.deltaMode === 1 ? e.deltaY * 40 : e.deltaY
    }
    r.addEventListener('wheel', wheel, { passive: false })
    addEventListener('resize', look)
    return () => {
      r.removeEventListener('wheel', wheel)
      removeEventListener('resize', look)
    }
  }, [look])

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const on = e.target as Element
      // The World button closes by itself: do not close here and open again there
      if (box.current?.contains(on) || on.closest('[data-ouvre=mondes]')) return
      onClose()
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [onClose])

  const move = (side: 1 | -1) => row.current?.scrollBy({ left: side * row.current.clientWidth * 0.75, behavior: 'smooth' })

  return (
    <div className="plateau verre" data-verre="54" role="group" aria-label="Choose a world" ref={box}>
      <div className={`defile${ends.left ? '' : ' avant-lui'}${ends.right ? '' : ' apres-lui'}`} ref={row} onScroll={look}>
        {THEMES.map((t) => {
          const open = isUnlocked(t.condition, milestones)
          return (
            <button key={t.id} type="button" disabled={!open} aria-pressed={theme === t.id} title={open ? t.tagline : 'Locked, see Rewards'} onClick={() => onChoose(t.id)}>
              <img src={`/fg/mini/${t.id}.webp`} alt="" />{t.name}
            </button>
          )
        })}
      </div>
      {!ends.left && <button type="button" className="fleche gauche" aria-label="Previous worlds" onClick={() => move(-1)}><Arrow d="m14.500 5.500-6.500 6.500 6.500 6.500" /></button>}
      {!ends.right && <button type="button" className="fleche droite" aria-label="More worlds" onClick={() => move(1)}><Arrow d="m9.500 5.500 6.500 6.500-6.500 6.500" /></button>}
    </div>
  )
}
