/**
 * 图层控制面板的 Cesium 渲染：把要素模型画成设计 / 施工 / 名称 / 高亮四个 DataSource，
 * 并提供显隐、透明度、拾取与锚点换算等操作。
 */
import * as Cesium from 'cesium'
import {
  BUILD_STYLE,
  DESIGN_STYLE,
  FAN_MODEL_COLORS,
  FAN_MODEL_MAX_DISTANCE,
  FAN_MODEL_MIN_PIXEL_SIZE,
  FAN_MODEL_SCALE,
  FAN_MODEL_URL,
  FAN_STATUS_ICONS,
  FAN_STATUS_ICON_SIZE,
  FEATURE_MAX_DISTANCE,
  HIGHLIGHT_STYLE,
  LABEL_MAX_DISTANCE,
  STATUS_DEFS,
} from './layerConfig'

const LAYER_NAMES = {
  design: '__layer_panel_design__',
  build: '__layer_panel_build__',
  label: '__layer_panel_label__',
  highlight: '__layer_panel_highlight__',
}

const Z_INDEX = { design: 1, build: 2, highlight: 3 }

/**
 * 经纬度数组转 Cartesian3。
 *
 * @param {Array<{lng: number, lat: number}>} positions - 顶点
 * @returns {Array<object>} Cartesian3 数组
 */
function toCartesians(positions) {
  return positions.map((p) => Cesium.Cartesian3.fromDegrees(p.lng, p.lat, 0))
}

/**
 * 面的闭合边线顶点。
 *
 * @param {Array<object>} cartesians - 面顶点
 * @returns {Array<object>} 首尾相接的顶点
 */
function closeRing(cartesians) {
  return cartesians.length > 2 ? [...cartesians, cartesians[0]] : cartesians
}

/**
 * 几何的锚点：点取自身，线取中间顶点，面取顶点均值。
 *
 * @param {{type: string, positions: Array<{lng: number, lat: number}>}} geometry - 几何
 * @returns {{lng: number, lat: number}|null} 锚点经纬度
 */
function geometryAnchor(geometry) {
  const list = geometry?.positions ?? []
  if (!list.length) return null
  if (geometry.type === 'polyline') return list[Math.floor(list.length / 2)]
  const sum = list.reduce((acc, p) => ({ lng: acc.lng + p.lng, lat: acc.lat + p.lat }), {
    lng: 0,
    lat: 0,
  })
  return { lng: sum.lng / list.length, lat: sum.lat / list.length }
}

/**
 * 要素的锚点：优先取施工几何，没有时取设计几何。
 *
 * @param {object} item - LayerItem
 * @returns {{lng: number, lat: number}|null} 锚点经纬度
 */
export function getItemAnchor(item) {
  const geometry = item?.build?.[0] || item?.design?.[0]
  return geometryAnchor(geometry)
}

/**
 * 设计数据的颜色：场区用青色，其余用洋红。
 *
 * @param {object} item - LayerItem
 * @returns {object} Cesium.Color
 */
function designColor(item) {
  if (item.snapshotCompleted) {
    return Cesium.Color.fromCssColorString(STATUS_DEFS.done.color)
  }
  const css = item.groupKey === 'area' ? DESIGN_STYLE.areaColor : DESIGN_STYLE.color
  return Cesium.Color.fromCssColorString(css)
}

/**
 * 施工数据的颜色：取施工状态色。
 *
 * @param {object} item - LayerItem
 * @returns {object} Cesium.Color
 */
function buildColor(item) {
  const status = item.snapshotCompleted ? 'done' : item.status || 'pending'
  return Cesium.Color.fromCssColorString(STATUS_DEFS[status].color)
}

/**
 * 贴地折线配置。
 *
 * @param {Array<object>} cartesians - 顶点
 * @param {number} width - 线宽
 * @param {number} zIndex - 贴地层级
 * @returns {object} polyline 配置
 */
