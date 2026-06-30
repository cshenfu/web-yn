<template>
  <div
    class="page-head"
    :class="`theme-${theme}`"
    :style="headBgStyle"
  >
    <div class="head-left" @click="goHome">
      <span class="system-name" :class="{ 'light-text': theme === 'visualization' }">风电场施工数字孪生平台</span>
      <!-- <span v-if="tagText" class="head-tag" :class="{ 'light-tag': theme === 'visualization' }" @click="goCesium()">
        {{ tagText }}
      </span> -->
    </div>

    <div class="head-center">
      <!-- 可视化模式：图片按钮 -->
      <template v-if="theme === 'visualization'">
        <div
          v-for="item in menuList"
          :key="item.path || item.key"
          class="head-menu-item image-btn"
          :style="{
            backgroundImage: `url(${activeMenu === (item.path || item.key) ? clickBtnImg : defaultBtnImg})`,
          }"
          @click="handleMenuClick(item)"
        >
          {{ item.name }}
        </div>
      </template>

      <!-- 普通模式：原有样式 -->
      <template v-else>
        <div
          v-for="item in menuList"
          :key="item.path || item.key"
          class="head-menu-item"
          :class="{ active: activeMenu === (item.path || item.key) }"
          @click="handleMenuClick(item)"
        >
          {{ item.name }}
        </div>
      </template>
    </div>

    <div class="head-right">
      <el-dropdown trigger="click" placement="bottom-end">
        <div class="user-info">
          <span class="username">{{ username }}</span>
          <el-icon class="arrow-icon"><ArrowDown /></el-icon>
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
import defaultBtnImg from '@/assets/img/head/default-btn.png'
import clickBtnImg   from '@/assets/img/head/click-btn.png'
import topBgImg      from '@/assets/img/head/top-bg4.png'
import topBg2Img     from '@/assets/img/head/top-bg3.png'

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
  // 'visualization' → top-bg.png，图片按钮
  theme:     { type: String, default: 'default' },
})

const emit = defineEmits(['menu-click'])
const route  = useRoute()
const router = useRouter()

// 根据 theme 决定背景图
const headBgStyle = computed(() => {
  if (props.theme === 'visualization') {
    return {
      backgroundImage: `url(${topBgImg})`,
      backgroundSize: 'cover',     // 拉伸铺满，不裁切
      backgroundRepeat: 'no-repeat',
      backgroundColor: '#ffffff'
    }
  }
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

const goHome    = () => { if (props.mode === 'route') router.push('/yn/projectManage') }
const goCesium  = () => { window.history.state?.back ? router.back() : router.push('/cesium') }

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

/* 有背景图时去掉白底边框 */
.theme-visualization,
.theme-project {
  background-color: #ffffff;
  border-bottom: none;
  box-shadow: none;
}

/* 浅色主题下文字改白色 */
.light-text {
  /* 核心渐变文字样式 */
  background: linear-gradient(to bottom, #ffffff 44%, #9dd7fa 61%);
  /* 让背景只显示在文字上 */
  -webkit-background-clip: text;
  background-clip: text;
  /* 文字颜色设为透明，露出渐变背景 */
  color: transparent !important;
}
.light-tag   { color: #ffffff; border-color: rgba(255,255,255,0.6); }

/* ── 图片按钮样式（visualization 模式）── */
.head-menu-item.image-btn {
  width: 112px;
  height: 36px;
  line-height: 36px;
  text-align: center;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  color: #ffffff;
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;
  /* 覆盖普通模式的 active 下划线 */
  border-bottom: none !important;
  transition: opacity 0.2s;
}
.head-menu-item.image-btn:hover { opacity: 0.85; }
.head-menu-item.image-btn::after { display: none; } /* 去掉下划线伪元素 */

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