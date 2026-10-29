<template>
  <div>
    <!-- 施工图纸 -->
    <div class="section-block">
      <div class="section-title">
        <span class="title-bar"></span>
        施工图纸
      </div>
      <el-form label-width="110px">
        <el-form-item label="道路图纸">
          <OmniUploader
            v-model="constructionFiles"
            :max-count="5"
            accept=".dwg,.pdf,.docx,.jpg,.png"
            biz-type="施工图纸"
            button-text="点击上传"
            :user-name="userName"
            :show-progress="true"
            @start="() => isUploading = true"
            @end="() => isUploading = false"
            @error="handleUploadError"
          />
          <div class="upload-hint">
            支持dwg,pdf,docx,jpg,png格式（最多上传5个，每个最大100M）
          </div>
        </el-form-item>
      </el-form>
    </div>

    <!-- 关键数据 -->
    <div class="section-block">
      <div class="section-title">
        <span class="title-bar"></span>
        关键数据
      </div>

      <el-form ref="keyDataFormRef" :model="keyDataForm" label-width="110px">
        <el-form-item label="道路类型" prop="roadTypeChecked" :rules="roadTypeRules">
          <el-checkbox-group v-model="keyDataForm.roadTypeChecked">
            <el-checkbox
              v-for="type in roadTypeOptions"
              :key="type"
              :label="type"
            >
              {{ type }}
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>

      <!-- 新建场内道路 / 新建进站道路 / 改扩建道路 -->
      <template v-for="type in mainRoadTypes" :key="type">
        <div
          v-if="keyDataForm.roadTypeChecked.includes(type)"
          class="road-sub-form"
        >
          <div class="road-sub-title">{{ type }}</div>

          <el-form :model="mainRoadForms[type]" label-width="140px">
            <div class="width-row">
              <el-form-item label="路面宽度" required>
                <el-input v-model="mainRoadForms[type].roadWidth" placeholder="1-10">
                  <template #append>m</template>
                </el-input>
              </el-form-item>
              <el-form-item label="路基宽度" required>
                <el-input v-model="mainRoadForms[type].baseWidth" placeholder="1-10">
                  <template #append>m</template>
                </el-input>
              </el-form-item>
              <el-form-item label="检修道路宽度" required>
                <el-input v-model="mainRoadForms[type].maintenanceWidth" placeholder="1-10，≤路面宽度">
                  <template #append>m</template>
                </el-input>
              </el-form-item>
            </div>

            <!-- 道路中心线 -->
            <el-form-item label="道路中心线" required>
              <OmniUploader
                v-model="mainRoadForms[type].centerLineModel"
                accept=".kml,.kmz"
                biz-type="道路中心线"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                :inline-error="mismatchErrors[`${type}__centerLine`]"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].centerLineSuccess"
                @remove="roadHandlers[type].centerLineRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">支持kml/kmz格式（须有道路编号）</div>
            </el-form-item>

            <!-- 路面纵断高程海拔 -->
            <el-form-item label="路面纵断高程海拔">
              <OmniUploader
                v-model="mainRoadForms[type].elevationModel"
                accept=".xlsx,.kml,.kmz"
                biz-type="路面纵断高程海拔"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                :inline-error="mismatchErrors[`${type}__elevation`]"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].elevationSuccess"
                @remove="roadHandlers[type].elevationRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">
                支持xlsx,kml/kmz格式，xlsx请
                <span class="download-link" @click="handleDownloadTemplate('elevation')">下载数据模板</span>
              </div>
            </el-form-item>

            <!-- 挡墙数据 -->
            <el-form-item label="挡墙数据">
              <OmniUploader
                v-model="mainRoadForms[type].retainingWallModel"
                accept=".xlsx"
                biz-type="挡墙数据"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                :inline-error="mismatchErrors[`${type}__retainingWall`]"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].retainingWallSuccess"
                @remove="roadHandlers[type].retainingWallRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click="handleDownloadTemplate('retainingWall')">下载数据模板</span>
              </div>
            </el-form-item>

            <!-- 边沟数据 -->
            <el-form-item label="边沟数据">
              <OmniUploader
                v-model="mainRoadForms[type].ditchModel"
                accept=".xlsx"
                biz-type="边沟数据"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                :inline-error="mismatchErrors[`${type}__ditch`]"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].ditchSuccess"
                @remove="roadHandlers[type].ditchRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click="handleDownloadTemplate('ditch')">下载数据模板</span>
              </div>
            </el-form-item>

            <!-- 涵洞数据 -->
            <el-form-item label="涵洞数据">
              <OmniUploader
                v-model="mainRoadForms[type].culvertModel"
                accept=".xlsx"
                biz-type="涵洞数据"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                :inline-error="mismatchErrors[`${type}__culvert`]"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].culvertSuccess"
                @remove="roadHandlers[type].culvertRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click="handleDownloadTemplate('culvert')">下载数据模板</span>
              </div>
            </el-form-item>

            <!-- 土石方量 -->
            <el-form-item label="土石方量" required>
              <OmniUploader
                v-model="mainRoadForms[type].earthworkModel"
                accept=".xlsx"
                biz-type="土石方量"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                @start="() => isUploading = true"
                @end="() => isUploading = false"
                @success="roadHandlers[type].earthworkSuccess"
                @remove="roadHandlers[type].earthworkRemove"
                @error="handleUploadError"
              />
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click="handleDownloadTemplate('earthwork')">下载数据模板</span>
              </div>
            </el-form-item>

            <!-- 施工工序 -->
            <el-form-item label="施工工序" required>
              <div class="process-section">
                <div class="process-btn-row">
                  <button
                    v-for="proc in processOptions"
                    :key="proc.key"
                    type="button"
                    class="process-btn"
                    :class="{ disabled: isProcessSelected(type, proc.key) }"
                    :disabled="isProcessSelected(type, proc.key)"
                    @click="addProcess(type, proc)"
                  >
                    {{ proc.key }}
                  </button>
                </div>
                <div class="process-hint">
                  说明：请按照实际扫描的工序选择，系统会按照该工序及顺序计算工程量。
                </div>
                <div v-if="mainRoadForms[type].processes.length" class="process-sequence">
                  <template v-for="(proc, index) in mainRoadForms[type].processes" :key="index">
                    <span v-if="index > 0" class="arrow">→</span>
                    <span class="process-tag">
                      {{ proc.key }}
                      <template v-if="proc.needThickness">
                        （厚度
                        <el-input
                          v-model="proc.thickness"
                          size="small"
                          placeholder="0"
                          style="width: 56px; margin: 0 4px"
                        />
                        mm）
                      </template>
                      <el-icon
                        class="remove-process"
                        @click="removeProcess(type, index)"
                      ><Close /></el-icon>
                    </span>
                  </template>
                </div>
              </div>
            </el-form-item>
          </el-form>
        </div>
      </template>

    </div>
  </div>