function groundPolyline(cartesians, width, zIndex) {
  return {
    positions: cartesians,
    width,
    clampToGround: true,
    arcType: Cesium.ArcType.GEODESIC,
    zIndex,
  }
}

/**
 * 贴地面配置。
 *
 * @param {Array<object>} cartesians - 顶点
 * @param {number} zIndex - 贴地层级
 * @returns {object} polygon 配置
 */
function groundPolygon(cartesians, zIndex) {
  return {
    hierarchy: new Cesium.PolygonHierarchy(cartesians),
    outline: false,
    classificationType: Cesium.ClassificationType.TERRAIN,
    zIndex,
  }
}

/**
 * 设计折线 / 面边线的材质：虚线（场区边线为实线）。
 *
 * @param {object} item - LayerItem
 * @param {object} color - Cesium.Color（已含透明度）
 * @returns {object} MaterialProperty
 */
function designLineMaterial(item, color) {
  if (item.groupKey === 'area') return new Cesium.ColorMaterialProperty(color)
  return new Cesium.PolylineDashMaterialProperty({
    color,
    dashLength: DESIGN_STYLE.dashLength,
  })
}

/**
 * 设计面的填充透明度。
 *
 * @param {object} item - LayerItem
 * @returns {number} 透明度
 */
function designFillAlpha(item) {
  return item.groupKey === 'area' ? DESIGN_STYLE.areaFillAlpha : DESIGN_STYLE.fillAlpha
}

/**
 * 构建设计几何实体；paint 用于按数据源透明度重设材质。
 *
 * @param {object} item - LayerItem
 * @param {object} geometry - 几何
 * @returns {{options: object, paint: (entity: object, opacity: number) => void}|null}
 *   实体配置与着色函数
 */
function buildDesignEntity(item, geometry) {
  const color = designColor(item)
  const cartesians = toCartesians(geometry.positions)
  if (geometry.type === 'point') return buildFanStatusEntity(item, cartesians[0])
  const isPolygon = geometry.type === 'polygon'
  const lineWidth = isPolygon ? DESIGN_STYLE.outlineWidth : DESIGN_STYLE.lineWidth
  const options = {
    polyline: groundPolyline(
      isPolygon ? closeRing(cartesians) : cartesians,
      lineWidth,
      Z_INDEX.design,
    ),
  }
  if (isPolygon) options.polygon = groundPolygon(cartesians, Z_INDEX.design)
  return {
    options,
    paint: (entity, opacity) => {
      entity.polyline.material = designLineMaterial(item, color.withAlpha(opacity))
      if (!entity.polygon) return
      const fill = color.withAlpha(designFillAlpha(item) * opacity)
      entity.polygon.material = new Cesium.ColorMaterialProperty(fill)
    },
  }
}

/**
 * 风机模型染色。同一份 fengche.glb 按状态换漫反射。
 *
 * @param {string|null|undefined} status - pending / doing / done
 * @param {number} opacity - 透明度 0–1
 * @returns {object} Cesium.Color
 */
function fanStatusColor(status, opacity) {
  const css = FAN_MODEL_COLORS[status] || FAN_MODEL_COLORS.pending
  return Cesium.Color.fromCssColorString(css).withAlpha(opacity)
}

/**
 * 按施工状态取风机图标。小比例尺（相机较远）时显示。
 *
 * @param {string|null|undefined} status - pending / doing / done
 * @returns {object} billboard 配置
 */
function fanStatusBillboard(status) {
  const image = FAN_STATUS_ICONS[status] || FAN_STATUS_ICONS.pending
  const { width, height } = FAN_STATUS_ICON_SIZE
  return {
    image,
    width,
    height,
    verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    scaleByDistance: new Cesium.NearFarScalar(
      FAN_MODEL_MAX_DISTANCE,
      1,
      FEATURE_MAX_DISTANCE,
      0.8,
    ),
    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(
      FAN_MODEL_MAX_DISTANCE,
      FEATURE_MAX_DISTANCE,
    ),
  }
}

