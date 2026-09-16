/*
 * 价格模板内容校验 —— 调试版本
 *
 * 这是你最初那份代码，逻辑完全没改，只加了 console.log 用来定位问题。
 * 用完之后记得删掉这些 log，不要留到生产环境。
 */

const SHEET_NAME = 'Sheet1'
const EXPECTED_MIN_COLUMN = 13
const BODY_START_ROW = 5
const SYSTEM_VALUE = '系统自动计算'
const INPUT_COLUMNS = ['D', 'E', 'F', 'G', 'H', 'I']
const DETAIL_INPUT_COLUMNS = ['D', 'E', 'G', 'H']
const SUMMARY_MARKER_PATTERN = /^(?:M|X)\d+$/

// 注意：A1（大标题）不做内容校验，用户可以自行填写任意标题文字
const EXPECTED_HEADERS = {
  A2: '序号',
  B2: '项目或费用名称',
  C2: '计量单位',
  D2: '合同',
  G2: '施工图工程量',
  J2: '结算工程量',
  M2: '备 注',
  D3: '工程量',
  E3: '单价（元）',
  F3: '合同金额（万元）',
  G3: '工程量',
  H3: '单价（元）',
  I3: '工程金额（万元）',
  J3: '工程量',
  K3: '单价（元）',
  L3: '结算金额（万元）',
  A4: '①',
  B4: '②',
  C4: '③',
  D4: '④',
  E4: '⑤',
  F4: '⑥=④×⑤',
  G4: '⑦',
  H4: '⑧',
  I4: '⑨=⑦×⑧',
  J4: '⑩',
  K4: '⑤',
  L4: '⑪=⑩×⑤',
  M4: '⑫',
}

const WHITESPACE_PATTERN = /^[\s\u3000\u00a0\ufeff]*$/
const looksBlank = (v) => v === null || v === undefined || (typeof v === 'string' && WHITESPACE_PATTERN.test(v))

let mergeRangeCache = new WeakMap()

const getMergeRanges = (sheet) => {
  if (!mergeRangeCache.has(sheet)) {
    mergeRangeCache.set(sheet, sheet['!merges'] || [])
  }
  return mergeRangeCache.get(sheet)
}

const findMergeAnchorAddress = (sheet, address) => {
  const match = /^([A-Z]+)(\d+)$/.exec(address)
  if (!match) return null
  const colLetters = match[1]
  const row = parseInt(match[2], 10) - 1
  let col = 0
  for (let i = 0; i < colLetters.length; i += 1) {
    col = col * 26 + (colLetters.charCodeAt(i) - 64)
  }
  col -= 1

  for (const range of getMergeRanges(sheet)) {
    const { s, e } = range
    if (row >= s.r && row <= e.r && col >= s.c && col <= e.c) {
      if (row === s.r && col === s.c) return null
      const anchorCol = String.fromCharCode(65 + s.c)
      return `${anchorCol}${s.r + 1}`
    }
  }
  return null
}

function findMergeAnchorSafe(sheet, address) {
  try {
    return findMergeAnchorAddress(sheet, address)
  } catch (e) {
    console.warn('[getCellValue] 合并单元格解析失败:', address, e)
    return null
  }
}

const getCellValue = (sheet, address) => {
  const cell = sheet[address]

  if (cell) {
    if (!looksBlank(cell.v)) return cell.v
    if (!looksBlank(cell.w)) {
      console.log(`%c[getCellValue] ${address} .v为空，fallback用.w="${cell.w}"`, 'color:#e6a23c')
      return cell.w
    }
  }

  const anchorAddress = findMergeAnchorSafe(sheet, address)
  if (anchorAddress) {
    const anchorCell = sheet[anchorAddress]
    if (anchorCell && !looksBlank(anchorCell.v)) {
      console.log(`%c[getCellValue] ${address} 是合并单元格，改读锚点${anchorAddress}.v="${anchorCell.v}"`, 'color:#e6a23c')
      return anchorCell.v
    }
    if (anchorCell && !looksBlank(anchorCell.w)) {
      console.log(`%c[getCellValue] ${address} 是合并单元格，改读锚点${anchorAddress}.w="${anchorCell.w}"`, 'color:#e6a23c')
      return anchorCell.w
    }
  }

  return null
}

