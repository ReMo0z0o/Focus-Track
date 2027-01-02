import { FILMS } from '@/lib/films'
import { DEFAULT_THEME, THEME_IDS } from '@/lib/rewards'

const STORAGE_KEY = 'focusguard.theme'

/**
 * Apply a color theme by stamping `data-theme` on <html> and remembering it
 * in localStorage so the next page load paints correctly before the profile
 * arrives (see the inline boot script in __root.tsx). Filmed worlds also get
 * `data-film`, which dresses the interface in materials (matieres.css).
 */
export function applyTheme(themeId: string): void {
  if (typeof document === 'undefined') return
  const id = THEME_IDS.includes(themeId) ? themeId : DEFAULT_THEME
  if (id === DEFAULT_THEME) {
    delete document.documentElement.dataset.theme
  } else {
    document.documentElement.dataset.theme = id
  }
  document.documentElement.toggleAttribute('data-film', id in FILMS)
  try {
    localStorage.setItem(STORAGE_KEY, id)
  } catch {
    // best effort
  }
}

/**
 * Inline <script> body that restores the saved theme before first paint.
 * Kept dependency-free and tiny; mirrored by applyTheme above.
 */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)}),d=document.documentElement;if(t&&t!=='${DEFAULT_THEME}')d.dataset.theme=t;if(${JSON.stringify(
  Object.keys(FILMS),
)}.includes(t))d.dataset.film=''}catch(e){}`
