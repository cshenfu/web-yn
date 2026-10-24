/**
 * 图层控制面板的分组、施工状态、数据源与地图样式定义。
 * 面板 UI 与 Cesium 渲染共用，颜色与系统分析面板保持一致。
 */

/** 施工状态：0 未开工、1 施工中、2 已完成（construction-data 的 constructionStatus） */
export const STATUS_DEFS = {
  pending: { label: '未开工', color: '#A9B1BD', textColor: '#4A5563' },
  doing: { label: '施工中', color: '#5680FF', textColor: '#5680FF' },
  done: { label: '已完成', color: '#3FD1B9', textColor: '#16BB87' },
}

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

/** 数据源 */
export const SOURCE_DEFS = [
  { key: 'design', label: '设计数据', defaultOpacity: 1 },
  { key: 'build', label: '施工数据', defaultOpacity: 0.9 },
]

/** 设计数据样式：统一品牌蓝，线为虚线，面为浅色填充 */
export const DESIGN_STYLE = {
  color: '#4F7BFF',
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
  pointSize: 13,
  pointOutlineColor: '#FFFFFF',
  pointOutlineWidth: 2,
}

/** 选中高亮样式 */
export const HIGHLIGHT_STYLE = {
  color: '#FFFFFF',
  glowColor: '#7FB2FF',
  lineWidth: 14,
  glowPower: 0.25,
  pointSize: 26,
}

/** 相机距要素小于该距离（米）时显示名称 */
export const LABEL_MAX_DISTANCE = 12_000

/** 相机距风机超过该距离（米）时隐藏风机 */
export const FEATURE_MAX_DISTANCE = 300_000

/** 共享地图上项目总览绘制的图层；面板激活时隐藏，避免与本面板图层重复 */
export const SHARED_OVERVIEW_LAYER_NAMES = [
  '__project_areas__',
  '__project_facilities__',
  '__road_center_lines__',
  '__project_fans__',
]
