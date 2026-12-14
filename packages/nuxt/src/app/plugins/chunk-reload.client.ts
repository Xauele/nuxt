import { joinURL } from 'ufo'
import type { RouteLocationNormalized } from 'vue-router'
import { defineNuxtPlugin } from '../nuxt'
import type { ObjectPlugin, Plugin } from '../nuxt'
import { useRouter } from '../composables/router'
import { reloadNuxtApp } from '../composables/chunk'
import { trackPageLeave } from '../internal/page-leave'
import { baseURL } from '#internal/nuxt/paths'

const plugin: Plugin & ObjectPlugin = defineNuxtPlugin({
  name: 'nuxt:chunk-reload',
  setup (nuxtApp) {
    const router = useRouter()

    const chunkErrors = new Set<Error>()
    const isLeavingPage = trackPageLeave()

    router.beforeEach(() => { chunkErrors.clear() })

    nuxtApp.hook('app:chunkError', ({ error }) => { chunkErrors.add(error) })

    function reloadAppAtPath (to: RouteLocationNormalized) {
      const path = joinURL(baseURL(), to.fullPath)

      reloadNuxtApp({ path, persistState: true })
    }

    nuxtApp.hook('app:manifest:update', () => {
      router.beforeResolve(reloadAppAtPath)
    })

    router.onError((error, to) => {
      // a chunk aborted because the page is being left is not missing, and reloading
      // would replace the navigation that is leaving it
      if (chunkErrors.has(error) && !isLeavingPage()) {
        reloadAppAtPath(to)
      }
    })
  },
})

export default plugin