const normalizeValue = (value) => {
  if (value === null || value === undefined) return null
  return typeof value === 'string' ? value.trim() : value
}

const sameValue = (actual, expected) => {
  const left = normalizeValue(actual)
  const right = normalizeValue(expected)
  if (left === right) return true
  const leftNumber =
    typeof left === 'number' ? left : Number(typeof left === 'string' ? left : NaN)
  const rightNumber =
    typeof right === 'number' ? right : Number(typeof right === 'string' ? right : NaN)
  if (Number.isFinite(leftNumber) && Number.isFinite(rightNumber)) {
    return Math.abs(leftNumber - rightNumber) < 0.000001
  }
  if (typeof left === 'number' && typeof right === 'number') {
    return Math.abs(left - right) < 0.000001
  }
  return String(left ?? '') === String(right ?? '')
}

const isBlank = (value) => {
  return value === null || value === undefined || (typeof value === 'string' && !value.trim())
}

const isNonNegativeNumber = (value) => {
  if (isBlank(value)) return false
  if (typeof value === 'number') return Number.isFinite(value) && value >= 0
  if (typeof value !== 'string') return false
  const normalized = value.trim()
  if (!normalized || !/^\+?(?:\d+\.?\d*|\.\d+)$/.test(normalized)) return false
  return Number.isFinite(Number(normalized)) && Number(normalized) >= 0
}

const addUnique = (errors, message) => {
  if (message && !errors.includes(message)) {
    console.log('%c[addUnique] 新增错误 ->', 'color:#f56c6c;font-weight:bold', message)
    errors.push(message)
  }
}

const getColumnIndex = (letter) => letter.charCodeAt(0) - 64

const getRowValues = (sheet, row, startColumn = 'A', endColumn = 'M') => {
  const start = getColumnIndex(startColumn)
  const end = getColumnIndex(endColumn)
  const values = []

  for (let column = start; column <= end; column += 1) {
    values.push(getCellValue(sheet, `${String.fromCharCode(64 + column)}${row}`))
  }

  return values
}

const isBlankRow = (sheet, row) =>
  getRowValues(sheet, row).every((value) => isBlank(value))

const isDetailLikeRow = (sheet, row) => {
  const hasNumericInput = DETAIL_INPUT_COLUMNS.some((column) =>
    isNonNegativeNumber(getCellValue(sheet, `${column}${row}`)),
  )
  const hasUnit = !isBlank(getCellValue(sheet, `C${row}`))
  const result = hasNumericInput || hasUnit

  console.log(
    `[isDetailLikeRow] 第${row}行 D=${getCellValue(sheet, `D${row}`)} E=${getCellValue(sheet, `E${row}`)} G=${getCellValue(sheet, `G${row}`)} H=${getCellValue(sheet, `H${row}`)} C=${getCellValue(sheet, `C${row}`)} => hasNumericInput=${hasNumericInput} hasUnit=${hasUnit} => 结果=${result}`,
  )

  return result
}

const isFormulaCell = (sheet, address) => {
  const cell = sheet[address]
  return Boolean(
    cell?.f || (typeof cell?.v === 'string' && cell.v.trim().startsWith('=')),
  )
}

const isAllowedCalculatedCell = (
  sheet,
  address,
  { allowSystem = false, allowMarker = false } = {},
) => {
  const value = getCellValue(sheet, address)
  if (isBlank(value) || isFormulaCell(sheet, address)) return true
  if (allowSystem && value === SYSTEM_VALUE) return true
  if (allowMarker && SUMMARY_MARKER_PATTERN.test(String(value).trim())) return true
  return isNonNegativeNumber(value)
}

const isCompletePriceGroup = (values) => {
  const [quantity, price, amount] = values

  return (
    (isBlank(quantity) || isNonNegativeNumber(quantity)) &&
    isNonNegativeNumber(price) &&
    isNonNegativeNumber(amount)
  )
}

