<template>
  <!-- 整体外层容器：居中、全屏、白色背景 -->
  <div class="login-page">
    <!-- 登录卡片容器：水平 flex 布局 -->
    <div class="login-card">
      <!-- 左侧图片区域 -->
      <div class="login-left">
        <img class="login-bg" src="@/assets/img/login-bg.png" alt="登录背景" />
        <img
          class="brand-logo"
          src="@/assets/img/head/nav-828/logo.png"
          alt="华电云南发电有限公司"
        >
      </div>

      <!-- 右侧登录表单 -->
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
            <!-- 账号 -->
            <el-form-item prop="username">
              <el-input
                v-model.trim="loginForm.username"
                placeholder="请输入账号"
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
                v-model.trim="loginForm.password"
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
                :loading="loading"
                @click="handleLogin"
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
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'
import { useRoute, useRouter } from 'vue-router'
import { login } from '@/api/modules/login'

// 路由
const router = useRouter()
const route = useRoute()

// 表单 ref
const loginFormRef = ref(null)

// 加载状态
const loading = ref(false)

// 表单数据
const loginForm = reactive({
username: '',
password: ''
})

// 表单校验规则
const loginRules = {
username: [
  { required: true, message: '请输入账号', trigger: 'blur' }
],
password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

/**
 * 空闲时预加载登录后首屏代码（布局含 Cesium、项目总览），避免点击登录后才开始下载。
 *
 * @returns {void}
 */
const prefetchHomeChunks = () => {
  const load = () => {
    import('@/layout/index.vue').catch(() => {})
    import('@/pages/project/projectOverview/index.vue').catch(() => {})
  }
  if (window.requestIdleCallback) window.requestIdleCallback(load, { timeout: 2000 })
  else setTimeout(load, 500)
}

onMounted(prefetchHomeChunks)

// 错误码提示
const errMsg = {
1002000001: '您的账户被禁用',
1002000002: '您的服务已停用'
}

// 登录方法
const handleLogin = async () => {
if (!loginFormRef.value) return

try {
  await loginFormRef.value.validate()
} catch {
  return
}

loading.value = true

const data = {
  username: loginForm.username,
  password: loginForm.password,
  enterpriseUid: 'HdYunNan'
}

try {
  const res = await login(data)

  if (res && res.code === 200 && res.data) {
    // 存储登录信息
    sessionStorage.setItem('accessToken', res.data.accessToken || '')
    sessionStorage.setItem('refreshToken', res.data.refreshToken || '')
    sessionStorage.setItem('userId', res.data.userId || '')
    sessionStorage.setItem('userName', loginForm.username)

    // 兼容部分页面读取 localStorage
    localStorage.setItem('token', res.data.accessToken || '')
    localStorage.setItem(
      'userInfo',
      JSON.stringify({
        userId: res.data.userId || '',
        username: loginForm.username
      })
    )

    ElMessage.success('登录成功')
    router.replace(route.query.redirect || '/')
  } else {
    // 失败处理
    const code = res && res.code
    const regex = /^1002/
    if (code && regex.test(code) && code !== 1002000000 && errMsg[code]) {
      ElMessageBox.alert(
        `${errMsg[code]}\n\n如有问题可联系平台客服：155-6259-8617`,
        '温馨提示',
        { type: 'error', confirmButtonText: '知道了' }
      )
    } else {
      ElMessage.error((res && res.msg) || '登录失败')
    }
  }
} catch (err) {
  console.error('登录失败', err)
  ElMessage.error('登录失败，请稍后重试')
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

/* 左侧图片 */
.login-left {
position: relative;
width: 60%;
height: 100%;
}

.login-bg {
width: 100%;
height: 100%;
object-fit: cover;
display: block;
}

/* 与菜单栏 brand-logo 同源，位置对齐登录设计稿 */
.brand-logo {
position: absolute;
left: 57px;
top: 48px;
width: clamp(140px, 9.9vw, 190px);
height: clamp(38px, 2.7vw, 52px);
display: block;
object-fit: contain;
z-index: 1;
}

/* 右侧表单 */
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
