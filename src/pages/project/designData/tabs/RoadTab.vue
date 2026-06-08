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
            <div class="upload-list">
              <OmniUploader
                v-for="(slot, idx) in constructionSlots"
                :key="idx"
                v-model="slot.model"
                accept=".dwg,.pdf,.docx,.jpg,.png"
                biz-type="施工图纸"
                button-text="点击上传"
                :user-name="userName"
                :show-progress="true"
                @success="(dto) => onConstructionSuccess(idx, dto)"
                @remove="() => onConstructionRemove(idx)"
                @error="handleUploadError"
              />
              <el-button
                v-if="constructionSlots.length < 5"
                type="primary"
                plain
                :icon="PlusIcon"
                @click="constructionSlots.push({ model: null, dto: null })"
              >
                添加文件
              </el-button>
            </div>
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
                  <el-input v-model="mainRoadForms[type].roadWidth" placeholder="请输入">
                    <template #append>m</template>
                  </el-input>
                </el-form-item>
                <el-form-item label="路基宽度" required>
                  <el-input v-model="mainRoadForms[type].baseWidth" placeholder="请输入">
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
                  @success="(dto) => onRoadFileSuccess(type, 'centerLine', dto)"
                  @remove="() => onRoadFileRemove(type, 'centerLine')"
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
                  @success="(dto) => onRoadFileSuccess(type, 'elevation', dto)"
                  @remove="() => onRoadFileRemove(type, 'elevation')"
                  @error="handleUploadError"
                />
                <div class="upload-hint">
                  支持xlsx,kml/kmz格式，xlsx请
                  <span class="download-link" @click="handleDownloadTemplate('elevation')">下载数据模板</span>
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
                  @success="(dto) => onRoadFileSuccess(type, 'earthwork', dto)"
                  @remove="() => onRoadFileRemove(type, 'earthwork')"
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
  
        <!-- 检修道路 -->
        <div
          v-if="keyDataForm.roadTypeChecked.includes('检修道路')"
          class="road-sub-form"
        >
          <div class="road-sub-title">检修道路</div>
          <el-form :model="repairRoadForm" label-width="140px">
            <el-form-item label="路面宽度" required>
              <el-input
                v-model="repairRoadForm.roadWidth"
                placeholder="请输入"
                style="width: 200px"
              >
                <template #append>m</template>
              </el-input>
            </el-form-item>
          </el-form>
        </div>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, reactive, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Plus as PlusIcon, Close } from '@element-plus/icons-vue'
  import OmniUploader from '@/components/upload/Upload.vue'
  
  const props = defineProps({
    projectId: { type: [String, Number], default: '' }
  })
  
  const isDirty = ref(false)
  const userName = sessionStorage.getItem('userName')
  
  // ─── 道路类型映射（后端枚举）────────────────────────────────
  const ROAD_TYPE_MAP = {
    '新建场内道路': 1,
    '新建进站道路': 2,
    '改扩建道路':   3,
    '检修道路':     4,
  }
  
  // ─── 施工工序 code 映射（后端枚举）─────────────────────────
  const PROCESS_CODE_MAP = {
    '土石方': 1,
    '换填':   2,
    '垫层':   3,
    '基层':   4,
    '面层':   5,
    '挡墙':   6,
    '边沟':   7,
  }
  
  // ─── 选项 ────────────────────────────────────────────────────
  const roadTypeOptions = ['新建场内道路', '新建进站道路', '改扩建道路', '检修道路']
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
  
  // ─── 表单 ref ────────────────────────────────────────────────
  const keyDataFormRef = ref(null)
  
  const keyDataForm = reactive({ roadTypeChecked: [] })
  
  const roadTypeRules = [
    {
      type: 'array',
      required: true,
      min: 1,
      message: '请至少选择一种道路类型',
      trigger: 'change',
    },
  ]
  
  // ─── 施工图纸（最多5个）──────────────────────────────────────
  // 每个 slot: { model: null（OmniUploader v-model）, dto: null（成功后的 fileDto）}
  const constructionSlots = reactive([{ model: null, dto: null }])
  
  const onConstructionSuccess = (idx, dto) => {
    constructionSlots[idx].dto = dto
  }
  const onConstructionRemove = (idx) => {
    constructionSlots[idx].dto = null
  }
  
  // ─── 各路段表单数据 ──────────────────────────────────────────
  const createRoadForm = () => ({
    roadWidth:    '',
    baseWidth:    '',
    processes:    [],
    // OmniUploader v-model 绑定
    centerLineModel: null,
    elevationModel:  null,
    earthworkModel:  null,
    // 上传成功后的 fileDto
    centerLineDto: null,
    elevationDto:  null,
    earthworkDto:  null,
  })
  
  const mainRoadForms = reactive({
    新建场内道路: createRoadForm(),
    新建进站道路: createRoadForm(),
    改扩建道路:   createRoadForm(),
  })
  
  const repairRoadForm = reactive({ roadWidth: '' })
  
  // ─── 文件上传回调 ─────────────────────────────────────────────
  const FILE_DTO_KEY_MAP = {
    centerLine: 'centerLineDto',
    elevation:  'elevationDto',
    earthwork:  'earthworkDto',
  }
  
  const onRoadFileSuccess = (roadType, fileKey, dto) => {
    mainRoadForms[roadType][FILE_DTO_KEY_MAP[fileKey]] = dto
  }
  const onRoadFileRemove = (roadType, fileKey) => {
    mainRoadForms[roadType][FILE_DTO_KEY_MAP[fileKey]] = null
  }
  
  const handleUploadError = (err) => {
    ElMessage.error(`上传失败：${err?.message || '请稍后重试'}`)
  }
  
  // ─── 工序 ─────────────────────────────────────────────────────
  const isProcessSelected = (type, key) =>
    mainRoadForms[type].processes.some((p) => p.key === key)
  
  const addProcess = (type, proc) => {
    if (isProcessSelected(type, proc.key)) return
    mainRoadForms[type].processes.push({
      key:          proc.key,
      needThickness: proc.needThickness,
      thickness:    '',
    })
  }
  
  const removeProcess = (type, index) => {
    mainRoadForms[type].processes.splice(index, 1)
  }
  
  // ─── 模板下载 ─────────────────────────────────────────────────
  const handleDownloadTemplate = (type) => {
    ElMessage.info(`下载 ${type} 数据模板`)
  }
  
  // ─── 脏标记 ──────────────────────────────────────────────────
  watch([keyDataForm, mainRoadForms, repairRoadForm, constructionSlots], () => {
    isDirty.value = true
  }, { deep: true })
  
  // ─── DTO 构建工具 ─────────────────────────────────────────────
  /**
   * 将 OmniUploader 返回的 fileDto 转换为接口所需的 CommonFileDTO
   * @param {Object} dto       - OmniUploader @success 返回的文件对象
   * @param {string} bizType   - fileBusinessType 枚举值
   */
  const toCommonFileDTO = (dto, bizType) => ({
    fileBusinessType: bizType,
    fileName:   dto.fileName,
    filePath:   dto.filePath,
    fileSuffix: dto.fileSuffix,
  })
  
  // ─── 保存 ─────────────────────────────────────────────────────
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
      if (!form.roadWidth)        { ElMessage.error(`请填写【${type}】的路面宽度`);     return false }
      if (!form.baseWidth)        { ElMessage.error(`请填写【${type}】的路基宽度`);     return false }
      if (!form.centerLineDto)    { ElMessage.error(`请上传【${type}】的道路中心线`);   return false }
      if (!form.earthworkDto)     { ElMessage.error(`请上传【${type}】的土石方量文件`); return false }
      if (form.processes.length === 0) { ElMessage.error(`请选择【${type}】的施工工序`); return false }
    }
  
    // 3. 检修道路路面宽度
    if (
      keyDataForm.roadTypeChecked.includes('检修道路') &&
      !repairRoadForm.roadWidth
    ) {
      ElMessage.error('请填写【检修道路】的路面宽度')
      return false
    }
  
    // ─── 组装接口 DTO ──────────────────────────────────────────
  
    // 施工图纸文件集合
    const constructionFiles = constructionSlots
      .filter((s) => s.dto)
      .map((s) => toCommonFileDTO(s.dto, '施工图纸'))
  
    // 道路类型列表
    const roadTypes = keyDataForm.roadTypeChecked.map((type) => {
      // 检修道路只需路面宽度
      if (type === '检修道路') {
        return {
          roadType:             ROAD_TYPE_MAP[type],
          maintenanceRoadWidth: Number(repairRoadForm.roadWidth) || undefined,
        }
      }
  
      const form = mainRoadForms[type]
  
      // roadFiles：该路段下的所有文件
      const roadFiles = [
        form.centerLineDto && toCommonFileDTO(form.centerLineDto, '道路中心线'),
        form.elevationDto  && toCommonFileDTO(form.elevationDto,  '路面纵断高程海拔'),
        form.earthworkDto  && toCommonFileDTO(form.earthworkDto,  '土石方量'),
      ].filter(Boolean)
  
      // 施工工序列表
      const constructionSequence = form.processes.map((p) => ({
        step:          p.key,
        roadProcessCode: PROCESS_CODE_MAP[p.key],
        // thickness 字段单位：mm（UI 已按 mm 输入）
        ...(p.needThickness && p.thickness
          ? { thickness: Number(p.thickness) }
          : {}),
      }))
  
      return {
        roadType:            ROAD_TYPE_MAP[type],
        roadWidth:           Number(form.roadWidth)  || undefined,
        baseWidth:           Number(form.baseWidth)  || undefined,
        // 道路中心线路径（字符串）
        roadCenterLine:      form.centerLineDto?.filePath || undefined,
        roadFiles,
        constructionSequence,
        // verticalElevationStr / earthworkVolumeStr:
        // 需要解析上传的 xlsx/kml 文件后填充，
        // 可在 onRoadFileSuccess 的 elevation/earthwork 回调中
        // 调用 parseXlsx / parseKml 并将结果存入 form 再引用
        verticalElevationStr: form.parsedElevation || undefined,
        earthworkVolumeStr:   form.parsedEarthwork || undefined,
      }
    })
  
    // 最终请求体
    const payload = {
      projectId:        Number(props.projectId),
      constructionFiles,
      roadTypes,
    }
  
    try {
      // TODO: 替换为实际接口调用
      // await designRoadApi.create(payload)
      console.log('提交数据：', JSON.stringify(payload, null, 2))
      ElMessage.success('道路数据保存成功')
      isDirty.value = false
      return true
    } catch (err) {
      ElMessage.error('保存失败，请稍后重试')
      return false
    }
  }
  
  const reset = () => {
    isDirty.value = false
  }
  
  defineExpose({ isDirty, save, reset })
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
  
  .upload-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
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
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  
  .width-row :deep(.el-form-item) {
    margin-bottom: 18px;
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
  