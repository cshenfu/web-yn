/**
 * 可视化模块进入时的默认路径 / 工序 / 指标选择。
 * 道路工程、风机基础、吊装平台等共用，避免每个模块各写一遍。
 */

/**
 * @typedef {object} ModuleSelectionContext
 * @property {import('vue').Ref<*>} pathRef - 当前选中的路径/路段
 * @property {import('vue').Ref<*>} processRef - 当前选中的施工工序
 * @property {import('vue').Ref<*>} indicatorRef - 当前选中的对比指标
 * @property {Array|{value?: Array}} pathOptions - 路径下拉选项
 * @property {Array|{value?: Array}} processOptions - 工序下拉选项
 * @property {Array|{value?: Array}} [indicatorOptions] - 指标下拉选项
 * @property {(process: *) => (void|Promise<void>)} applyProcess - 应用工序
 * @property {(indicator: *) => void} [applyIndicator] - 应用指标
 * @property {import('vue').Ref<string>} [processViewModeRef] - 当前/上一工序视图
 * @property {import('vue').Ref<*>} [savedProcessRef] - 记住的当前工序
 * @property {() => void} [resetCamera] - 进入模块时重置相机记忆
 * @property {() => void} [onClearPath] - 路径清空时的清理
 * @property {() => (void|Promise<void>)} [preload] - 套用默认选择前的预加载
 * @property {import('vue').Ref<boolean>} [loadingRef] - 进入模块时的 loading 开关
 * @property {string[]} [processSequence] - 工序先后顺序，用于上一工序回溯
 * @property {(options: Array<{value: *}>) => ({value: *}|null|undefined)} [findPreferredPath]
 *   进入模块时优先选中的路径（如外部跳转指定路段），找不到时回退第一项
 */

/**
 * 取出下拉选项列表（兼容数组与 Vue computed/ref）。
 *
 * @param {Array<{value: *}>|{value?: Array<{value: *}>}|null|undefined} options
 * @returns {Array<{value: *}>} 选项列表
 */
export function resolveSelectOptions(options) {
  if (Array.isArray(options)) return options
  if (Array.isArray(options?.value)) return options.value
  return []
}

/**
 * 读取当前选中下拉项的展示名称。
 *
 * @param {Array|{value?: Array}|null|undefined} options - 下拉选项
 * @param {*} value - 当前选中值
 * @returns {string} 选项 label；找不到时回退为选中值文本
 */
export function getSelectOptionLabel(options, value) {
  if (value == null || value === '') return ''
  const found = resolveSelectOptions(options).find(item => item.value === value)
  return found?.label || String(value)
}

/**
 * 取下拉第一项。
 *
 * @param {Array<{value: *}>|{value?: Array<{value: *}>}|null|undefined} options
 * @returns {{value: *}|null} 第一项，没有则 null
 */
export function getFirstSelectOption(options) {
  return resolveSelectOptions(options)[0] ?? null
}

/**
 * 进入模块时的路径默认项：优先 findPreferredPath 命中项，否则取第一项。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @returns {{value: *}|null} 默认路径选项，没有则 null
 */
function resolveInitialPathOption(ctx) {
  const options = resolveSelectOptions(ctx.pathOptions)
  return ctx.findPreferredPath?.(options) || options[0] || null
}

/**
 * 施工工序默认项：严格取下拉第一项。
 *
 * @param {Array<{value: *}>|{value?: Array<{value: *}>}|null|undefined} options
 * @returns {{value: *}|null} 默认工序选项，没有则 null
 */
export function getDefaultProcessOption(options) {
  return getFirstSelectOption(options)
}

/**
 * 从方案 A 路段值中拆出道路类型和路段名。
 *
 * @param {string|null|undefined} value - 形如 `1::X01` 的选项值
 * @returns {{roadType: string|null, roadName: string|null}} 拆分结果
 */
export function parseRoadEntityValue(value) {
  if (value == null || value === '') return { roadType: null, roadName: null }
  const text = String(value)
  const sep = text.indexOf('::')
  if (sep < 0) return { roadType: null, roadName: text }
  return {
    roadType: text.slice(0, sep),
    roadName: text.slice(sep + 2),
  }
}

/**
 * 方案 A：把各类型下的路段合成一个可搜索列表。
 * 内部值带上路类型（如 `1::X01`），界面只显示路段名。
 * 同名路段分属不同类型时显示为 `X01（新建场内道路）`。
 *
 * @param {object|null|undefined} roadDetail - getRoadDetail 返回的 data
 * @returns {Array<{label: string, value: string, roadType: *, roadName: string}>}
 */
export function buildRoadEntityOptions(roadDetail) {
  const types = roadDetail?.roadTypes ?? []
  const raw = []
  const nameCount = new Map()
  for (const type of types) {
    for (const name of type.roadNameList ?? []) {
      if (!name) continue
      nameCount.set(name, (nameCount.get(name) ?? 0) + 1)
      raw.push({
        name,
        roadType: type.roadType,
        roadTypeDesc: type.roadTypeDesc ?? '',
      })
    }
  }
  return raw.map((item) => ({
    label: nameCount.get(item.name) > 1
      ? `${item.name}（${item.roadTypeDesc}）`
      : item.name,
    value: `${item.roadType}::${item.name}`,
    roadType: item.roadType,
    roadName: item.name,
  }))
}

