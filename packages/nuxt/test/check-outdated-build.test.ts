import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createHooks } from 'hookable'
import type { NuxtApp } from '../src/app/nuxt'

const INTERVAL = 1000

const getAppManifest = vi.hoisted(() => vi.fn())

vi.mock('../src/app/nuxt', () => ({
  defineNuxtPlugin: (plugin: unknown) => plugin,
}))

vi.mock('../src/app/composables/manifest', () => ({ getAppManifest }))

vi.mock('../src/app/composables/ready', () => ({
  onNuxtReady: (callback: () => void) => callback(),
}))

vi.mock('#build/nuxt.config.mjs', async importOriginal => ({
  ...await importOriginal<Record<string, unknown>>(),
  outdatedBuildInterval: INTERVAL,
}))

function latestBuild (id: string) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(() => Promise.resolve(new Response(JSON.stringify({ id, timestamp: 1 }))))
}

async function setup () {
  const { default: plugin } = await import('../src/app/plugins/check-outdated-build.client')
  const nuxtApp = { hooks: createHooks() }
  const onUpdate = vi.fn()
  nuxtApp.hooks.hook('app:manifest:update', onUpdate)
  plugin.setup!(nuxtApp as unknown as NuxtApp)
  return { onUpdate }
}

describe('check-outdated-build plugin', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    getAppManifest.mockReset()
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('reports a newer build', async () => {
    getAppManifest.mockResolvedValue({ id: 'current', timestamp: 0, prerendered: [] })
    latestBuild('newer')
    const { onUpdate } = await setup()

    await vi.advanceTimersByTimeAsync(INTERVAL)

    expect(onUpdate).toHaveBeenCalledWith({ id: 'newer', timestamp: 1 })
  })

  it('reports a newer build when the current manifest is gone', async () => {
    getAppManifest.mockRejectedValue(Object.assign(new Error('Not Found'), { status: 404 }))
    latestBuild('newer')
    const { onUpdate } = await setup()

    await vi.advanceTimersByTimeAsync(INTERVAL)

    expect(onUpdate).toHaveBeenCalledWith({ id: 'newer', timestamp: 1 })
  })

  // https://github.com/nuxt/nuxt/issues/37509
  it('keeps checking after the current manifest fails to load', async () => {
    getAppManifest
      .mockRejectedValueOnce(new DOMException('The string did not match the expected pattern.', 'SyntaxError'))
      .mockResolvedValue({ id: 'current', timestamp: 0, prerendered: [] })
    const fetchSpy = latestBuild('newer')
    const { onUpdate } = await setup()

    await vi.advanceTimersByTimeAsync(INTERVAL)

    expect(getAppManifest).toHaveBeenCalledTimes(1)
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(onUpdate).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(INTERVAL)

    expect(getAppManifest).toHaveBeenCalledTimes(2)
    expect(onUpdate).toHaveBeenCalledWith({ id: 'newer', timestamp: 1 })
  })
})
