<template>
  <div class="page-head">
    <div class="head-left" @click="goHome">
      <img
        class="brand-logo"
        src="@/assets/img/head/huadian-yn-logo.png"
        alt="华电云南发电有限公司"
      >
      <span class="brand-divider" aria-hidden="true"></span>
      <span class="system-name">{{ title }}</span>
      <span v-if="tagText" class="head-tag">{{ tagText }}</span>
    </div>

    <div class="head-center">
      <div
        v-for="item in menuList"
        :key="item.path || item.key"
        class="head-menu-item"
        :class="{ active: activeMenu === (item.path || item.key) }"
        @click="handleMenuClick(item)"
      >
        {{ item.name }}
      </div>
    </div>

    <div class="head-right">
      <el-dropdown trigger="click" placement="bottom-end">
        <div class="user-info">
          <span class="username">{{ username }}</span>
          <svg class="arrow-svg" viewBox="0 0 32 32" aria-hidden="true">
            <path
              d="M15.811 23.47c-0.252-0.060-0.47-0.185-0.641-0.356l-10.685-10.685c-0.521-0.521-0.521-1.365 0-1.886s1.365-0.521 1.886 0l9.746 9.746 9.745-9.745c0.521-0.521 1.365-0.521 1.886 0s0.521 1.365 0 1.886l-10.685 10.685c-0.339 0.339-0.816 0.458-1.251 0.355z"
            />
          </svg>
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
      { name: '项目总览', path: '/projectOverview' },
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
  height: var(--app-header-height, 56px);
  padding: 0 32px 0 24px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fff;
  border-bottom: 1px solid #eef0f4;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
}
.head-left {
  height: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-shrink: 0;
  cursor: pointer;
}
.brand-logo {
  width: 135px;
  height: 36px;
  display: block;
  object-fit: contain;
}
.brand-divider {
  width: 1px;
  height: 20px;
  background: #d9d9d9;
  flex-shrink: 0;
}
.system-name {
  color: #020200;
  font-size: 16px;
  font-weight: 700;
  line-height: 22px;
  white-space: nowrap;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif !important;
}
.head-tag {
  margin-left: 0;
  padding: 2px 8px;
  border: 1px solid #0052d9;
  border-radius: 2px;
  color: #0052d9;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  white-space: nowrap;
}
.head-center {
  position: absolute;
  left: 50%;
  top: 0;
  transform: translateX(-50%);
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 40px;
  white-space: nowrap;
  z-index: 1;
}
.head-menu-item {
  box-sizing: border-box;
  width: 4em;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #101010;
  font-size: 16px;
  font-weight: 400;
  line-height: 1;
  cursor: pointer;
  position: relative;
  transition: color 0.2s;
}
.head-menu-item:hover { color: #0052d9; }
.head-menu-item.active {
  color: #0052d9;
  font-weight: 400;
}
.head-menu-item.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 40px;
  height: 3px;
  background: #0052d9;
  border-radius: 0;
  transform: translateX(-50%);
}
.head-right {
  height: 100%;
  display: flex;
  align-items: center;
  flex-shrink: 0;
}
.user-info {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: #020200;
  font-size: 16px;
  line-height: 22px;
  gap: 6px;
}
.arrow-svg {
  width: 14px;
  height: 14px;
  fill: #020200;
  flex-shrink: 0;
  display: block;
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
