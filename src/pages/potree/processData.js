/**
 * 工序成果接口适配：解析 callBackDTOList，组图层 GeoJSON 与土石方数据。
 */

/** 点云兜底地址。道路模块不使用。 */
export const FOUNDATION_POINT_CLOUD_URL =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04011260114/metadata.json'

/** 无点云时的轻提示 */
export const EMPTY_CLOUD_HINT = '当前工序暂无点云'

/** geometry type 映射（用于构建 GeoJSON feature） */
const GEOM_TYPE_MAP = {
  width: 'LineString',
  thickness: 'Point',
  longitudinal_elevation: 'Point',
  center_offset: 'LineString',
  path_offset: 'Polygon',
  wall_overlay: 'Polygon',
}

/** 面状指标：按 coordinates 嵌套深度区分 Polygon / MultiPolygon */
const POLYGON_CODES = new Set(['path_offset', 'wall_overlay'])

/** 挡墙工序指标：长度卡 / 工程量卡都要同时铺挡墙叠图 */
export const WALL_LAYER_INDICATORS = new Set([
  'wall_length',
  'wall_material_qty',
  'wall_overlay',
])

/**
 * code → 第四个下拉框选项映射（potree 不出现在下拉框中）
 */
export const INDICATOR_CODE_TO_OPTION = {
  width: { label: '宽度', value: 'road_width' },
  thickness: { label: '厚度', value: 'road_thickness' },
  longitudinal_elevation: { label: '纵断高程', value: 'longitudinal_elevation' },
  center_offset: { label: '长度', value: 'center_offset' },
  path_offset: { label: '路径偏移', value: 'path_offset' },
  earthwork_volume: { label: '土石方', value: 'earthwork' },
  struct_dim: { label: '基坑尺寸', value: 'dimension' },
  rebar: { label: '钢筋质量', value: 'rebar' },
  building_area: { label: '建筑面积', value: 'building_area' },
  retaining_wall: { label: '挡墙', value: 'retaining_wall' },
  wall_length: { label: '长度', value: 'wall_length' },
  wall_material_qty: { label: '材料工程量', value: 'wall_material_qty' },
  wall_overlay: { label: '挡墙叠图', value: 'wall_overlay' },
}

/**
 * 从接口响应中取出 callBackDTOList 或 fd_param 分组。
 *
 * @param {object|null|undefined} responseData - 接口或 mock 原始响应
 * @returns {Array} 分组列表
 */
function extractCallbackGroups(responseData) {
  const candidates = [responseData, responseData?.data, responseData?.data?.data]
  for (const source of candidates) {
    const list = source?.data?.processCurrentData?.callBackDTOList
      ?? source?.processCurrentData?.callBackDTOList
    if (Array.isArray(list)) return list
    const fd = source?.data?.fd_param ?? source?.fd_param
    if (Array.isArray(fd) && fd.length) return [fd]
  }
  return []
}

/**
 * 把 output_files 中的目录规范成 metadata.json 地址。
 *
 * @param {string} potreeFile - 原始文件或目录地址
 * @returns {string} metadata.json 地址
 */
function toMetadataUrl(potreeFile) {
  const base = potreeFile.replace(/\/+$/, '')
  return base.endsWith('/metadata.json') ? base : `${base}/metadata.json`
}

/**
 * 从分组中解析 potree metadata.json 地址。
 * 默认取 output_files 中最后一个有效地址。
 *
 * @param {Array} groups - callBackDTOList 分组
 * @returns {string|null} 点云地址
 */
function extractPotreeUrl(groups) {
  for (const group of groups) {
    if (!Array.isArray(group)) continue
    const potreeEntry = group.find((entry) => entry?.code === 'potree')
    if (!potreeEntry) continue
    const files = (potreeEntry.output_files ?? []).filter(
      (file) => typeof file === 'string' && file.trim(),
    )
    const potreeFile = files[files.length - 1]
    if (!potreeFile) continue
    return toMetadataUrl(potreeFile)
  }
  return null
}

/**
 * 按 code 聚合非 potree 指标。
 *
 * @param {Array} groups - callBackDTOList 分组
 * @returns {object} code → 指标数据
 */
