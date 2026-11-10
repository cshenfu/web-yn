<template>
  <div v-if="isMobile" class="report-filter-bar is-mobile">
    <el-input
      v-model="searchParams.projectName"
      class="mobile-name"
      placeholder="项目名称"
      clearable
      :suffix-icon="Search"
      @keyup.enter="handleSearch"
      @clear="handleSearch"
    />
    <el-button @click="openFilter">筛选</el-button>
    <div v-if="filterOpen" class="sheet-mask" @click="filterOpen = false"></div>
    <section v-if="filterOpen" class="sheet">
      <h3>筛选</h3>
      <label>负责人</label>
      <el-select v-model="draft.managerId" placeholder="负责人" clearable>
        <el-option
          v-for="item in managerOptions"
          :key="`${item.managerId}-${item.managerName}`"
          :label="item.managerName"
          :value="item.managerId"
        />
      </el-select>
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
  <div v-else class="report-filter-bar">
    <div class="filter-group">
      <el-select
        v-model="searchParams.managerId"
        class="w-135"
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

      <el-cascader
        v-model="searchParams.areaCode"
        class="w-135"
        :options="areaCodeOptions"
        :props="areaCascaderProps"
        placeholder="项目位置"
        :show-all-levels="false"
        clearable
        filterable
        @change="handleSearch"
      />

      <el-input
        v-model="searchParams.projectName"
        class="w-231"
        placeholder="项目名称"
        clearable
        :suffix-icon="Search"
        @keyup.enter="handleSearch"
        @clear="handleSearch"
      />

      <el-button type="primary" class="search-btn" @click="handleSearch">搜索</el-button>
    </div>
  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { Search } from '@element-plus/icons-vue'
import { useMobileViewport } from '@/composables/useMobileViewport'

const props = defineProps({
  searchParams: { type: Object, required: true },
  managerOptions: { type: Array, default: () => [] },
  areaCodeOptions: { type: Array, default: () => [] },
})

const emit = defineEmits(['search'])
const { isMobile } = useMobileViewport()
const filterOpen = ref(false)
const draft = reactive({ managerId: '', areaCode: [] })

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
 * 打开筛选弹层，并把当前条件抄进草稿。
 *
 * @returns {void}
 */
function openFilter() {
  draft.managerId = props.searchParams.managerId || ''
  draft.areaCode = [...(props.searchParams.areaCode || [])]
  filterOpen.value = true
}

/**
 * 清空弹层里的筛选项，不立即查询。
 *
 * @returns {void}
 */
function resetDraft() {
  draft.managerId = ''
  draft.areaCode = []
}

/**
 * 把草稿写回查询条件并查询。
 *
 * @returns {void}
 */
function applyDraft() {
  props.searchParams.managerId = draft.managerId
  props.searchParams.areaCode = [...draft.areaCode]
  filterOpen.value = false
  emit('search')
}
</script>

<style scoped>
.report-filter-bar {
  display: flex;
  align-items: center;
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

.search-btn {
  min-width: 60px;
  padding: 8px 16px;
  border-radius: 3px;
}

.is-mobile {
  gap: 8px;
}

.mobile-name {
  flex: 1;
  min-width: 0;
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
.sheet :deep(.el-cascader) {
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
