<template>
  <div
    class="page-head"
    :class="`theme-${theme}`"
    :style="headBgStyle"
  >
    <div class="head-left" @click="goHome">
      <img
        v-if="theme === 'visualization'"
        class="brand-logo"
        src="@/assets/img/head/huadian-yn-logo.png"
        alt="华电云南发电有限公司"
      >
      <span v-if="theme === 'visualization'" class="brand-divider" aria-hidden="true"></span>
      <span class="system-name">风电场施工数字孪生平台</span>
      <span v-if="theme === 'visualization'" class="head-tag">可视化平台</span>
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
          <svg
            v-if="theme === 'visualization'"
            class="arrow-svg"
            viewBox="0 0 32 32"
            aria-hidden="true"
          >
            <path
              d="M15.811 23.47c-0.252-0.060-0.47-0.185-0.641-0.356l-10.685-10.685c-0.521-0.521-0.521-1.365 0-1.886s1.365-0.521 1.886 0l9.746 9.746 9.745-9.745c0.521-0.521 1.365-0.521 1.886 0s0.521 1.365 0 1.886l-10.685 10.685c-0.339 0.339-0.816 0.458-1.251 0.355z"
            />
          </svg>
          <el-icon v-else class="arrow-icon"><ArrowDown /></el-icon>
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
import { ArrowDown } from '@element-plus/icons-vue'
import { ElMessageBox, ElMessage } from 'element-plus'
import { logout } from '@/api/modules/login'

// 图片资源
import topBg2Img from '@/assets/img/head/top-bg3.png'

const props = defineProps({
  title:     { type: String, default: '风电场施工数字孪生平台' },
  tagText:   { type: String, default: '' },
  menus:     { type: Array,  default: () => [
    { name: '项目总览',  path: '/projectOverview' },
    { name: '项目管理',  path: '/projectManage' },
    { name: '报告生成',  path: '/reportGenerate' },
  ]},
  activeKey: { type: String, default: '' },
  mode:      { type: String, default: 'route' },
  // 'default'       → 白色背景，现有按钮样式（无背景图）
  // 'project'       → top-bg2.png，现有按钮样式
  // 'visualization' → 白底文字菜单
  theme:     { type: String, default: 'default' },
})

const emit = defineEmits(['menu-click', 'go-home'])
const route  = useRoute()
const router = useRouter()

// 根据 theme 决定背景图；visualization 用纯白底，不铺背景图
const headBgStyle = computed(() => {
  if (props.theme === 'project') {
    return {
      backgroundImage: `url(${topBg2Img})`,
      backgroundSize: 'cover',
      backgroundRepeat: 'no-repeat',
    }
  }
  return {}
})

const username = computed(() => {
  try {
    return JSON.parse(localStorage.getItem('userInfo') || '{}').username || '测试用户'
  } catch { return '测试用户' }
})

const menuList    = computed(() => props.menus)
const activeMenu  = computed(() => {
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

const goHome = () => { 
  console.log("eeeeeeee") 
  if (props.mode === 'custom') { 
    emit('go-home'); 
    return 
  }; 
  router.push('/yn/projectManage') 
}
const handleMenuClick = (item) => {
  console.log(item)
  if (props.mode === 'custom') { emit('menu-click', item); return }
  if (route.path === item.path) return
  router.push(item.path)
}

const clearLoginStorage = () => {
  sessionStorage.removeItem('accessToken')
  sessionStorage.removeItem('refreshToken')
  sessionStorage.removeItem('userId')
  sessionStorage.removeItem('userName')
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
}

const handleLogout = async () => {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定', cancelButtonText: '取消', type: 'warning',
    })
  } catch { return }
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
/* ── 原有样式保留，下面补充新增部分 ── */
.page-head {
  width: 100%;
  height: 72px;
  padding: 0 32px;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #ffffff;
  border-bottom: 1px solid #e8eaf0;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
}

/* 项目管理头：保留背景图，去掉白底边框 */
.theme-project {
  background-color: #ffffff;
  border-bottom: none;
  box-shadow: none;
}

