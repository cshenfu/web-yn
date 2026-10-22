export {
  HD_IMAGERY_LAYER_ID,
  HD_IMAGERY_URL,
  HD_IMAGERY_MIN_ZOOM,
  HD_IMAGERY_MAX_ZOOM,
  createHdImageryProvider,
  createHdCesiumImageryLayer,
} from './hdImageryLayer.js'

export {
  TDT_BASEMAP_LAYER_ID,
  TDT_LABEL_LAYER_ID,
  TDT_MIN_ZOOM,
  TDT_MAX_ZOOM,
  createTdtImageryProvider,
  createTdtBasemapImageryLayers,
} from './tdtBasemapLayer.js'

import { createHdCesiumImageryLayer } from './hdImageryLayer.js'
import { createTdtBasemapImageryLayers } from './tdtBasemapLayer.js'

/**
 * 是否使用天地图备用底图。
 *
 * @param {string} [mapType] 底图类型
 * @returns {boolean} tdt / normal 时为 true
 */
function useTdtBackup(mapType) {
  return mapType === 'normal' || mapType === 'tdt'
}

/**
 * 按 mapType 创建当前底图 ImageryLayer 列表。
 * 默认 / hd / satellite 为高清 XYZ；tdt 为影像+注记；normal 为矢量+注记。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} [options] 图层配置
 * @param {string} [options.mapType='hd'] 底图类型
 * @param {string} [options.tdKey] 天地图密钥，备用底图必填
 * @returns {object[]} Cesium.ImageryLayer 数组
 */
export function createBaseImageryLayers(CesiumLib, options = {}) {
  const mapType = options.mapType || 'hd'
  if (!useTdtBackup(mapType)) {
    return [createHdCesiumImageryLayer(CesiumLib, options)]
  }
  const tdtType = mapType === 'normal' ? 'normal' : 'tdt'
  return createTdtBasemapImageryLayers(CesiumLib, {
    tdKey: options.tdKey,
    mapType: tdtType,
  })
}
