<template>
  <div class="page-head">
    <div class="head-bg" aria-hidden="true">
      <img class="head-bg-base" src="@/assets/img/head/nav-828/bg.svg" alt="">
      <div class="head-bg-union-wrap">
        <img src="@/assets/img/head/nav-828/bg-union.svg" alt="">
      </div>
      <div class="head-bg-union-2-wrap">
        <img src="@/assets/img/head/nav-828/bg-union-2.svg" alt="">
      </div>
      <div class="head-bg-vector-wrap">
        <img src="@/assets/img/head/nav-828/bg-vector.svg" alt="">
      </div>
    </div>

    <div class="head-left" @click="goHome">
      <img
        class="brand-logo"
        src="@/assets/img/head/nav-828/logo.png"
        alt="华电云南发电有限公司"
      >
      <span class="system-name">{{ title }}</span>
    </div>

    <div class="head-center">
      <div
        v-for="item in menuList"
        :key="item.path || item.key"
        class="head-menu-item"
        :class="{ active: activeMenu === (item.path || item.key) }"
        @click="handleMenuClick(item)"
      >
        <span class="menu-label">{{ item.name }}</span>
        <img
          class="menu-light"
          src="@/assets/img/head/nav-828/btn-light.svg"
          alt=""
        >
      </div>
    </div>

    <div class="head-right">
      <el-dropdown trigger="click" placement="bottom-end">
        <div class="user-info">
          <span class="username">{{ username }}</span>
          <img
            class="arrow-icon"
            src="@/assets/img/head/nav-828/dropdown.svg"
            alt=""
          >
        </div>
        <template #dropdown>
          <div class="user-dropdown">
            <div class="user-dropdown-row">
              <span class="label">用户信息</span>
            </div>
            <div class="user-dropdown-row">
              <span class="label">用户名：</span>
              <span>{{ username }}</span>
            </div>
            <div class="logout-btn" @click="handleLogout">退出登录</div>
          </div>
        </template>
      </el-dropdown>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox, ElMessage } from 'element-plus'
import { logout } from '@/api/modules/login'

const props = defineProps({
  title: { type: String, default: '风电场施工数字孪生平台' },
  tagText: { type: String, default: '' },
  menus: {
    type: Array,
    default: () => [
      { name: '项目管理', path: '/projectManage' },
      { name: '报告生成', path: '/reportGenerate' },
    ],
  },
  activeKey: { type: String, default: '' },
  mode: { type: String, default: 'route' },
})

const emit = defineEmits(['menu-click', 'go-home'])
const route = useRoute()
const router = useRouter()

const username = computed(() => {
  try {
    return JSON.parse(localStorage.getItem('userInfo') || '{}').username || '测试用户'
  } catch {
    return '测试用户'
  }
})

const menuList = computed(() => props.menus)
const activeMenu = computed(() => {
  const projectManageRoutes = [
    '/projectManage/projectManage',
    '/projectManage/createProject',
    '/projectManage/designData',
    '/projectManage/constructionData',
  ]
  if (props.activeKey) return props.activeKey
  if (projectManageRoutes.includes(route.path)) return '/projectManage'
  return route.path
})

/**
 * 点击品牌区返回项目管理首页；自定义模式下交由父组件处理。
 *
 * @returns {void}
 */
const goHome = () => {
  if (props.mode === 'custom') {
    emit('go-home')
    return
  }
  router.push('/yn/projectManage')
}

/**
 * 点击顶部菜单项。自定义模式向外抛事件，否则按 path 跳转。
 *
 * @param {{name: string, path?: string, key?: string}} item - 菜单项
 * @returns {void}
 */
const handleMenuClick = (item) => {
  if (props.mode === 'custom') {
    emit('menu-click', item)
    return
  }
  if (route.path === item.path) return
  router.push(item.path)
}

/**
 * 清除本地登录态。
 *
 * @returns {void}
 */
const clearLoginStorage = () => {
  sessionStorage.removeItem('accessToken')
  sessionStorage.removeItem('refreshToken')
  sessionStorage.removeItem('userId')
  sessionStorage.removeItem('userName')
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
}

/**
 * 确认后调用退出接口并回到登录页。
 *
 * @returns {Promise<void>}
 */
const handleLogout = async () => {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    })
  } catch {
    return
  }
  try {
    await logout()
    ElMessage.success('已退出登录')
  } catch (err) {
    ElMessage.warning('退出接口异常，已清除本地登录信息')
  } finally {
    clearLoginStorage()
    router.replace('/login')
  }
}
</script>

<style scoped>
.page-head {
  position: relative;
  width: 100%;
  height: 72px;
  box-sizing: border-box;
  overflow: hidden;
  isolation: isolate;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
}

.head-bg {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
}

