import { extractPolylinesFromRoadDetail } from '@/utils/cesiumRoadCenterLineUtils'

const PROJECT_PAGE_SIZE = 100

const ROAD_DETAIL_BATCH_SIZE = 6

/**
 * 分页拉取当前筛选条件下的全部项目（不受列表 UI 分页限制）。
 *
 * @param {Function} getProjectPage - getProjectPage API
 * @param {object} baseQuery - 筛选参数（不含 pageNo/pageSize）
 * @returns {Promise<Array<object>>} 项目列表
 */
export async function fetchAllProjectsForOverview(getProjectPage, baseQuery) {
  const projects = []
  let pageNo = 1
  let total = Infinity

  while (projects.length < total) {
    const res = await getProjectPage({
      ...baseQuery,
      pageNo,
      pageSize: PROJECT_PAGE_SIZE,
    })
    if (res?.code !== 200) break
    total = Number(res.data?.total) || 0
    const list = res.data?.list || []
    if (!list.length) break
    projects.push(...list)
    if (projects.length >= total) break
    pageNo += 1
  }

  return projects
}

/**
 * 拉取单个项目的道路中心线折线。
 *
 * @param {Function} getRoadDetail - getRoadDetail API
 * @param {object} project - 项目记录
 * @returns {Promise<Array<object>>} 折线列表
 */
async function fetchRoadLinesForProject(getRoadDetail, project) {
  if (project?.id == null) return []
  try {
    const res = await getRoadDetail(project.id)
    if (res?.code !== 200 || !res.data) return []
    return extractPolylinesFromRoadDetail(res.data).map((line) => ({
      ...line,
      projectId: project.id,
      projectName: project.projectName || '',
    }))
  } catch (error) {
    console.warn('加载项目道路中心线失败：', project?.id, error)
    return []
  }
}

/**
 * 为多个项目批量加载道路中心线（限制并发）。
 *
 * @param {Array<object>} projects - 项目列表
 * @param {Function} getRoadDetail - getRoadDetail API
 * @returns {Promise<Array<object>>} 全部折线
 */
export async function collectRoadCenterLinesForProjects(projects, getRoadDetail) {
  const allLines = []
  const list = projects || []
  for (let i = 0; i < list.length; i += ROAD_DETAIL_BATCH_SIZE) {
    const batch = list.slice(i, i + ROAD_DETAIL_BATCH_SIZE)
    const chunks = await Promise.all(
      batch.map((project) => fetchRoadLinesForProject(getRoadDetail, project)),
    )
    chunks.forEach((lines) => allLines.push(...lines))
  }
  return allLines
}

/**
 * 项目总览：按筛选条件加载全部项目的道路中心线。
 *
 * @param {object} options - 依赖与查询参数
 * @param {Function} options.getProjectPage - 项目分页 API
 * @param {Function} options.getRoadDetail - 道路详情 API
 * @param {object} options.baseQuery - 筛选参数（不含分页）
 * @returns {Promise<Array<object>>} 折线列表
 */
export async function loadOverviewRoadCenterLines({
  getProjectPage,
  getRoadDetail,
  baseQuery,
}) {
  const projects = await fetchAllProjectsForOverview(getProjectPage, baseQuery)
  return collectRoadCenterLinesForProjects(projects, getRoadDetail)
}