/**
 * 风机三维模型配置。原点在塔筒底部，站在坐标点上。
 * runAnimations 播放 glTF 里的 rotorSpin（约 12 转/分）。
 * 仅在相机靠近后显示，远距改用状态图标。
 *
 * @param {object} color - Cesium.Color
 * @returns {object} model 配置
 */
function fanStatusModel(color) {
  return {
    uri: FAN_MODEL_URL,
    scale: FAN_MODEL_SCALE,
    minimumPixelSize: FAN_MODEL_MIN_PIXEL_SIZE,
    color,
    colorBlendMode: Cesium.ColorBlendMode.REPLACE,
    runAnimations: true,
    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, FAN_MODEL_MAX_DISTANCE),
  }
}

/**
 * 风机名称标签，锚在模型底部下方。
 *
 * @param {string} name - 风机编号
 * @returns {object} label 配置
 */
function fanNameLabel(name) {
  return {
    text: name,
    font: '12px "PingFang SC", "Microsoft YaHei", sans-serif',
    fillColor: Cesium.Color.WHITE,
    outlineColor: Cesium.Color.fromCssColorString('#0B1E3A'),
    outlineWidth: 3,
    style: Cesium.LabelStyle.FILL_AND_OUTLINE,
    verticalOrigin: Cesium.VerticalOrigin.TOP,
    pixelOffset: new Cesium.Cartesian2(0, 8),
    disableDepthTestDistance: Number.POSITIVE_INFINITY,
    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, LABEL_MAX_DISTANCE),
  }
}

/**
 * 风机施工状态：远距用蓝/黄/绿三张图，近距用同色三维模型。
 *
 * @param {object} item - LayerItem
 * @param {object} position - Cartesian3
 * @returns {{options: object, paint: Function, isFan: boolean}} 实体配置与着色函数
 */
function buildFanStatusEntity(item, position) {
  const status = item.snapshotCompleted ? 'done' : item.status || 'pending'
  return {
    isFan: true,
    options: {
      position,
      model: fanStatusModel(fanStatusColor(status, 1)),
      billboard: fanStatusBillboard(status),
      label: fanNameLabel(item.name),
    },
    paint: (entity, opacity) => {
      entity.model.color = fanStatusColor(status, opacity)
      entity.billboard.color = Cesium.Color.WHITE.withAlpha(opacity)
    },
  }
}

/**
 * 构建施工几何实体：风机近距为染色模型、远距为状态图，线为状态色实线，
 * 面为状态色填充 + 实线边。
 *
 * @param {object} item - LayerItem
 * @param {object} geometry - 几何
 * @returns {{options: object, paint: (entity: object, opacity: number) => void}}
 *   实体配置与着色函数
 */
function buildBuildEntity(item, geometry) {
  const color = buildColor(item)
  const cartesians = toCartesians(geometry.positions)
  if (geometry.type === 'point') return buildFanStatusEntity(item, cartesians[0])
  const isPolygon = geometry.type === 'polygon'
  const lineWidth = isPolygon ? BUILD_STYLE.outlineWidth : BUILD_STYLE.lineWidth
  const options = {
    polyline: groundPolyline(
      isPolygon ? closeRing(cartesians) : cartesians,
      lineWidth,
      Z_INDEX.build,
    ),
  }
  if (isPolygon) options.polygon = groundPolygon(cartesians, Z_INDEX.build)
  return {
    options,
    paint: (entity, opacity) => {
      entity.polyline.material = new Cesium.ColorMaterialProperty(color.withAlpha(opacity))
      if (!entity.polygon) return
      const fill = color.withAlpha(BUILD_STYLE.fillAlpha * opacity)
      entity.polygon.material = new Cesium.ColorMaterialProperty(fill)
    },
  }
}

/**
 * 名称标签实体配置。风机名称跟风机实体走，这里不再单独画。
 *
 * @param {object} item - LayerItem
 * @returns {object|null} 实体配置，无锚点或无需标签时为 null
 */