const getActualDetailRows = (sheet, lastRow) => {
  console.log(`%c[getActualDetailRows] 开始扫描 row=${BODY_START_ROW}..${lastRow}`, 'color:#409eff')
  const detailRows = []
  for (let row = BODY_START_ROW; row <= lastRow; row += 1) {
    if (isDetailLikeRow(sheet, row)) detailRows.push(row)
  }
  console.log('%c[getActualDetailRows] 最终 detailRows =', 'color:#409eff;font-weight:bold', detailRows)

  return detailRows
}

const validateCalculatedColumns = (sheet, lastRow, detailRows, errors) => {
  const detailRowSet = new Set(detailRows)

  for (let row = BODY_START_ROW; row <= lastRow; row += 1) {
    if (isBlankRow(sheet, row)) continue

    if (!detailRowSet.has(row)) {
      const hasNonInputValue = DETAIL_INPUT_COLUMNS.some(
        (column) => !isBlank(getCellValue(sheet, `${column}${row}`)),
      )

      if (hasNonInputValue) {
        console.log(`[validateCalculatedColumns] 第${row}行不是明细行，但D/E/G/H有值 -> 触发"只能在明细行的蓝色区域填写"`)
        addUnique(errors, '只能在明细行的蓝色区域填写工程量、单价和金额')
      }
    }

    const calculatedColumns = detailRowSet.has(row)
      ? ['J', 'K', 'L']
      : ['F', 'I', 'J', 'K', 'L']

    for (const column of calculatedColumns) {
      const address = `${column}${row}`
      const allowed = isAllowedCalculatedCell(sheet, address, {
        allowSystem: column === 'J' || column === 'L',
        allowMarker: !detailRowSet.has(row) && (column === 'F' || column === 'I' || column === 'L'),
      })

      if (!allowed) {
        console.log(
          `[validateCalculatedColumns] 第${row}行 ${column}列 = ${JSON.stringify(getCellValue(sheet, address))} 不允许 -> 触发"只能填写蓝色底色数据"`,
        )
        addUnique(errors, '只能填写蓝色底色数据，黄色底色内容不能修改')
        break
      }
    }
  }
}

const validateTemplateStructure = (sheet, errors, lastRow) => {
  console.log('%c[validateTemplateStructure] 开始表头比对', 'color:#67c23a')
  for (const [address, expected] of Object.entries(EXPECTED_HEADERS)) {
    const actual = getCellValue(sheet, address)
    const ok = sameValue(actual, expected)
    if (!ok) {
      console.log(`[表头比对] ${address} 实际="${actual}" 期望="${expected}" -> 不一致!`)
      addUnique(errors, '文件格式不正确，需与模板一致')
      break
    }
  }
  console.log('%c[validateTemplateStructure] 表头比对结束', 'color:#67c23a')

  const detailRows = getActualDetailRows(sheet, lastRow)
  validateCalculatedColumns(sheet, lastRow, detailRows, errors)

  return { detailRows }
}

const validateInputData = (sheet, errors, detailRows) => {
  console.log('%c[validateInputData] 开始，detailRows =', 'color:#e6a23c', detailRows)
  let completeRowCount = 0

  for (const row of detailRows) {
    const values = INPUT_COLUMNS.map((column) => getCellValue(sheet, `${column}${row}`))
    const filled = values.map((value) => !isBlank(value))
    const filledCount = filled.filter(Boolean).length

    console.log(`[validateInputData] 第${row}行 D:I = [${values.join(', ')}]  filledCount=${filledCount}`)

    if (filledCount === 0) continue

    for (let index = 0; index < values.length; index += 1) {
      if (!filled[index]) continue
      if (!isNonNegativeNumber(values[index])) {
        addUnique(
          errors,
          `第${row}行、${INPUT_COLUMNS[index]}列，存在非法字符，请检查调整`,
        )
      }
    }

    const contractValues = values.slice(0, 3)
    const drawingValues = values.slice(3, 6)
    const contractHasValue = contractValues.some((value) => !isBlank(value))
    const drawingHasValue = drawingValues.some((value) => !isBlank(value))

    if (contractHasValue && contractValues.some((value) => isBlank(value))) {
      addUnique(errors, `第${row}行合同数据不完整，请补充工程量、单价和合同金额`)
    }

    if (drawingHasValue && drawingValues.some((value) => isBlank(value))) {
      addUnique(errors, `第${row}行施工图数据不完整，请补充工程量、单价和工程金额`)
    }

    if (
      isCompletePriceGroup(contractValues) ||
      isCompletePriceGroup(drawingValues)
    ) {
      completeRowCount += 1
    }
  }

  console.log('[validateInputData] completeRowCount =', completeRowCount)

  if (completeRowCount === 0) {
    addUnique(errors, '表格数据至少填写一项完整数据，不能为空')
  }

  for (const row of detailRows) {
    const contractQuantity = getCellValue(sheet, `D${row}`)
    const contractPrice = getCellValue(sheet, `E${row}`)
    const contractAmount = getCellValue(sheet, `F${row}`)
    const drawingQuantity = getCellValue(sheet, `G${row}`)
    const drawingPrice = getCellValue(sheet, `H${row}`)
    const drawingAmount = getCellValue(sheet, `I${row}`)

    if (
      (!isBlank(contractQuantity) || !isBlank(contractAmount)) &&
      isBlank(contractPrice)
    ) {
      addUnique(errors, '单价数据不能为空，请检查数据')
    }

    if (
      (!isBlank(drawingQuantity) || !isBlank(drawingAmount)) &&
      isBlank(drawingPrice)
    ) {
      addUnique(errors, '单价数据不能为空，请检查数据')
    }
  }
}

