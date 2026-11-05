/**
 * 点云叠加层：按对比指标铺设 / 清理宽度、厚度、纵断、挡墙等图层。
 */

import { ref } from 'vue'
import { buildIndicatorLegend } from '@/utils/indicatorLegendUtils.js'
import {
  waitForPointCloudReady,
  buildWidthMeasures,
  disposeWidthMeasures,
  hitTestWidthMeasures,
} from '@/utils/potreeWidthUtils.js'
import {
  buildThicknessSpheres,
  disposeThicknessSpheres,
  hitTestThicknessSpheres,
} from '@/utils/potreeThicknessUtils.js'
import {
  buildPathOffsetMeshes,
  disposePathOffsetMeshes,
} from '@/utils/potreePathOffsetUtils.js'
import {
  buildEarthworkMeshes,
  disposeEarthworkMeshes,
} from '@/utils/potreeHighlight.js'
import {
  buildFoundationDimensionMeshes,
  disposeFoundationDimensionMeshes,
} from '@/utils/potreeFoundationDimensionUtils.js'
import {
  buildCenterLines,
  disposeCenterLines,
  COMPARE_COLORS as CENTER_LINE_COLORS,
} from '@/utils/potreeCenterLineUtils.js'
import {
  buildLongitudinalElevationLines,
  disposeLongitudinalElevationLines,
  hitTestLongitudinalElevationPoints,
} from '@/utils/potreeLongitudinglElevationUtils.js'
import {
  buildRebarLines,
  disposeRebarLines,
  hitTestRebarLines,
} from '@/utils/potreeRebarUtils.js'
import {
  WALL_LAYER_INDICATORS,
  buildEarthworkData,
  FOUNDATION_POINT_CLOUD_URL,
} from './processData.js'
import {
  bindOverlayClick,
  computeFeatureCenter,
  findNearestCenter,
  getActiveCamera,
  project,
} from './overlayInteraction.js'

const SUMMARY_CODE_MAP = {
  earthwork: 'earthwork_volume',
  building_area: 'building_area',
  retaining_wall: 'retaining_wall',
  wall_length: 'wall_length',
  wall_material_qty: 'wall_material_qty',
}

/**
 * 施工挡墙铺在下层、设计挡墙铺在上层，避免大面挡住条带。
 *
 * @param {Array} features - 挡墙 GeoJSON features
 * @returns {Array} 排序后的 features
 */
function sortWallOverlayFeatures(features) {
  const order = { constructionWall: 0, designWall: 1 }
  return [...features].sort((a, b) => {
    const oa = order[a.properties?.featureType] ?? 0
    const ob = order[b.properties?.featureType] ?? 0
    return oa - ob
  })
}

// ── 钢筋层切换 ──
/**
 * 把 potree 输出目录转成 metadata.json 地址。
 *
 * @param {string|undefined|null} file - output_files 条目
 * @returns {string|null} metadata.json 地址
 */
const _toMetadataUrl = (file) => {
  if (!file) return null
  const base = String(file).replace(/\/+$/, '')
  return base.endsWith('/metadata.json') ? base : `${base}/metadata.json`
}

/**
 * 把 potree 条目的 output_files 按钢筋层解析为 metadata URL 组。
 *
 * 约定：output_files[0] 为「上部」，output_files[1] 为「下部」。
 *
 * @param {object|null|undefined} potreeEntry - foundationData.potree
 * @param {'top'|'bottom'|'all'} layer - 钢筋层
 * @returns {string[]} metadata URL 组
 */
const getFoundationRebarPointCloudUrls = (potreeEntry, layer = 'top') => {
  const files = potreeEntry?.output_files
  if (Array.isArray(files) && files.length) {
    const indexes = layer === 'all' ? [0, 1] : [layer === 'bottom' ? 1 : 0]
    return indexes
      .map((i) => files[i] ?? files[0])
      .filter(Boolean)
      .map(_toMetadataUrl)
      .filter(Boolean)
  }
  const fallback = FOUNDATION_POINT_CLOUD_URL
  return fallback ? [fallback] : []
}

