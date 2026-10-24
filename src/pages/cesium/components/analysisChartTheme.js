/** 数据总览统计图共用的字体、坐标轴和配色，对齐数据总览稿。 */
export const ANALYSIS_FONT =
  "'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif"

/** 面板顶部标题区底色，接近 AnalysisStatPanel 渐变起始色。 */
export const ANALYSIS_PANEL_HEAD_BG = 'rgba(225, 239, 255, 0.92)'

/** 面板标题下全长分隔线，与 AnalysisStatPanel `--asp-head-divider` 一致。 */
export const ANALYSIS_HEAD_DIVIDER = 'rgba(0, 82, 217, 0.16)'

export const ANALYSIS_TOOLTIP = {
  backgroundColor: ANALYSIS_PANEL_HEAD_BG,
  borderColor: ANALYSIS_HEAD_DIVIDER,
  borderWidth: 1,
  confine: true,
  textStyle: {
    color: '#081422',
    fontSize: 12,
    fontFamily: ANALYSIS_FONT,
  },
  extraCssText:
    'box-shadow: 0 8px 24px rgba(18, 70, 150, 0.16); border-radius: 8px;',
}

export const ANALYSIS_AXIS_LABEL = {
  color: '#4A5563',
  fontSize: 12,
  fontFamily: ANALYSIS_FONT,
}

export const ANALYSIS_AXIS_LINE = {
  lineStyle: { color: ANALYSIS_HEAD_DIVIDER },
}

export const ANALYSIS_SPLIT_LINE = {
  lineStyle: { color: ANALYSIS_HEAD_DIVIDER, type: 'dashed' },
}

export const ANALYSIS_LEGEND_TEXT = {
  color: '#081422',
  fontSize: 12,
  fontFamily: ANALYSIS_FONT,
}

/** 挖填方柱：道路、风机基础、升压站。 */
export const BAR_SERIES_COLORS = {
  road: { solid: '#7086FD', light: 'rgba(112, 134, 253, 0.28)' },
  turbine: { solid: '#6FD195', light: 'rgba(111, 209, 149, 0.28)' },
  substation: { solid: '#FFAE4C', light: 'rgba(255, 174, 76, 0.28)' },
}

/**
 * 容器尺寸变化时重绘图表。
 *
 * @param {() => { resize: () => void } | null} getChart - 取得图表实例
 * @param {HTMLElement | null} element - 图表容器
 * @returns {() => void} 停止监听
 */
export function observeChartResize(getChart, element) {
  if (!element || typeof ResizeObserver === 'undefined') return () => {}
  const observer = new ResizeObserver(() => {
    getChart()?.resize()
  })
  observer.observe(element)
  return () => observer.disconnect()
}

/** 施工进度折线：道路、风机、吊装、升压站。 */
export const LINE_SERIES_COLORS = {
  road: '#7086FD',
  turbine: '#6FD195',
  hoist: '#0052D9',
  substation: '#07DBFA',
}