/**
 * 取当前路段所属道路类型的工序列表。
 *
 * @param {object|null|undefined} roadDetail - getRoadDetail 返回的 data
 * @param {string|null|undefined} entityValue - 方案 A 路段值
 * @returns {Array<{label: string, value: *}>} 工序选项
 */
export function buildRoadProcessOptions(roadDetail, entityValue) {
  const { roadType } = parseRoadEntityValue(entityValue)
  if (roadType == null) return []
  const type = (roadDetail?.roadTypes ?? []).find(
    (item) => String(item.roadType) === String(roadType),
  )
  return (type?.constructionSequence ?? [])
    .map((step) => ({ label: step.step, value: step.roadProcessCode }))
    .filter((item) => item.value != null && item.label)
}

/**
 * 取出风机基础方案列表。
 *
 * @param {object|null|undefined} detail - getTurbineDetail 返回的 data
 * @returns {Array<object>} turbineFoundationTypes
 */
function getTurbineFoundationTypes(detail) {
  const data = detail?.data ?? detail ?? {}
  return data.turbineFoundationTypes ?? []
}

/**
 * 风机实体列表：各方案 earthworkVolumeStr[].name 去重保序。
 * 没有数据时 mock 一项 P01，保证进模块能跑通。
 *
 * @param {object|null|undefined} detail - getTurbineDetail 返回的 data
 * @returns {Array<{label: string, value: string}>} 风机编号选项
 */
export function buildFoundationEntityOptions(detail) {
  const names = getTurbineFoundationTypes(detail)
    .flatMap((item) => item.earthworkVolumeStr ?? [])
    .map((item) => item?.name)
    .filter(Boolean)
  const unique = [...new Set(names)]
  if (!unique.length) return [{ label: 'P01', value: 'P01' }]
  return unique.map((name) => ({ label: name, value: name }))
}

/**
 * 风机工序列表：取包含当前机位的方案，否则取第一套 constructionSequence。
 *
 * @param {object|null|undefined} detail - getTurbineDetail 返回的 data
 * @param {string|null|undefined} entityValue - 风机编号
 * @returns {Array<{label: string, value: *}>} 工序选项
 */
export function buildFoundationProcessOptions(detail, entityValue) {
  const types = getTurbineFoundationTypes(detail)
  const matched = types.find((item) =>
    (item.earthworkVolumeStr ?? []).some((row) => row?.name === entityValue),
  ) ?? types[0]
  const options = (matched?.constructionSequence ?? [])
    .map((step) => ({ label: step.step, value: step.roadProcessCode }))
    .filter((item) => item.value != null && item.label)
  if (options.length) return options
  return [{ label: '土石方', value: 'earthwork' }]
}

/**
 * 将工序视图重置为「当前工序」。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @returns {void}
 */
function resetProcessViewMode(ctx) {
  if (ctx.processViewModeRef) ctx.processViewModeRef.value = 'current'
  if (ctx.savedProcessRef) ctx.savedProcessRef.value = null
}

/**
 * 进入模块：指定实体（缺省第一实体）→ 第一工序，并加载该工序（含点云）。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @returns {Promise<boolean>} 是否成功套用默认路径和工序
 */
export async function applyDefaultPathProcess(ctx) {
  if (!ctx) return false
  ctx.indicatorRef.value = null
  resetProcessViewMode(ctx)
  ctx.resetCamera?.()

  const initialPath = resolveInitialPathOption(ctx)
  if (!initialPath) {
    ctx.pathRef.value = null
    ctx.processRef.value = null
    ctx.onClearPath?.()
    return false
  }

  ctx.pathRef.value = initialPath.value
  const defaultProcess = getDefaultProcessOption(ctx.processOptions)
  if (!defaultProcess) {
    ctx.processRef.value = null
    return false
  }

  ctx.processRef.value = defaultProcess.value
  await ctx.applyProcess(defaultProcess.value)
  return true
}

/**
 * 路径切换后：工序改选第一项并加载；路径清空则清工序。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @param {*} pathValue - 新选中的路径值，空则视为清空
 * @returns {Promise<boolean>} 是否成功套用默认工序
 */
export async function applyDefaultProcessOnPathChange(ctx, pathValue) {
  if (!ctx) return false
  ctx.indicatorRef.value = null
  resetProcessViewMode(ctx)
  ctx.resetCamera?.()

  if (!pathValue) {
    ctx.processRef.value = null
    ctx.onClearPath?.()
    return false
  }

  const defaultProcess = getDefaultProcessOption(ctx.processOptions)
  if (!defaultProcess) return false

  ctx.processRef.value = defaultProcess.value
  await ctx.applyProcess(defaultProcess.value)
  return true
}

