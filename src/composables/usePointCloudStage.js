const POTREE_MENU_KEYS = new Set(['road', 'fanBase', 'lifting', 'booster'])

/**
 * 判断可视化菜单是否进入点云页。
 *
 * @param {string|undefined} key - 菜单 key
 * @returns {boolean} 道路、风机基础、吊装平台、升压站为 true
 */
export function isPotreeMenuKey(key) {
  return POTREE_MENU_KEYS.has(key)
}

/**
 * 全屏成功后锁横屏。浏览器不支持时忽略。
 *
 * @returns {void}
 */
function lockLandscape() {
  const lock = screen.orientation?.lock
  if (typeof lock !== 'function') return
  lock.call(screen.orientation, 'landscape').catch(() => {})
}

/**
 * 在用户点击的同一轮里请求全屏并锁横屏。
 * 点云布局尚未挂载时退到 documentElement，避免手势丢失。
 *
 * @returns {void}
 */
export function requestLandscapeFullscreen() {
  const root = document.querySelector('.vis-layout') || document.documentElement
  if (document.fullscreenElement) {
    lockLandscape()
    return
  }
  if (typeof root.requestFullscreen !== 'function') return
  root.requestFullscreen().then(lockLandscape).catch(() => {})
}

/**
 * 退出全屏并解除方向锁。
 *
 * @returns {void}
 */
export function releasePointCloudStage() {
  const unlock = screen.orientation?.unlock
  if (typeof unlock === 'function') {
    try {
      unlock.call(screen.orientation)
    } catch {
      /* 未锁定时部分浏览器会抛错 */
    }
  }
  if (!document.fullscreenElement || typeof document.exitFullscreen !== 'function') return
  document.exitFullscreen().catch(() => {})
}