</template>

<script setup>
import { ref, reactive, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import { Close } from '@element-plus/icons-vue'
import * as XLSX from 'xlsx'
import OmniUploader from '@/components/upload/Upload.vue'
import * as api from '@/api/modules/project'
import { parseKml, parseKmz, parseXlsx } from '@/utils/fileParser'
import { useRoute, useRouter } from 'vue-router'
import { resolveElevationResponse } from '@/utils/coordinateTransform'
import {
  extractPolylinesFromCenterLine,
  extractPolylinesFromRoadDetail,
} from '@/utils/cesiumRoadCenterLineUtils'
import { useSharedCesiumMap } from '@/composables/useSharedCesiumMap'
import { calcCenterLineLength } from '@/utils/roadLength'
// ...
const props = defineProps({
  projectId: { type: [String, Number], default: '' }
})

const {
  setMapRoadCenterLines,
  clearMapRoadCenterLines,
  flyToRoadCenterLines,
} = useSharedCesiumMap()

// 上传状态标记
const isUploading = ref(false)
const isDirty     = ref(false)
const isEdit      = ref(false)      // true = 已有数据，save 时走 updateRoadProject
const roadDetailId  = ref(null)     // getRoadDetail 返回的顶层 id，update 时作为 id 字段传入
const roadTypeIdMap = {}            // { roadTypeCode(数字) -> roadType.id }，update 时每条 roadType 带上

const userName = sessionStorage.getItem('userName')
const route    = useRoute()
const router   = useRouter()

// ─── 道路类型映射（后端枚举）────────────────────────────────────
const ROAD_TYPE_MAP = {
  '新建场内道路': 1,
  '新建进站道路': 2,
  '改扩建道路':   3,
}

const ROAD_TYPE_REVERSE_MAP = Object.fromEntries(
  Object.entries(ROAD_TYPE_MAP).map(([k, v]) => [v, k])
)

// ─── 施工工序 code 映射（从接口动态加载）───────────────────────
const processCodeMap = ref({})        // name → code
const processCodeReverseMap = ref({}) // code → name

// ─── 选项 ───────────────────────────────────────────────────────
const roadTypeOptions = ['新建场内道路', '新建进站道路', '改扩建道路']
const mainRoadTypes   = ['新建场内道路', '新建进站道路', '改扩建道路']

const processOptions = [
  { key: '土石方', needThickness: false },
  { key: '换填',   needThickness: false },
  { key: '垫层',   needThickness: true  },
  { key: '基层',   needThickness: true  },
  { key: '面层',   needThickness: true  },
  { key: '挡墙',   needThickness: false },
  { key: '边沟',   needThickness: false },
]

// ─── 表单 ref ───────────────────────────────────────────────────
const keyDataFormRef = ref(null)
const keyDataForm    = reactive({ roadTypeChecked: [] })

const roadTypeRules = [
  {
    type: 'array',
    required: true,
    min: 1,
    message: '请至少选择一种道路类型',
    trigger: 'change',
  },
]

// ─── 施工图纸（最多5个）────────────────────────────────────────
const constructionFiles = ref([])

// ─── 各路段表单数据（参与响应式 / watch）───────────────────────
const createRoadForm = () => ({
  roadWidth:          '',
  baseWidth:          '',
  maintenanceWidth:   '',
  processes:          [],
  centerLineModel:    null,
  elevationModel:     null,
  retainingWallModel: null,   // 挡墙数据
  ditchModel:         null,   // 边沟数据
  culvertModel:       null,   // 涵洞数据
  earthworkModel:     null,
})

const mainRoadForms = reactive({
  新建场内道路: createRoadForm(),
  新建进站道路: createRoadForm(),
  改扩建道路:   createRoadForm(),
})

// ─── 非响应式 DTO + 解析数据（不触发 watch）────────────────────
const createRoadFileDto = () => ({
  centerLineDto:       null,
  elevationDto:        null,
  retainingWallDto:    null,
  ditchDto:            null,
  culvertDto:          null,
  earthworkDto:        null,
  parsedCenterLine:    null,
  parsedElevation:     null,
  parsedRetainingWall: null,   // { roadNos: string[], items: RetainingWallItem[] }
  parsedDitch:         null,   // { roadNos: string[], items: DitchItem[] }
  parsedCulvert:       null,   // { roadNos: string[], items: CulvertItem[] }
  parsedEarthwork:     null,
})

const roadFileDtos = {
  新建场内道路: createRoadFileDto(),
  新建进站道路: createRoadFileDto(),
  改扩建道路:   createRoadFileDto(),
}


// ─── 各字段校验失败时的行内错误状态 ────────────────────────────
// key 格式：`${roadType}__${fieldKey}`
// fieldKey: centerLine | elevation | retainingWall | ditch | culvert
const mismatchErrors = reactive({})

// fileLabel → { fieldKey, modelKey, dtoKey, parsedKey }
const FILE_LABEL_TO_FIELD = {
  '道路中心线':      { fieldKey: 'centerLine',    modelKey: 'centerLineModel',    dtoKey: 'centerLineDto',    parsedKey: 'parsedCenterLine' },
  '路面纵断高程海拔': { fieldKey: 'elevation',     modelKey: 'elevationModel',     dtoKey: 'elevationDto',     parsedKey: 'parsedElevation' },
  '挡墙':        { fieldKey: 'retainingWall', modelKey: 'retainingWallModel', dtoKey: 'retainingWallDto', parsedKey: 'parsedRetainingWall' },
  '边沟':        { fieldKey: 'ditch',         modelKey: 'ditchModel',         dtoKey: 'ditchDto',         parsedKey: 'parsedDitch' },
  '涵洞':        { fieldKey: 'culvert',       modelKey: 'culvertModel',       dtoKey: 'culvertDto',       parsedKey: 'parsedCulvert' },
}

// ─── XLSX 原始行读取工具（按 sheet 名，跳过全空行）──────────────
const _readSheetRows = (file, sheetName) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const wb   = XLSX.read(new Uint8Array(e.target.result), { type: 'array' })
        const ws   = sheetName ? (wb.Sheets[sheetName] ?? wb.Sheets[wb.SheetNames[0]])
                               : wb.Sheets[wb.SheetNames[0]]
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
        // 过滤全空行
        resolve(rows.filter(r => r.some(cell => cell !== '')))
      } catch (err) { reject(err) }
    }
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })

