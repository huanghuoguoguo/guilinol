import assert from 'node:assert/strict'
import {dirname, isAbsolute, relative, resolve} from 'node:path'
import test from 'node:test'
import {fileURLToPath} from 'node:url'
import {build, normalizePath} from 'vite'

test('主城站台和走近站台时的角色预载均不加载园路、园区图集和游乐插件', async () => {
  const root = fileURLToPath(new URL('.', import.meta.url))
  const seen = new Set()
  const local = id => normalizePath(relative(root, id))
  const parkOnly = new Set([
    'park/index.ts',
    'park/build.ts',
    'park/atlas.ts',
    'park/core/paths.ts',
    'park/mods/host.ts',
  ])
  // 让 Vite 处理类型擦除和 eager glob，只跟随站台侧实际使用的模块，不构建主城和入园后的分包。
  await build({
    root,
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    plugins: [
      {
        name: 'station-dependencies',
        resolveDynamicImport(source, importer) {
          if (local(importer) === 'city-figure.ts') return null
          return {id: `lazy:${source}`, external: true}
        },
        moduleParsed({id}) {
          const file = local(id)
          assert.ok(!parkOnly.has(file), `上车前提前加载了 ${file}`)
          seen.add(file)
        },
      },
    ],
    build: {
      write: false,
      minify: false,
      rollupOptions: {
        input: resolve(root, 'runtime.ts'),
        external(id, from) {
          if (!from) return false
          if (!id.startsWith('.') && !isAbsolute(id)) return true
          return local(resolve(dirname(from), id)).startsWith('../')
        },
      },
    },
  })
  for (const file of ['station.ts', 'schedule.ts', 'park/life/glol-people.ts']) {
    assert.ok(seen.has(file), `未覆盖站台依赖 ${file}`)
  }
})