function buildLabelOptions(item) {
  const anchor = getItemAnchor(item)
  if (!anchor || item.groupKey === 'area' || item.groupKey === 'turbine') return null
  return {
    position: Cesium.Cartesian3.fromDegrees(anchor.lng, anchor.lat, 0),
    label: {
      text: item.name,
      font: '12px "PingFang SC", "Microsoft YaHei", sans-serif',
      fillColor: Cesium.Color.WHITE,
      outlineColor: Cesium.Color.fromCssColorString('#0B1E3A'),
      outlineWidth: 3,
      style: Cesium.LabelStyle.FILL_AND_OUTLINE,
      verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
      pixelOffset: new Cesium.Cartesian2(0, -6),
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
      distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, LABEL_MAX_DISTANCE),
    },
  }
}

/**
 * 高亮实体：线 / 面边用宽光晕 + 白色细线；风机用状态模型本身表示，不再加圆点。
 *
 * @param {object} geometry - 几何
 * @returns {Array<object>} 实体配置
 */
function buildHighlightOptions(geometry) {
  if (geometry.type === 'point') return []
  const cartesians = toCartesians(geometry.positions)
  const glow = Cesium.Color.fromCssColorString(HIGHLIGHT_STYLE.glowColor)
  const white = Cesium.Color.fromCssColorString(HIGHLIGHT_STYLE.color)
  const line = geometry.type === 'polygon' ? closeRing(cartesians) : cartesians
  const wide = groundPolyline(line, HIGHLIGHT_STYLE.lineWidth, Z_INDEX.highlight)
  wide.material = new Cesium.ColorMaterialProperty(glow.withAlpha(0.45))
  const thin = groundPolyline(line, 2, Z_INDEX.highlight)
  thin.material = new Cesium.ColorMaterialProperty(white)
  return [{ polyline: wide }, { polyline: thin }]
}

/**
 * 图层场景：持有设计 / 施工 / 名称 / 高亮四个 DataSource 与地图事件。
 */
export class LayerScene {
  /**
   * @param {object} viewer - Cesium.Viewer
   */
  constructor(viewer) {
    this.viewer = viewer
    this.sources = {}
    this.opacity = { design: 1, build: 1 }
    this.sourceFlags = { design: true, build: true }
    this.visiblePredicate = () => true
    this.clickHandler = null
    this.removePostRender = null
    this.removeFanSpin = null
  }

  /**
   * 创建四个 DataSource 并加入 Viewer。
   *
   * @returns {Promise<void>}
   */
  async init() {
    for (const [key, name] of Object.entries(LAYER_NAMES)) {
      this.sources[key] = new Cesium.CustomDataSource(name)
      await this.viewer.dataSources.add(this.sources[key])
    }
    this.removeFanSpin = this.viewer.scene.preUpdate.addEventListener(() => {
      if (this.hasVisibleFan()) this.requestRender()
    })
  }

  /**
   * 相机是否近到可以看到该风机三维模型。
   *
   * @param {object} entity - 风机实体
   * @returns {boolean} 在模型显示距离内为 true
   */
  isFanModelInRange(entity) {
    const position = entity.position?.getValue(this.viewer.clock.currentTime)
    if (!position) return false
    const distance = Cesium.Cartesian3.distance(this.viewer.camera.positionWC, position)
    return distance < FAN_MODEL_MAX_DISTANCE
  }

  /**
   * 是否有正在近距显示的风机三维模型。远距只出状态图，不必驱动叶片动画。
   *
   * @returns {boolean} 有可见风机模型时为 true
   */
  hasVisibleFan() {
    return ['design', 'build'].some((key) => {
      const source = this.sources[key]
      if (!source?.show) return false
      return source.entities.values.some((entity) => (
        entity.show && entity._layerPanel?.isFan && this.isFanModelInRange(entity)
      ))
    })
  }

  /**
   * 请求重绘一帧。有可见风机时让时钟走动，叶片动画才能往下播。
   *
   * @returns {void}
   */
  requestRender() {
    if (this.viewer.isDestroyed()) return
    this.viewer.clock.shouldAnimate = this.hasVisibleFan()
    this.viewer.scene.requestRender()
  }