// ─── 从位置行数组提取唯一道路编号（第 0 列，跳过标题空行）───────
const _extractRoadNos = (rows) =>
  [...new Set(
    rows.slice(1)
      .map(r => String(r[0]).trim())
      .filter(Boolean)
  )]

// ─── 挡墙数据解析（sheet: 道路挡墙工程量）──────────────────────
const _parseRetainingWall = async (roadType, file) => {
  try {
    const rows     = await _readSheetRows(file, '道路挡墙工程量')
    const dataRows = rows.slice(1)
    const roadNos  = _extractRoadNos(rows)
    roadFileDtos[roadType].parsedRetainingWall = {
      roadNos,
      items: dataRows.map(r => ({
        roadNo:     String(r[0]).trim(),
        stakeRange: String(r[1]).trim(),
        side:       String(r[2]).trim(),
        wallType:   String(r[3]).trim(),
        length:     Number(r[4]) || 0,
        height:     Number(r[5]) || 0,
        volume:     Number(r[6]) || 0,
        remark:     String(r[7]).trim(),
      })).filter(r => r.roadNo),
    }
    _checkWithinEarthwork(roadType, '挡墙数据', roadNos)
  } catch (err) {
    ElMessage.error(`解析挡墙数据失败：${err.message}`)
    roadFileDtos[roadType].parsedRetainingWall = null
  }
}

// ─── 边沟数据解析（sheet: 道路排水工程量）──────────────────────
const _parseDitch = async (roadType, file) => {
  try {
    const rows     = await _readSheetRows(file, '道路排水工程量')
    const dataRows = rows.slice(1)
    const roadNos  = _extractRoadNos(rows)
    roadFileDtos[roadType].parsedDitch = {
      roadNos,
      items: dataRows.map(r => ({
        roadNo:     String(r[0]).trim(),
        stakeRange: String(r[1]).trim(),
        side:       String(r[2]).trim(),
        ditchType:  String(r[3]).trim(),
        length:     Number(r[4]) || 0,
        volume:     Number(r[5]) || 0,
        remark:     String(r[6]).trim(),
      })).filter(r => r.roadNo),
    }
    _checkWithinEarthwork(roadType, '边沟数据', roadNos)
  } catch (err) {
    ElMessage.error(`解析边沟数据失败：${err.message}`)
    roadFileDtos[roadType].parsedDitch = null
  }
}

