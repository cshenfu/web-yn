import {
  extractHoistPlatformFacilities,
  extractSubstationFacilities,
} from '@/utils/cesiumProjectFacilityUtils'
import { collectForProjectsInBatches } from '@/utils/overviewRoadCenterLines'

/**
 * 请求单个设计数据接口并解析为设施，失败时返回空数组。
 *
 * @param {Function} request - 设计数据 API，入参为项目 ID
 * @param {Function} extract - 把接口 data 解析为设施列表
 * @param {object} project - 项目记录
 * @returns {Promise<Array<object>>} 设施列表
 */
async function fetchFacilitiesByApi(request, extract, project) {
  try {
    const res = await request(project.id)
    if (res?.code !== 200 || !res.data) return []
    return extract(res.data)
  } catch (error) {
    console.warn('加载项目吊装平台 / 升压站失败：', project.id, error)
    return []
  }
}

/**
 * 拉取单个项目的吊装平台与升压站，并挂上项目信息。
 *
 * @param {{getHoistPlatformDetail: Function, getsubstationDetail: Function}} apis - 设计数据 API
 * @param {object} project - 项目记录
 * @returns {Promise<Array<object>>} 设施列表
 */
async function fetchFacilitiesForProject(apis, project) {
  if (project?.id == null) return []
  const [hoists, substations] = await Promise.all([
    fetchFacilitiesByApi(apis.getHoistPlatformDetail, extractHoistPlatformFacilities, project),
    fetchFacilitiesByApi(apis.getsubstationDetail, extractSubstationFacilities, project),
  ])
  return [...hoists, ...substations].map((facility) => ({
    ...facility,
    projectId: project.id,
    projectName: project.projectName || '',
  }))
}

/**
 * 为多个项目批量加载吊装平台与升压站（限制并发）。
 *
 * @param {Array<object>} projects - 项目列表
 * @param {{getHoistPlatformDetail: Function, getsubstationDetail: Function}} apis - 设计数据 API
 * @returns {Promise<Array<object>>} 全部设施
 */
export function collectFacilitiesForProjects(projects, apis) {
  return collectForProjectsInBatches(projects, (project) => {
    return fetchFacilitiesForProject(apis, project)
  })
}
