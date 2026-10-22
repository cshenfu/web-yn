/**
 * 项目管理 Cesium 点/线/面图层与风机/多边形兼容方法。
 */

const COMPAT_ICON_COLOR = {
  fan: '#409eff',
  fan1: '#409eff',
  booster: '#faad14',
  tower: '#52c41a',
  tower1: '#52c41a',
  subStation: '#ff4d4f',
}

/**
 * 创建点/线/面图层操作。
 *
 * @param {object} ctx 上下文
 * @param {() => object|null} ctx.getViewer 获取 Viewer
 * @param {object} ctx.CesiumLib Cesium 命名空间
 * @param {(id: string) => Promise<object>} ctx.ensureLayer 确保 DataSource
 * @param {Map<string, object>} ctx.layerRegistry 图层注册表
 * @returns {object} 图层 API
 */
export function createCesiumOverlayApi(ctx) {
  const { getViewer, CesiumLib, layerRegistry } = ctx
  return {
    addPointLayer: (id, points, options) => addPointLayer(ctx, id, points, options),
    addLineLayer: (id, lines, options) => addLineLayer(ctx, id, lines, options),
    addPolygonLayer: (id, polygons, options) => {
      return addPolygonLayer(ctx, id, polygons, options)
    },
    removeLayer: (id) => removeLayer(getViewer(), layerRegistry, id),
    clearLayer: (id) => clearLayer(getViewer(), layerRegistry, id),
    clearAllLayers: () => clearAllLayers(getViewer(), layerRegistry),
    toggleLayerVisible: (id, visible) => {
      toggleLayerVisible(getViewer(), layerRegistry, id, visible)
    },
    flyToLayer: (id) => flyToLayer(getViewer(), layerRegistry, id),
    flyToPosition: (lng, lat, height) => flyToPosition(getViewer(), CesiumLib, lng, lat, height),
    addMarkerFan: (data, type, key) => addMarkerFan(ctx, data, type, key),
    addPolygon: (data, type, key) => addPolygonCompat(ctx, data, type, key),
    removeOverlaysByType: (type, key) => {
      clearLayer(getViewer(), layerRegistry, key ?? `compat_${type}`)
    },
    addLayer: (layer) => addLayer(getViewer(), CesiumLib, layer),
  }
}

/**
 * 添加点图层。
 *
 * @param {object} ctx 上下文
 * @param {string} id 图层 ID
 * @param {Array<object>} points 点数组
 * @param {object} [options] 样式
 * @returns {Promise<void>}
 */
async function addPointLayer(ctx, id, points, options = {}) {
  const viewer = ctx.getViewer()
  if (!viewer || !points?.length) return
  const ds = await ctx.ensureLayer(id)
  ds.entities.removeAll()
  const CesiumLib = ctx.CesiumLib
  const color = options.color ?? CesiumLib.Color.DODGERBLUE
  const size = options.size ?? 12
  const showLabel = options.showLabel !== false
  points.forEach((pt) => addPointEntity(ds, CesiumLib, pt, { color, size, showLabel, id }))
  viewer.scene.requestRender()
}

/**
 * 向 DataSource 添加单个点实体。
 *
 * @param {object} ds CustomDataSource
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} pt 点数据
 * @param {object} style 默认样式
 * @returns {void}
 */
function addPointEntity(ds, CesiumLib, pt, style) {
  if (!pt.lng || !pt.lat) return
  const entity = ds.entities.add({
    position: CesiumLib.Cartesian3.fromDegrees(pt.lng, pt.lat),
    point: {
      pixelSize: pt.size ?? style.size,
      color: pt.color ? CesiumLib.Color.fromCssColorString(pt.color) : style.color,
      outlineColor: CesiumLib.Color.WHITE,
      outlineWidth: 1.5,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    },
    label: style.showLabel && pt.label ? buildPointLabel(CesiumLib, pt.label) : undefined,
  })
  entity._customData = pt.data ?? pt
  entity._layerType = style.id
}

/**
 * 构建点标注。
 *
 * @param {object} CesiumLib Cesium 命名空间
 * @param {string} text 标注文本
 * @returns {object} label 配置
 */
function buildPointLabel(CesiumLib, text) {
  return {
    text,
    font: '12px sans-serif',
    fillColor: CesiumLib.Color.WHITE,
    outlineColor: CesiumLib.Color.BLACK,
    outlineWidth: 2,
    style: CesiumLib.LabelStyle.FILL_AND_OUTLINE,
    verticalOrigin: CesiumLib.VerticalOrigin.BOTTOM,
    pixelOffset: new CesiumLib.Cartesian2(0, -14),
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    showBackground: true,
    backgroundColor: new CesiumLib.Color(0, 0, 0, 0.5),
  }
}