// ─── 涵洞数据解析（sheet: 涵洞工程量）──────────────────────────
const _parseCulvert = async (roadType, file) => {
  try {
    const rows    = await _readSheetRows(file, '涵洞工程量')
    const roadNos = _extractRoadNos(rows)
    roadFileDtos[roadType].parsedCulvert = { roadNos }
    _checkWithinEarthwork(roadType, '涵洞数据', roadNos)
  } catch (err) {
    ElMessage.error(`解析涵洞数据失败：${err.message}`)
    roadFileDtos[roadType].parsedCulvert = null
  }
}

/**
 * 将当前表单中的道路中心线同步到共享地图（优先本地解析结果）。
 *
 * @param {object|null} [roadDetail] getRoadDetail 的 data，用于无本地解析时回退
 * @param {boolean} [fly=false] 是否飞到道路范围
 * @returns {void}
 */
const syncRoadCenterLinesToMap = (roadDetail = null, fly = false) => {
  const lines = []
  for (const typeName of keyDataForm.roadTypeChecked) {
    const roadTypeCode = ROAD_TYPE_MAP[typeName]
    const parsed = roadFileDtos[typeName]?.parsedCenterLine
    if (parsed) {
      lines.push(...extractPolylinesFromCenterLine(parsed, {
        roadType: roadTypeCode,
        roadTypeDesc: typeName,
      }))
    }
  }
  const merged = lines.length
    ? lines
    : extractPolylinesFromRoadDetail(roadDetail)
  setMapRoadCenterLines(merged)
  if (fly && merged.length) flyToRoadCenterLines()
}

// ─── 数据回显 ────────────────────────────────────────────────────
const getRoadInfo = async () => {
  try {
    const res  = await api.getRoadDetail(route.query.projectId)
    const data = res?.data
    if (!data) return

    isEdit.value      = true
    roadDetailId.value = data.id

    // 1. 施工图纸
    if (data.constructionFiles?.length) {
      constructionFiles.value = data.constructionFiles.map(f => ({
        fileName:         f.fileName,
        filePath:         f.filePath,
        fileSuffix:       f.fileSuffix,
        fileBusinessType: f.fileBusinessType,
      }))
    }

    // 2. 道路类型 + 各路段数据
    if (data.roadTypes?.length) {
      keyDataForm.roadTypeChecked = data.roadTypes
        .map(rt => ROAD_TYPE_REVERSE_MAP[rt.roadType])
        .filter(Boolean)

      for (const rt of data.roadTypes) {
        const typeName = ROAD_TYPE_REVERSE_MAP[rt.roadType]
        if (!typeName) continue

        if (rt.id != null) roadTypeIdMap[rt.roadType] = rt.id

        const form = mainRoadForms[typeName]
        const dto  = roadFileDtos[typeName]
        if (!form) continue

        form.roadWidth         = String(rt.roadWidth ?? '')
        form.baseWidth         = String(rt.baseWidth ?? '')
        form.maintenanceWidth  = String(rt.maintenanceRoadWidth ?? '')

        // 施工工序
        if (rt.constructionSequence?.length) {
          form.processes = rt.constructionSequence.map(seq => {
            const key = seq.step || processCodeReverseMap.value[seq.roadProcessCode] || ''
            const opt = processOptions.find(p => p.key === key)
            return {
              key,
              needThickness: opt?.needThickness ?? false,
              thickness:     seq.thickness != null ? String(seq.thickness) : '',
            }
          })
        }

        // 文件回显
        if (rt.roadFiles?.length) {
          const centerFile        = rt.roadFiles.find(f => f.fileBusinessType === '道路中心线')
          const elevFile          = rt.roadFiles.find(f => f.fileBusinessType === '路面纵断高程海拔')
          const retainingWallFile = rt.roadFiles.find(f => f.fileBusinessType === '挡墙')
          const ditchFile         = rt.roadFiles.find(f => f.fileBusinessType === '边沟')
          const culvertFile       = rt.roadFiles.find(f => f.fileBusinessType === '涵洞')
          const earthFile         = rt.roadFiles.find(f => f.fileBusinessType === '土石方量')

          if (centerFile) {
            form.centerLineModel = { ...centerFile }
            dto.centerLineDto    = { ...centerFile }
          }
          if (elevFile) {
            form.elevationModel = { ...elevFile }
            dto.elevationDto    = { ...elevFile }
          }
          if (retainingWallFile) {
            form.retainingWallModel  = { ...retainingWallFile }
            dto.retainingWallDto     = { ...retainingWallFile }
          }
          if (ditchFile) {
            form.ditchModel = { ...ditchFile }
            dto.ditchDto    = { ...ditchFile }
          }
          if (culvertFile) {
            form.culvertModel = { ...culvertFile }
            dto.culvertDto    = { ...culvertFile }
          }
          if (earthFile) {
            form.earthworkModel = { ...earthFile }
            dto.earthworkDto    = { ...earthFile }
          }
        }

        // 解析数据回填
        if (rt.roadCenterLine)              dto.parsedCenterLine    = rt.roadCenterLine
        if (rt.verticalElevationStr?.length) dto.parsedElevation    = rt.verticalElevationStr
        if (rt.earthworkVolumeStr?.length)   dto.parsedEarthwork    = rt.earthworkVolumeStr
        // ⚠️ 以下字段名待后端确认后对齐
        if (rt.retainingWallData?.length)    dto.parsedRetainingWall = { roadNos: [], items: rt.retainingWallData }
        if (rt.ditchData?.length)            dto.parsedDitch         = { roadNos: [], items: rt.ditchData }
        if (rt.culvertData?.length)          dto.parsedCulvert       = { roadNos: [], items: rt.culvertData }
      }
    }

    await nextTick()
    isDirty.value = false
    syncRoadCenterLinesToMap(data, true)
  } catch (err) {
    console.log(err)
  }
}

