export const experiments = {
  registration: {
    title: '图像配准',
    description: '改变拍摄角度，把同一处景物重新对齐。',
    method: '四点单应性估计',
    patent: 'CN116503697B',
    reference: 'https://www.mdpi.com/2079-9292/12/9/1976',
    referenceLabel: 'MS2CA-HENet 论文'
  },
  clustering: {
    title: '多视图聚类',
    description: '遮掉部分视图，比较不同信息下的分组。',
    method: '多视图特征融合与近邻补全',
    patent: 'CN118799603B',
    reference: 'https://github.com/liukanglong/DITA-IMVC',
    referenceLabel: 'DITA-IMVC 研究代码'
  },
  reconstruction: {
    title: '三维重建',
    description: '逐帧加入颜色和深度信息，拼出三维场景。',
    method: '已知相机位姿的 RGB-D 重建',
    patent: 'CN120070794B',
    reference: 'https://github.com/Able1231/Geo2DGS-SLAM',
    referenceLabel: 'Geo2DGS-SLAM 研究代码'
  }
}

