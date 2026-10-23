/** 状态标签样式类，未知状态按待启动灰色处理 */
const STATUS_CLASS_MAP = {
  PENDING: 'is-pending',
  IN_PROGRESS: 'is-progress',
  SUSPENDED: 'is-suspended',
  COMPLETED: 'is-completed',
}

const STATUS_TEXT_MAP = {
  PENDING: '待启动',
  IN_PROGRESS: '施工中',
  SUSPENDED: '暂停中',
  COMPLETED: '已完工',
}

/**
 * 获取状态标签样式类。
 *
 * @param {string} status - 项目状态码
 * @returns {string} 样式类名
 */
export function getStatusClass(status) {
  return STATUS_CLASS_MAP[status] || 'is-pending'
}

/**
 * 获取状态文案，优先使用接口返回的 statusDesc。
 *
 * @param {object} row - 项目数据
 * @returns {string} 状态文案
 */
export function getStatusText(row) {
  return row?.statusDesc || STATUS_TEXT_MAP[row?.status] || '-'
}

/**
 * 把省市区级联树拍平成 code → 名称 映射。
 *
 * @param {Array<object>} tree - 区域树，节点含 regionCode / regionName / subList
 * @returns {Map<string, string>} 区域编码到名称的映射
 */
export function buildRegionNameMap(tree = []) {
  const map = new Map()
  const stack = [...tree]
  while (stack.length) {
    const node = stack.pop()
    if (!node) continue
    map.set(String(node.regionCode), node.regionName)
    if (node.subList?.length) stack.push(...node.subList)
  }
  return map
}

/**
 * 生成“省/市/区”形式的位置文案，区域字典未就绪时回退到 address。
 *
 * @param {object} row - 项目数据，含 province / city / district / address
 * @param {Map<string, string>} regionNameMap - 区域编码到名称的映射
 * @returns {string} 位置文案
 */
export function formatProjectLocation(row, regionNameMap) {
  const names = [row?.province, row?.city, row?.district]
    .filter(Boolean)
    .map((code) => regionNameMap?.get(String(code)))
  if (names.length && names.every(Boolean)) return names.join('/')
  return row?.address || '-'
}

/**
 * 将接口日期（[年, 月, 日] 数组或字符串）格式化为 YYYY/MM/DD。
 *
 * @param {Array<number>|string|null|undefined} value - 日期值
 * @returns {string} 格式化后的日期，无效时返回空串
 */
function formatDateValue(value) {
  if (Array.isArray(value) && value.length >= 3) {
    const [y, m, d] = value
    return `${y}/${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`
  }
  return typeof value === 'string' ? value.replaceAll('-', '/') : ''
}

/**
 * 生成施工周期文案，如 2025/03/01～2026/12/31。
 *
 * @param {object} row - 项目数据，含 startDate / endDate / constructionPeriod
 * @returns {string} 施工周期文案
 */
export function formatConstructionPeriod(row) {
  const start = formatDateValue(row?.startDate)
  const end = formatDateValue(row?.endDate)
  if (start && end) return `${start}～${end}`
  return row?.constructionPeriod || '-'
}