// ─── 文件上传回调 ────────────────────────────────────────────────
const _lastEarthworkFile = {}
const _parsingEarthwork  = {}

const _handleEarthworkParse = async (roadType, file) => {
  if (_lastEarthworkFile[roadType] === file || _parsingEarthwork[roadType]) return
  _lastEarthworkFile[roadType] = file
  _parsingEarthwork[roadType]  = true
  try {
    const formData = new FormData()
    formData.append('file', file)
    const res = await api.checkStoneXls(formData)
    roadFileDtos[roadType].parsedEarthwork = res?.data || []
    // 土石方上传后：1) 跨类型路名不能重复  2) 已上传的其他文件路名须在土石方范围内
    checkCrossTypeEarthwork()
    const dto = roadFileDtos[roadType]
    if (dto.parsedCenterLine) {
      const names = (() => {
        try {
          return JSON.parse(dto.parsedCenterLine)
            .map(f => (f.properties?.name || f.name || '').trim())
            .filter(Boolean)
        } catch { return [] }
      })()
      _checkWithinEarthwork(roadType, '道路中心线', names)
    }
    if (Array.isArray(dto.parsedElevation)) {
      const names = [...new Set(dto.parsedElevation.map(i => String(i.roadName ?? '').trim()).filter(Boolean))]
      _checkWithinEarthwork(roadType, '路面纵断高程海拔', names)
    }
    if (dto.parsedRetainingWall?.roadNos?.length)
      _checkWithinEarthwork(roadType, '挡墙', dto.parsedRetainingWall.roadNos)
    if (dto.parsedDitch?.roadNos?.length)
      _checkWithinEarthwork(roadType, '边沟', dto.parsedDitch.roadNos)
    if (dto.parsedCulvert?.roadNos?.length)
      _checkWithinEarthwork(roadType, '涵洞', dto.parsedCulvert.roadNos)
  } catch (err) {
    ElMessage.error('解析土石方量文件失败，请检查文件格式')
    roadFileDtos[roadType].parsedEarthwork = []
  } finally {
    _parsingEarthwork[roadType] = false
  }
}

const _parseCenterLine = async (roadType, file) => {
  const ext = file.name.split('.').pop().toLowerCase()
  try {
    let parsed = null
    if (ext === 'kml')      parsed = await parseKml(file)
    else if (ext === 'kmz') parsed = await parseKmz(file)
    const featuresJson = parsed ? JSON.stringify(parsed.features) : null
    if (featuresJson) {
      const names = (() => {
        try {
          return JSON.parse(featuresJson)
            .map(f => (f.properties?.name || f.name || '').trim())
            .filter(Boolean)
        } catch { return [] }
      })()
      // check 失败时已清空 model/dto/parsed，直接 return，不再写入 parsedCenterLine
      if (!_checkWithinEarthwork(roadType, '道路中心线', names)) return
    }
    // 只有校验通过（或无需校验）才持久化解析结果
    roadFileDtos[roadType].parsedCenterLine = featuresJson
    syncRoadCenterLinesToMap(null, true)
  } catch (err) {
    ElMessage.warning(`道路中心线解析失败：${err.message}`)
    roadFileDtos[roadType].parsedCenterLine = null
  }
}



// ─── 纵断高程解析（接口）──────────────────────────────────────

const _parseElevation = async (roadType, file) => {
  try {
    const res = await api.elevationFile(file)
    const code = res?.code
    if (code != null && code !== 200 && code !== 0) {
      throw new Error(res?.msg || '纵断高程文件解析失败')
    }

    // ⚠️ 唯一的开关：中央子午线。你的项目大概率是 105，若偏差约 3° 就改 102
    const elevationList = resolveElevationResponse(res, {
  epsg: 4543,
  keepOriginal: true,
  // lngField: 'xcoordinate', // 默认值，可省略
  // latField: 'ycoordinate', // 默认值，可省略
  // keepOriginal: true,      // 想追溯原始平面坐标就打开
})
    console.log(elevationList,"ddddd")
    if (!Array.isArray(elevationList) || elevationList.length === 0) {
      throw new Error(res?.msg || '纵断高程文件解析结果为空，请检查文件内容')
    }

    // 后续逻辑不变：roadName 校验、落库
    const names = [...new Set(
      elevationList.map(i => String(i.roadName ?? '').trim()).filter(Boolean)
    )]
    if (!_checkWithinEarthwork(roadType, '路面纵断高程海拔', names)) return

    roadFileDtos[roadType].parsedElevation = elevationList
    isDirty.value = true
  } catch (err) {
    // ... 原有错误处理
  }
}