function groupIndicatorEntries(groups) {
  const dataGroup = groups.find((group) =>
    Array.isArray(group)
    && group.some((entry) => entry?.code && entry.code !== 'potree'),
  ) ?? []
  const grouped = {}
  for (const entry of dataGroup) {
    if (!entry?.code || entry.code === 'potree') continue
    grouped[entry.code] = {
      code: entry.code,
      name: entry.name,
      comparisonIndicators: entry.comparisonIndicators ?? null,
      volumeSummary: entry.volumeSummary ?? null,
      geometry: entry.geometry ?? [],
      output_files: entry.output_files ?? [],
    }
  }
  return grouped
}

/**
 * 解析工序成果：点云地址 + 按 code 聚合的指标。
 *
 * @param {object|null|undefined} responseData - 接口或 mock 响应
 * @returns {{grouped: object, potreeUrl: string|null}} 解析结果
 */
export function parseApiData(responseData) {
  const groups = extractCallbackGroups(responseData)
  return {
    grouped: groupIndicatorEntries(groups),
    potreeUrl: extractPotreeUrl(groups),
  }
}

/**
 * 按 coordinates 嵌套深度判断面状 geometry 类型。
 *
 * @param {string} code - 指标 code
 * @param {string} geomType - 默认 geometry 类型
 * @param {Array} coordinates - 坐标
 * @returns {string} Polygon 或 MultiPolygon 或原类型
 */
function resolveGeometryType(code, geomType, coordinates) {
  if (!POLYGON_CODES.has(code)) return geomType
  return typeof coordinates?.[0]?.[0]?.[0] === 'number'
    ? 'Polygon'
    : 'MultiPolygon'
}

/**
 * 把单条 geometry 转成 GeoJSON Feature。
 *
 * @param {string} code - 指标 code
 * @param {string} geomType - 默认 geometry 类型
 * @param {object} item - 含 coordinates / properties 的条目
 * @returns {object} GeoJSON Feature
 */
function buildGeoJsonFeature(code, geomType, item) {
  return {
    type: 'Feature',
    geometry: {
      type: resolveGeometryType(code, geomType, item.coordinates),
      coordinates: item.coordinates,
    },
    properties: item.properties ?? {},
  }
}

/**
 * grouped → 按 code 索引的规范化 GeoJSON 数据。
 *
 * @param {object} grouped - 按 code 聚合的指标
 * @returns {object} 图层数据
 */
export function buildRoadData(grouped) {
  const result = {}
  for (const [code, entry] of Object.entries(grouped)) {
    if (code === 'potree') continue
    const geomType = GEOM_TYPE_MAP[code]
    if (!geomType) continue
    result[code] = {
      comparisonIndicators: entry.comparisonIndicators
        ? [entry.comparisonIndicators]
        : [],
      geojson: {
        type: 'FeatureCollection',
        features: (entry.geometry ?? []).map((item) =>
          buildGeoJsonFeature(code, geomType, item),
        ),
      },
    }
  }
  return result
}

/**
 * grouped → 土石方数据，供 buildEarthworkMeshes 使用。
 *
 * @param {object|null|undefined} grouped - 按 code 聚合的指标
 * @returns {object|null} 土石方图层数据
 */
export function buildEarthworkData(grouped) {
  const entry = grouped?.earthwork_volume
  if (!entry) return null
  return {
    cutFillZones: (entry.geometry ?? []).map((item) => ({
      ...item.properties,
      geometry: { type: 'Polygon', coordinates: item.coordinates },
    })),
    volumeSummary: entry.volumeSummary,
    comparisonIndicators: entry.comparisonIndicators
      ? [entry.comparisonIndicators]
      : [],
  }
}

/**
 * 由聚合数据派生对比指标下拉选项，potree 不出现。
 *
 * @param {object|null|undefined} grouped - 按 code 聚合的指标
 * @returns {Array<{label: string, value: string}>} 下拉选项
 */
export function buildIndicatorOptions(grouped) {
  if (!grouped) return []
  return Object.keys(grouped)
    .filter((code) => code !== 'potree' && INDICATOR_CODE_TO_OPTION[code])
    .map((code) => INDICATOR_CODE_TO_OPTION[code])
}

/**
 * 风机基础图层所需的 dimension / rebar / earthwork 条目。
 *
 * @param {object} grouped - 按 code 聚合的指标
 * @returns {{earthwork: object|null, dimension: object|null, rebar: object|null}}
 */
export function buildFoundationData(grouped) {
  return {
    earthwork: grouped.earthwork_volume ?? null,
    dimension: grouped.struct_dim ?? null,
    rebar: grouped.rebar ?? null,
  }
}