const getWorkbookApi = async () => {
  const module = await import('xlsx')
  return module.default?.read ? module.default : module
}

export async function validatePriceLibraryFile(file, context = {}) {
  void context

  console.log('%c=== [validatePriceLibraryFile] 调试版本开始执行 v-debug-2026 ===', 'background:#303133;color:#fff;padding:2px 6px')

  const errors = []
  const fileName = String(file?.name || '')
  if (!/\.xlsx$/i.test(fileName)) {
    console.log('[validatePriceLibraryFile] 文件名不是.xlsx结尾:', fileName)
    return ['文件格式不正确，需上传xlsx格式文件']
  }

  if (!file?.arrayBuffer) {
    console.log('[validatePriceLibraryFile] file.arrayBuffer 不存在')
    return ['文件读取失败，请重新选择文件']
  }

  try {
    const XLSX = await getWorkbookApi()
    const workbook = XLSX.read(await file.arrayBuffer(), {
      type: 'array',
      cellNF: true,
      cellStyles: true,
      raw: true,
    })

    console.log('[validatePriceLibraryFile] workbook.SheetNames =', workbook.SheetNames)

    if (!workbook.SheetNames.includes(SHEET_NAME)) {
      console.log(`[validatePriceLibraryFile] 找不到工作表 "${SHEET_NAME}"`)
      return ['文件格式不正确，需与模板一致']
    }

    const sheet = workbook.Sheets[SHEET_NAME]
    if (!sheet?.['!ref']) {
      console.log('[validatePriceLibraryFile] sheet["!ref"] 不存在')
      return ['文件格式不正确，需与模板一致']
    }

    const range = XLSX.utils.decode_range(sheet['!ref'])
    console.log('[validatePriceLibraryFile] range =', sheet['!ref'], '-> 列数 =', range.e.c + 1, '行数 =', range.e.r + 1)

    if (range.e.c + 1 < EXPECTED_MIN_COLUMN) {
      console.log(`[validatePriceLibraryFile] 列数 ${range.e.c + 1} < 期望最小列数 ${EXPECTED_MIN_COLUMN}`)
      addUnique(errors, '文件格式不正确，需与模板一致')
    }

    const { detailRows } = validateTemplateStructure(sheet, errors, range.e.r + 1)
    validateInputData(sheet, errors, detailRows)
  } catch (error) {
    console.error('价格模板解析失败：', error)
    return ['文件读取失败，请确认文件未损坏且格式与模板一致']
  }

  console.log('%c=== [validatePriceLibraryFile] 最终 errors ===', 'background:#303133;color:#fff;padding:2px 6px', errors)

  return errors
}

export const priceLibraryValidationConfig = {
  sheetName: SHEET_NAME,
  allowInsertedRows: true,
  inputColumns: INPUT_COLUMNS.map((letter) => ({
    letter,
    index: getColumnIndex(letter),
  })),
}