// ─── roadHandlers ───────────────────────────────────────────────
const roadHandlers = Object.fromEntries(
  mainRoadTypes.map((type) => [
    type,
    {
      centerLineSuccess: (dto, file) => {
        roadFileDtos[type].centerLineDto = dto
        if (file) _parseCenterLine(type, file)
      },
      elevationSuccess: (dto, file) => {
        roadFileDtos[type].elevationDto = dto
        if (file) _parseElevation(type, file)
      },
      retainingWallSuccess: (dto, file) => {
        roadFileDtos[type].retainingWallDto = dto
        if (file) _parseRetainingWall(type, file)
      },
      ditchSuccess: (dto, file) => {
        roadFileDtos[type].ditchDto = dto
        if (file) _parseDitch(type, file)
      },
      culvertSuccess: (dto, file) => {
        roadFileDtos[type].culvertDto = dto
        if (file) _parseCulvert(type, file)
      },
      earthworkSuccess: (dto, file) => {
        roadFileDtos[type].earthworkDto = dto
        _handleEarthworkParse(type, file)
      },
      centerLineRemove: () => {
        roadFileDtos[type].centerLineDto    = null
        roadFileDtos[type].parsedCenterLine = null
        mismatchErrors[`${type}__centerLine`] = ''
        syncRoadCenterLinesToMap()
      },
      elevationRemove: () => {
        roadFileDtos[type].elevationDto    = null
        roadFileDtos[type].parsedElevation = null
        mismatchErrors[`${type}__elevation`] = ''
      },
      retainingWallRemove: () => {
        roadFileDtos[type].retainingWallDto    = null
        roadFileDtos[type].parsedRetainingWall = null
        mismatchErrors[`${type}__retainingWall`] = ''
      },
      ditchRemove: () => {
        roadFileDtos[type].ditchDto    = null
        roadFileDtos[type].parsedDitch = null
        mismatchErrors[`${type}__ditch`] = ''
      },
      culvertRemove: () => {
        roadFileDtos[type].culvertDto    = null
        roadFileDtos[type].parsedCulvert = null
        mismatchErrors[`${type}__culvert`] = ''
      },
      earthworkRemove: () => {
        roadFileDtos[type].earthworkDto    = null
        roadFileDtos[type].parsedEarthwork = null
        delete _lastEarthworkFile[type]
      },
    },
  ])
)

const handleUploadError = (err) => {
  ElMessage.error(`上传失败：${err?.message || '请稍后重试'}`)
}

// ─── 工序 ───────────────────────────────────────────────────────
const isProcessSelected = (type, key) =>
  mainRoadForms[type].processes.some((p) => p.key === key)

const addProcess = (type, proc) => {
  if (isProcessSelected(type, proc.key)) return
  mainRoadForms[type].processes.push({
    key:           proc.key,
    needThickness: proc.needThickness,
    thickness:     '',
  })
}

const removeProcess = (type, index) => {
  mainRoadForms[type].processes.splice(index, 1)
}

// ─── 模板下载 ───────────────────────────────────────────────────
const handleDownloadTemplate = (type) => {
  ElMessage.info(`下载 ${type} 数据模板`)
}

// ─── 脏标记 ─────────────────────────────────────────────────────
watch([keyDataForm, mainRoadForms, constructionFiles], () => {
  isDirty.value = true
}, { deep: true })

// ─── DTO 构建工具 ────────────────────────────────────────────────
const toCommonFileDTO = (dto, bizType) => ({
  fileBusinessType: bizType,
  fileName:   dto.fileName || dto.name || '',
  filePath:   dto.filePath || dto.objectKey || '',
  fileSuffix: dto.fileSuffix || '',
})

// ─── 土石方路名提取 ─────────────────────────────────────────────
const _getEarthworkNames = (type) => {
  const ew = roadFileDtos[type].parsedEarthwork
  if (!Array.isArray(ew) || ew.length === 0) return []
  return [...new Set(ew.map(i => String(i.name ?? '').trim()).filter(Boolean))]
}

