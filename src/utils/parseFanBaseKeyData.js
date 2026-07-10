import * as XLSX from 'xlsx'

/**
 * 解析风机基础关键数据 xlsx 文件
 *
 * 模板结构（单 Sheet）：
 *   行 0：标题行  ["基坑信息", "数值"]           → 跳过
 *   行 1：基坑半径(m)*         B列 → pitRadius
 *   行 2：基坑深度(m)*         B列 → pitDepth
 *   行 3：垫层混凝土厚度(m)*   B列 → cushionThickness
 *   行 4：钢筋笼表头           → 跳过
 *   行 5+：钢筋笼数据行（A 列为空时停止）
 *     [A] 名称
 *     [B] 钢筋直径(mm)*
 *     [C] 起始角度(°)
 *     [D] 相隔角度(°)
 *     [E] 相隔间距(mm)
 *     [F] 单根长度
 *     [G] 总根数
 *     [H] 总圈数*
 *
 * @param {File} file  用户选择的 xlsx 文件
 * @returns {Promise<{
 *   pitInfo: { pitRadius: number, pitDepth: number, cushionThickness: number },
 *   reinforcementCageList: Array<{
 *     name: string,
 *     barDiameter: number,
 *     startAngle: number,
 *     spacingAngle: number,
 *     spacingDistance: number,
 *     singleBarLength: number,
 *     totalBarCount: number,
 *     totalCircles: number
 *   }>
 * }>}
 */
export async function parseFanBaseKeyData(file) {
  const buffer   = await file.arrayBuffer()
  const workbook = XLSX.read(buffer, { type: 'array' })
  const sheet    = workbook.Sheets[workbook.SheetNames[0]]

  // header:1 → 每行返回原始数组，不做列名映射，defval 空单元格补 ''
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' })

  // ── 基坑信息（固定行 1-3，B 列取值）─────────────────────────
  const pitInfo = {
    pitRadius:        Number(rows[1]?.[1]) || 0,
    pitDepth:         Number(rows[2]?.[1]) || 0,
    cushionThickness: Number(rows[3]?.[1]) || 0,
  }

  // ── 钢筋笼信息（行 5 起，动态行数，A 列为空则停止）─────────
  const reinforcementCageList = []
  for (let i = 5; i < rows.length; i++) {
    const row  = rows[i]
    const name = String(row[0] ?? '').trim()
    if (!name) break

    reinforcementCageList.push({
      name,
      barDiameter:     Number(row[1]) || 0,
      startAngle:      Number(row[2]) || 0,
      spacingAngle:    Number(row[3]) || 0,
      spacingDistance: Number(row[4]) || 0,
      singleBarLength: Number(row[5]) || 0,
      totalBarCount:   Number(row[6]) || 0,
      totalCircles:    Number(row[7]) || 0,
    })
  }

  return { pitInfo, reinforcementCageList }
}
