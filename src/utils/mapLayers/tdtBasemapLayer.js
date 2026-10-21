/**
 * 天地图底图图层（影像 / 矢量 + 注记），作为高清影像的备用底图。
 * 返回天地图 T.TileLayer，添加到地图：map.addLayer(createTdtBasemapLayer(options))。
 */

export const TDT_BASEMAP_LAYER_ID = 'tdt-basemap'

export const TDT_LABEL_LAYER_ID = 'tdt-label'

export const TDT_MIN_ZOOM = 1

export const TDT_MAX_ZOOM = 18

const TDT_LAYER_NAMES = {
  normal: { base: 'vec', label: 'cva' },
  satellite: { base: 'img', label: 'cia' },
}

/**
 * 拼接天地图 WMTS GetTile 地址。
 *
 * @param {string} layerName WMTS 图层名，如 img / vec / cia / cva
 * @param {string} tdKey 天地图密钥
 * @returns {string} 含 {z}/{x}/{y} 的瓦片地址
 */
export function buildTdtWmtsUrl(layerName, tdKey) {
  return `https://t0.tianditu.gov.cn/${layerName}_w/wmts`
    + '?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0'
    + `&LAYER=${layerName}&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles`
    + `&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=${tdKey}`
}

/**
 * 创建单个天地图瓦片图层。
 *
 * @param {object} options 图层配置
 * @param {string} options.tdKey 天地图密钥
 * @param {string} options.layerName WMTS 图层名
 * @param {string} [options.layerId] 图层标识，挂到 layer.layerId
 * @param {number} [options.minZoom=1] 最小显示层级
 * @param {number} [options.maxZoom=18] 最大显示层级
 * @returns {object} 天地图 T.TileLayer，可直接 map.addLayer
 */
export function createTdtTileLayer(options = {}) {
  if (!window.T?.TileLayer) {
    throw new Error('天地图 JS API 未加载，无法创建天地图底图图层')
  }
  if (!options?.tdKey) {
    throw new Error('创建天地图底图需要 tdKey')
  }
  if (!options.layerName) {
    throw new Error('创建天地图底图需要 layerName')
  }
  const layerName = options.layerName
  const layer = new window.T.TileLayer(
    buildTdtWmtsUrl(layerName, options.tdKey),
    {
      minZoom: options.minZoom ?? TDT_MIN_ZOOM,
      maxZoom: options.maxZoom ?? TDT_MAX_ZOOM,
    },
  )
  layer.layerId = options.layerId || `${TDT_BASEMAP_LAYER_ID}-${layerName}`
  return layer
}

/**
 * 创建天地图底图图层（不含注记）。
 *
 * @param {object} options 图层配置
 * @param {string} options.tdKey 天地图密钥
 * @param {'normal'|'satellite'} [options.mapType='satellite'] 电子地图或影像
 * @param {number} [options.minZoom=1] 最小显示层级
 * @param {number} [options.maxZoom=18] 最大显示层级
 * @returns {object} 天地图 T.TileLayer，可直接 map.addLayer
 */
export function createTdtBasemapLayer(options = {}) {
  const names = resolveTdtLayerNames(options.mapType)
  return createTdtTileLayer({
    ...options,
    layerName: names.base,
    layerId: TDT_BASEMAP_LAYER_ID,
  })
}

/**
 * 创建天地图注记图层。
 *
 * @param {object} options 图层配置
 * @param {string} options.tdKey 天地图密钥
 * @param {'normal'|'satellite'} [options.mapType='satellite'] 电子地图或影像
 * @param {number} [options.minZoom=1] 最小显示层级
 * @param {number} [options.maxZoom=18] 最大显示层级
 * @returns {object} 天地图 T.TileLayer，可直接 map.addLayer
 */
export function createTdtLabelLayer(options = {}) {
  const names = resolveTdtLayerNames(options.mapType)
  return createTdtTileLayer({
    ...options,
    layerName: names.label,
    layerId: TDT_LABEL_LAYER_ID,
  })
}

/**
 * 创建天地图底图 + 注记，顺序可依次 map.addLayer。
 *
 * @param {object} options 图层配置
 * @param {string} options.tdKey 天地图密钥
 * @param {'normal'|'satellite'} [options.mapType='satellite'] 电子地图或影像
 * @returns {object[]} [底图图层, 注记图层]
 */
export function createTdtBasemapLayers(options = {}) {
  return [
    createTdtBasemapLayer(options),
    createTdtLabelLayer(options),
  ]
}

/**
 * 按地图类型解析天地图底图 / 注记图层名。
 *
 * @param {string} [mapType] 地图类型
 * @returns {{base: string, label: string}} WMTS 图层名
 */
function resolveTdtLayerNames(mapType) {
  return TDT_LAYER_NAMES[mapType] || TDT_LAYER_NAMES.satellite
}
