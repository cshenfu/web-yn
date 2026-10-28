/**
 * 点云地图指标卡 / 气泡窗是否展示「合格值」「校验结果」。
 * 改为 true 后所有相关卡片都会显示这两行，默认不显示。
 */
export const SHOW_QUALIFICATION_FIELDS = false

const QUALIFICATION_ROW_LABELS = new Set(['合格值', '校验结果'])

/**
 * 按配置过滤指标卡行，隐藏「合格值」「校验结果」。
 *
 * @param {Array<{label: string}>} rows - 原始行
 * @returns {Array<{label: string}>} 过滤后的行
 */
export function filterQualificationRows(rows) {
  if (SHOW_QUALIFICATION_FIELDS) return rows
  return rows.filter((row) => !QUALIFICATION_ROW_LABELS.has(row.label))
}