.head-bg-base {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.head-bg-union-wrap {
  position: absolute;
  top: -2.78%;
  right: -0.1%;
  bottom: -2.78%;
  left: -0.1%;
}

.head-bg-union-2-wrap {
  position: absolute;
  top: -4.17%;
  right: -0.16%;
  bottom: -4.17%;
  left: -0.16%;
}

.head-bg-union-wrap img,
.head-bg-union-2-wrap img {
  display: block;
  width: 100%;
  height: 100%;
}

.head-bg-vector-wrap {
  position: absolute;
  top: 1.39%;
  right: 88.44%;
  bottom: 48.61%;
  left: -8.18%;
  overflow: hidden;
  mix-blend-mode: overlay;
  opacity: 0.6;
}

.head-bg-vector-wrap img {
  display: block;
  width: 100%;
  height: 100%;
}

.head-left,
.head-center,
.head-right {
  position: relative;
  z-index: 1;
}

.head-left {
  box-sizing: border-box;
  height: 100%;
  max-width: 40%;
  display: flex;
  align-items: center;
  padding-left: 32px;
  gap: clamp(16px, 3.6vw, 69px);
  flex-shrink: 0;
  cursor: pointer;
}

.brand-logo {
  width: clamp(140px, 9.9vw, 190px);
  height: clamp(38px, 2.7vw, 52px);
  display: block;
  object-fit: contain;
  flex-shrink: 0;
}

.system-name {
  color: transparent;
  font-family: Alimama, 'Alimama ShuHeiTi', 'PingFang SC', sans-serif !important;
  font-size: 18px;
  font-weight: 400;
  line-height: normal;
  white-space: nowrap;
  background: linear-gradient(180deg, #ffffff 34.091%, #9dd7fa 110.23%);
  -webkit-background-clip: text;
  background-clip: text;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.2));
}

.head-center {
  position: absolute;
  left: 40.47%;
  top: 24px;
  display: flex;
  align-items: flex-start;
  gap: 11px;
  white-space: nowrap;
  z-index: 1;
}

.head-menu-item {
  position: relative;
  box-sizing: border-box;
  width: 112px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  padding: 8px 24px;
  border: 1px solid #c4d9f8;
  border-radius: 70px;
  background:
    linear-gradient(180deg, rgba(67, 110, 238, 0.02), rgba(67, 110, 238, 0.02)),
    linear-gradient(180deg, rgba(15, 140, 255, 0.04) 0%, rgba(15, 140, 255, 0.1) 95.08%);
  box-shadow: inset 0 3px 8px rgba(90, 176, 255, 0.36);
  color: #f8f9fb;
  font-size: 16px;
  font-weight: 500;
  letter-spacing: 0.9065px;
  line-height: 24.27px;
  cursor: pointer;
  overflow: hidden;
}

.head-menu-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 3px;
  width: 112px;
  height: 36px;
  border-radius: 20px;
  border: 1px solid rgba(67, 110, 238, 0.24);
  background: linear-gradient(180deg, rgba(15, 111, 255, 0) 0%, rgba(15, 125, 255, 0.19) 100%);
  z-index: -1;
}

.head-menu-item.active {
  background:
    linear-gradient(180deg, rgba(67, 110, 238, 0.2), rgba(67, 110, 238, 0.2)),
    linear-gradient(180deg, rgba(15, 140, 255, 0.34) 0%, rgba(15, 140, 255, 0.84) 95.08%);
  font-weight: 700;
}

.menu-label {
  position: relative;
  z-index: 1;
}

.menu-light {
  position: absolute;
  width: 223px;
  height: 49px;
  left: -56px;
  top: 17px;
  mix-blend-mode: screen;
  pointer-events: none;
  opacity: 0.85;
}

.head-menu-item:not(.active) .menu-light {
  opacity: 0.35;
}

.head-right {
  position: absolute;
  top: 0;
  right: 20px;
  height: 100%;
  display: flex;
  align-items: center;
  flex-shrink: 0;
  z-index: 1;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 16px;
  cursor: pointer;
  color: rgba(0, 0, 0, 0.9);
  font-size: 14px;
  font-weight: 500;
  line-height: 20px;
  outline: none;
}

.arrow-icon {
  width: 14px;
  height: 14px;
  display: block;
  flex-shrink: 0;
}

.user-dropdown {
  width: 220px;
  padding: 12px 0 8px;
  background: #fff;
  border-radius: 6px;
  box-sizing: border-box;
}

.user-dropdown-row {
  padding: 8px 16px;
  font-size: 14px;
  color: #303133;
  line-height: 22px;
}

.label { color: #606266; }

.logout-btn {
  margin-top: 8px;
  padding: 12px 16px;
  border-top: 1px solid #ebeef5;
  color: #f56c6c;
  font-size: 14px;
  cursor: pointer;
}

.logout-btn:hover { background: #fef0f0; }
</style>
