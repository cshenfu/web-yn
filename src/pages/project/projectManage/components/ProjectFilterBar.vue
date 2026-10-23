<template>
  <div class="project-filter-bar">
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
import { FolderAdd, Search } from '@element-plus/icons-vue'

defineProps({
  searchParams: { type: Object, required: true },
  statusOptions: { type: Array, default: () => [] },
  managerOptions: { type: Array, default: () => [] },
  areaCodeOptions: { type: Array, default: () => [] },
})

const emit = defineEmits(['search', 'create-project'])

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
</style>
