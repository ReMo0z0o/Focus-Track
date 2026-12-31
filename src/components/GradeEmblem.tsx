/** Up to this size, in CSS pixels, the small picture is sharp enough on every screen. */
const SMALL_UP_TO_PX = 40
/** From this size on, the light of the fire is worth seeing move. */
const LIVE_FROM_PX = 100

/** The grade's pendant, from raw iron to platinum. A still picture: it costs the computer nothing. */
export function GradeEmblem({ level, width = 132 }: { level: number; width?: number }) {
  return (
    <span className="embleme" style={{ width, height: width }} aria-hidden="true">
      <img src={`/fg/pendant/${level}-${width <= SMALL_UP_TO_PX ? 's' : 'm'}.webp`} alt="" width={width} height={width} draggable={false} />
      {level > 0 && width >= LIVE_FROM_PX && (
        <span className={`fire-light fire-${level}`} style={{ maskImage: `url(/fg/pendant/${level}-m.webp)` }} />
      )}
    </span>
  )
}