/* 可视化头：56px，与下方 32px 筛选条比例对齐原型 */
.theme-visualization {
  height: var(--vis-header-height, 56px);
  padding: 0 32px 0 24px;
  background: #fff;
  border-bottom: 1px solid #eef0f4;
  box-shadow: none;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif;
}
.theme-visualization .head-left {
  gap: 12px;
  flex-shrink: 0;
}
.theme-visualization .brand-logo {
  width: 135px;
  height: 36px;
  display: block;
  object-fit: contain;
}
.theme-visualization .brand-divider {
  width: 1px;
  height: 20px;
  background: #d9d9d9;
  flex-shrink: 0;
}
.theme-visualization .system-name {
  transform: none;
  font-family: 'PingFang SC', 'PingFangSC', 'Microsoft YaHei', sans-serif !important;
  color: #020200;
  font-size: 16px;
  font-weight: 700;
  line-height: 22px;
}
.theme-visualization .head-tag {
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
.theme-visualization .head-center {
  margin-left: 0;
  flex: 1;
  justify-content: center;
  gap: 40px;
}
.theme-visualization .head-menu-item {
  height: 100%;
  bottom: 0;
  color: #101010;
  font-size: 16px;
  font-weight: 400;
  line-height: var(--vis-header-height, 56px);
}
.theme-visualization .head-menu-item:hover { color: #0052d9; }
.theme-visualization .head-menu-item.active {
  color: #0052d9;
  font-weight: 400;
}
.theme-visualization .head-menu-item.active::after {
  width: 40px;
  height: 3px;
  background: #0052d9;
  border-radius: 0;
  bottom: 0;
}
.theme-visualization .user-info {
  color: #020200;
  font-size: 16px;
  line-height: 22px;
  gap: 6px;
}
.theme-visualization .username { margin-right: 0; }
.theme-visualization .arrow-svg {
  width: 14px;
  height: 14px;
  fill: #020200;
  flex-shrink: 0;
  display: block;
}

/* ── 原有普通按钮样式（保留不变）── */
.head-left { height: 100%; display: flex; align-items: center; cursor: pointer; }
.system-name { font-family: 'Alimama', sans-serif !important; font-size: 18px; font-weight: 700; color: #1f2937; white-space: nowrap; transform: translateX(150%) translateY(5PX); }
.head-center { height: 100%; display: flex; align-items: center; gap: 16px;margin-left: 120px; }
.head-menu-item {
  height: 55px; line-height: 55px; font-size: 16px; color: #4b5563;
  cursor: pointer; position: relative; transition: color 0.2s; bottom: -8px;
}
.head-menu-item:hover { color: #1677ff; }
.head-menu-item.active { color: #1677ff; font-weight: 600; }
.head-menu-item.active::after {
  content: ''; position: absolute; left: 50%; bottom: 0;
  width: 36px; height: 3px; background: #1677ff;
  border-radius: 2px; transform: translateX(-50%);
}
.head-right { height: 100%; display: flex; align-items: center; }
.user-info { display: flex; align-items: center; cursor: pointer; color: #303133; font-size: 15px; }
.username { margin-right: 6px; }
.arrow-icon { font-size: 14px; }
.user-dropdown { width: 220px; padding: 12px 0 8px; background: #fff; border-radius: 6px; box-sizing: border-box; }
.user-dropdown-row { padding: 8px 16px; font-size: 14px; color: #303133; line-height: 22px; }
.label { color: #606266; }
.logout-btn { margin-top: 8px; padding: 12px 16px; border-top: 1px solid #ebeef5; color: #f56c6c; font-size: 14px; cursor: pointer; }
.logout-btn:hover { background: #fef0f0; }
.head-tag { margin-left: 12px; padding: 3px 10px; border: 1px solid #1677ff; border-radius: 4px; color: #1677ff; font-size: 14px; font-weight: 500; line-height: 20px; white-space: nowrap; }
</style>