// ─── 校验：文件路名须在当前类型土石方路名范围内 ──────────────────
// 规则：上传文件中存在但不在土石方内的路名 → 不符合规范（需移除）
//       土石方内有但上传文件中没有的路名   → 合法，不报错
// 土石方未上传时跳过，等上传后再统一校验
const _checkWithinEarthwork = (type, fileLabel, names) => {
  const ewNames = _getEarthworkNames(type)
  // 土石方未上传，暂不校验
  if (ewNames.length === 0) return true

  // 只检查"文件中有但土石方里没有"的路名
  const invalid = [...new Set(names)].filter(n => !ewNames.includes(n))

  const fieldInfo = FILE_LABEL_TO_FIELD[fileLabel]
  const errKey    = fieldInfo ? `${type}__${fieldInfo.fieldKey}` : null

  if (invalid.length > 0) {
    ElMessage.error(
      `【${type}】${fileLabel} 中存在不符合规范的路段名：${invalid.join('、')}，路段名须在土石方文件范围内`
    )
    // 自动移除不合规文件（清除 model / dto / parsed）
    if (fieldInfo) {
      mainRoadForms[type][fieldInfo.modelKey] = null
      roadFileDtos[type][fieldInfo.dtoKey]    = null
      roadFileDtos[type][fieldInfo.parsedKey] = null
    }
    // 显示行内错误提示
    if (errKey) {
      mismatchErrors[errKey] = '该文件道路路段和土石方道路路段不符合，请重新上传'
    }
    return false
  }

  // 校验通过：清除该字段的行内错误
  if (errKey) {
    mismatchErrors[errKey] = ''
  }
  return true
}

// ─── 校验：不同路段类型的土石方路名不能重复 ─────────────────────
const checkCrossTypeEarthwork = () => {
  const nameToTypes = {}
  for (const type of mainRoadTypes) {
    if (!keyDataForm.roadTypeChecked.includes(type)) continue
    for (const name of _getEarthworkNames(type)) {
      if (!nameToTypes[name]) nameToTypes[name] = new Set()
      nameToTypes[name].add(type)
    }
  }
  for (const [, types] of Object.entries(nameToTypes)) {
    if (types.size > 1) {
      ElMessage.error('有重复的道路路段，请重新上传')
      return false
    }
  }
  return true
}

// ─── 保存 ───────────────────────────────────────────────────────
const save = async () => {
  // 1. 道路类型必选
  if (keyDataForm.roadTypeChecked.length === 0) {
    ElMessage.error('请至少选择一种道路类型')
    return false
  }

  // 2. 校验各主路段必填字段
  for (const type of mainRoadTypes) {
    if (!keyDataForm.roadTypeChecked.includes(type)) continue
    const form = mainRoadForms[type]
    const dto  = roadFileDtos[type]
    if (!form.roadWidth)             { ElMessage.error(`请填写【${type}】的路面宽度`);     return false }
    if (Number(form.roadWidth) < 1 || Number(form.roadWidth) > 10) { ElMessage.error(`【${type}】路面宽度须在 1-10m 之间`); return false }
    if (!form.baseWidth)             { ElMessage.error(`请填写【${type}】的路基宽度`);     return false }
    if (Number(form.baseWidth) < 1 || Number(form.baseWidth) > 10) { ElMessage.error(`【${type}】路基宽度须在 1-10m 之间`); return false }
    if (!form.maintenanceWidth)      { ElMessage.error(`请填写【${type}】的检修道路宽度`); return false }
    const _mw = Number(form.maintenanceWidth)
    if (_mw < 1 || _mw > 10)        { ElMessage.error(`【${type}】检修道路宽度须在 1-10m 之间`); return false }
    if (_mw > Number(form.roadWidth)){ ElMessage.error(`【${type}】检修道路宽度不能大于路面宽度`); return false }
    if (!dto.centerLineDto)          { ElMessage.error(`请上传【${type}】的道路中心线`);   return false }
    if (!dto.earthworkDto)           { ElMessage.error(`请上传【${type}】的土石方量文件`); return false }
    if (form.processes.length === 0) { ElMessage.error(`请选择【${type}】的施工工序`);     return false }
  }

  // 3. 土石方路名跨类型唯一性校验（保存前兜底）
  if (!checkCrossTypeEarthwork()) return false

  // ─── 组装接口 DTO ────────────────────────────────────────────
  const constructionFilesPayload = constructionFiles.value
    .filter(Boolean)
    .map((f) => toCommonFileDTO(f, '施工图纸'))

  const roadTypes = keyDataForm.roadTypeChecked.map((type) => {
    const roadTypeCode = ROAD_TYPE_MAP[type]

    const form = mainRoadForms[type]
    const dto  = roadFileDtos[type]

    const roadFiles = [
      dto.centerLineDto    && toCommonFileDTO(dto.centerLineDto,    '道路中心线'),
      dto.elevationDto     && toCommonFileDTO(dto.elevationDto,     '路面纵断高程海拔'),
      dto.retainingWallDto && toCommonFileDTO(dto.retainingWallDto, '挡墙'),
      dto.ditchDto         && toCommonFileDTO(dto.ditchDto,         '边沟'),
      dto.culvertDto       && toCommonFileDTO(dto.culvertDto,       '涵洞'),
      dto.earthworkDto     && toCommonFileDTO(dto.earthworkDto,     '土石方量'),
    ].filter(Boolean)

    const constructionSequence = form.processes.map((p) => ({
      step:            p.key,
      roadProcessCode: processCodeMap.value[p.key] ?? null,
      thickness:       p.needThickness ? (Number(p.thickness) || null) : null,
    }))
    const roadLength = calcCenterLineLength(dto.parsedCenterLine)

    const item = {
      roadType:             roadTypeCode,
      roadWidth:            Number(form.roadWidth) || undefined,
      roadLength,
      baseWidth:            Number(form.baseWidth) || undefined,
      maintenanceRoadWidth: Number(form.maintenanceWidth) || undefined,
      roadCenterLine:       dto.parsedCenterLine || undefined,
      roadFiles,
      constructionSequence,
      verticalElevationStr: dto.parsedElevation?.length ? dto.parsedElevation : undefined,
      earthworkVolumeStr:   dto.parsedEarthwork ? dto.parsedEarthwork : undefined,
    }

    if (isEdit.value && roadTypeIdMap[roadTypeCode] != null) {
      item.id = roadTypeIdMap[roadTypeCode]
    }
    return item
  })

  const payload = isEdit.value
    ? { id: roadDetailId.value, constructionFiles: constructionFilesPayload, roadTypes }
    : { projectId: Number(props.projectId), constructionFiles: constructionFilesPayload, roadTypes }

  try {
    if (isEdit.value) {
      await api.updateRoadProject(payload)
    } else {
      await api.createRoadProject(payload)
    }
    isEdit.value  = true
    isDirty.value = false
    ElMessage.success('道路数据保存成功')
    return true
  } catch (err) {
    ElMessage.error('保存失败，请稍后重试')
    return false
  }
}

