<template>
    <div class="common-upload">
      <!-- 上传按钮区 -->
      <div class="upload-trigger">
        <el-button
          :disabled="disabled || uploading || isLimitReached"
          :loading="uploading"
          type="primary"
          plain
          @click="triggerFileSelect"
        >
          <el-icon><Upload /></el-icon>
          {{ buttonText || '点击上传' }}
        </el-button>
        <span v-if="tip" class="upload-tip">{{ tip }}</span>
      </div>
  
      <!-- 隐藏的 file input -->
      <input
        ref="fileInput"
        type="file"
        :accept="accept"
        :multiple="multiple"
        style="display: none"
        @change="handleFileChange"
      />
  
      <!-- 已上传文件列表 -->
      <div v-if="showFileList && fileList.length" class="file-list">
        <div
          v-for="(item, idx) in fileList"
          :key="item.uid"
          class="file-item"
        >
          <div class="file-info">
            <el-icon><Document /></el-icon>
            <span class="file-name">{{ item.name }}</span>
            <el-progress
              v-if="item.progress !== undefined && item.progress < 100"
              :percentage="item.progress"
              :stroke-width="4"
              style="width: 120px; margin-left: 12px;"
            />
          </div>
          <el-icon class="file-delete" @click="removeFileByUid(item.uid)">
            <Close />
          </el-icon>
        </div>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, computed, watch } from 'vue'
  import { ElMessage } from 'element-plus'
  import { Upload, Document, Close } from '@element-plus/icons-vue'
  
  const props = defineProps({
    // 上传处理函数：接收原始 File 对象，返回 Promise，resolve 时需返回 { url, name, ...其他信息 }
    uploadHandler: {
      type: Function,
      required: true
    },
    // 按钮文案
    buttonText: {
      type: String,
      default: ''
    },
    // 是否多文件
    multiple: {
      type: Boolean,
      default: false
    },
    // 最大文件数量（多文件时生效，0表示不限制）
    maxCount: {
      type: Number,
      default: 1
    },
    // 接受的文件类型，如 ".jpg,.png,.pdf"
    accept: {
      type: String,
      default: ''
    },
    // 单文件大小限制（字节），0表示不限制
    maxSize: {
      type: Number,
      default: 100 * 1024 * 1024   // 100MB
    },
    // 是否禁用
    disabled: {
      type: Boolean,
      default: false
    },
    // 提示文字
    tip: {
      type: String,
      default: ''
    },
    // 是否显示文件列表
    showFileList: {
      type: Boolean,
      default: true
    },
    // 支持 v-model:fileList
    fileList: {
      type: Array,
      default: () => []
    }
  })
  
  const emit = defineEmits(['update:fileList', 'upload-success', 'upload-error', 'file-removed'])
  
  const fileInput = ref(null)
  const uploading = ref(false)
  const internalFileList = ref([])   // 存储已上传成功的文件对象 { uid, name, url, progress, ... }
  
  // 同步父组件传入的 fileList
  watch(
    () => props.fileList,
    (newVal) => {
      if (JSON.stringify(newVal) !== JSON.stringify(internalFileList.value)) {
        internalFileList.value = [...newVal]
      }
    },
    { immediate: true, deep: true }
  )
  
  // 向外暴露的列表
  const fileList = computed({
    get: () => internalFileList.value,
    set: (val) => {
      internalFileList.value = val
      emit('update:fileList', val)
    }
  })
  
  // 是否达到数量上限
  const isLimitReached = computed(() => {
    if (!props.multiple) return fileList.value.length >= 1
    if (props.maxCount > 0) return fileList.value.length >= props.maxCount
    return false
  })
  
  // 触发文件选择
  const triggerFileSelect = () => {
    if (props.disabled || uploading.value || isLimitReached.value) return
    fileInput.value.value = ''
    fileInput.value.click()
  }
  
  // 校验单个文件
  const validateFile = (file) => {
    // 类型校验
    if (props.accept) {
      const allowedTypes = props.accept.split(',').map(t => t.trim().toLowerCase())
      const ext = '.' + file.name.split('.').pop().toLowerCase()
      if (!allowedTypes.includes(ext) && !allowedTypes.includes(file.type)) {
        ElMessage.error(`文件 ${file.name} 类型不支持，仅支持 ${props.accept}`)
        return false
      }
    }
    // 大小校验
    if (props.maxSize > 0 && file.size > props.maxSize) {
      ElMessage.error(`文件 ${file.name} 超过大小限制 ${(props.maxSize / 1024 / 1024).toFixed(0)}MB`)
      return false
    }
    return true
  }
  
  // 处理文件选择
  const handleFileChange = async (event) => {
    const rawFiles = Array.from(event.target.files)
    if (rawFiles.length === 0) return
  
    // 数量限制二次校验
    let targetFiles = rawFiles
    if (!props.multiple) targetFiles = rawFiles.slice(0, 1)
    const remainSlots = props.maxCount > 0 ? props.maxCount - fileList.value.length : Infinity
    if (targetFiles.length > remainSlots) {
      ElMessage.warning(`最多只能再上传 ${remainSlots} 个文件`)
      targetFiles = targetFiles.slice(0, remainSlots)
    }
  
    for (const file of targetFiles) {
      if (!validateFile(file)) continue
      await uploadSingleFile(file)
    }
    event.target.value = ''
  }
  
  // 上传单个文件（带进度）
  const uploadSingleFile = async (file) => {
    const uid = Date.now() + '-' + Math.random().toString(36).substr(2, 6)
    // 先添加一个临时项，带进度 0
    const tempItem = {
      uid,
      name: file.name,
      url: '',
      progress: 0,
      raw: file
    }
    fileList.value = [...fileList.value, tempItem]
  
    // 更新进度的函数
    const updateProgress = (percent) => {
      const idx = fileList.value.findIndex(f => f.uid === uid)
      if (idx !== -1) {
        fileList.value[idx].progress = percent
        // 触发响应式更新
        fileList.value = [...fileList.value]
      }
    }
  
    uploading.value = true
    try {
      // 调用父组件传入的上传函数，支持进度回传
      const result = await props.uploadHandler(file, updateProgress)
      // result 必须包含 url 字段
      if (!result || !result.url) {
        throw new Error('uploadHandler 必须返回 { url, ... }')
      }
      // 更新为最终状态
      const idx = fileList.value.findIndex(f => f.uid === uid)
      if (idx !== -1) {
        fileList.value[idx] = {
          ...fileList.value[idx],
          url: result.url,
          progress: 100,
          ...result   // 允许额外字段如 name
        }
        // 如果 result.name 存在则覆盖显示名
        if (result.name) fileList.value[idx].name = result.name
        fileList.value = [...fileList.value]
      }
      emit('upload-success', fileList.value.find(f => f.uid === uid))
    } catch (error) {
      console.error('上传失败', error)
      ElMessage.error(`文件 ${file.name} 上传失败：${error.message || '未知错误'}`)
      // 删除临时项
      const idx = fileList.value.findIndex(f => f.uid === uid)
      if (idx !== -1) {
        fileList.value.splice(idx, 1)
        fileList.value = [...fileList.value]
      }
      emit('upload-error', { file, error })
    } finally {
      uploading.value = false
    }
  }
  
  // 删除文件（通过 uid）
  const removeFileByUid = (uid) => {
    const idx = fileList.value.findIndex(f => f.uid === uid)
    if (idx !== -1) {
      const removed = fileList.value[idx]
      fileList.value.splice(idx, 1)
      fileList.value = [...fileList.value]
      emit('file-removed', removed)
    }
  }
  
  // ----- 对外暴露的方法（供父组件 ref 调用）-----
  const clearFiles = () => {
    fileList.value = []
  }
  
  const getFileList = () => {
    return [...fileList.value]
  }
  
  const removeFile = (uid) => {
    removeFileByUid(uid)
  }
  
  const addFile = (fileInfo) => {
    // 手动添加一个已存在的文件（例如回显）
    if (!fileInfo.uid) fileInfo.uid = Date.now() + '-' + Math.random().toString(36).substr(2, 6)
    fileList.value = [...fileList.value, fileInfo]
  }
  
  defineExpose({
    clearFiles,
    getFileList,
    removeFile,
    addFile
  })
  </script>
  
  <style scoped>
  .common-upload {
    width: 100%;
  }
  .upload-trigger {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }
  .upload-tip {
    font-size: 12px;
    color: #909399;
  }
  .file-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .file-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 6px 12px;
    background: #f5f7fa;
    border-radius: 4px;
  }
  .file-info {
    display: flex;
    align-items: center;
    gap: 8px;
    flex: 1;
  }
  .file-name {
    font-size: 13px;
    color: #303133;
    word-break: break-all;
  }
  .file-delete {
    cursor: pointer;
    color: #909399;
    transition: color 0.2s;
  }
  .file-delete:hover {
    color: #f56c6c;
  }
  </style>