  /**
   * 向数据源添加实体并挂上要素元数据。
   *
   * @param {string} key - 数据源 key
   * @param {object} item - LayerItem
   * @param {object} options - 实体配置
   * @param {Function} [paint] - 着色函数 (entity, opacity) => void
   * @param {boolean} [isFan=false] - 是否为风机模型，用于设计和施工互斥
   * @returns {object} Entity
   */
  addEntity(key, item, options, paint, isFan = false) {
    const entity = this.sources[key].entities.add(options)
    entity._layerPanel = { itemId: item.id, paint, isFan: Boolean(isFan) }
    paint?.(entity, this.opacity[key] ?? 1)
    entity.show = this.isEntityShown(key, entity)
    return entity
  }

  /**
   * 实体是否显示。施工数据打开时隐藏设计风机，避免与施工状态模型重叠。
   *
   * @param {string} key - 数据源 key
   * @param {object} entity - Entity
   * @returns {boolean} 是否显示
   */
  isEntityShown(key, entity) {
    if (!this.visiblePredicate(entity._layerPanel?.itemId)) return false
    return !(key === 'design' && entity._layerPanel?.isFan && this.sourceFlags.build)
  }

  /**
   * 按可见谓词刷新设计 / 施工 / 名称实体显隐。
   *
   * @returns {void}
   */
  syncEntityVisibility() {
    ;['design', 'build', 'label'].forEach((key) => {
      this.sources[key]?.entities.values.forEach((entity) => {
        entity.show = this.isEntityShown(key, entity)
      })
    })
  }

  /**
   * 添加要素的施工几何实体。
   *
   * @param {object} item - LayerItem
   * @returns {void}
   */
  addBuildEntities(item) {
    item.build.forEach((geometry) => {
      const built = buildBuildEntity(item, geometry)
      this.addEntity('build', item, built.options, built.paint, built.isFan)
    })
  }

  /**
   * 添加要素的设计几何与名称实体。
   *
   * @param {object} item - LayerItem
   * @returns {void}
   */
  addDesignEntities(item) {
    item.design.forEach((geometry) => {
      const built = buildDesignEntity(item, geometry)
      if (!built) return
      this.addEntity('design', item, built.options, built.paint, built.isFan)
    })
    const label = buildLabelOptions(item)
    if (label) this.addEntity('label', item, label)
  }

  /**
   * 全量重绘要素。
   *
   * @param {Array<object>} items - LayerItem 列表
   * @returns {void}
   */
  render(items) {
    Object.values(this.sources).forEach((ds) => ds.entities.removeAll())
    items.forEach((item) => {
      this.addDesignEntities(item)
      this.addBuildEntities(item)
    })
    this.requestRender()
  }

  /**
   * 单独重绘某要素的施工几何（道路施工线异步到达时使用）。
   *
   * @param {object} item - LayerItem
   * @returns {void}
   */
  renderItemBuild(item) {
    const { entities } = this.sources.build
    entities.values
      .filter((entity) => entity._layerPanel?.itemId === item.id)
      .forEach((entity) => entities.remove(entity))
    this.addBuildEntities(item)
    this.requestRender()
  }

  /**
   * 按谓词刷新全部要素实体显隐。
   *
   * @param {(itemId: string) => boolean} predicate - 要素是否显示
   * @returns {void}
   */
  applyVisibility(predicate) {
    this.visiblePredicate = predicate
    this.syncEntityVisibility()
    this.requestRender()
  }

  /**
   * 设置数据源开关；名称图层在任一数据源打开时显示。
   *
   * @param {{design: boolean, build: boolean}} flags - 数据源开关
   * @param {boolean} active - 面板是否激活
   * @returns {void}
   */
  setSourceFlags(flags, active) {
    this.sourceFlags = { design: flags.design, build: flags.build }
    this.sources.design.show = active && flags.design
    this.sources.build.show = active && flags.build
    this.sources.label.show = active && (flags.design || flags.build)
    this.sources.highlight.show = active
    this.syncEntityVisibility()
    this.requestRender()
  }

