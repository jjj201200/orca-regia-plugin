// Local trial only. First activation consumes an operator-prepared, private
// snapshot. Never discover another plugin's data, infer a roster or send rules.
import type { OrcaWorkerApi } from 'orca/worker'
import { lstat, open } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { isDeepStrictEqual as same } from 'node:util'
import { gerarchiaDa, legamiDa, linguaSceltaDa, serverSceltoDa, teamDa } from './norma'

const READY = 'trial.imported.v1'
const KEYS = ['avvisate', 'gerarchia', 'gerarchia.avvisate', 'team.manuali', 'team.legami', 'lingua', 'server.scelto', 'modelli.preferenze', 'colori']
const stop = (): never => { throw new Error('Regia local trial paused. Verify the private migration snapshot before restarting.') }

async function snapshot(): Promise<unknown> {
  const dir = join(homedir(), '.regia-local-trial')
  const path = join(dir, 'approved.json')
  if (process.platform !== 'win32' || !(await lstat(dir)).isDirectory() || !(await lstat(path)).isFile()) stop()
  const f = await open(path, 'r')
  try {
    const st = await f.stat()
    if (!st.isFile() || st.nlink !== 1 || st.size < 2 || st.size > 128 * 1024) stop()
    return JSON.parse(await f.readFile('utf8'))
  } finally {
    await f.close()
  }
}

// Reject drift, including unknown keys and values the normal loaders would
// silently discard. Reusing the hierarchy save action would reset its clock.
function checked(input: any) {
  if (!input || input.format !== 'Regia local trial 1' || !input.data) stop()
  const d = input.data
  if (!same(Object.keys(d).sort(), [...KEYS].sort())) stop()
  if (!d.gerarchia?.salvata || !same(gerarchiaDa(d.gerarchia), d.gerarchia) ||
      !Array.isArray(d['team.manuali']) || !same(teamDa(d['team.manuali']), d['team.manuali']) ||
      !same(legamiDa(d['team.legami']), d['team.legami']) ||
      !d.lingua || !same(linguaSceltaDa(d.lingua), d.lingua) ||
      !d['server.scelto'] || !same(serverSceltoDa(d['server.scelto']), d['server.scelto'])) stop()
  for (const k of ['avvisate', 'gerarchia.avvisate']) {
    if (!Array.isArray(d[k]) || !d[k].every((x: unknown) => typeof x === 'string')) stop()
  }
  const p = d['modelli.preferenze']
  if (!p || !same(Object.keys(p).sort(), ['lunga', 'vedi']) || typeof p.vedi !== 'boolean' ||
      typeof p.lunga !== 'boolean' || !['classic', 'orca', 'terminal', 'contrast'].includes(d.colori)) stop()
  return d
}

export async function prepareTrial(orca: OrcaWorkerApi, read = snapshot): Promise<void> {
  const store = orca.storage
  try {
    if (await store.get(READY) === true) return
    if ((await store.keys()).length) stop()
    const d = checked(await read())
    // This migration covers an installation with no settings overrides.
    const defaults = { queueBot: '', titleFormat: true, laneOrder: '', animations: 'system',
      notifications: true, refreshSeconds: 20, expectedBots: '', stateFile: '', orcaCli: '' }
    for (const [k, v] of Object.entries(defaults)) if (await orca.settings.get(k) !== v) stop()
    for (const k of KEYS) await store.set(k, d[k])
    if (!same((await store.keys()).sort(), [...KEYS].sort())) stop()
    for (const k of KEYS) if (!same(await store.get(k), d[k])) stop()
    await store.set(READY, true)
    if (await store.get(READY) !== true) stop()
  } catch {
    stop()
  }
}