const reset = () => {
  isDirty.value = false
}

// ─── 加载工序枚举（designType=1 道路）────────────────────────────
const loadProcessCodes = async () => {
  try {
    const res = await api.queryProcessCodeByDesignType(1)
    const raw = typeof res.data === 'string' ? JSON.parse(res.data) : res.data
    const nameToCode = {}
    const codeToName = {}
    for (const [code, name] of Object.entries(raw ?? {})) {
      const numCode = Number(code)
      nameToCode[name]    = numCode
      codeToName[numCode] = name
    }
    processCodeMap.value        = nameToCode
    processCodeReverseMap.value = codeToName
  } catch (err) {
    console.warn('工序枚举加载失败，roadProcessCode 将为 null', err)
  }
}

watch(
  () => keyDataForm.roadTypeChecked.slice(),
  () => syncRoadCenterLinesToMap(),
)

onMounted(async () => {
  await loadProcessCodes()
  await getRoadInfo()
})

onBeforeUnmount(() => {
  clearMapRoadCenterLines()
})

defineExpose({ isDirty, save, reset, isUploading })
</script>

<style scoped>
.section-block {
  margin-bottom: 20px;
}

.section-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 14px;
}

.title-bar {
  display: inline-block;
  width: 3px;
  height: 16px;
  border-radius: 2px;
  background: #303133;
}

.upload-hint {
  margin-top: 6px;
  font-size: 12px;
  color: #909399;
  line-height: 18px;
}

.download-link {
  color: #409eff;
  cursor: pointer;
}

.download-link:hover {
  color: #66b1ff;
}

.road-sub-form {
  margin: 10px 0;
  padding: 16px;
  background: #f5f7fa;
  border-radius: 6px;
}

.road-sub-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 14px;
}

.width-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px 16px;
}

.width-row :deep(.el-form-item) {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  margin-bottom: 18px;
}

.width-row :deep(.el-form-item__label) {
  width: auto !important;
  height: auto;
  line-height: 22px;
  justify-content: flex-start;
  padding: 0 0 6px;
}

.width-row :deep(.el-form-item__content) {
  margin-left: 0 !important;
  width: 100%;
}

.width-row :deep(.el-input),
.width-row :deep(.el-input-group) {
  width: 100%;
}

.width-row :deep(.el-input__wrapper) {
  flex: 1;
  min-width: 72px;
}

.width-row :deep(.el-input-group__append) {
  padding: 0 12px;
}

.process-section {
  width: 100%;
}

.process-btn-row {
  display: flex;
  flex-wrap: nowrap;
  gap: 8px;
  margin-bottom: 8px;
}

.process-btn {
  padding: 4px 12px;
  border: 1px solid #d9d9d9;
  border-radius: 4px;
  background: #ffffff;
  color: #303133;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s;
}

.process-btn:hover:not(.disabled) {
  border-color: #409eff;
  color: #409eff;
}

.process-btn.disabled {
  background: #f5f5f5;
  color: #c0c4cc;
  border-color: #e4e7ed;
  cursor: not-allowed;
}

.process-hint {
  font-size: 12px;
  color: #909399;
  line-height: 18px;
  margin-bottom: 10px;
}

.process-sequence {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding: 10px;
  background: #ffffff;
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  min-height: 40px;
}

.process-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 13px;
  color: #303133;
}

.remove-process {
  cursor: pointer;
  color: #c0c4cc;
  font-size: 12px;
  transition: color 0.2s;
}

.remove-process:hover {
  color: #f56c6c;
}

.arrow {
  color: #909399;
  font-size: 13px;
  padding: 0 2px;
}
</style>