/**
 * 工序数据就绪后：对比指标默认第一项并加载图层。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @returns {boolean} 是否成功套用默认指标
 */
export function applyDefaultIndicator(ctx) {
  if (!ctx) return false
  const first = getFirstSelectOption(ctx.indicatorOptions)
  if (!first || typeof ctx.applyIndicator !== 'function') return false
  ctx.indicatorRef.value = first.value
  ctx.applyIndicator(first.value)
  return true
}

/**
 * 进入模块一键套用第一实体 / 第一工序 / 第一指标。
 * 指标在 applyProcess 完成后由调用方或 applyProcess 内再套用。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @returns {Promise<boolean>} 是否成功套用默认路径和工序
 */
export async function applyDefaultModuleSelection(ctx) {
  return applyDefaultPathProcess(ctx)
}

/**
 * 当前真实工序：上一工序视图下取记住的当前工序。
 *
 * @param {ModuleSelectionContext|null|undefined} ctx - 模块选择上下文
 * @returns {*|null} 当前真实工序值
 */
export function getActiveProcessValue(ctx) {
  if (!ctx?.processRef) return null
  if (ctx.processViewModeRef?.value === 'previous') {
    return ctx.savedProcessRef?.value ?? null
  }
  return ctx.processRef.value ?? null
}

/**
 * 解析工序先后顺序：优先用显式 sequence，否则用当前下拉选项顺序。
 *
 * @param {ModuleSelectionContext|null|undefined} ctx - 模块选择上下文
 * @returns {string[]} 工序 code 列表
 */
function resolveProcessSequence(ctx) {
  const sequence = ctx?.processSequence
  if (Array.isArray(sequence)) return sequence
  if (Array.isArray(sequence?.value)) return sequence.value
  return resolveSelectOptions(ctx?.processOptions).map((item) => item.value)
}

/**
 * 上一道工序；第一道或没有上一道时为 null。
 * 顺序取当前下拉选项，不写死 original_terrain / earthwork 等 code。
 *
 * @param {ModuleSelectionContext|null|undefined} ctx - 模块选择上下文
 * @returns {string|null} 上一工序 code
 */
export function getPreviousProcessValue(ctx) {
  const sequence = resolveProcessSequence(ctx)
  const index = sequence.indexOf(getActiveProcessValue(ctx))
  return index > 0 ? sequence[index - 1] : null
}

/**
 * 是否显示「数据 / 当前工序 / 上一工序」切换条。
 *
 * @param {ModuleSelectionContext|null|undefined} ctx - 模块选择上下文
 * @returns {boolean} 已选工序或处于上一工序视图时为 true
 */
export function isProcessViewTabsVisible(ctx) {
  return !!(ctx?.processRef?.value || ctx?.savedProcessRef?.value)
}

/**
 * 是否允许切换当前/上一工序视图。
 *
 * @param {ModuleSelectionContext|null|undefined} ctx - 模块选择上下文
 * @param {string} mode - 目标视图 current | previous
 * @returns {boolean} 可以切换时为 true
 */
function canSwitchProcessView(ctx, mode) {
  if (!ctx?.processRef || !ctx.processViewModeRef || !ctx.savedProcessRef) return false
  if (!ctx.processRef.value && ctx.processViewModeRef.value !== 'previous') return false
  if (mode === ctx.processViewModeRef.value) return false
  return mode === 'current' || mode === 'previous'
}

/**
 * 切到上一工序：记住当前工序并加载上一道。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @returns {Promise<boolean>} 是否切换成功
 */
async function switchToPreviousProcess(ctx) {
  const prev = getPreviousProcessValue(ctx)
  if (!prev) return false
  ctx.savedProcessRef.value = ctx.processRef.value
  ctx.processViewModeRef.value = 'previous'
  ctx.processRef.value = prev
  await ctx.applyProcess(prev)
  return true
}

/**
 * 切回当前工序：恢复记住的工序并加载。
 *
 * @param {ModuleSelectionContext} ctx - 模块选择上下文
 * @returns {Promise<boolean>} 是否切换成功
 */
async function switchToCurrentProcess(ctx) {
  if (!ctx.savedProcessRef.value) return false
  ctx.processViewModeRef.value = 'current'
  ctx.processRef.value = ctx.savedProcessRef.value
  ctx.savedProcessRef.value = null
  await ctx.applyProcess(ctx.processRef.value)
  return true
}

/**
 * 数据条「当前工序 / 上一工序」切换，各模块共用。
 *
 * @param {ModuleSelectionContext|null|undefined} ctx - 模块选择上下文
 * @param {string} mode - 目标视图 current | previous
 * @returns {Promise<boolean>} 是否切换成功
 */
export async function applyProcessViewTab(ctx, mode) {
  if (!canSwitchProcessView(ctx, mode)) return false
  if (mode === 'previous') return switchToPreviousProcess(ctx)
  return switchToCurrentProcess(ctx)
}
