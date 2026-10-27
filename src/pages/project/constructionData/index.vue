<template>
  <div class="construction-data-page">
    <div class="form-panel map-side-panel" :class="{ collapsed: isCollapsed }">
      <SideCollapseBtn :collapsed="isCollapsed" @toggle="toggleCollapse" />

      <!-- 面包屑 -->
      <div class="breadcrumb">
        <span class="breadcrumb-link" @click="goProjectManage">项目管理</span>
        <span class="separator">/</span>
        <span>{{ projectName }}</span>
      </div>

      <div class="panel-body">
        <h2 class="page-title">施工数据</h2>

        <!-- 步骤色块 -->
        <div class="step-tabs">
          <div
            v-for="tab in tabList"
            :key="tab.key"
            class="step-tab"
            :class="{ active: activeTab === tab.key }"
            @click="switchTab(tab.key)"
          >
            {{ tab.label }}
          </div>
        </div>

        <!-- 说明 -->
        <div class="tip-text">
          说明：将数据存放至对应的文件目录中。扫描工序及文件格式说明，详见
          <span class="tip-link" @click="handleViewRequirement">扫描数据要求</span>。
        </div>

        <!-- 数据分组 -->
        <div class="group-list">
          <div v-for="group in currentGroups" :key="group.title" class="data-group">
            <h3 class="group-title">{{ group.title }}</h3>
            <div
              v-for="item in group.items"
              :key="item.key"
              class="data-row"
              :style="{ '--upload-progress': getState(item.key).progress + '%' }"
            >
              <!-- 名称 + 状态图标 -->
              <span class="data-name">
                {{ item.label }}
                <el-icon class="status-icon" :class="{ active: getState(item.key).hasData }">
                  <CircleCheckFilled />
                </el-icon>
              </span>

              <!-- 文件路径 -->
              <span
                class="data-path"
                :class="{ clickable: getState(item.key).hasData }"
                :title="getState(item.key).path"
                @click="getState(item.key).hasData && openFileManager(item)"
              >
                {{ getState(item.key).path || '—' }}
              </span>

              <!-- 状态信息 -->
              <span
                class="data-info"
                :class="{ warn: !getState(item.key).hasData && !getState(item.key).loading }"
              >
                <template v-if="getState(item.key).loading">加载中…</template>
                <template v-else-if="getState(item.key).hasData">
                  共有 {{ getState(item.key).count }} 个数据
                </template>
                <template v-else>未检测到数据</template>
              </span>

              <!-- 上传按钮 -->
              <button
              v-if="item.key != 'progress.platform.pointCloud'"
                class="upload-btn"
                :class="{ uploading: getState(item.key).uploading }"
                :disabled="getState(item.key).uploading || getState(item.key).loading"
                @click="triggerUpload(item)"
              >
                {{ getState(item.key).uploading ? `${getState(item.key).progress}%` : '上传' }}
              </button>

              <!-- 刷新图标 -->
              <el-icon
                class="refresh-icon"
                :class="{ spinning: getState(item.key).loading }"
                @click="handleRefresh(item.key)"
              >
                <Refresh />
              </el-icon>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 隐藏文件选择框（共用一个，按行切换） -->
    <input
      ref="fileInputRef"
      type="file"
      multiple
      style="display: none"
      @change="handleFileChange"
    />

    <FileManagerDialog
      ref="fileDialogRef"
      v-model="fileDialogVisible"
      :project-id="projectId"
      :item="fileDialogItem"
      :uploading="fileDialogUploadState.uploading"
      :upload-progress="fileDialogUploadState.progress"
      @upload="triggerUpload"
      @refresh="handleFileDialogRefresh"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Refresh, CircleCheckFilled } from '@element-plus/icons-vue'
import { S3Client } from '@aws-sdk/client-s3'
import { Upload } from '@aws-sdk/lib-storage'
import SideCollapseBtn from '@/components/side-collapse-btn/index.vue'
import { useSharedCesiumMap } from '@/composables/useSharedCesiumMap'
import FileManagerDialog from './components/FileManagerDialog.vue'
import {
  getFileList,
  getKeyUrl,
  saveBigFile,
  parseFileTitle
} from '@/api/modules/project'

defineOptions({ name: 'constructionData' })

const route = useRoute()
const router = useRouter()
const { resizeMapViewSoon } = useSharedCesiumMap()
const projectId   = route.query.projectId
const projectName = route.query.projectName || '项目'

