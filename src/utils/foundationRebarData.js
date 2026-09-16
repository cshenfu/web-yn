/**
 * 读取风机基础接口中的 potree / rebar 算子结果。
 * 保留完整响应对象，不在这里修改 code、msg、data 等外层字段。
 */
export const getFoundationOperator = (response, code) => {
  const params = response?.data?.fd_param ?? []
  return params.find(item => item?.code === code) ?? null
}

/**
 * output_files 可能返回点云目录，也可能已经是 metadata.json。
 * 统一转换成 Potree 可加载的 metadata 地址。
 */
export const toPotreeMetadataUrl = (entry) => {
  const files = entry?.output_files ?? []
  const source = files.find(file => typeof file === 'string' && /metadata\.json$/i.test(file))
    ?? files.find(file => typeof file === 'string' && /^https?:\/\//i.test(file))
  if (!source) return null

  const clean = source.replace(/\/+$/, '')
  return /metadata\.json$/i.test(clean) ? clean : `${clean}/metadata.json`
}
