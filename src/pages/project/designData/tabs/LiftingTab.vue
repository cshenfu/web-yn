<template>
    <div>
      <div class="section-block">
        <div class="section-title">
          <span class="title-bar"></span>
          吊装平台
        </div>
  
        <div class="lifting-platform-block">
          <div class="lifting-platform-title">风机吊装平台</div>
  
          <el-form label-width="120px">
            <el-form-item label="吊装平台图纸">
              <input
                type="file"
                accept=".dwg,.pdf,.doc,.docx,.jpg,.png"
                style="display:none"
                ref="lpDwgInput"
                @change="handleLpFileChange($event, 'dwg')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="lpDwgInput?.click()">
                点击上传
              </el-button>
              <span v-if="form.dwgFile" class="uploaded-name">{{ form.dwgFile }}</span>
              <div class="upload-hint">支持dwg,pdf,doc,docx,jpg,png格式</div>
            </el-form-item>
  
            <el-form-item label="平台边界数据" required>
              <input
                type="file"
                accept=".kml,.kmz"
                style="display:none"
                ref="lpBoundaryInput"
                @change="handleLpFileChange($event, 'boundary')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="lpBoundaryInput?.click()">
                点击上传
              </el-button>
              <span v-if="form.boundaryFile" class="uploaded-name">{{ form.boundaryFile }}</span>
              <div class="upload-hint">
                支持kml,kmz格式（需为面类型数据，一个文件支持多个机位数据）
              </div>
            </el-form-item>
  
            <el-form-item label="土方量数据" required>
              <input
                type="file"
                accept=".xlsx"
                style="display:none"
                ref="lpEarthInput"
                @change="handleLpFileChange($event, 'earth')"
              />
              <el-button type="primary" plain size="small" :icon="UploadIcon" @click="lpEarthInput?.click()">
                点击上传
              </el-button>
              <span v-if="form.earthFile" class="uploaded-name">{{ form.earthFile }}</span>
              <div class="upload-hint">
                支持xlsx格式，请
                <span class="download-link" @click.stop="handleDownloadTemplate('liftingEarth')">下载模板</span>
              </div>
            </el-form-item>
  
            <el-form-item label="土石方情况">
              <el-radio-group v-model="form.soilType">
                <el-radio label="岩质">岩质</el-radio>
                <el-radio label="土质">土质</el-radio>
              </el-radio-group>
            </el-form-item>
          </el-form>
        </div>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, reactive, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Upload as UploadIcon } from '@element-plus/icons-vue'
  
  const props = defineProps({
    projectId: { type: String, default: '' }
  })
  
  const isDirty = ref(false)
  
  const form = reactive({
    dwgFile: '',
    boundaryFile: '',
    earthFile: '',
    soilType: '土质'
  })
  
  const lpDwgInput = ref(null)
  const lpBoundaryInput = ref(null)
  const lpEarthInput = ref(null)
  
  const handleLpFileChange = (event, field) => {
    const file = event.target.files[0]
    if (!file) return
    if (field === 'dwg') form.dwgFile = file.name
    else if (field === 'boundary') form.boundaryFile = file.name
    else if (field === 'earth') form.earthFile = file.name
    event.target.value = ''
  }
  
  const handleDownloadTemplate = (type) => {
    ElMessage.info(`下载 ${type} 数据模板`)
  }
  
  watch(form, () => {
    isDirty.value = true
  }, { deep: true })
  
  const save = async () => {
    if (!form.boundaryFile) {
      ElMessage.error('请上传平台边界数据')
      return false
    }
    if (!form.earthFile) {
      ElMessage.error('请上传土方量数据')
      return false
    }
  
    try {
      // TODO: 替换为实际接口
      // await saveLiftingPlatformData({ projectId: props.projectId, ...form })
      ElMessage.success('吊装平台数据保存成功')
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
  
  .lifting-platform-block {
    margin: 10px 0;
    padding: 16px;
    background: #f5f7fa;
    border-radius: 6px;
  }
  
  .lifting-platform-title {
    font-size: 14px;
    font-weight: 600;
    color: #303133;
    margin-bottom: 14px;
  }
  
  .uploaded-name {
    margin-left: 10px;
    font-size: 12px;
    color: #67c23a;
  }
  </style>
  