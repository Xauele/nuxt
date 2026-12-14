// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHooks } from 'hookable'
import type { NuxtApp } from '../src/app/nuxt'

import chunkReloadPlugin from '#app/plugins/chunk-reload.client'
import chunkReloadImmediatePlugin from '#app/plugins/chunk-reload-immediate.client'

const reloadNuxtApp = vi.hoisted(() => vi.fn())
vi.mock('#app/composables/chunk', () => ({ reloadNuxtApp }))

const router = vi.hoisted(() => ({
  onError: undefined as undefined | ((error: Error, to: { fullPath: string }) => void),
}))
vi.mock('#app/composables/router', () => ({
  useRouter: () => ({
    beforeEach: () => {},
    beforeResolve: () => {},
    onError: (handler: typeof router.onError) => { router.onError = handler },
  }),
  addRouteMiddleware: () => {},
}))

function createNuxtApp () {
  const hooks = createHooks()
  return { hooks, hook: hooks.hook, callHook: hooks.callHook, _route: { fullPath: '/current' } } as unknown as NuxtApp
}

const leavePage = () => window.dispatchEvent(new Event('beforeunload'))

describe('chunk-reload plugin', () => {
  function failNavigation () {
    const nuxtApp = createNuxtApp()
    chunkReloadPlugin.setup!(nuxtApp)
    return async () => {
      const error = new Error('error loading dynamically imported module')
      await nuxtApp.callHook('app:chunkError', { error })
      router.onError!(error, { fullPath: '/target' })
    }
  }

  afterEach(() => {
    reloadNuxtApp.mockReset()
  })

  it('reloads at the target route when its chunk fails to load', async () => {
    const fail = failNavigation()
    await fail()
    expect(reloadNuxtApp).toHaveBeenCalledWith({ path: '/target', persistState: true })
  })

  // https://github.com/nuxt/nuxt/issues/37510
  it('does not reload when the chunk fails because the page is being left', async () => {
    const fail = failNavigation()
    leavePage()
    await fail()
    expect(reloadNuxtApp).not.toHaveBeenCalled()
  })

  it('reloads again once leaving the page was cancelled', async () => {
    const fail = failNavigation()
    leavePage()
    window.dispatchEvent(new Event('pointerdown'))
    await fail()
    expect(reloadNuxtApp).toHaveBeenCalledTimes(1)
  })

  it('reloads again when the page is restored from the bfcache', async () => {
    const fail = failNavigation()
    leavePage()
    window.dispatchEvent(new Event('pageshow'))
    await fail()
    expect(reloadNuxtApp).toHaveBeenCalledTimes(1)
  })
})

describe('chunk-reload-immediate plugin', () => {
  function failChunk () {
    const nuxtApp = createNuxtApp()
    chunkReloadImmediatePlugin.setup!(nuxtApp)
    return () => nuxtApp.callHook('app:chunkError', { error: new Error('error loading dynamically imported module') })
  }

  afterEach(() => {
    reloadNuxtApp.mockReset()
  })

  it('reloads when a chunk fails to load', async () => {
    const fail = failChunk()
    await fail()
    expect(reloadNuxtApp).toHaveBeenCalledWith({ path: '/current', persistState: true })
  })

  it('does not reload when the chunk fails because the page is being left', async () => {
    const fail = failChunk()
    leavePage()
    await fail()
    expect(reloadNuxtApp).not.toHaveBeenCalled()
  })
})
