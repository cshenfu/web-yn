<template>
    <div class="project-overview-page">
      <TdMap
        ref="tdMapRef"
        class="overview-map"
        map-type="normal"
        height="100%"
        :data-list="projectList"
        @project-marker-click="handleProjectMarkerClick"
      />
  
      <ProjectRightList
        class="overview-right-list"
        :data-list="projectList"
        @search="handleSearch"
        @item-click="handleProjectClick"
        @create-project="handleCreateProject"
      />
    </div>
  </template>
  
  <script setup>
  import { ref, onMounted,onActivated, nextTick } from 'vue'
  import { ElMessage } from 'element-plus'
  import { useRouter } from 'vue-router'
  import TdMap from '@/pages/tdMap/index.vue'
  import ProjectRightList from './components/ProjectRightList.vue'
  defineOptions({
    name: 'projectOverview'
  })
  const router = useRouter()
  
  const tdMapRef = ref(null)
  
  const projectList = ref([
    {
      projectId: 1,
      projectName: '湖北武汉风电场一期项目',
      addressDetail: '湖北省武汉市',
      projectStatus: 7,
      projectStatusStr: '正常',
      latLngCenter: '30.592849,114.305539'
    },
    {
      projectId: 2,
      projectName: '内蒙古包头风电施工项目',
      addressDetail: '内蒙古自治区包头市',
      projectStatus: 4,
      projectStatusStr: '预警',
      latLngCenter: '40.657449,109.840405'
    },
    {
      projectId: 3,
      projectName: '甘肃酒泉风电场建设项目',
      addressDetail: '甘肃省酒泉市',
      projectStatus: 3,
      projectStatusStr: '异常',
      latLngCenter: '39.732819,98.494352'
    }
  ])
  
  const getProjectList = async (projectName = '') => {
    /*
      后面接真实接口时替换这里：
  
      const res = await getHomeData({ projectName })
      projectList.value = res.data || []
    */
  
    if (!projectName) {
      return
    }
  
    projectList.value = projectList.value.filter((item) => {
      return item.projectName.includes(projectName)
    })
  }
  
  const handleSearch = async (keyword) => {
    await getProjectList(keyword)
  }
  
  const handleProjectClick = (item) => {
    router.push({
      path: '/projectInfo',
      query: {
        projectId: item.projectId
      }
    })
  }
  
  const handleCreateProject = () => {
    ElMessage.info('点击了新建项目')
  }
  
  const handleProjectMarkerClick = ({ type, data }) => {
    console.log('地图项目标记点击：', type, data)
  }
  onActivated(() => {
    nextTick(() => {
        tdMapRef.value?.resizeMapView()
    })
  })
  onMounted(() => {
    getProjectList()
  })
  </script>
  
  <style scoped>
  .project-overview-page {
    position: relative;
    width: 100%;
    height: calc(100vh - 72px);
    overflow: hidden;
    background: #f5f7fb;
  }
  
  .overview-map {
    width: 100%;
    height: 100%;
  }
  
  .overview-right-list {
    position: absolute;
    top: 0;
    right: 0;
    z-index: 500;
  }
  </style>