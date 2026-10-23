/**
 * 天地图 WMTS 底图（影像 / 矢量 + 注记），作为高清影像的备用图层。
 * 只产出 Cesium WebMapTileServiceImageryProvider / ImageryLayer。
 */

export const TDT_BASEMAP_LAYER_ID = 'tdt-basemap'

export const TDT_LABEL_LAYER_ID = 'tdt-label'

export const TDT_MIN_ZOOM = 1

export const TDT_MAX_ZOOM = 18

const TDT_SUBDOMAINS = ['0', '1', '2', '3', '4', '5', '6', '7']

const TDT_LAYER_NAMES = {
  normal: { base: 'vec', label: 'cva' },
  tdt: { base: 'img', label: 'cia' },
  satellite: { base: 'img', label: 'cia' },
}

/**
 * 按地图类型解析天地图底图 / 注记图层名。
 *
 * @param {string} [mapType] 地图类型
 * @returns {{base: string, label: string}} WMTS 图层名
 */
function resolveTdtLayerNames(mapType) {
  return TDT_LAYER_NAMES[mapType] || TDT_LAYER_NAMES.tdt
}

/**
 * 创建单个天地图 WMTS ImageryProvider。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} options 图层配置
 * @param {string} options.tdKey 天地图密钥
 * @param {string} options.layer WMTS 图层名，如 img / vec / cia / cva
 * @param {string} [options.style='default'] WMTS style
 * @param {string} [options.format='tiles'] WMTS format
 * @param {string} [options.tileMatrixSetID='w'] 瓦片矩阵集
 * @param {number} [options.maximumLevel=18] 最大层级
 * @returns {object} Cesium.WebMapTileServiceImageryProvider
 */
export function createTdtImageryProvider(CesiumLib, options = {}) {
  if (!options?.tdKey) {
    throw new Error('创建天地图底图需要 tdKey')
  }
  if (!options.layer) {
    throw new Error('创建天地图底图需要 layer')
  }
  return new CesiumLib.WebMapTileServiceImageryProvider({
    url: `https://t{s}.tianditu.gov.cn/${options.layer}_w/wmts?tk=${options.tdKey}`,
    layer: options.layer,
    style: options.style ?? 'default',
    format: options.format ?? 'tiles',
    tileMatrixSetID: options.tileMatrixSetID ?? 'w',
    subdomains: options.subdomains ?? TDT_SUBDOMAINS,
    maximumLevel: options.maximumLevel ?? TDT_MAX_ZOOM,
    credit: new CesiumLib.Credit('© 天地图'),
  })
}

/**
 * 创建天地图底图 + 注记 ImageryLayer。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} options 图层配置
 * @param {string} options.tdKey 天地图密钥
 * @param {'normal'|'tdt'|'satellite'} [options.mapType='tdt'] 矢量或影像
 * @returns {object[]} [底图 ImageryLayer, 注记 ImageryLayer]
 */
export function createTdtBasemapImageryLayers(CesiumLib, options = {}) {
  const names = resolveTdtLayerNames(options.mapType)
  const baseProvider = createTdtImageryProvider(CesiumLib, {
    ...options,
    layer: names.base,
  })
  const labelProvider = createTdtImageryProvider(CesiumLib, {
    ...options,
    layer: names.label,
  })
  return [
    new CesiumLib.ImageryLayer(baseProvider),
    new CesiumLib.ImageryLayer(labelProvider),
  ]
}
