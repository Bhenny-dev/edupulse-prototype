import { readFile, writeFile } from 'node:fs/promises'

export const walkthroughRoot = '../feature-documentation/system-walkthrough'

export type WalkthroughScene = {
  role: string
  folder: string
  file: string
  title: string
  route?: string
  ok: boolean
  error?: string
  taskCapture?: true
}

export type WalkthroughManifest = { capturedAt: string; problems: string[]; scenes: WalkthroughScene[] }

const path = `${walkthroughRoot}/capture-manifest.json`
const imageKey = ({ folder, file }: WalkthroughScene) => `${folder}/${file}`

export const readWalkthroughManifest = async (): Promise<WalkthroughManifest> => JSON.parse(await readFile(path, 'utf8'))
export const writeWalkthroughManifest = (manifest: WalkthroughManifest) => writeFile(path, JSON.stringify(manifest, null, 2) + '\n')

export async function registerTaskWalkthroughImages(aliases: string[], role: string, title: string, pageUrl: string) {
  if (!aliases.length) return
  const route = new URL(pageUrl).hash.slice(1).split('?')[0] || '/'
  const entries: WalkthroughScene[] = aliases.map(alias => {
    const separator = alias.lastIndexOf('/')
    return { role, folder: alias.slice(0, separator), file: alias.slice(separator + 1) + '.png', title, route, ok: true, taskCapture: true }
  })
  const replaced = new Set(entries.map(imageKey))
  const manifest = await readWalkthroughManifest()
  manifest.scenes = [...manifest.scenes.filter(scene => !replaced.has(imageKey(scene))), ...entries]
  await writeWalkthroughManifest(manifest)
}
