<template>
    <div>
      <div class="section-block">
        <div class="section-title">
          <span class="title-bar"></span>
          风机基础模型
        </div>
  
        <div class="add-scheme-row">
          <span class="add-scheme-btn" @click="addFanBaseScheme">+ 添加方案</span>
        </div>
  
        <div
          v-for="(scheme, index) in fanBaseSchemes"
          :key="scheme.id"
          class="fan-base-scheme-block"
        >
          <div class="scheme-header">
            <div class="scheme-title-row">
              <template v-if="scheme.editing">
                <el-input
                  v-model="scheme.nameInput"
                  size="small"
                  style="width: 160px"
                  @blur="confirmSchemeName(index)"
                  @keyup.enter="confirmSchemeName(index)"
                  ref="schemeNameInputRefs"
                />
              </template>
              <template v-else>
                <span class="scheme-name">{{ scheme.name }}</span>
                <el-icon class="scheme-edit-icon" @click="startEditSchemeName(index)">
                  <Edit />
                </el-icon>
              </template>
              <el-icon class="scheme-close-icon" @click="removeFanBaseScheme(index)">
                <Close />
              </el-icon>
            </div>
          </div>
  
          <el-form label-width="120px" class="scheme-form">
            <el-form-item label="风机基础图纸">
              <input
                type="file"
                accept=".dwg,.pdf,.doc,.docx,.jpg,.png"
                style="display:none"
                :ref="(el) => setFanFileRef(el, index, 'dwg')"
                @change="handleFanFileChange($event, index, 'dwg')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerFanFileInput(index, 'dwg')">
                点击上传
              </el-button>
              <span v-if="scheme.dwgFile" class="uploaded-name">{{ scheme.dwgFile }}</span>
              <div class="upload-hint">支持dwg,pdf,doc,docx,jpg,png格式</div>
            </el-form-item>
  
            <el-form-item label="关键数据" required>
              <input
                type="file"
                accept=".xlsx"
                style="display:none"
                :ref="(el) => setFanFileRef(el, index, 'keyData')"
                @change="handleFanFileChange($event, index, 'keyData')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerFanFileInput(index, 'keyData')">
                点击上传
              </el-button>
              <span v-if="scheme.keyDataFile" class="uploaded-name">{{ scheme.keyDataFile }}</span>
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click.stop="handleDownloadTemplate('fanBaseKey')">下载模板</span>
              </div>
            </el-form-item>
  
            <el-form-item label="土方量数据" required>
              <input
                type="file"
                accept=".xlsx"
                style="display:none"
                :ref="(el) => setFanFileRef(el, index, 'earthData')"
                @change="handleFanFileChange($event, index, 'earthData')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerFanFileInput(index, 'earthData')">
                点击上传
              </el-button>
              <span v-if="scheme.earthDataFile" class="uploaded-name">{{ scheme.earthDataFile }}</span>
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click.stop="handleDownloadTemplate('fanBaseEarth')">下载模板</span>
              </div>
            </el-form-item>
  
            <el-form-item label="土石方情况" required>
              <el-radio-group v-model="scheme.soilType">
                <el-radio label="岩质">岩质</el-radio>
                <el-radio label="土质">土质</el-radio>
              </el-radio-group>
            </el-form-item>
  
            <el-form-item label="施工工序" required>
              <div class="process-section">
                <div class="process-btn-row">
                  <button
                    v-for="proc in fanBaseProcessOptions"
                    :key="proc.key"
                    type="button"
                    class="process-btn"
                    :class="{ active: isFanProcessSelected(index, proc.key) }"
                    @click="toggleFanProcess(index, proc)"
                  >
                    {{ proc.key }}
                  </button>
                </div>
                <div class="process-hint">
                  说明：请按照实际扫描的工序选择，系统会按照该工序及顺序计算工程量。
                </div>
                <div v-if="scheme.processes.length" class="process-sequence">
                  <template v-for="(proc, pIndex) in scheme.processes" :key="pIndex">
                    <span v-if="pIndex > 0" class="arrow">→</span>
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
                        cm）
                      </template>
                    </span>
                  </template>
                </div>
              </div>
            </el-form-item>
          </el-form>
        </div>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, watch, nextTick } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Upload as UploadIcon, Edit, Close } from '@element-plus/icons-vue'
  
  const props = defineProps({
    projectId: { type: String, default: '' }
  })
  
  const isDirty = ref(false)
  
  const fanBaseProcessOptions = [
    { key: '土石方', needThickness: false },
    { key: '垫层', needThickness: true },
    { key: '绑扎钢筋', needThickness: false },
    { key: '教主模板', needThickness: false },
    { key: '混凝土基础', needThickness: false },
    { key: '基础回填', needThickness: false },
    { key: '平台回复', needThickness: false }
  ]
  
  let schemeIdCounter = 0
  
  const createFanBaseScheme = () => ({
    id: ++schemeIdCounter,
    name: `基础方案${schemeIdCounter}`,
    nameInput: `基础方案${schemeIdCounter}`,
    editing: false,
    soilType: '土质',
    processes: [],
    dwgFile: '',
    keyDataFile: '',
    earthDataFile: ''
  })
  
  const fanBaseSchemes = ref([])
  const schemeNameInputRefs = ref([])
  
  const addFanBaseScheme = () => {
    fanBaseSchemes.value.push(createFanBaseScheme())
  }
  
  const removeFanBaseScheme = (index) => {
    fanBaseSchemes.value.splice(index, 1)
  }
  
  const startEditSchemeName = async (index) => {
    fanBaseSchemes.value[index].nameInput = fanBaseSchemes.value[index].name
    fanBaseSchemes.value[index].editing = true
    await nextTick()
    const inputs = schemeNameInputRefs.value
    if (inputs && inputs[index]) {
      const el = inputs[index].$el || inputs[index]
      const input = el.querySelector ? el.querySelector('input') : null
      if (input) input.focus()
    }
  }
  
  const confirmSchemeName = (index) => {
    const val = fanBaseSchemes.value[index].nameInput.trim()
    if (!val) {
      ElMessage.warning('方案名称不能为空')
      return
    }
    fanBaseSchemes.value[index].name = val
    fanBaseSchemes.value[index].editing = false
  }
  
  const isFanProcessSelected = (schemeIndex, key) =>
    fanBaseSchemes.value[schemeIndex].processes.some((p) => p.key === key)
  
  const toggleFanProcess = (schemeIndex, proc) => {
    const processes = fanBaseSchemes.value[schemeIndex].processes
    const existingIndex = processes.findIndex((p) => p.key === proc.key)
    if (existingIndex !== -1) {
      processes.splice(existingIndex, 1)
    } else {
      processes.push({ key: proc.key, needThickness: proc.needThickness, thickness: '' })
    }
  }
  
  const fanFileInputRefs = {}
  
  const setFanFileRef = (el, index, field) => {
    if (el) fanFileInputRefs[`${index}-${field}`] = el
  }
  
  const triggerFanFileInput = (index, field) => {
    const input = fanFileInputRefs[`${index}-${field}`]
    if (input) input.click()
  }
  
  const handleFanFileChange = (event, index, field) => {
    const file = event.target.files[0]
    if (!file) return
    if (field === 'dwg') fanBaseSchemes.value[index].dwgFile = file.name
    else if (field === 'keyData') fanBaseSchemes.value[index].keyDataFile = file.name
    else if (field === 'earthData') fanBaseSchemes.value[index].earthDataFile = file.name
    event.target.value = ''
  }
  
  const handleDownloadTemplate = (type) => {
    ElMessage.info(`下载 ${type} 数据模板`)
  }
  
  watch(fanBaseSchemes, () => {
    isDirty.value = true
  }, { deep: true })
  
  const save = async () => {
    if (fanBaseSchemes.value.length === 0) {
      ElMessage.error('请至少添加一个基础方案')
      return false
    }
    for (let i = 0; i < fanBaseSchemes.value.length; i++) {
      const scheme = fanBaseSchemes.value[i]
      if (!scheme.keyDataFile) { ElMessage.error(`【${scheme.name}】请上传关键数据`); return false }
      if (!scheme.earthDataFile) { ElMessage.error(`【${scheme.name}】请上传土方量数据`); return false }
      if (scheme.processes.length === 0) { ElMessage.error(`【${scheme.name}】请选择施工工序`); return false }
    }
  
    try {
      // TODO: 替换为实际接口
      // await saveFanBaseData({ projectId: props.projectId, schemes: fanBaseSchemes.value })
      ElMessage.success('风机基础数据保存成功')
      isDirty.value = false
      return true
    } catch {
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
  
  .add-scheme-row {
    margin-bottom: 10px;
  }
  
  .add-scheme-btn {
    color: #409eff;
    font-size: 14px;
    cursor: pointer;
    user-select: none;
  }
  
  .add-scheme-btn:hover {
    opacity: 0.8;
  }
  
  .fan-base-scheme-block {
    margin: 10px 0;
    padding: 16px;
    background: #f5f7fa;
    border-radius: 6px;
  }
  
  .scheme-header {
    margin-bottom: 14px;
  }
  
  .scheme-title-row {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .scheme-name {
    font-size: 14px;
    font-weight: 600;
    color: #303133;
  }
  
  .scheme-edit-icon {
    font-size: 14px;
    color: #909399;
    cursor: pointer;
  }
  
  .scheme-edit-icon:hover {
    color: #409eff;
  }
  
  .scheme-close-icon {
    margin-left: auto;
    font-size: 14px;
    color: #909399;
    cursor: pointer;
  }
  
  .scheme-close-icon:hover {
    color: #f56c6c;
  }
  
  .scheme-form {
    margin-top: 0;
  }
  
  .uploaded-name {
    margin-left: 10px;
    font-size: 12px;
    color: #67c23a;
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
  
  .process-btn:hover {
    border-color: #409eff;
    color: #409eff;
  }
  
  .process-btn.active {
    background: #ecf5ff;
    color: #409eff;
    border-color: #409eff;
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
    font-size: 13px;
    color: #303133;
  }
  
  .arrow {
    color: #909399;
    font-size: 13px;
    padding: 0 2px;
  }
  </style>
  