/**
 * 管理 9 类指标图层的加载、点击与清理。
 *
 * @param {object} options - 依赖
 * @param {() => object|null} options.getViewer - 取 Potree Viewer
 * @param {() => number} options.getSceneGroundZ - 点云地面 Z
 * @param {object} options.popupApi - 测量弹框 API
 * @param {() => object} options.getRoadData - 规范化图层数据
 * @param {() => object|null} options.getGroupedData - 聚合接口数据
 * @param {() => object|null} options.getFoundationData - 风机基础条目
 * @param {() => string} options.getEntityDisplayName - 当前实体展示名
 * @param {(urls: string[], cb?: () => void) => Promise<void>} [options.loadPointCloudGroup] - 切云组（组相同直接回调）
 * @param {() => 'top'|'bottom'|'all'} [options.getRebarLayer] - 当前钢筋层
 * @param {() => string|null} [options.getSelectedIndicator] - 当前指标（防竞态）
 * @param {() => boolean} [options.getSplitCompareActive] - 分屏中为 true
 * @returns {object} 图层 API
 */
export function useIndicatorLayers(options) {
  const {
    getViewer,
    getSceneGroundZ,
    popupApi,
    getRoadData,
    getGroupedData,
    getFoundationData,
    getEntityDisplayName,
    // ── 钢筋层切换 ──
    loadPointCloudGroup,
    getRebarLayer,
    getSelectedIndicator,
    getSplitCompareActive,
  } = options

  const indicatorLegend = ref(null)

  let widthMeasures = []
  let widthClickBinding = null
  let widthRebuildTimer = null
  let widthFeatureCenters = []

  let thicknessSpheres = []
  let thicknessClickBinding = null
  let thicknessFeatureCenters = []

  let pathOffsetMeshes = []
  let earthworkMeshObjects = []
  let earthBgClickBinding = null
  let centerLineObjects = []

  let longitudinalHandle = null
  let longitudinalClickBinding = null
  let longitudinalFeatureCenters = []

  let foundationDimensionObjects = []
  let foundationRebarObjects = []
  let rebarClickBinding = null

  // ── 土石方填挖方气泡窗 ────────────────────────────────────
  /**
   * 气泡窗状态：visible / 屏幕坐标 / 类型 / 标签 / 预格式化数值文本。
   * valueText 由 openEarthworkZone 拼好，模板直接渲染即可。
   */
  const earthworkZone = ref({
    visible: false,
    x: 0,
    y: 0,
    type: '',
    label: '',
    valueText: '-',
  })
  let zoneTagCenter = null
  let zoneTagAnimId = null

  /**
   * 停止土石方气泡的 rAF 跟随。
   *
   * @returns {void}
   */
  const stopZoneTagTracking = () => {
    if (zoneTagAnimId == null) return
    cancelAnimationFrame(zoneTagAnimId)
    zoneTagAnimId = null
  }

  /**
   * 让土石方气泡跟随一个世界坐标点移动（复用 index2.vue 的 tick 逻辑）。
   *
   * @param {import('three').Vector3} worldPos - 填挖方区域质心
   * @returns {void}
   */
  const startZoneTagTracking = (worldPos) => {
    zoneTagCenter = worldPos
    stopZoneTagTracking()
    /**
     * 每帧把质心投影到屏幕，刷新气泡位置。
     *
     * @returns {void}
     */
    const tick = () => {
      const viewer = getViewer()
      if (!viewer || !earthworkZone.value.visible || !zoneTagCenter) return
      const cam = getActiveCamera(viewer)
      if (!cam) return
      const gl = viewer.renderer.domElement
      const r = gl.getBoundingClientRect()
      const p = project(zoneTagCenter, cam, r.width, r.height)
      if (!p.behind) {
        earthworkZone.value.x = r.left + p.x
        earthworkZone.value.y = r.top + p.y - 90
      }
      zoneTagAnimId = requestAnimationFrame(tick)
    }
    zoneTagAnimId = requestAnimationFrame(tick)
  }

  /**
   * 关闭土石方气泡并停止跟随。
   *
   * @returns {void}
   */
  const closeEarthworkZone = () => {
    stopZoneTagTracking()
    zoneTagCenter = null
    earthworkZone.value.visible = false
  }

  /**
   * 打开土石方气泡：优先体积（m³），兜底面积（m²）。
   *
   * @param {object} zone - 命中区域（{ ...properties, geometry }）
   * @param {number} [screenX] - 点击屏幕 X
   * @param {number} [screenY] - 点击屏幕 Y
   * @returns {void}
   */
  const openEarthworkZone = (zone, screenX, screenY) => {
    const type = zone?.type ?? zone?.featureType ?? zone?.zoneType ?? ''
    const isCut = type === 'cut' || type === 'excavation' || type === '挖方'
    const label = zone?.label ?? (isCut ? '挖方' : '填方')

    let value = null
    let unit = ''
    if (zone?.volume != null) {
      value = zone.volume
      unit = zone.volumeUnit ?? zone.unit ?? 'm³'
    } else if (zone?.volumeValue != null) {
      value = zone.volumeValue
      unit = zone.volumeUnit ?? zone.unit ?? 'm³'
    } else if (zone?.value != null) {
      value = zone.value
      unit = zone.unit ?? 'm³'
    } else if (zone?.area != null) {
      value = zone.area
      unit = zone.areaUnit ?? zone.unit ?? 'm²'
    }

    let valueText = '-'
    if (value != null && value !== '') {
      const n = Number(value)
      const text = Number.isFinite(n) ? n.toFixed(2) : String(value)
      valueText = unit ? `${text} ${unit}` : text
    }

    earthworkZone.value = {
      visible: true,
      x: screenX ?? 0,
      y: (screenY ?? 0) - 90,
      type: isCut ? 'cut' : 'fill',
      label,
      valueText,
    }

    const center = computeFeatureCenter({ geometry: zone?.geometry })
    if (center) startZoneTagTracking(center)
  }

  /**
   * 绑定 canvas「按下 → 单击」空白关闭气泡；拖动超过 5px 不关闭。
   *
   * @param {HTMLCanvasElement} gl - 渲染画布
   * @returns {void}
   */
  const bindEarthworkBgClick = (gl) => {
    if (earthBgClickBinding) earthBgClickBinding.unbind()
    let downX = 0
    let downY = 0
    const onDown = (e) => {
      downX = e.clientX
      downY = e.clientY
    }
    const onClick = (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return
      closeEarthworkZone()
    }
    gl.addEventListener('mousedown', onDown)
    gl.addEventListener('click', onClick)
    earthBgClickBinding = {
      unbind() {
        gl.removeEventListener('mousedown', onDown)
        gl.removeEventListener('click', onClick)
      },
    }
  }

  /**
   * 打开采样点锚点弹框，并跟踪最近 feature 中心。
   *
   * @param {object} params - 弹框参数
   * @param {MouseEvent} params.event - 点击事件
   * @param {object} params.cam - 相机
   * @param {DOMRect} params.rect - 画布矩形
   * @param {string} params.indicator - 指标值
   * @param {object|null} params.stats - 对比指标
   * @param {object} params.props - feature properties
   * @param {Array} params.centers - 候选锚点
   * @returns {void}
   */
  const openSurveyHitPopup = (params) => {
    const { event, cam, rect, indicator, stats, props, centers } = params
    popupApi.measurePopup.value = {
      visible: true,
      x: event.clientX,
      y: event.clientY,
      indicator,
      stats,
      feature: { properties: props },
    }
    const nearest = findNearestCenter(
      centers,
      event.clientX,
      event.clientY,
      cam,
      rect,
    )
    if (nearest) popupApi.startTracking(nearest)
  }

  /**
   * 绑定宽度 / 厚度这类「命中 properties + 最近中心」的点击。
   *
   * @param {object} spec - 命中配置
   * @param {function} spec.hitTest - overlay hitTest
   * @param {string} spec.indicator - 指标值
   * @param {() => object|null} spec.getStats - 对比数据
   * @param {() => Array} spec.getCenters - 锚点列表
   * @returns {{unbind: function}|null} 解绑句柄
   */
  const bindSurveyLayerClick = (spec) => {
    const viewer = getViewer()
    const gl = viewer?.renderer?.domElement
    if (!gl) return null
    return bindOverlayClick(gl, {
      getViewer,
      requireCamera: true,
      hitTest: spec.hitTest,
      onHit: (props, event, ctx) => openSurveyHitPopup({
        event,
        cam: ctx.cam,
        rect: ctx.rect,
        indicator: spec.indicator,
        stats: spec.getStats(),
        props,
        centers: spec.getCenters(),
      }),
      onMiss: () => popupApi.close(),
    })
  }

  /**
   * 取指标图例所需的图层数据。
   *
   * @param {string} indicator - 对比指标值
   * @returns {object|Array|null} 土石方为 cutFillZones，其余为 GeoJSON
   */
  const resolveLegendData = (indicator) => {
    if (indicator === 'earthwork') {
      return buildEarthworkData(getGroupedData())?.cutFillZones ?? null
    }
    if (WALL_LAYER_INDICATORS.has(indicator)) {
      return getRoadData().wall_overlay?.geojson ?? null
    }
    return getRoadData()[indicator]?.geojson ?? null
  }

  /**
   * 汇总类指标的对比数据。
   *
   * @param {string} indicator - 指标值
   * @returns {object|null} 对比指标
   */
  const getSummaryStats = (indicator) => {
    const road = getRoadData()
    if (indicator === 'center_offset') {
      const props = road.center_offset?.geojson?.features?.[0]?.properties
      if (props) {
        return {
          ...props,
          unit: props.unit
            ?? road.center_offset?.comparisonIndicators?.[0]?.unit
            ?? null,
        }
      }
      return road.center_offset?.comparisonIndicators?.[0] ?? null
    }
    if (indicator === 'path_offset') {
      return road.path_offset?.comparisonIndicators?.[0] ?? null
    }
    const code = SUMMARY_CODE_MAP[indicator]
    if (!code) return null
    return getGroupedData()?.[code]?.comparisonIndicators ?? null
  }

  /**
   * 打开画布中部白色结果卡。
   *
   * @param {string} indicator - 指标值
   * @returns {void}
   */
  const showSummaryCard = (indicator) => {
    const stats = getSummaryStats(indicator)
    if (!stats) return
    popupApi.measurePopup.value = {
      visible: true,
      x: 0,
      y: 0,
      indicator,
      stats,
      feature: null,
      placement: 'center',
      sampleName: getEntityDisplayName(),
    }
  }

  /**
   * 延迟重建宽度线，等点云节点补齐后再贴地。
   *
   * @param {object} geojson - 宽度 GeoJSON
   * @returns {void}
   */
  const scheduleWidthRebuild = (geojson) => {
    widthRebuildTimer = setTimeout(async () => {
      widthRebuildTimer = null
      if (!getViewer() || !geojson?.features?.length) return
      await waitForPointCloudReady(3000)
      const viewer = getViewer()
      if (!viewer) return
      disposeWidthMeasures(widthMeasures, viewer)
      widthMeasures = buildWidthMeasures(
        geojson,
        viewer,
        getSceneGroundZ(),
        3,
        0.5,
      )
    }, 3000)
  }

  /**
   * 铺设道路宽度线段并绑定点选。
   *
   * @param {object} geojson - 宽度 GeoJSON
   * @returns {Promise<void>}
   */
  const loadWidthLines = async (geojson) => {
    if (!getViewer() || !geojson?.features?.length) return
    await waitForPointCloudReady(5000)
    const viewer = getViewer()
    if (!viewer) return
    widthMeasures = buildWidthMeasures(
      geojson,
      viewer,
      getSceneGroundZ(),
      3,
      0.5,
    )
    widthFeatureCenters = geojson.features.map((f) => computeFeatureCenter(f))
    widthClickBinding = bindSurveyLayerClick({
      indicator: 'road_width',
      getStats: () => getRoadData().width?.comparisonIndicators?.[0] ?? null,
      getCenters: () => widthFeatureCenters,
      hitTest: (event, { cam, rect }) => hitTestWidthMeasures(
        widthMeasures,
        event.clientX - rect.left,
        event.clientY - rect.top,
        cam,
        rect,
      ),
    })
    scheduleWidthRebuild(geojson)
  }

  /**
   * 清理宽度线段与点击。
   *
   * @returns {void}
   */
  const clearWidthLines = () => {
    if (widthRebuildTimer !== null) {
      clearTimeout(widthRebuildTimer)
      widthRebuildTimer = null
    }
    widthClickBinding?.unbind()
    widthClickBinding = null
    widthFeatureCenters = []
    disposeWidthMeasures(widthMeasures, getViewer())
    widthMeasures = []
    popupApi.close()
  }

  /**
   * 铺设厚度球体并绑定点选。
   *
   * @param {object} geojson - 厚度 GeoJSON
   * @returns {void}
   */
  const loadThicknessSpheres = (geojson) => {
    const viewer = getViewer()
    if (!viewer || !geojson?.features?.length) return
    thicknessSpheres = buildThicknessSpheres(geojson, viewer)
    thicknessFeatureCenters = geojson.features.map((f) =>
      computeFeatureCenter(f),
    )
    thicknessClickBinding = bindSurveyLayerClick({
      indicator: 'road_thickness',
      getStats: () => getRoadData().thickness?.comparisonIndicators?.[0]
        ?? null,
      getCenters: () => thicknessFeatureCenters,
      hitTest: (event, { cam, rect }) => hitTestThicknessSpheres(
        thicknessSpheres,
        event.clientX - rect.left,
        event.clientY - rect.top,
        cam,
        rect,
      ),
    })
  }

  /**
   * 清理厚度球体与点击。
   *
   * @returns {void}
   */
  const clearThicknessSpheres = () => {
    thicknessClickBinding?.unbind()
    thicknessClickBinding = null
    thicknessFeatureCenters = []
    disposeThicknessSpheres(thicknessSpheres, getViewer())
    thicknessSpheres = []
    popupApi.close()
  }

  /**
   * 铺设路径偏移面。
   *
   * @param {object} geojson - 路径偏移 GeoJSON
   * @returns {void}
   */
  const loadPathOffsetMeshes = (geojson) => {
    const viewer = getViewer()
    if (!viewer || !geojson?.features?.length) return
    pathOffsetMeshes = buildPathOffsetMeshes(geojson, viewer, {
      onFeatureClick: (feature, screenX, screenY) => {
        popupApi.measurePopup.value = {
          visible: true,
          x: screenX,
          y: screenY,
          indicator: 'path_offset',
          stats: getRoadData().path_offset?.comparisonIndicators?.[0] ?? null,
          feature,
        }
      },
    })
  }

  /**
   * 把挡墙叠图面片铺到 Potree overlay canvas。
   *
   * @returns {void}
   */
  const loadWallOverlayMeshes = () => {
    const geojson = getRoadData().wall_overlay?.geojson
    const viewer = getViewer()
    if (!viewer || !geojson?.features?.length) return
    pathOffsetMeshes = buildPathOffsetMeshes(
      { ...geojson, features: sortWallOverlayFeatures(geojson.features) },
      viewer,
      { allowedLabels: null, showAreaLabel: false },
    )
  }

  /**
   * 清理路径偏移 / 挡墙面片。
   *
   * @returns {void}
   */
  const clearPathOffsetMeshes = () => {
    disposePathOffsetMeshes(pathOffsetMeshes, getViewer())
    pathOffsetMeshes = []
    popupApi.close()
  }

  /**
   * 铺设土石方面，等待点云就绪后再绘制；点击填挖方区域弹气泡窗。
   *
   * @param {Array} cutFillZones - 填挖方面
   * @returns {Promise<void>}
   */
  const loadEarthworkMeshes = async (cutFillZones) => {
    const viewer = getViewer()
    if (!viewer || !cutFillZones?.length) return

    // 等点云加载完成，保证贴地高度与 sceneGroundZ 就绪
    await waitForPointCloudReady(3000)
    const v = getViewer()
    if (!v) return

    // 画布空白点击关闭气泡（拖动不关闭）
    bindEarthworkBgClick(v.renderer.domElement)

    earthworkMeshObjects = buildEarthworkMeshes(cutFillZones, v, {
      onZoneClick: (zone, screenX, screenY) => {
        openEarthworkZone(zone, screenX, screenY)
      },
    })
  }

  /**
   * 清理土石方面、背景点击与气泡窗。
   *
   * @returns {void}
   */
  const clearEarthworkMeshes = () => {
    earthBgClickBinding?.unbind()
    earthBgClickBinding = null
    disposeEarthworkMeshes(earthworkMeshObjects, getViewer())
    earthworkMeshObjects = []
    closeEarthworkZone()
  }

  /**
   * 铺设道路中心线。
   *
   * @param {object} geojson - 中心线 GeoJSON
   * @returns {void}
   */
  const loadCenterLines = (geojson) => {
    const viewer = getViewer()
    if (!viewer || !geojson?.features?.length) return
    centerLineObjects = buildCenterLines(geojson, viewer, CENTER_LINE_COLORS)
  }

  /**
   * 清理道路中心线。
   *
   * @returns {void}
   */
  const clearCenterLines = () => {
    disposeCenterLines(centerLineObjects, getViewer())
    centerLineObjects = []
  }

  /**
   * 铺设纵断高程点线并绑定点选。
   *
   * @param {object} geojson - 纵断高程 GeoJSON
   * @returns {void}
   */
  const loadLongitudinalElevation = (geojson) => {
    const viewer = getViewer()
    if (!viewer || !geojson?.features?.length) return
    longitudinalHandle = buildLongitudinalElevationLines(
      viewer,
      geojson.features,
    )
    longitudinalFeatureCenters = geojson.features.map((f) =>
      computeFeatureCenter(f),
    )
    longitudinalClickBinding = bindSurveyLayerClick({
      indicator: 'longitudinal_elevation',
      getStats: () =>
        getRoadData().longitudinal_elevation?.comparisonIndicators?.[0]
        ?? null,
      getCenters: () => longitudinalFeatureCenters,
      hitTest: (event, { viewer: v, downX, downY }) =>
        hitTestLongitudinalElevationPoints(
          v,
          longitudinalHandle,
          event,
          downX,
          downY,
        ),
    })
  }

  /**
   * 清理纵断高程与点击。
   *
   * @returns {void}
   */
  const clearLongitudinalElevation = () => {
    longitudinalClickBinding?.unbind()
    longitudinalClickBinding = null
    longitudinalFeatureCenters = []
    disposeLongitudinalElevationLines(getViewer(), longitudinalHandle)
    longitudinalHandle = null
    popupApi.close()
  }

  /**
   * 风机基坑尺寸线。
   *
   * @returns {void}
   */
  const loadDimensionLayer = () => {
    const entry = getFoundationData()?.dimension
    const viewer = getViewer()
    if (!entry || !viewer) return
    foundationDimensionObjects = buildFoundationDimensionMeshes(
      entry.geometry,
      viewer,
      {
        onFeatureClick: (_feature, screenX, screenY) => {
          popupApi.measurePopup.value = {
            visible: true,
            x: screenX,
            y: screenY,
            indicator: 'foundation_dimension',
            stats: null,
            feature: entry,
            placement: 'anchor',
            sampleName: getEntityDisplayName(),
          }
        },
      },
    )
  }

  /**
   * 清理基坑尺寸线。
   *
   * @returns {void}
   */
  const clearFoundationDimensionMeshes = () => {
    disposeFoundationDimensionMeshes(foundationDimensionObjects, getViewer())
    foundationDimensionObjects = []
    popupApi.close()
  }

  /**
   * 钢筋矢量与点选。
   *
   * @param {object} entry - rebar 指标条目
   * @param {'top'|'bottom'|'all'} [layer] - 钢筋层，缺省 all
   * @returns {void}
   */
  const loadFoundationRebarLines = (entry, layer = 'all') => {
    const viewer = getViewer()
    if (!viewer) return
    const geometry = (entry?.geometry ?? []).filter(
      (item) => layer === 'all' || item?.properties?.layer === layer,
    )
    if (!geometry.length) return
    foundationRebarObjects = buildRebarLines(geometry, viewer, {
      color: '#20E06A',
      opacity: 1,
    })
    if (!foundationRebarObjects.length) return
    const gl = viewer.renderer.domElement
    rebarClickBinding = bindOverlayClick(gl, {
      getViewer,
      hitTest: (event, { viewer: v, rect }) => hitTestRebarLines(
        foundationRebarObjects,
        v,
        event.clientX,
        event.clientY,
        rect,
      ),
      onHit: (hit, event) => {
        popupApi.measurePopup.value = {
          visible: true,
          x: event.clientX,
          y: event.clientY,
          indicator: 'rebar',
          stats: entry.comparisonIndicators ?? null,
          feature: { properties: hit.properties },
        }
        popupApi.startTracking(hit.center)
      },
      onMiss: () => popupApi.close(),
    })
  }

  /**
   * 切到指定钢筋层：清旧线 → 切点云（组相同直接回调）→ 重画钢筋线。
   *
   * @param {'top'|'bottom'|'all'} layer - 目标层
   * @returns {Promise<void>}
   */
  const setFoundationRebarLayer = async (layer) => {
    const fd = getFoundationData()
    const entry = fd?.rebar
    if (!entry) return

    clearFoundationRebarLines()

    const urls = getFoundationRebarPointCloudUrls(fd.potree, layer)
    if (!urls.length) return

    if (!loadPointCloudGroup || getSplitCompareActive?.()) {
      loadFoundationRebarLines(entry, layer)
      return
    }

    await loadPointCloudGroup(urls, () => {
      if (getSelectedIndicator?.() && getSelectedIndicator() !== 'rebar') return
      loadFoundationRebarLines(entry, layer)
    })
  }

  /**
   * 按当前钢筋层铺设钢筋矢量；必要时先确保点云层一致。
   *
   * @returns {void}
   */
  const loadRebarLayer = () => {
    const fd = getFoundationData()
    const entry = fd?.rebar
    if (!entry?.geometry?.length) return
    const layer = getRebarLayer?.() ?? 'top'
    const urls = getFoundationRebarPointCloudUrls(fd.potree, layer)
    if (!loadPointCloudGroup || !urls.length || getSplitCompareActive?.()) {
      loadFoundationRebarLines(entry, layer)
      return
    }
    loadPointCloudGroup(urls, () => {
      if (getSelectedIndicator?.() && getSelectedIndicator() !== 'rebar') return
      loadFoundationRebarLines(entry, layer)
    })
  }

  /**
   * 清理钢筋线与点击。
   *
   * @returns {void}
   */
  const clearFoundationRebarLines = () => {
    rebarClickBinding?.unbind()
    rebarClickBinding = null
    disposeRebarLines(foundationRebarObjects, getViewer())
    foundationRebarObjects = []
    popupApi.close()
  }

  /**
   * 清理所有叠加层（含土石方气泡窗）。
   *
   * @returns {void}
   */
  const clearAllLayers = () => {
    clearWidthLines()
    clearCenterLines()
    clearThicknessSpheres()
    clearPathOffsetMeshes()
    clearEarthworkMeshes()
    clearLongitudinalElevation()
    clearFoundationDimensionMeshes()
    clearFoundationRebarLines()
    popupApi.close()
    closeEarthworkZone()
    indicatorLegend.value = null
  }

  /**
   * 按指标铺对应图层；手选指标只换图层，不卸点云。
   *
   * @param {string|null} val - 指标值
   * @returns {void}
   */
  const applyIndicatorLayers = (val) => {
    clearAllLayers()
    popupApi.close()
    if (!val) return
    const road = getRoadData()
    indicatorLegend.value = buildIndicatorLegend(val, resolveLegendData(val))
    if (val === 'road_width') loadWidthLines(road.width?.geojson)
    else if (val === 'road_thickness' || val === 'thickness') {
      loadThicknessSpheres(road.thickness?.geojson)
    } else if (val === 'longitudinal_elevation') {
      if (road.longitudinal_elevation?.geojson) {
        loadLongitudinalElevation(road.longitudinal_elevation.geojson)
      }
    } else if (val === 'center_offset') {
      if (road.center_offset?.geojson) loadCenterLines(road.center_offset.geojson)
      showSummaryCard('center_offset')
    } else if (val === 'path_offset') {
      if (road.path_offset?.geojson) loadPathOffsetMeshes(road.path_offset.geojson)
      showSummaryCard('path_offset')
    } else if (val === 'earthwork') {
      const earthData = buildEarthworkData(getGroupedData())
      if (earthData?.cutFillZones?.length) loadEarthworkMeshes(earthData.cutFillZones)
      showSummaryCard('earthwork')
    } else if (val === 'dimension') loadDimensionLayer()
    else if (val === 'rebar') loadRebarLayer()
    else if (val === 'building_area' || val === 'retaining_wall') showSummaryCard(val)
    else if (WALL_LAYER_INDICATORS.has(val)) {
      loadWallOverlayMeshes()
      if (val !== 'wall_overlay') showSummaryCard(val)
    }
  }

  return {
    indicatorLegend,
    // ── 土石方填挖方气泡窗 ──
    earthworkZone,
    closeEarthworkZone,
    clearAllLayers,
    applyIndicatorLayers,
    // ── 钢筋层切换 ──
    setFoundationRebarLayer,
  }
}