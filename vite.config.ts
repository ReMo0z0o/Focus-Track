import { defineConfig } from 'vite'
import tsConfigPaths from 'vite-tsconfig-paths'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import { nitro } from 'nitro/vite'
import viteReact from '@vitejs/plugin-react'

declare const process: { env: Record<string, string | undefined> }
/** Tells a tab left open that a newer version is online. */
const BUILD = process.env.VERCEL_GIT_COMMIT_SHA ?? 'local'

export default defineConfig(({ command }) => ({
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [
    tsConfigPaths({ projects: ['./tsconfig.json'] }),
    // tanstackStart must come before viteReact.
    // nitro emits the host-specific server output: it auto-detects Vercel
    // (.vercel/output) in Vercel's CI, and falls back to a Node server
    // (.output/server/index.mjs) elsewhere. Build-only: its dev worker
    // 500s on server-function calls with this TanStack Start version.
    tanstackStart(),
    ...(command === 'build' ? [nitro()] : []),
    viteReact(),
  ],
}))
