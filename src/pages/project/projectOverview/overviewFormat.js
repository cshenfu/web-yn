/** 项目总览状态色，未知状态按待启动灰色处理 */
const STATUS_COLOR_MAP = {
  PENDING: '#9CA1A7',
  IN_PROGRESS: '#618CFC',
  SUSPENDED: '#FF9D26',
  COMPLETED: '#16BB87',
}

const STATUS_TEXT_MAP = {
  PENDING: '待启动',
  IN_PROGRESS: '施工中',
  SUSPENDED: '暂停中',
  COMPLETED: '已完工',
}

/**
 * 获取状态主色。
 *
 * @param {string} status - 项目状态码
 * @returns {string} 十六进制颜色
 */
export function getStatusColor(status) {
  return STATUS_COLOR_MAP[status] || STATUS_COLOR_MAP.PENDING
}

/**
 * 获取状态文案，优先使用接口返回的 statusDesc。
 *
 * @param {object} item - 项目数据
 * @returns {string} 状态文案
 */
export function getStatusText(item) {
  return item?.statusDesc || STATUS_TEXT_MAP[item?.status] || '-'
}

/**
 * 道路 / 风机 / 吊装平台 / 升压站状态：有施工工序记录为施工中，否则为未开工；加载中不显示。
 *
 * @param {{currentProcess?: string, loading?: boolean}|null|undefined} task - 气泡窗数据
 * @returns {{text: string, color: string}} 状态文案与颜色
 */
export function getTaskStatus(task) {
  if (!task || task.loading) return { text: '', color: '' }
  if (task.currentProcess) {
    return { text: STATUS_TEXT_MAP.IN_PROGRESS, color: STATUS_COLOR_MAP.IN_PROGRESS }
  }
  return { text: '未开工', color: STATUS_COLOR_MAP.PENDING }
}

/**
 * 从 getExistTaskData 的任务列表（roadList / deviceList）中取当前工序：code 最大的工序名称。
 *
 * @param {Array<{targetName: string, processList: Array<{name: string, code: number}>}>} list
 *   各路段或风机已有工序
 * @param {string} targetName - 路段名或风机编号
 * @returns {string} 当前工序名称，没有记录时为空串
 */
export function resolveTaskCurrentProcess(list, targetName) {
  const task = (list || []).find((item) => item?.targetName === targetName)
  const latest = (task?.processList || []).reduce((max, item) => {
    if (!Number.isFinite(Number(item?.code))) return max
    return !max || Number(item.code) > Number(max.code) ? item : max
  }, null)
  return latest?.name || ''
}

/**
 * 读取进度百分比，缺省或非法值按 0 处理。
 *
 * @param {object} item - 项目数据
 * @returns {number} 0–100 的整数进度
 */
export function getProgressPercent(item) {
  const value = Number(item?.progress)
  if (!Number.isFinite(value) || value < 0) return 0
  return Math.min(100, Math.round(value))
}

/**
 * 将接口时间（[年, 月, 日, 时, 分] 数组或字符串）格式化为 YYYY-MM-DD HH:mm。
 *
 * @param {Array<number>|string|null|undefined} value - 时间值
 * @returns {string} 格式化后的时间，无效时返回空串
 */
export function formatDateTime(value) {
  if (Array.isArray(value) && value.length >= 3) {
    const [y, m, d, h = 0, mi = 0] = value
    const pad = (n) => String(n).padStart(2, '0')
    return `${y}-${pad(m)}-${pad(d)} ${pad(h)}:${pad(mi)}`
  }
  return typeof value === 'string' ? value.slice(0, 16) : ''
}
