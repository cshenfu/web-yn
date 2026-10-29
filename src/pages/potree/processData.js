/**
 * 工序成果接口适配：解析 callBackDTOList，组图层 GeoJSON 与土石方数据。
 */

/** 点云兜底地址。道路模块不使用。 */
export const FOUNDATION_POINT_CLOUD_URL =
  'https://yn-rustfs.wh-ge.com/yunnan-public/F04011260114/metadata.json'

/** 无点云时的轻提示 */
export const EMPTY_CLOUD_HINT = '当前工序暂无点云'

const GEOM_TYPE_MAP = {
  width: 'LineString',
  thickness: 'Point',
  longitudinal_elevation: 'Point',
  center_offset: 'LineString',
  path_offset: 'Polygon',
  wall_overlay: 'Polygon',
}

const POLYGON_CODES = new Set(['path_offset', 'wall_overlay'])

export const WALL_LAYER_INDICATORS = new Set([
  'wall_length',
  'wall_material_qty',
  'wall_overlay',
])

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
 * 取 processCurrentData 的 callBackDTOList 或旧 fd_param 分组。
 *
 * @param {object|null|undefined} responseData - 接口或 mock 响应
 * @returns {Array} 二维/一维分组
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
 * 目录 → metadata.json 地址。
 *
 * @param {string} potreeFile - 原始目录
 * @returns {string} metadata.json 地址
 */
function toMetadataUrl(potreeFile) {
  const base = potreeFile.replace(/\/+$/, '')
  return base.endsWith('/metadata.json') ? base : `${base}/metadata.json`
}

/**
 * 取 potree.output_files 最后一个有效地址，供默认点云渲染。
 * 钢筋层切云仍按索引取 [0]/[1]，不走这里。
 *
 * @param {string[]|undefined|null} files - 原始目录数组
 * @returns {string|null} metadata.json 地址
 */
function pickLastPotreeUrl(files) {
  if (!Array.isArray(files) || !files.length) return null
  return toMetadataUrl(files[files.length - 1])
}

/**
 * 把 callBackDTOList 拍平并按 code 聚合。
 *
 * 关键：potree 不再丢弃。
 * grouped.potree.output_files 保留原始目录数组（供钢筋层按索引取）。
 *
 * @param {Array} groups - 二维/一维分组
 * @returns {object} 按 code 聚合的指标
 */
function collectGroups(groups) {
  const grouped = {}
  for (const entry of groups.flat(Infinity)) {
    if (!entry?.code) continue

    if (entry.code === 'potree') {
      const files = (entry.output_files ?? []).filter(
        (f) => typeof f === 'string' && f.trim(),
      )
      if (!grouped.potree) {
        grouped.potree = {
          code: 'potree',
          name: entry.name,
          output_files: files.slice(),
          geometry: [],
          comparisonIndicators: null,
        }
      }
      continue
    }

    if (grouped[entry.code]) continue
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
 * 解析工序成果。
 * 默认点云取 potree.output_files 最后一条；钢筋层切云仍用完整列表。
 *
 * @param {object|null|undefined} responseData - 接口或 mock 响应
 * @returns {{grouped: object, potreeUrl: string|null}}
 */
export function parseApiData(responseData) {
  const groups = extractCallbackGroups(responseData)
  const grouped = collectGroups(groups)
  return { grouped, potreeUrl: pickLastPotreeUrl(grouped.potree?.output_files) }
}

/**
 * 面状指标 Polygon / MultiPolygon 判断。
 */
function resolveGeometryType(code, geomType, coordinates) {
  if (!POLYGON_CODES.has(code)) return geomType
  return typeof coordinates?.[0]?.[0]?.[0] === 'number'
    ? 'Polygon'
    : 'MultiPolygon'
}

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
 * grouped → 土石方数据。
 *
 * @param {object|null|undefined} grouped - 按 code 聚合的指标
 * @returns {object|null}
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
 * 对比指标下拉选项。
 *
 * @param {object|null|undefined} grouped
 * @returns {Array<{label: string, value: string}>}
 */
export function buildIndicatorOptions(grouped) {
  if (!grouped) return []
  return Object.keys(grouped)
    .filter((code) => code !== 'potree' && INDICATOR_CODE_TO_OPTION[code])
    .map((code) => INDICATOR_CODE_TO_OPTION[code])
}

/**
 * 风机基础图层数据。
 *
 * 关键：返回 potree，供钢筋按层加载点云。
 *
 * @param {object} grouped
 * @returns {{potree: object|null, earthwork: object|null, dimension: object|null, rebar: object|null}}
 */
export function buildFoundationData(grouped) {
  return {
    potree: grouped?.potree ?? null,
    earthwork: grouped?.earthwork_volume ?? null,
    dimension: grouped?.struct_dim ?? null,
    rebar: grouped?.rebar ?? null,
  }
}