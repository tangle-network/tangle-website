// Run with Node 22 or later. Add --run to create one billable sandbox.
import { randomUUID } from 'node:crypto'
import { performance } from 'node:perf_hooks'

const baseUrl = 'https://sandbox.tangle.tools'
const lifetime = 300
const size = { cpuCores: 1, memoryMB: 2048, diskGB: 10 }
const apiKey = process.env.TANGLE_API_KEY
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
  if (!apiKey) throw new Error('Set TANGLE_API_KEY in this shell. See https://tangle.tools/benchmarks/first-command.md')
  const { Sandbox } = await import('@tangle-network/sandbox')
  const client = new Sandbox({ baseUrl, apiKey })
  const options = {
    name: 'first-command-' + randomUUID().slice(0, 8), runtime: 'firecracker',
    resources: size, maxLifetimeSeconds: lifetime, idempotencyKey: randomUUID(),
  }
  const start = performance.now()
  const box = await client.create(options, { timeoutMs: 60000 })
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
      await box.delete()
      console.log(JSON.stringify({ id: box.id, deleted: true }))
    } catch (error) {
      console.error('Check cleanup for ' + box.id + ' in https://sandbox.tangle.tools')
      throw error
    }
  }
}