const isCollapsed = ref(false)
const activeTab   = ref('raw')
const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value
  resizeMapViewSoon()
}

const fileDialogVisible = ref(false)
const fileDialogItem = ref(null)
const fileDialogRef = ref(null)

// ============ 配置驱动 ============
const tabList = Object.freeze([
  { key: 'raw',      label: '原始数据' },
  { key: 'progress', label: '进度数据' },
  { key: 'finished', label: '完工数据' }
])

const tabGroupsMap = Object.freeze({
  raw: [
    {
      title: '原始地貌数据',
      items: [
        { key: 'raw.terrain.pointCloud', label: '点云数据',     type: 5 },
        { key: 'raw.terrain.oblique',    label: '倾斜摄影数据', type: 6 }
      ]
    }
  ],
  progress: [
    { title: '道路数据',     items: [{ key: 'progress.road.pointCloud',       label: '点云数据', type: 1 }] },
    { title: '风机基础',     items: [{ key: 'progress.fanBase.pointCloud',    label: '点云数据', type: 2 }] },
    { title: '吊装平台数据', items: [{ key: 'progress.platform.pointCloud',   label: '点云数据', type: 3 }] },
    { title: '升压站数据',   items: [{ key: 'progress.substation.pointCloud', label: '点云数据', type: 4 }] }
  ],
  finished: [
    {
      title: '道路',
      items: [
        { key: 'finished.road.pointCloud', label: '点云数据',     type: 7  },
        { key: 'finished.road.oblique',    label: '倾斜摄影数据', type: 11 }
      ]
    },
    {
      title: '风机',
      items: [
        { key: 'finished.fan.pointCloud', label: '点云数据',     type: 8  },
        { key: 'finished.fan.oblique',    label: '倾斜摄影数据', type: 12 }
      ]
    },
    {
      title: '升压站',
      items: [
        { key: 'finished.substation.pointCloud', label: '点云数据',     type: 10 },
        { key: 'finished.substation.oblique',    label: '倾斜摄影数据', type: 14 }
      ]
    }
  ]
})

const currentGroups = computed(() => tabGroupsMap[activeTab.value] || [])

// ============ 扁平状态 map ============
const dataMap = reactive({})

const getState = (key) => {
  if (!dataMap[key]) {
    dataMap[key] = {
      path:      '',
      count:     0,
      size:      '',
      hasData:   false,
      loading:   false,
      loaded:    false,
      uploading: false,
      progress:  0
    }
  }
  return dataMap[key]
}

// ============ 通过 key 找到 item 配置 ============
const findItemConfig = (key) => {
  for (const groups of Object.values(tabGroupsMap)) {
    for (const group of groups) {
      const item = group.items.find(i => i.key === key)
      if (item) return item
    }
  }
  return null
}

// ============ 加载单条数据 ============
const loadItem = async (key, force = false) => {
  const state = getState(key)
  if (state.loading) return
  if (state.loaded && !force) return

  const itemConfig = findItemConfig(key)
  if (!itemConfig) return

  state.loading = true
  try {
    const res = await getFileList({ projectId, type: itemConfig.type })
    if (res.code === 200) {
      const list = res.data || []
      state.count   = list.length
      state.hasData = list.length > 0
      state.path    = list[0]?.filePath || ''
      state.size    = ''
    }
    state.loaded = true
  } catch {
    ElMessage.error('数据加载失败')
  } finally {
    state.loading = false
  }
}

const handleRefresh = (key) => loadItem(key, true)

const fileDialogUploadState = computed(() => {
  const item = fileDialogItem.value
  return item ? getState(item.key) : { uploading: false, progress: 0 }
})

const openFileManager = (item) => {
  fileDialogItem.value = item
  fileDialogVisible.value = true
}

const handleFileDialogRefresh = () => {
  if (fileDialogItem.value) loadItem(fileDialogItem.value.key, true)
}

const loadCurrentTab = () => {
  currentGroups.value.forEach(group => {
    group.items.forEach(item => loadItem(item.key))
  })
}

const switchTab = (key) => {
  if (activeTab.value === key) return
  activeTab.value = key
}

watch(activeTab, loadCurrentTab, { immediate: true })

// ============ 上传逻辑 ============
const fileInputRef      = ref(null)
const currentUploadItem = ref(null)

