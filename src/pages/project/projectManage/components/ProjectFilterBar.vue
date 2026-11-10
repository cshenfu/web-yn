<template>
  <div v-if="isMobile" class="project-filter-bar is-mobile">
    <el-input
      v-model="searchParams.projectName"
      class="mobile-name"
      placeholder="项目名称"
      clearable
      :suffix-icon="Search"
      @keyup.enter="handleSearch"
      @clear="handleSearch"
    />
    <el-button class="filter-open" @click="openFilter">筛选</el-button>
    <el-button type="primary" class="create-btn" @click="handleCreateProject">
      <el-icon><FolderAdd /></el-icon>
      <span>新建项目</span>
    </el-button>
    <div v-if="filterOpen" class="sheet-mask" @click="filterOpen = false"></div>
    <section v-if="filterOpen" class="sheet">
      <h3>筛选</h3>
      <label>项目状态</label>
      <el-select v-model="draft.status" placeholder="项目状态" clearable>
        <el-option
          v-for="item in statusOptions"
          :key="item.code"
          :label="item.desc"
          :value="item.code"
        />
      </el-select>
      <label>负责人</label>
      <el-select v-model="draft.managerId" placeholder="负责人" clearable>
        <el-option
          v-for="item in managerOptions"
          :key="`${item.managerId}-${item.managerName}`"
          :label="item.managerName"
          :value="item.managerId"
        />
      </el-select>
      <label>创建时间</label>
      <el-date-picker
        v-model="draft.createDate"
        type="daterange"
        range-separator="~"
        start-placeholder="项目创建时间"
        end-placeholder="结束时间"
        value-format="YYYY-MM-DD"
      />
      <label>项目位置</label>
      <el-cascader
        v-model="draft.areaCode"
        :options="areaCodeOptions"
        :props="areaCascaderProps"
        placeholder="项目位置"
        :show-all-levels="false"
        clearable
        filterable
      />
      <div class="sheet-actions">
        <el-button @click="resetDraft">重置</el-button>
        <el-button type="primary" @click="applyDraft">确定</el-button>
      </div>
    </section>
  </div>
  <div v-else class="project-filter-bar">
    <div class="filter-group">
      <el-select
        v-model="searchParams.status"
        class="filter-item w-135"
        placeholder="项目状态"
        clearable
        @change="handleSearch"
      >
        <el-option
          v-for="item in statusOptions"
          :key="item.code"
          :label="item.desc"
          :value="item.code"
        />
      </el-select>

      <el-select
        v-model="searchParams.managerId"
        class="filter-item w-135"
        placeholder="负责人"
        clearable
        @change="handleSearch"
      >
        <el-option
          v-for="item in managerOptions"
          :key="`${item.managerId}-${item.managerName}`"
          :label="item.managerName"
          :value="item.managerId"
        />
      </el-select>

      <el-input
        v-model="searchParams.projectName"
        class="filter-item w-231"
        placeholder="项目名称"
        clearable
        :suffix-icon="Search"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      />

      <el-date-picker
        v-model="searchParams.createDate"
        class="filter-item date-range"
        type="daterange"
        range-separator="~"
        start-placeholder="项目创建时间"
        end-placeholder="结束时间"
        value-format="YYYY-MM-DD"
        @change="handleSearch"
      />

      <div class="search-group">
        <el-cascader
          v-model="searchParams.areaCode"
          class="filter-item w-135"
          :options="areaCodeOptions"
          :props="areaCascaderProps"
          placeholder="项目位置"
          :show-all-levels="false"
          clearable
          filterable
          @change="handleSearch"
        />
        <el-button type="primary" class="search-btn" @click="handleSearch">
          搜索
        </el-button>
      </div>
    </div>

    <el-button type="primary" class="create-btn" @click="handleCreateProject">
      <el-icon><FolderAdd /></el-icon>
      <span>新建项目</span>
    </el-button>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { FolderAdd, Search } from '@element-plus/icons-vue'
import { useMobileViewport } from '@/composables/useMobileViewport'

const props = defineProps({
  searchParams: { type: Object, required: true },
  statusOptions: { type: Array, default: () => [] },
  managerOptions: { type: Array, default: () => [] },
  areaCodeOptions: { type: Array, default: () => [] },
})

const emit = defineEmits(['search', 'create-project'])
const { isMobile } = useMobileViewport()
const filterOpen = ref(false)
const draft = reactive(emptyDraft())

const areaCascaderProps = {
  label: 'regionName',
  value: 'regionCode',
  children: 'subList',
  checkStrictly: true,
  emitPath: true,
}

/**
 * 通知父页按当前条件查询第一页。
 *
 * @returns {void}
 */
const handleSearch = () => {
  emit('search')
}

/**
 * 通知父页跳转新建项目。
 *
 * @returns {void}
 */
const handleCreateProject = () => {
  emit('create-project')
}

/**
 * 生成一份空的筛选草稿。
 *
 * @returns {{status: string, managerId: string, createDate: Array, areaCode: Array}} 草稿
 */
function emptyDraft() {
  return { status: '', managerId: '', createDate: [], areaCode: [] }
}

/**
 * 打开筛选弹层，并把当前条件抄进草稿。
 *
 * @returns {void}
 */
function openFilter() {
  draft.status = props.searchParams.status || ''
  draft.managerId = props.searchParams.managerId || ''
  draft.createDate = [...(props.searchParams.createDate || [])]
  draft.areaCode = [...(props.searchParams.areaCode || [])]
  filterOpen.value = true
}

/**
 * 清空弹层里的筛选项，不立即查询。
 *
 * @returns {void}
 */
function resetDraft() {
  Object.assign(draft, emptyDraft())
}

/**
 * 把草稿写回查询条件并查询。
 *
 * @returns {void}
 */
function applyDraft() {
  props.searchParams.status = draft.status
  props.searchParams.managerId = draft.managerId
  props.searchParams.createDate = [...draft.createDate]
  props.searchParams.areaCode = [...draft.areaCode]
  filterOpen.value = false
  emit('search')
}
</script>

<style scoped>
.project-filter-bar {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  width: 100%;
  flex-shrink: 0;
}

.filter-group {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.w-135 {
  width: 135px;
}

.w-231 {
  width: 231px;
}

.filter-group :deep(.el-date-editor.date-range) {
  flex: none;
  width: 240px;
}

.search-group {
  display: flex;
  align-items: center;
  gap: 16px;
}

.search-btn {
  min-width: 60px;
  padding: 8px 16px;
  border-radius: 3px;
}

.create-btn {
  flex-shrink: 0;
  padding: 8px 16px;
  border-radius: 3px;
}

.create-btn .el-icon {
  margin-right: 8px;
  font-size: 16px;
}

.is-mobile {
  align-items: center;
}

.mobile-name {
  flex: 1;
  min-width: 0;
}

.filter-open {
  flex-shrink: 0;
}

.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 40;
  background: rgba(8, 20, 34, 0.45);
}

.sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 41;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 16px 22px;
  border-radius: 16px 16px 0 0;
  background: #fff;
}

.sheet h3 {
  margin: 0 0 4px;
  font-size: 16px;
}

.sheet label {
  color: #6b7280;
  font-size: 13px;
}

.sheet :deep(.el-select),
.sheet :deep(.el-cascader),
.sheet :deep(.el-date-editor) {
  width: 100%;
}

.sheet-actions {
  display: flex;
  gap: 10px;
  margin-top: 8px;
}

.sheet-actions .el-button {
  flex: 1;
}
</style>
