import assert from 'node:assert/strict'
import test from 'node:test'
import {fasciaAtlas} from './fascia-atlas.ts'

const half = ['shop-fascias-half.webp', 'shop-fascias-emit-half.webp']
const full = ['shop-fascias.webp', 'shop-fascias-emit.webp']

function setup(compact = false) {
  const requests = []
  const installed = []
  const atlas = fasciaAtlas(
    compact,
    async file => {
      requests.push(file)
      return {file, decode: () => Promise.resolve()}
    },
    (color, emit) => installed.push([color.file, emit.file]),
  )
  return {requests, installed, atlas}
}

test('桌面从均衡降到低档不重复下载，只有高档请求原图', async () => {
  const {atlas, requests, installed} = setup()
  await atlas.select('mid')
  await atlas.select('low')
  assert.deepEqual(requests, half)
  await atlas.select('high')
  assert.deepEqual(requests, [...half, ...full])
  assert.deepEqual(installed, [half, full])
})

test('高档直接请求原图，移动设备始终只请求一对半尺寸贴图', async () => {
  const desktop = setup()
  await desktop.atlas.select('high')
  assert.deepEqual(desktop.requests, full)
  const mobile = setup(true)
  await mobile.atlas.select('high')
  await mobile.atlas.select('low')
  assert.deepEqual(mobile.requests, half)
  assert.deepEqual(mobile.installed, [half])
})

test('等待两张图解码，切回原档或释放后忽略迟到的回调', async () => {
  const installed = []
  let finish
  const held = new Promise(resolve => {
    finish = resolve
  })
  const atlas = fasciaAtlas(
    false,
    async file => ({file, decode: () => (file === full[1] ? held : Promise.resolve())}),
    (color, emit) => installed.push([color.file, emit.file]),
  )
  await atlas.select('mid')
  const first = atlas.select('high')
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(installed, [half])
  await atlas.select('low')
  finish()
  await first
  assert.deepEqual(installed, [half])
  const second = atlas.select('high')
  atlas.dispose()
  await second
  assert.deepEqual(installed, [half])
})

test('切档失败保留已有图集，允许重试', async t => {
  const warn = t.mock.method(console, 'warn', () => {})
  let fail = true
  const installed = []
  const atlas = fasciaAtlas(
    false,
    async file => {
      if (fail && file === full[0]) throw Error('offline')
      return {file, decode: () => Promise.resolve()}
    },
    (color, emit) => installed.push([color.file, emit.file]),
  )
  await atlas.select('low')
  await atlas.select('high')
  assert.deepEqual(installed, [half])
  assert.equal(warn.mock.calls[0].arguments[1].message, 'offline')
  fail = false
  await atlas.select('high')
  assert.deepEqual(installed, [half, full])
})
