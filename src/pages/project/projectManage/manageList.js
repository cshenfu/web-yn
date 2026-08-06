export const projectTableColumns = [
  {
    prop: 'projectName',
    label: '项目名称',
    minWidth: 200
  },
  {
    prop: 'address',
    label: '位置',
    minWidth: 160
  },
  {
    prop: 'status',
    label: '状态',
    width: 120,
    slot: 'status'
  },
  {
    prop: 'managerName',
    label: '负责人',
    width: 120
  },
  {
    prop: 'constructionPeriod',
    label: '施工周期',
    minWidth: 200
  },
  {
    prop: 'formattedCreateTime',
    label: '创建日期',
    width: 150
  },
  {
    label: '操作',
    width: 260,
    fixed: 'right',
    slot: 'action'
  }
]