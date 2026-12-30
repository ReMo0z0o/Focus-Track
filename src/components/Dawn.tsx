import type { CSSProperties } from 'react'

/**
 * A sun climbing over a real sea, made of still pictures and gradients so it is
 * sharp everywhere, with or without a graphics card. Its height is the CSS
 * variable `--n`, from 0 (under the horizon) to 1. Styles live in aube.css.
 */
export function Dawn({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return (
    <div className={`aube ${className}`} style={style} aria-hidden="true">
      <div className="aube-ciel">
        <div className="aube-lueur" />
        <div className="aube-monte">
          <div className="aube-halo" />
          <div className="aube-soleil" />
        </div>
        <div className="aube-brume" />
      </div>
      <div className="aube-mer">
        <div className="aube-teinte" />
        <i className="aube-reflet un" />
        <i className="aube-reflet deux" />
      </div>
      <div className="aube-ligne" />
      <div className="aube-grain" />
    </div>
  )
}
