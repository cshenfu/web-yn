<template>
    <div class="create-project-page">
      <TdMap
        class="page-map"
        map-type="satellite"
        height="100%"
      />
  
      <div
        class="form-panel"
        :class="{ collapsed: isCollapsed }"
      >
        <button class="collapse-btn" @click="toggleCollapse">
          <el-icon>
            <ArrowLeft v-if="!isCollapsed" />
            <ArrowRight v-else />
          </el-icon>
        </button>
  
        <template v-if="!isCollapsed">
          <div class="breadcrumb">
            <span class="breadcrumb-link" @click="goProjectManage">
              项目管理
            </span>
            <span class="separator">/</span>
            <span>{{ pageTitle }}</span>
          </div>
  
          <div class="form-wrapper">
            <h2 class="form-title">{{ pageTitle }}</h2>
  
            <el-form
              ref="formRef"
              :model="formData"
              :rules="formRules"
              label-width="110px"
            >
              <el-form-item label="项目名称" prop="projectName">
                <el-input
                  v-model="formData.projectName"
                  placeholder="请输入项目名称"
                />
              </el-form-item>
  
              <el-form-item label="施工工期" prop="constructionPeriod">
                <el-date-picker
                  v-model="formData.constructionPeriod"
                  type="daterange"
                  range-separator="至"
                  start-placeholder="开始日期"
                  end-placeholder="结束日期"
                  value-format="YYYY-MM-DD"
                  style="width: 100%"
                />
              </el-form-item>
  
              <el-form-item label="项目负责人" required>
                <div class="manager-row">
                  <el-form-item prop="managerName">
                    <el-input
                      v-model="formData.managerName"
                      placeholder="负责人姓名"
                    />
                  </el-form-item>
  
                  <el-form-item prop="managerPhone">
                    <el-input
                      v-model="formData.managerPhone"
                      placeholder="负责人手机号"
                    />
                  </el-form-item>
                </div>
              </el-form-item>
  
              <el-form-item label="场区范围" prop="areaRange">
                <el-button type="primary" plain @click="handleUploadArea">
                  上传场区范围数据
                </el-button>
                <span v-if="formData.areaRange" class="upload-tip">
                  已选择
                </span>
              </el-form-item>
  
              <el-form-item label="风机坐标" prop="fanCoordinate">
                <el-button type="primary" plain @click="handleUploadFan">
                  上传风机坐标数据
                </el-button>
                <span v-if="formData.fanCoordinate" class="upload-tip">
                  已选择
                </span>
              </el-form-item>
  
              <el-form-item label="项目状态" required>
                <div class="status-time-row">
                    <el-form-item prop="projectStatus">
                    <el-select
                        v-model="formData.projectStatus"
                        placeholder="请选择项目状态"
                        style="width: 100%"
                    >
                        <el-option label="待启动" value="待启动" />
                        <el-option label="施工中" value="施工中" />
                        <el-option label="停工中" value="停工中" />
                        <el-option label="已完工" value="已完工" />
                    </el-select>
                    </el-form-item>

                    <el-form-item prop="timeValue">
                    <el-date-picker
                        v-model="formData.timeValue"
                        type="datetime"
                        placeholder="请选择时间"
                        value-format="YYYY-MM-DD HH:mm:ss"
                        style="width: 100%"
                    />
                    </el-form-item>
                </div>
               </el-form-item>
  
              <el-form-item label="项目简介" prop="projectDesc">
                <el-input
                  v-model="formData.projectDesc"
                  type="textarea"
                  :rows="4"
                  placeholder="请输入项目简介"
                />
              </el-form-item>
  
              <div class="form-actions">
                <el-button @click="handleCancel">取消</el-button>
                <el-button type="primary" @click="handleSave">
                  保存
                </el-button>
              </div>
            </el-form>
          </div>
        </template>
      </div>
    </div>
  </template>
  
  <script setup>
  import { computed, reactive, ref } from 'vue'
  import { useRoute, useRouter } from 'vue-router'
  import { ElMessage } from 'element-plus'
  import { ArrowLeft, ArrowRight } from '@element-plus/icons-vue'
  import TdMap from '@/pages/tdMap/index.vue'
  
  defineOptions({
    name: 'createProject'
  })
  
  const route = useRoute()
  const router = useRouter()
  
  const formRef = ref(null)
  const isCollapsed = ref(false)
  
  const isEdit = computed(() => Boolean(route.query.projectId))
  
  const pageTitle = computed(() => {
    if (isEdit.value) {
      return route.query.projectName || '项目详情'
    }
  
    return '创建项目'
  })
  
  const formData = reactive({
    projectName: route.query.projectName || '',
    constructionPeriod: [],
    managerName: '',
    managerPhone: '',
    areaRange: '',
    fanCoordinate: '',
    projectStatus: '',
    timeValue: '',
    projectDesc: ''
  })
  
  const formRules = {
    projectName: [
      { required: true, message: '请输入项目名称', trigger: 'blur' }
    ],
    constructionPeriod: [
      { required: true, message: '请选择施工工期', trigger: 'change' }
    ],
    managerName: [
      { required: true, message: '请输入负责人姓名', trigger: 'blur' }
    ],
    managerPhone: [
      { required: true, message: '请输入负责人手机号', trigger: 'blur' },
      {
        pattern: /^1[3-9]\d{9}$/,
        message: '请输入正确的手机号',
        trigger: 'blur'
      }
    ],
    areaRange: [
      { required: true, message: '请上传场区范围数据', trigger: 'change' }
    ],
    fanCoordinate: [
      { required: true, message: '请上传风机坐标数据', trigger: 'change' }
    ],
    projectStatus: [
      { required: true, message: '请选择项目状态', trigger: 'change' }
    ],
    timeValue: [
      { required: true, message: '请选择时间', trigger: 'change' }
    ]
  }
  
  const toggleCollapse = () => {
    isCollapsed.value = !isCollapsed.value
  }
  
  const goProjectManage = () => {
    router.push('/projectManage')
  }
  
  const handleUploadArea = () => {
    formData.areaRange = 'mock-area-range'
    formRef.value?.validateField('areaRange')
    ElMessage.success('已选择场区范围数据')
  }
  
  const handleUploadFan = () => {
    formData.fanCoordinate = 'mock-fan-coordinate'
    formRef.value?.validateField('fanCoordinate')
    ElMessage.success('已选择风机坐标数据')
  }
  
  const handleCancel = () => {
    router.push('/projectManage')
  }
  
  const handleSave = async () => {
    await formRef.value.validate()
  
    console.log('创建/编辑项目参数：', {
      projectId: route.query.projectId,
      ...formData
    })
  
    ElMessage.success(isEdit.value ? '项目保存成功' : '项目创建成功')
    router.push('/projectManage')
  }
  </script>
  
  <style scoped>
  .create-project-page {
    position: relative;
    width: 100%;
    height: calc(100vh - 80px);
    overflow: hidden;
    background: #f5f7fb;
  }
  
  .page-map {
    position: absolute;
    inset: 0;
    z-index: 1;
    width: 100%;
    height: 100%;
  }
  
  .form-panel {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 20;
    width: 50%;
    height: 100%;
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 4px 0 18px rgba(0, 0, 0, 0.14);
    transition: transform 0.25s ease;
    box-sizing: border-box;
  }
  
  .form-panel.collapsed {
    transform: translateX(calc(-100% + 0px));
  }
  
  .collapse-btn {
    position: absolute;
    right: -28px;
    top: 50%;
    z-index: 30;
    width: 28px;
    height: 56px;
    border: none;
    border-radius: 0 28px 28px 0;
    background: #ffffff;
    color: #409eff;
    box-shadow: 4px 0 12px rgba(0, 0, 0, 0.14);
    cursor: pointer;
    transform: translateY(-50%);
  }
  
  .breadcrumb {
    height: 52px;
    padding: 0 28px;
    display: flex;
    align-items: center;
    font-size: 14px;
    color: #606266;
    /* border-bottom: 1px solid #ebeef5; */
    box-sizing: border-box;
  }
  
  .breadcrumb-link {
    color: #acacac;
    cursor: pointer;
    &:hover{
        color: black;
    }
  }
  
  .separator {
    margin: 0 8px;
    color: #c0c4cc;
  }
  
  .form-wrapper {
    width: 72%;
    max-width: 620px;
    min-width: 460px;
    margin: 36px auto 0;
  }
  
  .form-title {
    margin: 0 0 28px;
    text-align: center;
    font-size: 22px;
    font-weight: 600;
    color: #303133;
  }
  
  .manager-row {
    width: 100%;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }
  
  .manager-row :deep(.el-form-item) {
    margin-bottom: 0;
  }
  
  .upload-tip {
    margin-left: 12px;
    font-size: 13px;
    color: #67c23a;
  }
  
  .form-actions {
    margin-top: 34px;
    display: flex;
    justify-content: center;
    gap: 16px;
  }

  .status-time-row {
  width: 100%;
  display: grid;
  grid-template-columns: 180px 1fr;
  gap: 12px;
}

.status-time-row :deep(.el-form-item) {
  margin-bottom: 0;
}
  </style>