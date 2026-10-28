/**
 * 图层控制面板的分组、施工状态、数据源与地图样式定义。
 * 面板 UI 与 Cesium 渲染共用，颜色与系统分析面板保持一致。
 */
import fanStatusDoingUrl from '@/assets/img/mapIcon/fan-status-doing.png'
import fanStatusDoneUrl from '@/assets/img/mapIcon/fan-status-done.png'
import fanStatusPendingUrl from '@/assets/img/mapIcon/fan-status-pending.png'

/** 施工状态：0 未开工、1 施工中、2 已完成（construction-data 的 constructionStatus） */
export const STATUS_DEFS = {
  pending: { label: '未开工', color: '#A9B1BD', textColor: '#4A5563' },
  doing: { label: '施工中', color: '#FFBE0D', textColor: '#FFBE0D' },
  done: { label: '已完成', color: '#2FFC00', textColor: '#2FFC00' },
}

/** 风机施工状态图标：蓝=未开工、黄=施工中、绿=已完成。图层列表与小比例尺地图共用。 */
export const FAN_STATUS_ICONS = {
  pending: fanStatusPendingUrl,
  doing: fanStatusDoingUrl,
  done: fanStatusDoneUrl,
}

/** 地图上风机状态图标的像素尺寸（宽高比对齐原图 124×214） */
export const FAN_STATUS_ICON_SIZE = { width: 32, height: 55 }

/** 地图风机模型，与 whln-web-edit/assets/models/fengche.glb 为同一文件 */
export const FAN_MODEL_URL = '/models/fengche.glb'

/**
 * 地图风机染色，色相对齐三张状态图：蓝=未开工、黄=施工中、绿=已完成。
 * Cesium 的 ColorBlendMode.REPLACE 等价于 MapLibre 运行时改材质 color。
 */
export const FAN_MODEL_COLORS = {
  pending: '#6EC6FF',
  doing: '#FFBE0D',
  done: '#3DDE62',
}

/** glTF 高约 5.54m，放大后约 155m，接近陆上风机叶尖高度 */
export const FAN_MODEL_SCALE = 28

/** 近距模型至少占的像素高度，避免刚切入时缩得太小 */
export const FAN_MODEL_MIN_PIXEL_SIZE = 48

/** 相机距风机小于该距离（米）时显示三维模型，更远时改用状态图标 */
export const FAN_MODEL_MAX_DISTANCE = 2_000

export const STATUS_KEYS = ['pending', 'doing', 'done']

/** 要素分组，按面板展示顺序排列 */
export const GROUP_DEFS = [
  { key: 'area', label: '场区范围', swatch: 'area' },
  { key: 'turbine', label: '风机', swatch: 'point' },
  { key: 'hoist', label: '吊装平台', swatch: 'polygon' },
  { key: 'substation', label: '升压站', swatch: 'polygon' },
  { key: 'road', label: '道路', swatch: 'line' },
]

/** construction-data 的 dataType → 分组 key */
export const DATA_TYPE_GROUP = { 1: 'road', 2: 'turbine', 3: 'hoist', 4: 'substation' }

/** 要素分组 → 点云页 pageType；道路走默认道路模块，不传 pageType */
export const COMPARE_PAGE_TYPES = {
  turbine: 'foundation',
  hoist: 'lifting',
  substation: 'booster',
}

/**
 * 是否可从图层气泡跳转指标对比。场区范围没有对应点云页。
 *
 * @param {object|null|undefined} item - LayerItem
 * @returns {boolean} 道路 / 风机 / 吊装平台 / 升压站为 true
 */
export function canOpenLayerCompare(item) {
  return Boolean(item && (item.groupKey === 'road' || COMPARE_PAGE_TYPES[item.groupKey]))
}

/**
 * 组装图层气泡「查看指标对比」跳转点云页的 query。
 *
 * @param {object} item - LayerItem
 * @param {{id?: *, projectName?: string}|null|undefined} project - 项目详情
 * @param {{from?: *, projectId?: *, projectName?: string}} [extra] - 路由上回退的项目参数
 * @returns {object} 路由 query
 */
export function buildLayerCompareQuery(item, project, extra = {}) {
  const query = {}
  const projectId = project?.id ?? extra.projectId
  const projectName = project?.projectName ?? extra.projectName
  if (projectId != null && projectId !== '') query.projectId = projectId
  if (projectName) query.projectName = projectName
  if (extra.from) query.from = extra.from

  const pageType = COMPARE_PAGE_TYPES[item.groupKey]
  if (pageType) {
    query.pageType = pageType
    query.targetName = item.name
    return query
  }
  query.roadName = item.name
  if (item.roadType != null && item.roadType !== '') query.roadType = item.roadType
  return query
}

/** 数据源 */
export const SOURCE_DEFS = [
  { key: 'design', label: '设计数据', defaultOpacity: 1 },
  { key: 'build', label: '施工数据', defaultOpacity: 0.9 },
]

/** 设计数据样式：洋红标识色，线为虚线，面为浅色填充 */
export const DESIGN_STYLE = {
  color: '#F770FF',
  lineWidth: 3,
  dashLength: 14,
  outlineWidth: 2,
  fillAlpha: 0.12,
  areaColor: '#3EC8E8',
  areaFillAlpha: 0.1,
  areaOutlineWidth: 2,
}

/** 施工数据样式：颜色取施工状态色 */
export const BUILD_STYLE = {
  lineWidth: 6,
  outlineWidth: 3,
  fillAlpha: 0.42,
}

/** 选中高亮样式 */
export const HIGHLIGHT_STYLE = {
  color: '#FFFFFF',
  glowColor: '#7FB2FF',
  lineWidth: 14,
  glowPower: 0.25,
}

/** 相机距要素小于该距离（米）时显示名称 */
export const LABEL_MAX_DISTANCE = 12_000

/** 相机距风机超过该距离（米）时隐藏风机 */
export const FEATURE_MAX_DISTANCE = 300_000
