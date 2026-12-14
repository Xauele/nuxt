/**
 * Returns a function that tells whether the document is being left, i.e. a full-page
 * navigation or reload has started (typed URL, F5, `location.href = ...`).
 *
 * Firefox rejects the pending dynamic imports of a page that is being left, which looks
 * like a missing chunk. Reloading the app at that point would replace the navigation the
 * user asked for, see https://github.com/nuxt/nuxt/issues/37510.
 *
 * `beforeunload` also fires when leaving is then cancelled (a "Leave page?" prompt), so
 * the next user input in the page, or a page restored from the bfcache, resets the flag.
 * @internal
 */
export function trackPageLeave (): () => boolean {
  let leaving = false
  const reset = () => { leaving = false }
  window.addEventListener('beforeunload', () => { leaving = true })
  window.addEventListener('pageshow', reset)
  window.addEventListener('pointerdown', reset, { capture: true })
  window.addEventListener('keydown', reset, { capture: true })
  return () => leaving
}
