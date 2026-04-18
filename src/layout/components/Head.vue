<template>
    <div class="page-head">
      <div class="head-left" @click="goHome">
        <!-- <img class="logo" src="@/assets/img/logo.png" alt="logo" /> -->
        <span class="system-name">风电场施工数字孪生平台</span>
      </div>
  
      <div class="head-center">
        <div
          v-for="item in menuList"
          :key="item.path"
          class="head-menu-item"
          :class="{ active: activeMenu === item.path }"
          @click="handleMenuClick(item)"
        >
          {{ item.name }}
        </div>
      </div>
  
      <div class="head-right">
        <el-dropdown trigger="click" placement="bottom-end">
          <div class="user-info">
            <span class="username">{{ username }}</span>
            <el-icon class="arrow-icon">
              <ArrowDown />
            </el-icon>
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
  
              <div class="logout-btn" @click="handleLogout">
                退出登录
              </div>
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
  
  const route = useRoute()
  const router = useRouter()
  
  const username = computed(() => {
    const userInfo = localStorage.getItem('userInfo')
  
    if (userInfo) {
      try {
        return JSON.parse(userInfo).username || '测试用户'
      } catch (error) {
        return '测试用户'
      }
    }
  
    return '测试用户'
  })
  const activeMenu = computed(() => {
    if (route.path === '/createProject') {
      return '/projectManage'
    }
    return route.path
  })
  const menuList = [
  {
    name: '项目总览',
    path: '/projectOverview'
  },
  {
    name: '项目管理',
    path: '/projectManage'
  },
  {
    name: '报告生成',
    path: '/reportGenerate'
  }
]
  
  const activePath = computed(() => route.path)
  
  const goHome = () => {
    router.push('/cesium')
  }
  
  const handleMenuClick = (item) => {
    router.push(item.path)
  }
  
  const handleLogout = async () => {
    try {
      await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      })
  
      localStorage.removeItem('token')
      localStorage.removeItem('userInfo')
  
      ElMessage.success('已退出登录')
  
      router.replace('/login')
    } catch (error) {}
  }
  </script>
  
  <style scoped>
  .page-head {
    width: 100%;
    height: 80px;
    padding: 0 32px;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    justify-content: space-between;
    background: #ffffff;
    border-bottom: 1px solid #e8eaf0;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
  }
  
  .head-left {
    height: 100%;
    display: flex;
    align-items: center;
    cursor: pointer;
  }
  
  .logo {
    width: 42px;
    height: 42px;
    object-fit: contain;
    margin-right: 12px;
  }
  
  .system-name {
    font-size: 22px;
    font-weight: 700;
    color: #1f2937;
    white-space: nowrap;
  }
  
  .head-center {
    height: 100%;
    display: flex;
    align-items: center;
    gap: 56px;
  }
  
  .head-menu-item {
    height: 80px;
    line-height: 80px;
    font-size: 17px;
    color: #4b5563;
    cursor: pointer;
    position: relative;
    transition: color 0.2s;
  }
  
  .head-menu-item:hover {
    color: #1677ff;
  }
  
  .head-menu-item.active {
    color: #1677ff;
    font-weight: 600;
  }
  
  .head-menu-item.active::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 0;
    width: 36px;
    height: 3px;
    background: #1677ff;
    border-radius: 2px;
    transform: translateX(-50%);
  }
  
  .head-right {
    height: 100%;
    display: flex;
    align-items: center;
  }
  
  .user-info {
    display: flex;
    align-items: center;
    cursor: pointer;
    color: #303133;
    font-size: 15px;
  }
  
  .username {
    margin-right: 6px;
  }
  
  .arrow-icon {
    font-size: 14px;
  }
  
  .user-dropdown {
    width: 220px;
    padding: 12px 0 8px;
    background: #ffffff;
    border-radius: 6px;
    box-sizing: border-box;
  }
  
  .user-dropdown-row {
    padding: 8px 16px;
    font-size: 14px;
    color: #303133;
    line-height: 22px;
  }
  
  .label {
    color: #606266;
  }
  
  .logout-btn {
    margin-top: 8px;
    padding: 12px 16px;
    border-top: 1px solid #ebeef5;
    color: #f56c6c;
    font-size: 14px;
    cursor: pointer;
  }
  
  .logout-btn:hover {
    background: #fef0f0;
  }
  </style>