/**
 * 谷歌高清影像 XYZ 图层，与 whln-layer-control 的 hd-imagery 同源。
 * 只产出 Cesium UrlTemplateImageryProvider / ImageryLayer。
 */

export const HD_IMAGERY_LAYER_ID = 'hd-imagery'

export const HD_IMAGERY_URL =
  'https://gis.wh-ge.com/google-vt/lyrs=s&hl=zh-CN&x={x}&y={y}&z={z}'

export const HD_IMAGERY_MIN_ZOOM = 1

export const HD_IMAGERY_MAX_ZOOM = 21

/**
 * 创建高清影像 Cesium ImageryProvider。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} [options] 图层配置
 * @param {number} [options.minimumLevel=0] 最小瓦片层级，0 才能在全球视角显示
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
