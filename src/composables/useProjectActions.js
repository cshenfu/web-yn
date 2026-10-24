import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { deleteProject } from '@/api/modules/project'

/** 施工中 / 已完工才展示可视化分析和计算追踪 */
export const EXTRA_ACTION_STATUS = ['IN_PROGRESS', 'COMPLETED']

/**
 * 判断项目是否展示可视化分析、计算追踪入口。
 *
 * @param {string} status - 项目状态码
 * @returns {boolean} 是否展示额外操作
 */
export function canShowExtraActions(status) {
  return EXTRA_ACTION_STATUS.includes(status)
}

/**
 * 弹出删除确认框。
 *
 * @param {object} row - 项目数据
 * @returns {Promise<boolean>} 用户是否确认删除
 */
async function confirmDeleteProject(row) {
  try {
    await ElMessageBox.confirm(`是否删除 ${row.projectName} 项目？`, '删除确认', {
      confirmButtonText: '删除',
      cancelButtonText: '取消',
      type: 'warning',
      confirmButtonClass: 'el-button--danger',
    })
    return true
  } catch {
    return false
  }
}

/**
 * 项目行操作（项目设置、设计数据、施工数据、可视化分析、计算追踪、删除）。
 *
 * @param {object} [options] - 配置项
 * @param {(row: object) => void} [options.onDeleted] - 删除成功后的回调，用于刷新列表
 * @returns {{handleAction: Function, handleCreateProject: Function}} 操作分发与新建入口
 */
export function useProjectActions({ onDeleted } = {}) {
  const router = useRouter()

  /**
   * 携带项目 id 和名称跳转。
   *
   * @param {string} path - 目标路由
   * @param {object} row - 项目数据
   * @returns {void}
   */
  function pushWithProject(path, row) {
    router.push({ path, query: { projectId: row.id, projectName: row.projectName } })
  }

  /**
   * 进入数据总览，用来源页决定之后的返回目标。
   *
   * @param {object} row - 项目数据
   * @returns {void}
   */
  function openDataOverview(row) {
    router.push({
      path: '/cesium',
      query: {
        projectId: row.id,
        projectName: row.projectName,
        from: router.currentRoute.value.path,
      },
    })
  }

  /**
   * 确认后删除项目，成功则通知调用方刷新。
   *
   * @param {object} row - 项目数据
   * @returns {Promise<void>}
   */
  async function removeProject(row) {
    if (!(await confirmDeleteProject(row))) return
    try {
      const res = await deleteProject(row.id)
      if (res.code !== 200) {
        ElMessage.error(res.msg || '删除失败')
        return
      }
      ElMessage.success('删除成功')
      onDeleted?.(row)
    } catch (err) {
      console.error('删除项目失败:', err)
      ElMessage.error('删除失败，请重试')
    }
  }

  const handlers = {
    setting: (row) => pushWithProject('/projectManage/createProject', row),
    design: (row) => pushWithProject('/projectManage/designData', row),
    construction: (row) => pushWithProject('/projectManage/constructionData', row),
<<<<<<< HEAD
    view: (row) => pushWithProject('/cesium', row),
        track: (row) => pushWithProject('/projectManage/calculationTracking', row),
=======
    view: openDataOverview,
    track: (row) => console.log('计算追踪', row),
>>>>>>> 24eb5def1cb17b7d7a4dc0eedab711a74e5bd1b7
    delete: removeProject,
  }

  /**
   * 分发行操作到对应处理函数。
   *
   * @param {{type: string, row: object}} payload - 操作类型与项目数据
   * @returns {void}
   */
  function handleAction({ type, row }) {
    handlers[type]?.(row)
  }

  /**
   * 跳转新建项目页，携带来源路由以便返回。
   *
   * @returns {void}
   */
  function handleCreateProject() {
    const from = router.currentRoute.value.path
    router.push({ path: '/projectManage/createProject', query: { from } })
  }

  return { handleAction, handleCreateProject }
}
