// Run with Node 22 or later. Add --run to create one billable sandbox.
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'

const baseUrl = 'https://sandbox.tangle.tools'
const lifetime = 300
const size = { cpuCores: 1, memoryMB: 2048, diskGB: 10 }
const target = process.argv.slice(2)
if (target.length && (target.length !== 1 || target[0] !== '--run')) {
  throw new Error('Usage: node first-command.mjs [--run]')
}

const response = await fetch(baseUrl + '/v1/pricing/sandboxes', { signal: AbortSignal.timeout(10000) })
if (!response.ok) throw new Error('Could not fetch the current compute price')
const { general: rate } = (await response.json()).pools
const hour = Math.max(rate.minChargeHourUsd, size.cpuCores * rate.cpuCoreHourUsd +
  size.memoryMB / 1024 * rate.memoryGBHourUsd + size.diskGB * rate.diskGBHourUsd)
if (!Number.isFinite(hour) || hour <= 0) throw new Error('Missing compute rate')
console.log(JSON.stringify({ size, lifetimeSeconds: lifetime, estimatedUsdForFiveMinutes: +(hour / 12).toFixed(6) }))
if (target.length) {
  const { TANGLE_API_KEY: key, TANGLE_API_KEY_FILE: file } = process.env
  if ((key !== undefined && file !== undefined) || (key === undefined && file === undefined)) {
    throw new Error('Set one approved Sandbox key. See https://tangle.tools/benchmarks/first-command.md')
  }
  const apiKey = file === undefined ? key.trim() : readFileSync(file, 'utf8').trim()
  if (!apiKey || (file && !/^sk-tan-\S+$/.test(apiKey))) throw new Error('Check the approved Sandbox key')
  const { Sandbox } = await import('@tangle-network/sandbox')
  const client = new Sandbox({ baseUrl, apiKey })
  const options = {
    name: 'first-command-' + randomUUID().slice(0, 8), runtime: 'firecracker',
    resources: size, funding: 'wallet', maxLifetimeSeconds: lifetime, idempotencyKey: randomUUID(),
  }
  const start = performance.now()
  const box = await client.createIsolated(options, { timeoutMs: 60000 })
  if (box.createReceipt()?.outcome !== 'created') {
    throw new Error('No new machine confirmed. Check ' + options.name + ' in https://sandbox.tangle.tools before retrying.')
  }
  const ready = performance.now()
  try {
    const result = await box.exec('true', { timeoutMs: 30000 })
    const end = performance.now()
    if (result.exitCode !== 0) throw new Error('First command failed with exit code ' + result.exitCode)
    console.log(JSON.stringify({
      id: box.id, runtime: box.runtime, createMs: Math.round(ready - start),
      execMs: Math.round(end - ready), firstCommandMs: Math.round(end - start),
    }))
  } finally {
    try {
      const result = await client.delete(box.id, { until: 'removed', signal: AbortSignal.timeout(90000) })
      if (result.removal !== 'complete' || !['destroyed', 'already_absent'].includes(result.outcome)) {
        throw new Error('Removal is still unconfirmed')
      }
      console.log(JSON.stringify({ id: box.id, deleted: true }))
    } catch (error) {
      console.error('Check cleanup for ' + box.id + ' in https://sandbox.tangle.tools')
      throw error
    }
  }
}
