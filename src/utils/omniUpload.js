// utils/omniUpload.js
// import request from '@/utils/request'

// export async function uploadToOmni(file, bizType) {
//   const fd = new FormData()
//   fd.append('file', file)
//   fd.append('bizType', bizType)        // 比如 'AREA_RANGE' / 'FAN_COORDINATE'
//   const res = await request.post('/omni/upload', fd, {
//     headers: { 'Content-Type': 'multipart/form-data' },
//   })
//   // 返回后端约定的 ProjectFileDTO
//   return {
//     fileType: bizType,
//     fileName: file.name,
//     filePath: res.data.filePath,
//     url: res.data.url,
//   }
// }