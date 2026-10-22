/**
 * 项目管理地图标记：坐标解析、四态颜色、定位针图标。
 */

export const PROJECT_STATUS_COLORS = {
  PENDING: '#909399',
  IN_PROGRESS: '#409EFF',
  SUSPENDED: '#E6A23C',
  COMPLETED: '#67C23A',
}

export const LEGACY_STATUS_MAP = {
  7: 'IN_PROGRESS',
  4: 'SUSPENDED',
  3: 'PENDING',
}

const projectIconUrlCache = {}

/**
 * 解析项目状态，兼容旧的 7/4/3 状态码。
 *
 * @param {object} item 项目数据
 * @returns {string} 四态字符串
 */
export function resolveProjectStatus(item) {
  if (item?.status) return item.status
  return LEGACY_STATUS_MAP[item?.projectStatus] || 'PENDING'
}

/**
 * 判断经纬度是否为可用的非零有限值。
 *
 * @param {number} latitude 纬度
 * @param {number} longitude 经度
 * @returns {boolean} 可用时为 true
 */
function isValidLngLat(latitude, longitude) {
  return Number.isFinite(latitude)
    && Number.isFinite(longitude)
    && latitude !== 0
    && longitude !== 0
}

/**
 * 从 longitude/latitude 或旧字段 latLngCenter 解析项目中心点。
 *
 * @param {object} item 项目数据
 * @returns {{longitude: number, latitude: number}|null} 经纬度，无法解析时返回 null
 */
export function parseProjectLngLat(item) {
  if (!item) return null
  let latitude = Number(item.latitude)
  let longitude = Number(item.longitude)
  if (!isValidLngLat(latitude, longitude) && item.latLngCenter) {
    const [latStr, lngStr] = String(item.latLngCenter).split(',')
    latitude = Number(latStr)
    longitude = Number(lngStr)
  }
  if (!isValidLngLat(latitude, longitude)) return null
  return { longitude, latitude }
}

/**
 * 绘制定位针针身。
 *
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @param {string} color 填充色
 * @returns {void}
 */
function drawPinBody(ctx, color) {
  ctx.beginPath()
  ctx.moveTo(14, 1)
  ctx.bezierCurveTo(7, 1, 2, 6.4, 2, 13.2)
  ctx.bezierCurveTo(2, 22.5, 14, 35, 14, 35)
  ctx.bezierCurveTo(14, 35, 26, 22.5, 26, 13.2)
  ctx.bezierCurveTo(26, 6.4, 21, 1, 14, 1)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

/**
 * 绘制定位针中心白点。
 *
 * @param {CanvasRenderingContext2D} ctx 画布上下文
 * @returns {void}
 */
function drawPinInnerDot(ctx) {
  ctx.beginPath()
  ctx.arc(14, 13, 5, 0, Math.PI * 2)
  ctx.fillStyle = '#fff'
  ctx.fill()
}

/**
 * 按状态色生成定位针 PNG。
 *
 * @param {string} color 十六进制颜色
 * @returns {string} PNG data URL
 */
export function createPinIconUrl(color) {
  if (projectIconUrlCache[color]) return projectIconUrlCache[color]
  const canvas = document.createElement('canvas')
  canvas.width = 28
  canvas.height = 36
  const ctx = canvas.getContext('2d')
  ctx.shadowColor = 'rgba(0,0,0,0.28)'
  ctx.shadowBlur = 4
  ctx.shadowOffsetY = 2
  drawPinBody(ctx, color)
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetY = 0
  drawPinInnerDot(ctx)
  const url = canvas.toDataURL('image/png')
  projectIconUrlCache[color] = url
  return url
}

/**
 * 按项目状态取定位针图标地址。
 *
 * @param {string} status 项目状态
 * @returns {string} PNG data URL
 */
export function getProjectPinIconUrl(status) {
  const color = PROJECT_STATUS_COLORS[status] || PROJECT_STATUS_COLORS.PENDING
  return createPinIconUrl(color)
}