const triggerUpload = (item) => {
  currentUploadItem.value = item
  fileInputRef.value.value = ''
  fileInputRef.value.click()
}

/**
 * 判断某类型数据是否允许只上传 1 个文件
 * - 过程数据道路：文件名包含 '00'
 * - 过程数据风机基础：文件名第 4、5 位为 '00'
 * - 其他类型：必须 2 个文件
 */
const canUploadSingle = (item, baseName) => {
  if (!baseName) return false
  if (item.key === 'progress.road.pointCloud') {
    // 道路：文件名包含 00（如需改为"第4第5位是00"，改成 baseName.slice(3, 5) === '00'）
    return baseName.includes('00')
  }
  if (item.key === 'progress.fanBase.pointCloud') {
    // 风机基础：第 4、5 位是 00（1-based 位置，索引 3、4）
    return baseName.slice(3, 5) === '00'
  }
  return false
}

// 解析接口返回字符串中的“状态名称”
const parseStatusName = (text = '') => {
  const match = text.match(/状态名称[:：]\s*([^,，]+)/)
  return match ? match[1].trim() : ''
}

// 解析接口返回字符串中的“工序名称”
const parseProcessName = (text = '') => {
  const match = text.match(/工序名称[:：]\s*([^,，]+)/)
  return match ? match[1].trim() : ''
}

// handleFileChange：支持 1~3 个文件，并按接口返回状态校验
const handleFileChange = async (e) => {
  const files = Array.from(e.target.files)
  const item  = currentUploadItem.value
  if (!item || !files.length) return

  if (files.length > 3) {
    ElMessage.error('最多同时选择 3 个文件')
    return
  }

  const baseNames = files.map(f => f.name.replace(/\.[^.]+$/, ''))
  // 主文件名：排除 _路面 后缀后的名称
  const baseName = baseNames.find(n => !n.endsWith('_路面')) || baseNames[0]

  // 2 个或 3 个文件时，调用接口解析文件标题，判断是否完工
  let statusName = ''
  let processName = ''
  if (files.length === 2 || files.length === 3) {
    try {
      const res = await parseFileTitle({ fileName: baseName, fileType: item.type })
      if (res.code !== 200) {
        ElMessage.error(res.msg || '解析文件标题失败')
        return
      }
      statusName = parseStatusName(res.data || '')
      processName = parseProcessName(res.data || '')
    } catch (err) {
      ElMessage.error('解析文件标题失败，请稍后重试')
      return
    }
  }

  // 状态名称包含“完工”即视为完工
  const isFinished = statusName.includes('完工')

  if (isFinished) {
    const actualNames = files.map(f => f.name)
    if (processName === '挡墙') {
      // 挡墙完工：只需 fileName.las、fileName.dxf 两个文件
      if (files.length !== 2) {
        ElMessage.warning(`挡墙数据已完工，请一次性上传 2 个文件：${baseName}.las、${baseName}.dxf`)
        return
      }
      const expected = [`${baseName}.las`, `${baseName}.dxf`]
      const ok = expected.every(name => actualNames.includes(name)) && actualNames.length === 2
      if (!ok) {
        ElMessage.error(`挡墙完工数据必须一次性上传 ${baseName}.las、${baseName}.dxf 两个文件`)
        return
      }
    } else {
      // 其他工序完工：必须一次性上传 fileName.las、fileName.dxf、fileName_路面.dxf 三个文件
      if (files.length !== 3) {
        ElMessage.warning(`该数据已完工，请一次性上传 3 个文件：${baseName}.las、${baseName}.dxf、${baseName}_路面.dxf`)
        return
      }
      const expected = [
        `${baseName}.las`,
        `${baseName}.dxf`,
        `${baseName}_路面.dxf`
      ]
      const ok = expected.every(name => actualNames.includes(name)) && actualNames.length === 3
      if (!ok) {
        ElMessage.error(`完工数据必须一次性上传 ${baseName}.las、${baseName}.dxf、${baseName}_路面.dxf 三个文件`)
        return
      }
    }
  } else {
    // 未完工（或未识别到“完工”）
    if (files.length === 3) {
      ElMessage.error('未完工数据只需上传 2 个文件，请勿上传 3 个')
      return
    }
    if (files.length === 1) {
      // 单文件规则（00 规则）
      if (!canUploadSingle(item, baseName)) {
        ElMessage.error('该数据类型需同时上传 2 个文件（文件名相同，格式不同）')
        return
      }
    } else {
      // 双文件：同名不同扩展名
      if (new Set(baseNames).size !== 1) {
        ElMessage.error('2 个文件的名称必须相同，仅扩展名不同')
        return
      }
      const exts = files.map(f => f.name.split('.').pop().toLowerCase())
      if (new Set(exts).size !== exts.length) {
        ElMessage.error('2 个文件的扩展名必须各不相同')
        return
      }
    }
  }

  const state    = getState(item.key)
  state.uploading = true
  state.progress  = 0

  try {
    const credRes = await getKeyUrl({ projectName, type: item.type })
    if (credRes.code !== 200) throw new Error('获取上传凭证失败')
    const creds = credRes.data

    // 顺序上传，避免并发分片互相干扰
    for (let i = 0; i < files.length; i++) {
      await uploadToRustfs(creds, files[i], (pct) => {
        state.progress = Math.round((i * 100 + pct) / files.length)
      })
    }
    state.progress = 100

    await saveBigFile({
      fileName:  baseName,
      filePath:  `${creds.dir}/${baseName}`,
      projectId: Number(projectId),
      projectName,
      fileType:  item.type
    })

    state.path    = `${creds.dir}/${baseName}`
    state.hasData = true
    state.count   = Math.max(state.count + 1, 1)

    ElMessage.success('上传成功')
    await loadItem(item.key, true)
    if (fileDialogVisible.value && fileDialogItem.value?.key === item.key) {
      await fileDialogRef.value?.refresh()
    }
  } catch (err) {
    ElMessage.error(err?.message || '上传失败，请稍后重试')
  } finally {
    state.uploading = false
    state.progress  = 0
  }
}

