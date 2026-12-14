// 兼容原有引用：实验元数据统一维护在 labData.js
import { labs, experimentOrder } from './labData'

export const experiments = Object.fromEntries(
  experimentOrder.map(id => {
    const lab = labs[id]
    return [id, {
      title: lab.title,
      description: lab.description,
      method: lab.subtitle,
      patent: lab.source.patent,
      reference: lab.source.paperUrl,
      referenceLabel: lab.id === 'registration' ? 'MS2CA-HENet 论文' : (lab.id === 'clustering' ? 'DITA-IMVC 研究代码' : 'Geo2DGS-SLAM 研究代码')
    }]
  })
)

export { labs, experimentOrder }
