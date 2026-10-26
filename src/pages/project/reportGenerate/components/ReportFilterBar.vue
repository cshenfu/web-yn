<template>
  <div class="report-filter-bar">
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
import { Search } from '@element-plus/icons-vue'

defineProps({
  searchParams: { type: Object, required: true },
  managerOptions: { type: Array, default: () => [] },
  areaCodeOptions: { type: Array, default: () => [] },
})

const emit = defineEmits(['search'])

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
</style>
