// The owner's pause of guides and pictures: "paused" in feature-documentation/doc-map.json.
import { existsSync, readFileSync } from 'node:fs'

/** @typedef {{since: string, reason: string}} Pause */
const MAP = new URL('../../../feature-documentation/doc-map.json', import.meta.url)
export const GUIDE_FOLDERS = ['system-manual', 'system-walkthrough', 'capture-runs'].map(name => `feature-documentation/${name}`)

/** @returns {Pause | null} */
export const guidePause = () => (existsSync(MAP) && JSON.parse(readFileSync(MAP, 'utf8')).paused) || null

/** @param {Pause} pause */
export const pauseNotice = pause => `Guides and pictures are paused by the owner since ${pause.since}. ${pause.reason}`

/** @param {Pause} pause @param {string[]} files files of the repository */
export const pauseProblems = (pause, files) => GUIDE_FOLDERS.filter(folder => files.some(file => file.startsWith(`${folder}/`))).map(folder => `${folder} must not come back yet. ${pauseNotice(pause)}`)
