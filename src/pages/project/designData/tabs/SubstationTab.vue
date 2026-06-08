<template>
    <div>
      <!-- 施工图纸 -->
      <div class="section-block">
        <div class="section-title">
          <span class="title-bar"></span>
          施工图纸
        </div>
  
        <el-form label-width="110px">
          <el-form-item label="升压站图纸">
            <input
              type="file"
              accept=".dwg,.pdf,.doc,.docx,.jpg,.png"
              style="display:none"
              ref="ssDwgInput"
              multiple
              @change="handleSsDwgChange"
            />
            <el-button type="primary" plain :icon="UploadIcon" @click="ssDwgInput?.click()">
              点击上传
            </el-button>
            <div v-if="substationForm.dwgFiles.length" class="ss-file-list">
              <div v-for="(name, i) in substationForm.dwgFiles" :key="i" class="ss-file-item">
                <span class="uploaded-name">{{ name }}</span>
                <el-icon class="ss-file-remove" @click="removeSsDwgFile(i)"><Close /></el-icon>
              </div>
            </div>
            <div class="upload-hint">
              支持dwg,pdf,doc,docx,jpg,png格式（最多上传5个，每个最大100M）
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
  
        <el-form ref="substationFormRef" :model="substationForm" label-width="110px">
          <el-form-item label="施工项目" prop="projectsChecked" :rules="substationProjectRules">
            <el-checkbox-group v-model="substationForm.projectsChecked">
              <el-checkbox
                v-for="proj in substationProjectOptions"
                :key="proj"
                :label="proj"
              >
                {{ proj }}
              </el-checkbox>
            </el-checkbox-group>
          </el-form-item>
        </el-form>
  
        <!-- 建筑类项目 -->
        <template v-for="bldg in substationBuildingTypes" :key="bldg">
          <div
            v-if="substationForm.projectsChecked.includes(bldg)"
            class="road-sub-form"
          >
            <div class="road-sub-title">{{ bldg }}</div>
  
            <el-form :model="substationBuildingForms[bldg]" label-width="140px">
              <el-form-item label="建筑外墙范围" required>
                <input
                  type="file"
                  accept=".kml,.kmz"
                  style="display:none"
                  :ref="(el) => setSsBldgRef(bldg, 'wall', el)"
                  @change="handleSsBldgFileChange($event, bldg, 'wallFile')"
                />
                <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerSsBldgFile(bldg, 'wall')">
                  点击上传
                </el-button>
                <span v-if="substationBuildingForms[bldg].wallFile" class="uploaded-name">
                  {{ substationBuildingForms[bldg].wallFile }}
                </span>
                <div class="upload-hint">支持kml/kmz格式（需为面类型数据）</div>
              </el-form-item>
  
              <el-form-item label="建筑主体高度" required>
                <el-input
                  v-model="substationBuildingForms[bldg].height"
                  placeholder="请输入"
                  style="width: 200px"
                  @input="(v) => onNumericInput(substationBuildingForms[bldg], 'height', v)"
                >
                  <template #append>m</template>
                </el-input>
              </el-form-item>
  
              <el-form-item label="土石方量" required>
                <input
                  type="file"
                  accept=".xlsx"
                  style="display:none"
                  :ref="(el) => setSsBldgRef(bldg, 'earth', el)"
                  @change="handleSsBldgFileChange($event, bldg, 'earthFile')"
                />
                <el-button type="primary" plain size="small" :icon="UploadIcon" @click="triggerSsBldgFile(bldg, 'earth')">
                  点击上传
                </el-button>
                <span v-if="substationBuildingForms[bldg].earthFile" class="uploaded-name">
                  {{ substationBuildingForms[bldg].earthFile }}
                </span>
                <div class="upload-hint">
                  支持xlsx格式，请
                  <span class="download-link" @click.stop="handleDownloadTemplate('substationEarth')">下载数据模板</span>
                </div>
              </el-form-item>
  
              <el-form-item label="土石方情况">
                <el-radio-group v-model="substationBuildingForms[bldg].soilType">
                  <el-radio label="岩质">岩质</el-radio>
                  <el-radio label="土质">土质</el-radio>
                </el-radio-group>
              </el-form-item>
  
              <el-form-item label="施工工序">
                <div class="process-section">
                  <div class="process-btn-row">
                    <button
                      v-for="proc in substationBuildingProcessOptions"
                      :key="proc"
                      type="button"
                      class="process-btn"
                      :class="{ disabled: substationBuildingForms[bldg].processes.includes(proc) }"
                      :disabled="substationBuildingForms[bldg].processes.includes(proc)"
                      @click="addSsBldgProcess(bldg, proc)"
                    >
                      {{ proc }}
                    </button>
                  </div>
                  <div class="process-hint">
                    说明：请按照实际扫描工序选择，系统会按照该工序及设计顺序计算工程量。
                  </div>
                  <div v-if="substationBuildingForms[bldg].processes.length" class="process-sequence">
                    <template v-for="(p, idx) in substationBuildingForms[bldg].processes" :key="idx">
                      <span v-if="idx > 0" class="arrow">→</span>
                      <span class="process-tag">{{ p }}</span>
                    </template>
                  </div>
                </div>
              </el-form-item>
            </el-form>
          </div>
        </template>
  
        <!-- 站内道路 -->
        <div
          v-if="substationForm.projectsChecked.includes('站内道路')"
          class="road-sub-form"
        >
          <div class="road-sub-title">站内道路</div>
  
          <el-form :model="substationRoadForm" label-width="140px">
            <div class="width-row">
              <el-form-item label="路面宽度" required>
                <el-input
                  v-model="substationRoadForm.roadWidth"
                  placeholder="请输入"
                  @input="(v) => onNumericInput(substationRoadForm, 'roadWidth', v)"
                >
                  <template #append>m</template>
                </el-input>
              </el-form-item>
  
              <el-form-item label="路基宽度" required>
                <el-input
                  v-model="substationRoadForm.baseWidth"
                  placeholder="请输入"
                  @input="(v) => onNumericInput(substationRoadForm, 'baseWidth', v)"
                >
                  <template #append>m</template>
                </el-input>
              </el-form-item>
            </div>
  
            <el-form-item label="道路中心线" required>
              <input
                type="file"
                accept=".kml,.kmz"
                style="display:none"
                ref="ssRoadCenterInput"
                @change="handleSsRoadFileChange($event, 'centerLine')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="ssRoadCenterInput?.click()">
                点击上传
              </el-button>
              <span v-if="substationRoadForm.centerLine" class="uploaded-name">
                {{ substationRoadForm.centerLine }}
              </span>
              <div class="upload-hint">支持kml/kmz格式（须有道路编号）</div>
            </el-form-item>
  
            <el-form-item label="路面纵断高程海拔">
              <input
                type="file"
                accept=".xlsx,.kml,.kmz"
                style="display:none"
                ref="ssRoadElevationInput"
                @change="handleSsRoadFileChange($event, 'elevation')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="ssRoadElevationInput?.click()">
                点击上传
              </el-button>
              <span v-if="substationRoadForm.elevation" class="uploaded-name">
                {{ substationRoadForm.elevation }}
              </span>
              <div class="upload-hint">
                支持xlsx,kml/kmz格式，xlsx请
                <span class="download-link" @click.stop="handleDownloadTemplate('elevation')">下载数据模板</span>
              </div>
            </el-form-item>
  
            <el-form-item label="施工工序" required>
              <div class="process-section">
                <div class="process-btn-row">
                  <button
                    v-for="proc in roadProcessOptions"
                    :key="proc.key"
                    type="button"
                    class="process-btn"
                    :class="{ disabled: isSsRoadProcessSelected(proc.key) }"
                    :disabled="isSsRoadProcessSelected(proc.key)"
                    @click="addSsRoadProcess(proc)"
                  >
                    {{ proc.key }}
                  </button>
                </div>
                <div class="process-hint">
                  说明：请按照实际扫描的工序选择，系统会按照该工序及顺序计算工程量。
                </div>
                <div v-if="substationRoadForm.processes.length" class="process-sequence">
                  <template v-for="(proc, index) in substationRoadForm.processes" :key="index">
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
  import { ref, reactive, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Upload as UploadIcon, Close } from '@element-plus/icons-vue'
  
  const props = defineProps({
    projectId: { type: String, default: '' }
  })
  
  const isDirty = ref(false)
  
  const substationProjectOptions = ['综合楼', '生产楼', '附属用房', '站内道路', '危废间']
  const substationBuildingTypes = ['综合楼', '生产楼', '附属用房', '危废间']
  const substationBuildingProcessOptions = [
    '场地平整', '基坑开挖', '垫层', '底板钢筋', '底板浇筑',
    '基础钢筋绑扎', '基础浇筑', '框架钢筋绑扎', '框架浇筑'
  ]
  const roadProcessOptions = [
    { key: '土石方', needThickness: false },
    { key: '换填', needThickness: false },
    { key: '垫层', needThickness: true },
    { key: '基层', needThickness: true },
    { key: '面层', needThickness: true },
    { key: '挡墙', needThickness: false },
    { key: '边沟', needThickness: false }
  ]
  
  const substationProjectRules = [
    { type: 'array', required: true, min: 1, message: '请至少选择一个施工项目', trigger: 'change' }
  ]
  
  const substationFormRef = ref(null)
  const substationForm = reactive({
    dwgFiles: [],
    projectsChecked: []
  })
  
  const ssDwgInput = ref(null)
  const ssRoadCenterInput = ref(null)
  const ssRoadElevationInput = ref(null)
  
  const handleSsDwgChange = (event) => {
    const files = Array.from(event.target.files || [])
    for (const f of files) {
      if (substationForm.dwgFiles.length >= 5) {
        ElMessage.warning('最多上传5个文件')
        break
      }
      if (f.size > 100 * 1024 * 1024) {
        ElMessage.warning(`【${f.name}】超过100M`)
        continue
      }
      substationForm.dwgFiles.push(f.name)
    }
    event.target.value = ''
  }
  
  const removeSsDwgFile = (index) => {
    substationForm.dwgFiles.splice(index, 1)
  }
  
  const createSubstationBuildingForm = () => ({
    wallFile: '',
    height: '',
    earthFile: '',
    soilType: '土质',
    processes: []
  })
  
  const substationBuildingForms = reactive({
    综合楼: createSubstationBuildingForm(),
    生产楼: createSubstationBuildingForm(),
    附属用房: createSubstationBuildingForm(),
    危废间: createSubstationBuildingForm()
  })
  
  const ssBldgFileInputRefs = {}
  
  const setSsBldgRef = (bldg, field, el) => {
    ssBldgFileInputRefs[`${bldg}-${field}`] = el
  }
  
  const triggerSsBldgFile = (bldg, field) => {
    const input = ssBldgFileInputRefs[`${bldg}-${field}`]
    if (input) input.click()
  }
  
  const handleSsBldgFileChange = (event, bldg, field) => {
    const file = event.target.files[0]
    if (!file) return
    substationBuildingForms[bldg][field] = file.name
    event.target.value = ''
  }
  
  const addSsBldgProcess = (bldg, proc) => {
    if (substationBuildingForms[bldg].processes.includes(proc)) return
    substationBuildingForms[bldg].processes.push(proc)
  }
  
  const substationRoadForm = reactive({
    roadWidth: '',
    baseWidth: '',
    centerLine: '',
    elevation: '',
    processes: []
  })
  
  const handleSsRoadFileChange = (event, field) => {
    const file = event.target.files[0]
    if (!file) return
    substationRoadForm[field] = file.name
    event.target.value = ''
  }
  
  const isSsRoadProcessSelected = (key) =>
    substationRoadForm.processes.some((p) => p.key === key)
  
  const addSsRoadProcess = (proc) => {
    if (isSsRoadProcessSelected(proc.key)) return
    substationRoadForm.processes.push({ key: proc.key, needThickness: proc.needThickness, thickness: '' })
  }
  
  const onNumericInput = (obj, field, value) => {
    obj[field] = String(value).replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
  }
  
  const handleDownloadTemplate = (type) => {
    ElMessage.info(`下载 ${type} 数据模板`)
  }
  
  watch([substationForm, substationBuildingForms, substationRoadForm], () => {
    isDirty.value = true
  }, { deep: true })
  
  const save = async () => {
    if (substationForm.projectsChecked.length === 0) {
      ElMessage.error('请至少选择一个施工项目')
      return false
    }
    for (const bldg of substationBuildingTypes) {
      if (!substationForm.projectsChecked.includes(bldg)) continue
      const f = substationBuildingForms[bldg]
      if (!f.wallFile) { ElMessage.error(`【${bldg}】请上传建筑外墙范围`); return false }
      if (!f.height) { ElMessage.error(`【${bldg}】请输入建筑主体高度`); return false }
      if (!f.earthFile) { ElMessage.error(`【${bldg}】请上传土石方量`); return false }
    }
    if (substationForm.projectsChecked.includes('站内道路')) {
      if (!substationRoadForm.roadWidth) { ElMessage.error('【站内道路】请输入路面宽度'); return false }
      if (!substationRoadForm.baseWidth) { ElMessage.error('【站内道路】请输入路基宽度'); return false }
      if (!substationRoadForm.centerLine) { ElMessage.error('【站内道路】请上传道路中心线'); return false }
      if (substationRoadForm.processes.length === 0) { ElMessage.error('【站内道路】请选择施工工序'); return false }
    }
  
    try {
      // TODO: 替换为实际接口
      // await saveSubstationData({ projectId: props.projectId, substationForm, substationBuildingForms, substationRoadForm })
      ElMessage.success('升压站数据保存成功')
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
    flex-wrap: wrap;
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
    font-size: 13px;
    color: #303133;
  }
  
  .arrow {
    color: #909399;
    font-size: 13px;
    padding: 0 2px;
  }
  
  .ss-file-list {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-top: 6px;
  }
  
  .ss-file-item {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  
  .ss-file-remove {
    cursor: pointer;
    color: #909399;
    font-size: 14px;
  }
  
  .ss-file-remove:hover {
    color: #f56c6c;
  }
  
  .uploaded-name {
    margin-left: 10px;
    font-size: 12px;
    color: #67c23a;
  }
  </style>
  