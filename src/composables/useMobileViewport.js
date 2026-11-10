import { ref } from 'vue'

/** 窄屏断点，与样式稿一致 */
export const NARROW_QUERY = '(max-width: 768px)'

/** 点云横屏后宽度会超过 768，用高度继续保持手机端点云界面 */
export const COMPACT_QUERY = '(max-width: 768px), (max-height: 500px)'

const isMobile = ref(readQuery(NARROW_QUERY))
const isCompact = ref(readQuery(COMPACT_QUERY))

if (typeof window !== 'undefined') {
  bindQuery(NARROW_QUERY, isMobile)
  bindQuery(COMPACT_QUERY, isCompact)
}

/**
 * 读取媒体查询是否命中。
 *
 * @param {string} query - 媒体查询
 * @returns {boolean} 命中时为 true
 */
function readQuery(query) {
  if (typeof window === 'undefined') return false
  return window.matchMedia(query).matches
}

/**
 * 视口变化时写回对应的响应式标记。
 *
 * @param {string} query - 媒体查询
 * @param {import('vue').Ref<boolean>} target - 要更新的标记
 * @returns {void}
 */
function bindQuery(query, target) {
  const media = window.matchMedia(query)
  media.addEventListener('change', () => {
    target.value = media.matches
  })
}

/**
 * 共享窄屏状态。页面用它切换结构，纯显隐仍写在 max-width: 768px 里。
 *
 * @returns {{isMobile: import('vue').Ref<boolean>, isCompact: import('vue').Ref<boolean>}}
 * 窄屏标记，以及点云横屏仍适用的紧凑标记
 */
export function useMobileViewport() {
  return { isMobile, isCompact }
}

/**
 * 当前视口是否为窄屏。
 *
 * @returns {boolean} 宽度不超过 768px 时为 true
 */
export function isNarrowViewport() {
  return isMobile.value
}
