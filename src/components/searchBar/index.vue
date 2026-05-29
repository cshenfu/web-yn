<template>
  <div class="search-bar">
    <el-form :model="searchForm" inline class="search-form">
      <div class="search-left">
        <slot :form="searchForm"></slot>

        <el-form-item>
          <el-button type="primary" @click="handleSearch">搜索</el-button>
          <el-button @click="handleReset">重置</el-button>
        </el-form-item>
      </div>

      <div class="search-right">
        <slot name="actions"></slot>
      </div>
    </el-form>
  </div>
</template>

<script setup>
import { reactive, watch } from 'vue'

const props = defineProps({
  modelValue: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['update:modelValue', 'search', 'reset'])

const searchForm = reactive({})

const initForm = () => {
  Object.keys(searchForm).forEach((key) => {
    delete searchForm[key]
  })

  Object.keys(props.modelValue).forEach((key) => {
    searchForm[key] = props.modelValue[key]
  })
}

watch(
  () => props.modelValue,
  () => {
    initForm()
  },
  {
    immediate: true,
    deep: true
  }
)

const handleSearch = () => {
  const params = { ...searchForm }

  emit('update:modelValue', params)
  emit('search', params)
}

const handleReset = () => {
  Object.keys(searchForm).forEach((key) => {
    searchForm[key] = Array.isArray(searchForm[key]) ? [] : ''
  })

  const params = { ...searchForm }

  emit('update:modelValue', params)
  emit('reset', params)
  emit('search', params)
}
</script>

<style scoped>
.search-bar {
  width: 100%;
  padding: 16px 20px;
  background: #ffffff;
  border-radius: 8px 8px 0 0;
  box-sizing: border-box;
}

.search-form {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.search-left {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
}

.search-right {
  margin-left: 16px;
  display: flex;
  align-items: center;
}

:deep(.el-form-item) {
  margin-bottom: 12px;
}
</style>