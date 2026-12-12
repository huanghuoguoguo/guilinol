import type {CityUpgradeQuality} from './state'

// 两个图集的格子布局相同。移动设备始终用半尺寸，桌面只有高画质才需要原图。
export function useHalfFascia(compact: boolean, quality: CityUpgradeQuality) {
  return compact || quality !== 'high'
}

export function fasciaAtlas(
  compact: boolean,
  load: (file: string) => Promise<HTMLImageElement>,
  install: (color: HTMLImageElement, emit: HTMLImageElement) => void,
) {
  let active: boolean | undefined
  let requested: boolean | undefined
  let revision = 0

  async function select(quality: CityUpgradeQuality) {
    const half = useHalfFascia(compact, quality)
    if (requested === half) return
    requested = half
    const id = ++revision
    if (active === half) return
    const suffix = half ? '-half' : ''
    try {
      const [color, emit] = await Promise.all([
        load(`shop-fascias${suffix}.webp`),
        load(`shop-fascias-emit${suffix}.webp`),
      ])
      // 请求图片时先完成解码，避免首次绘制再同步解码两张 WebP。
      if (id !== revision) return
      await Promise.all([color.decode(), emit.decode()])
      // 切档期间旧材质继续可用。只为仍需的完整一对图片创建 GPU 贴图。
      if (id !== revision) return
      install(color, emit)
      active = half
    } catch (error) {
      if (id !== revision) return
      requested = active
      console.warn('店招图集加载失败', error)
    }
  }

  return {
    select,
    dispose() {
      revision++
    },
  }
}
