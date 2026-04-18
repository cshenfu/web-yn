<template>
    <!-- 整体外层容器：居中、全屏、白色背景 -->
    <div class="login-page">
      <!-- 登录卡片容器：水平 flex 布局 -->
      <div class="login-card">
        <!-- 左侧图片区域 55% -->
        <div class="login-left">
          <img src="@/assets/img/login-bg.png" alt="登录背景" />
        </div>
  
        <!-- 右侧登录表单 45% -->
        <div class="login-right">
          <div class="login-form-wrapper">
            <!-- 标题区域 -->
            <div class="login-title">
              <p class="greet">欢迎登录</p>
              <h2 class="platform">风电场施工数字孪生平台</h2>
            </div>
  
            <!-- 登录表单 -->
            <el-form
              ref="loginFormRef"
              :model="loginForm"
              :rules="loginRules"
              class="login-form"
            >
              <!-- 手机号 -->
              <el-form-item prop="phone">
                <el-input
                  v-model="loginForm.phone"
                  placeholder="请输入手机号"
                  size="large"
                  clearable
                >
                  <template #prefix>
                    <el-icon><User /></el-icon>
                  </template>
                </el-input>
              </el-form-item>
  
              <!-- 密码 -->
              <el-form-item prop="password">
                <el-input
                  v-model="loginForm.password"
                  type="password"
                  placeholder="请输入密码"
                  size="large"
                  show-password
                >
                  <template #prefix>
                    <el-icon><Lock /></el-icon>
                  </template>
                </el-input>
              </el-form-item>
  
              <!-- 登录按钮 -->
              <el-form-item>
                <el-button
                  type="primary"
                  size="large"
                  class="login-btn"
                  @click="handleLogin"
                  :loading="loading"
                >
                  登 录
                </el-button>
              </el-form-item>
            </el-form>
          </div>
        </div>
      </div>
    </div>
  </template>
  
  <script setup>
  import { ref, reactive } from 'vue'
  import { ElMessage } from 'element-plus'
  import { User, Lock } from '@element-plus/icons-vue'
  import { useRoute, useRouter } from 'vue-router';


  // 路由
  const router = useRouter();   
  
  // 表单 ref
  const loginFormRef = ref(null)
  
  // 加载状态
  const loading = ref(false)
  
  // 表单数据
  const loginForm = reactive({
    phone: '',
    password: ''
  })
  
  // 表单校验规则
  const loginRules = {
    phone: [
      { required: true, message: '请输入手机号', trigger: 'blur' },
      { pattern: /^1[3-9]\d{9}$/, message: '手机号格式不正确', trigger: 'blur' }
    ],
    password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
  }
  
 // 登录方法
const handleLogin = async () => {
  if (!loginFormRef.value) return

  const valid = await loginFormRef.value.validate()
  if (!valid) return

  loading.value = true

  try {
    // 模拟登录成功
    const mockToken = 'mock-token-' + Date.now()

    localStorage.setItem('token', mockToken)
    localStorage.setItem(
      'userInfo',
      JSON.stringify({
        phone: loginForm.phone,
        username: '测试用户'
      })
    )

    ElMessage.success('登录成功')

    router.replace({
      path: '/'
    })
  } catch (err) {
    ElMessage.error('登录失败')
  } finally {
    loading.value = false
  }
}
  </script>
  
  <style scoped>
  /* 页面整体：全屏居中、白色背景 */
  .login-page {
    width: 100vw;
    height: 100vh;
    background-color: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0;
    padding: 0;
  }
  
  /* 登录卡片：固定宽度、水平布局 */
  .login-card {
    width: 100%;
    height: 100%;
    display: flex;
    overflow: hidden;
    box-shadow: 0 8px 30px rgba(0, 0, 0, 0.08);
  }
  
  /* 左侧图片 55% */
  .login-left {
    width: 60%;
    height: 100%;
  }
  
  .login-left img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  
  /* 右侧表单 45% */
  .login-right {
    width: 45%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #fff;
  }
  
  /* 表单内容容器 */
  .login-form-wrapper {
    width: 360px;
  }
  
  /* 标题样式 */
  .login-title {
    margin-bottom: 40px;
    text-align: left;
  }
  
  .greet {
    font-size: 16px;
    color: #909399;
    margin: 0 0 8px 0;
  }
  
  .platform {
    font-size: 24px;
    font-weight: 700;
    color: #303133;
    margin: 0;
  }
  
  /* 表单间距 */
  .login-form {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }
  
  /* 登录按钮 */
  .login-btn {
    width: 100%;
    height: 48px;
    font-size: 16px;
    font-weight: 500;
  }
  </style>