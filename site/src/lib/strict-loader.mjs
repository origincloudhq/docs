// Astro's glob loader logs a page that fails to render and stores it without
// content, so the build succeeds and publishes an empty page. This fails the
// build instead, naming each such page and why.

/** @param {import('astro/loaders').Loader} loader */
export const strict = (loader) => ({
  ...loader,
  async load(context) {
    const failures = []
    const logger = Object.create(context.logger)
    logger.error = (message) => {
      failures.push(message)
      context.logger.error(message)
    }
    await loader.load({ ...context, logger })
    if (failures.length) {
      throw new Error(`${failures.length} page(s) failed to load:\n\n${failures.join('\n\n')}`)
    }
  },
})
