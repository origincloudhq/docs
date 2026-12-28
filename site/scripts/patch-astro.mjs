// Patches a lost write in Astro's content data store. `npm run build` runs it
// before `astro build`.
//
// The content layer saves the rendered pages to .astro/data-store.json, and the
// build reads them back from that file. Saves are debounced, so one can start
// while pages are still rendering (Mermaid makes some take over 500 ms). When
// the final save arrives while that one is still writing, Astro returns at
// once and then writes the OLDER snapshot again: the pages rendered last are
// in neither the file nor the site, and nothing is logged.
//
// The patch queues the writes of a file, each with its own snapshot, and makes
// a save wait for the writes before it. Astro 5.18.2 to 7.5.3 have the bug.
// When an upgrade fixes it, delete this script and keep patch-astro.test.mjs.
import { readFileSync, writeFileSync } from 'node:fs'

const FILE = new URL('../node_modules/astro/dist/content/mutable-data-store.js', import.meta.url)
const MARK = '// patched by scripts/patch-astro.mjs'

const PATCHES = [
  // A save with nothing new to write still waits for the one in progress.
  [
    /(async writeToDisk\(\) \{\s*if \(!this\.#dirty\) \{\s*)return;/,
    '$1await this.#writing.get(String(this.#file));\n      return;',
  ],
  [/#writing = (?:\/\* @__PURE__ \*\/ )?new Set\(\);\s*#pending = (?:\/\* @__PURE__ \*\/ )?new Set\(\);/, '#writing = new Map();'],
  [
    /async #writeFileAtomic\(filePath, data, depth = 0\) \{[\s\S]*?(?=\n  scopedStore\()/,
    `async #writeFileAtomic(filePath, data) { ${MARK}
    const fileKey = String(filePath);
    const tempFile = filePath instanceof URL ? new URL(\`\${filePath.href}.tmp\`) : \`\${filePath}.tmp\`;
    const write = (this.#writing.get(fileKey) ?? Promise.resolve()).catch(() => {}).then(async () => {
      const oldData = await fs.readFile(filePath, "utf-8").catch(() => "");
      if (oldData === data) return;
      await fs.writeFile(tempFile, data);
      await fs.rename(tempFile, filePath);
    });
    this.#writing.set(fileKey, write);
    return write;
  }`,
  ],
]

let source = readFileSync(FILE, 'utf8')
if (!source.includes(MARK)) {
  for (const [pattern, replacement] of PATCHES) {
    if (!pattern.test(source)) {
      console.error(
        `patch-astro: Astro's data store no longer matches ${pattern}.\n` +
          'Check whether this version still loses writes (see the top of scripts/patch-astro.mjs).'
      )
      process.exit(1)
    }
    source = source.replace(pattern, replacement)
  }
  writeFileSync(FILE, source)
  console.log('patch-astro: patched the content data store')
}