  /**
   * 设置数据源透明度并重设材质。
   *
   * @param {'design'|'build'} key - 数据源 key
   * @param {number} value - 透明度 0–1
   * @returns {void}
   */
  setSourceOpacity(key, value) {
    this.opacity[key] = value
    this.sources[key].entities.values.forEach((entity) => {
      entity._layerPanel?.paint?.(entity, value)
    })
    this.requestRender()
  }

  /**
   * 高亮选中要素：优先描施工几何；传 null 清除。
   *
   * @param {object|null} item - LayerItem
   * @returns {void}
   */
  highlight(item) {
    const { entities } = this.sources.highlight
    entities.removeAll()
    const geometries = item ? (item.build.length ? item.build : item.design) : []
    geometries.forEach((geometry) => {
      buildHighlightOptions(geometry).forEach((options) => entities.add(options))
    })
    this.requestRender()
  }

  /**
   * 拾取屏幕位置处的要素 ID。
   *
   * @param {object} position - Cesium.Cartesian2 画布坐标
   * @returns {string|null} 要素 ID，未命中时为 null
   */
  pickItemId(position) {
    const hit = this.viewer.scene.drillPick(position)
      .find((picked) => picked?.id?._layerPanel)
    return hit?.id._layerPanel.itemId ?? null
  }

  /**
   * 经纬度转屏幕坐标（相对视口），位于地球背面或屏幕外投影失败时返回 null。
   *
   * @param {{lng: number, lat: number}} lngLat - 经纬度
   * @returns {{x: number, y: number}|null} 视口坐标
   */
  toViewportPoint(lngLat) {
    const { camera, scene } = this.viewer
    const position = Cesium.Cartesian3.fromDegrees(lngLat.lng, lngLat.lat, 0)
    const occluder = new Cesium.EllipsoidalOccluder(Cesium.Ellipsoid.WGS84, camera.positionWC)
    if (!occluder.isPointVisible(position)) return null
    const point = scene.cartesianToCanvasCoordinates(position)
    if (!point) return null
    const rect = scene.canvas.getBoundingClientRect()
    return { x: rect.left + point.x, y: rect.top + point.y }
  }

  /**
   * 注册左键点击；回调收到命中的要素 ID（未命中为 null）。
   * 点到项目中心点时不拾取图层要素，把点击交给项目气泡窗。
   *
   * @param {(itemId: string|null) => void} handler - 点击回调
   * @returns {void}
   */
  onClick(handler) {
    this.clickHandler?.destroy()
    this.clickHandler = new Cesium.ScreenSpaceEventHandler(this.viewer.scene.canvas)
    this.clickHandler.setInputAction((movement) => {
      if (!this.sources.highlight.show) return
      const picked = this.viewer.scene.drillPick(movement.position)
      const hitMarker = picked.some((item) => item?.id?._layerType === 'projectMarker')
      handler(hitMarker ? null : this.pickItemId(movement.position))
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
  }

  /**
   * 注册每帧渲染后回调，用于让信息卡跟随地图。
   *
   * @param {() => void} callback - 回调
   * @returns {void}
   */
  onPostRender(callback) {
    this.removePostRender?.()
    this.removePostRender = this.viewer.scene.postRender.addEventListener(callback)
  }

  /**
   * 销毁：解绑事件并移除数据源。
   *
   * @returns {void}
   */
  destroy() {
    this.clickHandler?.destroy()
    this.clickHandler = null
    this.removePostRender?.()
    this.removePostRender = null
    this.removeFanSpin?.()
    this.removeFanSpin = null
    if (this.viewer.isDestroyed()) return
    Object.values(this.sources).forEach((ds) => this.viewer.dataSources.remove(ds, true))
    this.sources = {}
    this.requestRender()
  }
}
