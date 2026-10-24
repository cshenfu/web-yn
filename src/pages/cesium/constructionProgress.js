/** 施工明细 dataType：1 道路、2 风机基础、3 吊装平台、4 升压站建筑物。 */
const PROGRESS_DOMAINS = [
  { key: 'road', label: '道路', dataType: 1 },
  { key: 'turbine', label: '风机基础', dataType: 2 },
  { key: 'hoist', label: '吊装平台', dataType: 3 },
  { key: 'substation', label: '升压站', dataType: 4 },
]

const STATUS_PENDING = 0
const STATUS_DONE = 2

/**
 * 把施工明细汇总成进度表四行。
 *
 * @param {Array<object>|object|null|undefined} data - 明细数组，或带 list/records 的包装
 * @returns {Array<object>} 道路、风机基础、吊装平台、升压站各一行
 */
export function buildConstructionProgressRows(data) {
  const items = readConstructionItems(data)
  return PROGRESS_DOMAINS.map((domain) => buildDomainRow(domain, items))
}

/**
 * 取出施工明细数组。
 *
 * @param {Array<object>|object|null|undefined} data - 接口 data
 * @returns {Array<object>} 明细列表，无法识别时为空数组
 */
function readConstructionItems(data) {
  if (Array.isArray(data)) return data
  if (Array.isArray(data?.list)) return data.list
  if (Array.isArray(data?.records)) return data.records
  return []
}

/**
 * 汇总一种工程的开工、完工和进度。
 *
 * @param {{key: string, label: string, dataType: number}} domain - 工程定义
 * @param {Array<object>} items - 全部施工明细
 * @returns {object} 表格行
 */
function buildDomainRow(domain, items) {
  const group = items.filter((item) => Number(item?.dataType) === domain.dataType)
  if (!group.length) return emptyProgressRow(domain)
  return {
    key: domain.key,
    label: domain.label,
    startDate: earliestStart(group) || '--',
    endDate: categoryFinish(group) || '--',
    percentText: formatPercentText(summarizePercent(group)),
    tone: resolveProgressTone(group),
  }
}

/**
 * 没有明细时的空行。
 *
 * @param {{key: string, label: string}} domain - 工程定义
 * @returns {object} 日期和进度均为 -- 的表格行
 */
function emptyProgressRow(domain) {
  return {
    key: domain.key,
    label: domain.label,
    startDate: '--',
    endDate: '--',
    percentText: '--',
    tone: 'pending',
  }
}

/**
 * 计算一类工程的进度：完工条数除以总条数。
 *
 * @param {Array<object>} group - 同一数据类型的明细
 * @returns {number} 0–100 的进度
 */
function summarizePercent(group) {
  const doneCount = group.filter((item) => readStatus(item) === STATUS_DONE).length
  return (doneCount / group.length) * 100
}

/**
 * 读取完工状态。
 *
 * @param {object} item - 施工明细
 * @returns {number} 0 待启动，1 施工中，2 完工
 */
function readStatus(item) {
  const status = Number(item?.constructionStatus)
  return Number.isInteger(status) ? status : STATUS_PENDING
}

/**
 * 取一类工程最早的开始施工时间。
 *
 * @param {Array<object>} group - 同一数据类型的明细
 * @returns {string} YYYY-MM-DD，没有开工时间时为空串
 */
function earliestStart(group) {
  const dates = group
    .map((item) => toDateKey(item?.startConstructionTime))
    .filter(Boolean)
    .sort()
  return dates[0] || ''
}

/**
 * 全部完工时取最晚的施工完成时间。
 *
 * @param {Array<object>} group - 同一数据类型的明细
 * @returns {string} YYYY-MM-DD，未全部完工或没有完成时间时为空串
 */
function categoryFinish(group) {
  const allDone = group.every((item) => readStatus(item) === STATUS_DONE)
  if (!allDone) return ''
  const dates = group
    .map((item) => toDateKey(item?.finishConstructionTime))
    .filter(Boolean)
    .sort()
  return dates[dates.length - 1] || ''
}

/**
 * 按状态区分待启动、施工中、已完工。
 *
 * @param {Array<object>} group - 同一数据类型的明细
 * @returns {'pending'|'doing'|'done'} 进度颜色
 */
function resolveProgressTone(group) {
  const statuses = group.map(readStatus)
  if (statuses.every((status) => status === STATUS_DONE)) return 'done'
  if (statuses.every((status) => status === STATUS_PENDING)) return 'pending'
  return 'doing'
}

/**
 * 格式化进度百分比。
 *
 * @param {number} percent - 进度百分比
 * @returns {string} 如 90% 或 75.5%
 */
function formatPercentText(percent) {
  const rounded = Math.round(percent * 10) / 10
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)
  return `${text}%`
}

/**
 * 把接口时间归一成 YYYY-MM-DD。
 *
 * @param {Array<number>|string|null|undefined} value - 日期时间
 * @returns {string} 日期，无法识别时为空串
 */
function toDateKey(value) {
  if (Array.isArray(value) && value.length >= 3) return formatDateParts(value)
  if (typeof value !== 'string') return ''
  const matched = value.trim().match(/^(\d{4})[-/](\d{2})[-/](\d{2})/)
  return matched ? `${matched[1]}-${matched[2]}-${matched[3]}` : ''
}

/**
 * 把年月日数组格式化为 YYYY-MM-DD。
 *
 * @param {Array<number>} value - [年, 月, 日]
 * @returns {string} 日期，年份无效时为空串
 */
function formatDateParts(value) {
  const [year, month, day] = value
  if (!Number.isFinite(Number(year))) return ''
  const monthText = String(month).padStart(2, '0')
  const dayText = String(day).padStart(2, '0')
  return `${year}-${monthText}-${dayText}`
}