/**
 * 向 RustFS（S3 兼容）上传单个文件。
 * 使用 @aws-sdk/lib-storage Upload 类，自动分片、自动重试、实时进度。
 *
 * creds.dir 格式: '/bucket/prefix/...'
 *   第一段为 bucket 名称，其余为 key 前缀
 *   例: '/data/user/huadian/demo_project/origin/las'
 *     → Bucket = 'data'
 *     → Key    = 'user/huadian/demo_project/origin/las/filename.las'
 */
const uploadToRustfs = (creds, file, onProgress) => {
  const parts     = creds.dir.replace(/^\//, '').split('/')
  const bucket    = 'yunnan'
  const keyPrefix = parts.join('/')
  const key       = keyPrefix ? `${keyPrefix}/${file.name}` : file.name

  const client = new S3Client({
    endpoint:    'https://yn-rustfs.wh-ge.com',
    region:      'us-east-1',
    credentials: {
      accessKeyId:     creds.accessKey,
      secretAccessKey: creds.secretKey,
    },
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',  // ← 加这行
    responseChecksumValidation: 'WHEN_REQUIRED',  // ← 加这行
  })

  const upload = new Upload({
    client,
    params: {
      Bucket:      bucket,
      Key:         key,
      Body:        file,
      ContentType: file.type || 'application/octet-stream',
    },
    queueSize:         3,               // ★ 并发分片数
    partSize:          10 * 1024 * 1024, // ★ 分片大小
    leavePartsOnError: false,           // false = 失败时自动清理已上传分片
  })

  upload.on('httpUploadProgress', ({ loaded, total }) => {
    if (total && onProgress) {
      onProgress(Math.round((loaded / total) * 100))
    }
  })

  return upload.done()
}

// ============ 其他 ============
const goProjectManage       = () => router.push('/projectManage')
const handleViewRequirement = () => window.open('/yn/docs/scan-requirement.pdf', '_blank')
</script>

<style scoped>
.construction-data-page {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: clip;
  pointer-events: none;
  background: transparent;
}

.form-panel {
  pointer-events: auto;
  position: absolute;
  left: 0;
  top: 0;
  z-index: 20;
  width: 750px;
  height: 100%;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 4px 0 18px rgba(0, 0, 0, 0.14);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
  box-sizing: border-box;
  overflow-y: auto;
}

.form-panel.collapsed {
  transform: translateX(-100%);
  box-shadow: none;
}

/* ============ 面包屑 ============ */
.breadcrumb {
  height: 52px;
  padding: 0 28px;
  display: flex;
  align-items: center;
  font-size: 14px;
  color: #606266;
  box-sizing: border-box;
}

.breadcrumb-link {
  color: #acacac;
  cursor: pointer;
}
.breadcrumb-link:hover { color: #303133; }

.separator {
  margin: 0 8px;
  color: #c0c4cc;
}

/* ============ 面板内容 ============ */
.panel-body {
  width: 88%;
  max-width: 720px;
  margin: 8px auto 36px;
}

.page-title {
  margin: 0 0 18px;
  font-size: 22px;
  font-weight: 600;
  color: #303133;
  text-align: center;
}

/* ============ 步骤色块 ============ */
.step-tabs {
  display: flex;
  gap: 12px;
  margin-bottom: 14px;
}
.step-tab {
  flex: 1;
  height: 60px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  font-weight: 500;
  color: #4a4a4a;
  background: #e9ecef;
  border-radius: 6px;
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
  user-select: none;
}
.step-tab.active {
  background: #2776ff;
  color: #ffffff;
}

/* ============ 说明 ============ */
.tip-text {
  margin-bottom: 16px;
  font-size: 13px;
  color: #909399;
  line-height: 1.6;
}
.tip-link {
  color: #2776ff;
  cursor: pointer;
}
.tip-link:hover { text-decoration: underline; }

/* ============ 分组 ============ */
.group-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.data-group {
  background: #ffffff;
  border-radius: 6px;
  padding: 14px 18px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

.group-title {
  position: relative;
  margin: 0 0 12px;
  padding-left: 10px;
  font-size: 15px;
  font-weight: 600;
  color: #303133;
}
.group-title::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 3px;
  height: 14px;
  background: #303133;
  border-radius: 2px;
}

/* ============ 数据行 ============ */
.data-row {
  display: grid;
  grid-template-columns: 160px 1fr auto auto 28px;
  align-items: center;
  gap: 12px;
  height: 44px;
  padding: 0 14px;
  background: #f5f6f8;
  border-radius: 4px;
  position: relative;
}
.data-row + .data-row { margin-top: 8px; }

.data-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  color: #303133;
}

.status-icon {
  font-size: 16px;
  color: #c0c4cc;
  transition: color 0.2s;
}
.status-icon.active { color: #67c23a; }

.data-path {
  font-size: 13px;
  color: #606266;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.data-path.clickable {
  color: #2776ff;
  cursor: pointer;
}
.data-path.clickable:hover {
  text-decoration: underline;
}

.data-info {
  font-size: 13px;
  color: #606266;
  white-space: nowrap;
}
.data-info.warn { color: #e6a23c; }

/* ============ 上传按钮 ============ */
.upload-btn {
  padding: 0 12px;
  height: 28px;
  min-width: 58px;
  border: 1px solid #2776ff;
  border-radius: 4px;
  background: #ffffff;
  color: #2776ff;
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.2s, color 0.2s, opacity 0.2s;
}
.upload-btn:hover:not(:disabled) {
  background: #2776ff;
  color: #ffffff;
}
.upload-btn:disabled,
.upload-btn.uploading {
  opacity: 0.85;
  cursor: not-allowed;
  background: #e8f0ff;
  color: #2776ff;
}

/* ============ 进度条（上传中时覆盖在行底部）============ */
.data-row::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
  height: 3px;
  width: var(--upload-progress, 0%);
  background: #2776ff;
  border-radius: 0 2px 2px 0;
  transition: width 0.3s ease;
}

/* ============ 刷新图标 ============ */
.refresh-icon {
  font-size: 16px;
  color: #606266;
  cursor: pointer;
  transition: color 0.2s;
}
.refresh-icon:hover { color: #2776ff; }
.refresh-icon.spinning { animation: spin 1s linear infinite; }

@keyframes spin {
  from { transform: rotate(0deg); }
  to   { transform: rotate(360deg); }
}

.file-dialog-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.file-summary {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 18px;
  color: #606266;
  font-size: 13px;
}

.folder-path {
  max-width: 420px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #303133;
}

.dialog-refresh-icon {
  color: #c0c4cc;
  cursor: pointer;
}
.dialog-refresh-icon:hover {
  color: #2776ff;
}

.dialog-upload-btn {
  flex: 0 0 auto;
  height: 28px;
  padding: 0 12px;
  border: 1px solid #2776ff;
  border-radius: 4px;
  background: #fff;
  color: #2776ff;
  cursor: pointer;
}
.dialog-upload-btn:disabled {
  cursor: not-allowed;
  opacity: 0.6;
}

.file-manager-table {
  width: 100%;
}
</style>