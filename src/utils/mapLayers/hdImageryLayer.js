/**
 * 谷歌高清影像 XYZ 图层，与 whln-layer-control 的 hd-imagery 同源。
 * 返回天地图 T.TileLayer，添加到地图：map.addLayer(createHdImageryLayer())。
 */

export const HD_IMAGERY_LAYER_ID = 'hd-imagery'

export const HD_IMAGERY_URL =
  'https://gis.wh-ge.com/google-vt/lyrs=s&hl=zh-CN&x={x}&y={y}&z={z}'

export const HD_IMAGERY_MIN_ZOOM = 1

export const HD_IMAGERY_MAX_ZOOM = 21

/**
 * 创建高清影像瓦片图层（XYZ / Web Mercator）。
 *
 * @param {object} [options] 图层配置
 * @param {number} [options.minZoom=1] 最小显示层级
 * @param {number} [options.maxZoom=21] 最大显示层级
 * @returns {object} 天地图 T.TileLayer，可直接 map.addLayer
 */
export function createHdImageryLayer(options = {}) {
  if (!window.T?.TileLayer) {
    throw new Error('天地图 JS API 未加载，无法创建高清影像图层')
  }
  const layer = new window.T.TileLayer(HD_IMAGERY_URL, {
    minZoom: options.minZoom ?? HD_IMAGERY_MIN_ZOOM,
    maxZoom: options.maxZoom ?? HD_IMAGERY_MAX_ZOOM,
  })
  layer.layerId = HD_IMAGERY_LAYER_ID
  return layer
}

/**
 * 创建高清影像 Cesium ImageryProvider。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} [options] 图层配置
 * @param {number} [options.minimumLevel=0] 最小瓦片层级
 * @param {number} [options.maximumLevel=21] 最大瓦片层级
 * @returns {object} Cesium.UrlTemplateImageryProvider
 */
export function createHdImageryProvider(CesiumLib, options = {}) {
  return new CesiumLib.UrlTemplateImageryProvider({
    url: HD_IMAGERY_URL,
    tilingScheme: new CesiumLib.WebMercatorTilingScheme(),
    tileWidth: 256,
    tileHeight: 256,
    minimumLevel: options.minimumLevel ?? 0,
    maximumLevel: options.maximumLevel ?? HD_IMAGERY_MAX_ZOOM,
    credit: new CesiumLib.Credit('Google'),
  })
}

/**
 * 创建高清影像 Cesium ImageryLayer。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} [options] 图层配置，透传给 createHdImageryProvider
 * @returns {object} Cesium.ImageryLayer，可 imageryLayers.add
 */
export function createHdCesiumImageryLayer(CesiumLib, options = {}) {
  const provider = createHdImageryProvider(CesiumLib, options)
  return new CesiumLib.ImageryLayer(provider)
}