/**
 * 添加线图层。
 *
 * @param {object} ctx 上下文
 * @param {string} id 图层 ID
 * @param {Array} lines 线数组或单条坐标
 * @param {object} [options] 样式
 * @returns {Promise<void>}
 */
async function addLineLayer(ctx, id, lines, options = {}) {
  const viewer = ctx.getViewer()
  if (!viewer || !lines?.length) return
  const ds = await ctx.ensureLayer(id)
  ds.entities.removeAll()
  const CesiumLib = ctx.CesiumLib
  const cesiumColor = CesiumLib.Color.fromCssColorString(options.color || '#2080ff')
  const lineArr = Array.isArray(lines[0]) ? [{ coordinates: lines }] : lines
  lineArr.forEach((line) => addLineEntity(ds, CesiumLib, line, {
    id,
    width: options.width ?? 3,
    clampToGround: options.clampToGround !== false,
    cesiumColor,
  }))
  viewer.scene.requestRender()
}

/**
 * 向 DataSource 添加单条线。
 *
 * @param {object} ds CustomDataSource
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object|Array} line 线数据
 * @param {object} style 样式
 * @returns {void}
 */
function addLineEntity(ds, CesiumLib, line, style) {
  const coords = line.coordinates ?? line
  if (!coords?.length) return
  const positions = coords.map(([lng, lat]) => CesiumLib.Cartesian3.fromDegrees(lng, lat))
  const materialColor = line.color
    ? CesiumLib.Color.fromCssColorString(line.color)
    : style.cesiumColor
  const entity = ds.entities.add({
    polyline: {
      positions,
      width: line.width ?? style.width,
      material: new CesiumLib.ColorMaterialProperty(materialColor),
      clampToGround: style.clampToGround,
    },
  })
  entity._customData = line.data ?? line
  entity._layerType = style.id
}

/**
 * 添加面图层。
 *
 * @param {object} ctx 上下文
 * @param {string} id 图层 ID
 * @param {Array} polygons 面数组或单环坐标
 * @param {object} [options] 样式
 * @returns {Promise<void>}
 */
async function addPolygonLayer(ctx, id, polygons, options = {}) {
  const viewer = ctx.getViewer()
  if (!viewer || !polygons?.length) return
  const ds = await ctx.ensureLayer(id)
  ds.entities.removeAll()
  const polyArr = Array.isArray(polygons[0]?.[0])
    ? [{ coordinates: polygons[0] }]
    : polygons
  polyArr.forEach((poly) => addPolygonEntity(ds, ctx.CesiumLib, poly, {
    id,
    fillColor: options.fillColor || '#24D28F',
    outlineColor: options.outlineColor || '#24D28F',
    alpha: options.alpha ?? 0.25,
    outline: options.outline !== false,
    clampToGround: options.clampToGround !== false,
  }))
  viewer.scene.requestRender()
}

/**
 * 向 DataSource 添加单个多边形。
 *
 * @param {object} ds CustomDataSource
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object|Array} poly 面数据
 * @param {object} style 样式
 * @returns {void}
 */
function addPolygonEntity(ds, CesiumLib, poly, style) {
  const coords = poly.coordinates ?? poly
  if (!coords?.length) return
  const hierarchy = new CesiumLib.PolygonHierarchy(
    coords.map(([lng, lat]) => CesiumLib.Cartesian3.fromDegrees(lng, lat)),
  )
  const fill = poly.color
    ? CesiumLib.Color.fromCssColorString(poly.color).withAlpha(style.alpha)
    : CesiumLib.Color.fromCssColorString(style.fillColor).withAlpha(style.alpha)
  const outline = poly.outlineColor
    ? CesiumLib.Color.fromCssColorString(poly.outlineColor)
    : CesiumLib.Color.fromCssColorString(style.outlineColor)
  const entity = ds.entities.add({
    polygon: {
      hierarchy,
      material: new CesiumLib.ColorMaterialProperty(fill),
      outline: style.outline,
      outlineColor: outline,
      outlineWidth: 2,
      classificationType: style.clampToGround
        ? CesiumLib.ClassificationType.TERRAIN
        : CesiumLib.ClassificationType.NONE,
    },
  })
  entity._customData = poly.data ?? poly
  entity._layerType = style.id
}

/**
 * 移除图层。
 *
 * @param {object|null} viewer Viewer
 * @param {Map<string, object>} layerRegistry 注册表
 * @param {string} id 图层 ID
 * @returns {void}
 */
function removeLayer(viewer, layerRegistry, id) {
  if (!viewer) return
  const ds = layerRegistry.get(id)
  if (!ds) return
  viewer.dataSources.remove(ds, true)
  layerRegistry.delete(id)
  viewer.scene.requestRender()
}

