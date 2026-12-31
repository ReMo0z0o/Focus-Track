/** Up to this size, in CSS pixels, the small picture is sharp enough on every screen. */
const SMALL_UP_TO_PX = 40

/** The grade's pendant, from raw iron to platinum. A still picture: it costs the computer nothing. */
export function GradeEmblem({ level, width = 132 }: { level: number; width?: number }) {
  return (
    <span className="embleme" style={{ width, height: width }} aria-hidden="true">
      <img src={`/fg/pendant/${level}-${width <= SMALL_UP_TO_PX ? 's' : 'm'}.webp`} alt="" width={width} height={width} draggable={false} />
    </span>
  )
}
