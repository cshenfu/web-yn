import { publicService2, publicService4,publicService6 } from '@/api/base';

// ===================== 项目管理接口 ProjectDetInfoController ===================== //

/**
 * 1.1 创建项目
 */
export async function createProject(data) {
  return await publicService2.post('/admin-api/det/info/project/create', data);
}

/**
 * 1.2 更新项目
 */
export async function updateProject(data) {
  return await publicService2.put('/admin-api/det/info/project/update', data);
}

/**
 * 1.3 删除项目
 */
export async function deleteProject(id) {
  return await publicService2.delete(`/admin-api/det/info/project/delete?id=${id}`);
}

/**
 * 1.4 获取项目详情
 */
export async function getProjectDetail(id) {
  return await publicService2.get(`/admin-api/det/info/project/get?id=${id}`);
}

/**
 * 1.5 分页查询项目列表
 */
export async function getProjectPage(params) {
  return await publicService2.get('/admin-api/det/info/project/page',params);
}

/**
 * 1.6 获取项目查询选项（状态、负责人）
 */
export async function getProjectQueryOptions(params) {
  return await publicService2.get('/admin-api/det/info/project/query-options', params);
}

// ===================== gis数据 ===================== //
export async function getDiffData(data) {
  return await publicService4.post('/gis-base-service/dem/cut_fill_zones', data);
}

export async function getMockData(data) {
  return await publicService2.get(`/mock/huadian_demo/listTasksByProjectId?projectId=${data}`);
}



// ***************************创建道路*****************************************
export async function createRoadProject(data) {
  return await publicService2.post('/admin-api/det/info/design-road/create', data);
}

// 更新道路
export async function updateRoadProject(data) {
  return await publicService2.put('/admin-api/det/info/design-road/update', data);
}

// 检测土石方量表格内容
export async function checkStoneXls(data) {
  return await publicService2.post('/admin-api/det/upload/file/design-road/upload-earthwork-xls', data,{__isModifyHeader:true});
}


// 通过ID获取道路信息
export async function getRoadDetail(id) {
  return await publicService2.get(`/admin-api/det/info/design-road/get-by-project?projectId=${id}`);
}



// 上传大文件

// 删除文件
export async function deletBigFile(id) {
  return await publicService2.del(`/admin-api/det/big/file/deleteById?id=${id}`);
}

// 获取文件列表
export async function getFileList(data) {
  return await publicService2.get(`/admin-api/det/big/file/getFileListByProjectIdAndType`,data);
}

// 保存文件处理
export async function saveBigFile(data) {
  return await publicService2.post('/admin-api/det/big/file/saveDetNewFileProcess', data);
}

// 获取key和路径
export async function getKeyUrl(data) {
  return await publicService2.get(`/admin-api/det/fs/getDetNewFileByProjectId`,data);
}