/**
 * 清空图层内容（保留图层）。
 *
 * @param {object|null} viewer Viewer
 * @param {Map<string, object>} layerRegistry 注册表
 * @param {string} id 图层 ID
 * @returns {void}
 */
function clearLayer(viewer, layerRegistry, id) {
  const ds = layerRegistry.get(id)
  if (!ds) return
  ds.entities.removeAll()
  viewer?.scene.requestRender()
}

/**
 * 清空所有图层。
 *
 * @param {object|null} viewer Viewer
 * @param {Map<string, object>} layerRegistry 注册表
 * @returns {void}
 */
function clearAllLayers(viewer, layerRegistry) {
  if (!viewer) return
  layerRegistry.forEach((ds) => {
    viewer.dataSources.remove(ds, true)
  })
  layerRegistry.clear()
  viewer.scene.requestRender()
}

/**
 * 图层显隐。
 *
 * @param {object|null} viewer Viewer
 * @param {Map<string, object>} layerRegistry 注册表
 * @param {string} id 图层 ID
 * @param {boolean} visible 是否可见
 * @returns {void}
 */
function toggleLayerVisible(viewer, layerRegistry, id, visible) {
  const ds = layerRegistry.get(id)
  if (!ds) return
  ds.show = visible
  viewer?.scene.requestRender()
}

/**
 * 飞行到图层范围。
 *
 * @param {object|null} viewer Viewer
 * @param {Map<string, object>} layerRegistry 注册表
 * @param {string} id 图层 ID
 * @returns {void}
 */
function flyToLayer(viewer, layerRegistry, id) {
  if (!viewer) return
  const ds = layerRegistry.get(id)
  if (!ds || ds.entities.values.length === 0) return
  viewer.zoomTo(ds)
}

/**
 * 飞行到坐标。
 *
 * @param {object|null} viewer Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {number} lng 经度
 * @param {number} lat 纬度
 * @param {number} [height=50000] 高度米
 * @returns {void}
 */
function flyToPosition(viewer, CesiumLib, lng, lat, height = 50000) {
  if (!viewer) return
  viewer.camera.flyTo({
    destination: CesiumLib.Cartesian3.fromDegrees(lng, lat, height),
    duration: 1.5,
  })
}

/**
 * 兼容原 TdMap.addMarkerFan。
 *
 * @param {object} ctx 上下文
 * @param {Array<object>} markerData 点位
 * @param {string} [type='fan'] 类型
 * @param {string} [key] 图层 key
 * @returns {Promise<void>}
 */
async function addMarkerFan(ctx, markerData, type = 'fan', key) {
  if (!markerData?.length) return
  const layerId = key ?? `compat_${type}`
  const color = COMPAT_ICON_COLOR[type] || '#409eff'
  const points = markerData
    .filter((item) => item.longitude && item.latitude)
    .map((item) => ({
      lng: item.longitude,
      lat: item.latitude,
      label: item.info || item.name || '',
      data: item,
    }))
  await addPointLayer(ctx, layerId, points, {
    color: ctx.CesiumLib.Color.fromCssColorString(color),
    size: 14,
  })
}

/**
 * 兼容原 TdMap.addPolygon。
 *
 * @param {object} ctx 上下文
 * @param {Array} pointData 多边形环
 * @param {string} [type='polygon'] 类型
 * @param {string} [key] 图层 key
 * @returns {Promise<void>}
 */
async function addPolygonCompat(ctx, pointData, type = 'polygon', key) {
  if (!pointData?.length) return
  const layerId = key ?? `compat_${type}`
  const polygons = pointData.map((ring) => ({ coordinates: ring }))
  await addPolygonLayer(ctx, layerId, polygons, {
    fillColor: '#24D28F',
    outlineColor: '#24D28F',
  })
}

/**
 * 向 Viewer 添加 ImageryLayer、ImageryProvider 或 DataSource。
 *
 * @param {object|null} viewer Viewer
 * @param {object} CesiumLib Cesium 命名空间
 * @param {object} layer 图层或 Provider
 * @returns {object|undefined} 已添加的对象
 */
function addLayer(viewer, CesiumLib, layer) {
  if (!viewer || !layer) return
  if (layer instanceof CesiumLib.ImageryLayer) {
    viewer.imageryLayers.add(layer)
    return layer
  }
  if (typeof layer.requestImage === 'function') {
    return viewer.imageryLayers.addImageryProvider(layer)
  }
  if (layer instanceof CesiumLib.DataSource) {
    viewer.dataSources.add(layer)
    return layer
  }
  return undefined
}
