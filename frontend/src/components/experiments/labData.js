// 实验室统一元数据：三个科研教学实验的文案、步骤、参数说明与成果来源
// 所有实验均为高校科研成果的教学化转化，算法细节为轻量化/模拟实现。

export const labs = {
  registration: {
    id: 'registration',
    title: '图像配准',
    subtitle: '把两张错位的图像重新对齐',
    description: '改变拍摄角度，把同一处景物重新对齐。',
    accent: '#6d5efc',
    accentSoft: '#ece9ff',
    accentDark: '#b9a9ff',
    badge: '计算机视觉',
    intro: [
      '你有没有想过，手机拍全景照片时，几张角度不同的照片是怎样拼成一张的？这背后的关键技术叫「图像配准」——找到两张图像之间的空间变换关系，让它们重合到一起。',
      '本实验以图像配准为核心，你可以亲手给图像施加旋转、平移、缩放和透视变换，观察算法如何一步步把错位的图像重新对齐。'
    ],
    applications: [
      { icon: '全景照片', text: '手机全景与街景拼接，把多张照片对齐成宽幅画面' },
      { icon: '医学影像', text: '把 CT、MRI 等不同时间或设备拍摄的图像叠加对比' },
      { icon: '地图导航', text: '卫星图与航拍图对齐，用于定位与变化检测' }
    ],
    principle: {
      summary: '完整模型 MS2CA-HENet 用三个分辨率（32→64→128）由粗到细估计「单应性变换」——一个能描述旋转、平移、缩放和透视的 3×3 矩阵。本实验用真实矩阵运算复现这条主线，并以教学模拟展示多阶段收敛过程。',
      steps: [
        { title: '① 提取特征点', text: '在图像上找到角点等有辨识度的位置，作为对齐的"锚点"。' },
        { title: '② 建立对应关系', text: '把参考图的点与待配准图中的同名点配对，连成匹配线。' },
        { title: '③ 由粗到细估计', text: '先在低分辨率上估计大致变换，再逐级细化——大位移也不怕。' },
        { title: '④ 求解单应性矩阵', text: '用四组对应点通过 DLT 直接线性变换解出 3×3 变换矩阵。' },
        { title: '⑤ 反向采样对齐', text: '按变换矩阵把待配准图像"拉回"到参考图坐标系，完成对齐。' }
      ]
    },
    params: [
      { key: 'rotation', label: '旋转角度', unit: '°', tip: '让图像绕中心转动' },
      { key: 'translateX', label: '水平平移', unit: '%', tip: '左右移动图像' },
      { key: 'translateY', label: '垂直平移', unit: '%', tip: '上下移动图像' },
      { key: 'scale', label: '缩放比例', unit: '%', tip: '放大或缩小图像' },
      { key: 'perspectiveX', label: '水平透视', unit: '%', tip: '模拟斜着看造成的近大远小' },
      { key: 'stage', label: '配准阶段', unit: '', tip: '阶段越靠后，对齐越精细' }
    ],
    metrics: [
      { key: 'cornerError', label: '角点平均误差', unit: 'px', hint: '四个角点对齐后的平均偏差，越小越好' },
      { key: 'overlap', label: '重叠相似度', unit: '%', hint: '叠加区域的匹配程度，越大越好' },
      { key: 'matches', label: '有效匹配点', unit: '对', hint: '参与配准的特征点对数' }
    ],
    source: {
      patent: 'CN116503697B',
      patentTitle: '一种无监督多尺度多阶段的内容感知单应性估计方法',
      owner: '烟台大学',
      paper: 'Electronics 2023, 12(9), 1976 · MS2CA-HENet',
      paperUrl: 'https://www.mdpi.com/2079-9292/12/9/1976',
      license: '论文与专利内容仅用于教学讲解与原理演示'
    },
    simulationNote: '特征点检测与单应性矩阵求解为浏览器内真实计算；"由粗到细"的多阶段收敛与匹配连线为教学模拟，用于帮助理解原论文的多尺度思想，并非原始深度网络推理结果。',
    guide: {
      principle: '图像配准的目标是找到一个变换矩阵，把待配准图像映射到参考图。单应性矩阵能表达旋转、平移、缩放和透视四种变化，用四组对应点就能解出来。',
      operation: '先拖动"施加变换"的滑块让图像错位，再点击播放看算法由粗到细对齐。把鼠标移到画布上可以拖动对比滑块。',
      param: '想看明显效果，先把透视调到 30% 以上。透视是仿射变换处理不了的，只有四点单应性才能对齐。',
      extend: '如果图像里有移动的物体（比如行人），单一单应性矩阵还能对齐吗？想一想原论文为什么要引入"内容感知"。'
    }
  },

  clustering: {
    id: 'clustering',
    title: '不完全多视图聚类',
    subtitle: '数据缺了一块，还能正确分组吗',
    description: '遮掉部分视图，比较不同信息下的分组。',
    accent: '#0e9c86',
    accentSoft: '#dff5ef',
    accentDark: '#6ce4cf',
    badge: '数据挖掘',
    intro: [
      '同一个学生，有成绩数据、出勤数据、图书馆借阅数据——这些从不同角度描述同一批对象的"数据视角"，叫做多视图数据。',
      '现实中常常某个视角的数据缺失了。本实验让你亲手调高缺失率，观察算法如何"补全缺失—对齐不同视角—融合特征"，最终把样本正确分组。'
    ],
    applications: [
      { icon: '用户画像', text: '融合消费、浏览、社交等多源数据给用户分群' },
      { icon: '精准医疗', text: '整合基因、影像、病历等模态，对病人分型' },
      { icon: '推荐系统', text: '某些行为数据缺失时，依然给出可靠推荐' }
    ],
    principle: {
      summary: '完整模型 DITA-IMVC 包含三件事：动态插补（把缺失数据补上）、三重对齐（把不同视角的原型/特征/分配对齐）、双重优化（平衡完整与不完整数据）。本实验用真实 K-Means 与近邻插补复现主线，指标实时计算。',
      steps: [
        { title: '① 制造缺失', text: '按缺失率随机遮住视图 B 的部分样本，模拟真实数据不完整。' },
        { title: '② 动态插补', text: '在特征空间找相似样本，用它们的平均值补全被遮住的位置。' },
        { title: '③ 视图对齐', text: '旋转、平移不同视角的坐标系，让同一类样本落到相近位置。' },
        { title: '④ 特征融合', text: '把多个视角的特征拼接，得到每个样本更完整的描述。' },
        { title: '⑤ 聚类分组', text: '用 K-Means 迭代把样本分成 K 组，直到分组不再变化。' }
      ]
    },
    params: [
      { key: 'missingRate', label: '缺失比例', unit: '%', tip: '视图 B 有多少样本被遮住' },
      { key: 'clusters', label: '聚类数量 K', unit: '类', tip: '希望把样本分成几组' },
      { key: 'dataset', label: '数据集', unit: '', tip: '切换不同分布的数据' },
      { key: 'method', label: '补全方式', unit: '', tip: '对比不补全/简单补全/动态插补' }
    ],
    metrics: [
      { key: 'accuracy', label: '聚类准确率 ACC', unit: '%', hint: '与真实分组的一致程度，实时计算' },
      { key: 'nmi', label: '归一化互信息 NMI', unit: '', hint: '衡量两组标签共享的信息，越大越好' },
      { key: 'silhouette', label: '轮廓系数', unit: '', hint: '簇内紧密度与簇间分离度的综合，越大越好' }
    ],
    source: {
      patent: 'CN118799603B',
      patentTitle: '一种基于深度学习的不完全多视图聚类方法及系统',
      owner: '烟台大学',
      paper: 'DITA-IMVC · Deep Incomplete Multi-View Clustering',
      paperUrl: 'https://github.com/liukanglong/DITA-IMVC',
      license: '研究代码与专利内容仅用于教学讲解与原理演示'
    },
    simulationNote: 'K-Means 聚类、近邻插补与 ACC/NMI/轮廓系数均为浏览器内实时计算；"三重对齐"用二维坐标旋转/平移做教学化示意，并非原论文的最优传输与深度网络推理结果；样本为可复现的模拟数据，非真实数据集。',
    guide: {
      principle: '多视图聚类的关键是"一致性"：不同视角描述的是同一批对象，所以它们应该给出相同的分组。缺失会破坏这种一致性，因此要先补全、再对齐、最后融合。',
      operation: '先拖动缺失比例到 50%，再点击播放看五个阶段依次进行。右侧散点图会从混乱逐渐聚成几团。',
      param: '缺失率越高，准确率通常越低。试试把补全方式从"直接丢弃"切到"动态插补"，看准确率回升多少。',
      extend: '为什么聚类不能用普通准确率直接算，而要做"最佳标签匹配"？提示：聚类给出的组号是任意的。'
    }
  },

  reconstruction: {
    id: 'reconstruction',
    title: '三维场景重建',
    subtitle: '让相机把二维照片变成三维世界',
    description: '逐帧加入颜色和深度信息，拼出三维场景。',
    accent: '#2f6fd0',
    accentSoft: '#e4efff',
    accentDark: '#9cc8ff',
    badge: '三维视觉',
    intro: [
      '你玩过的 3D 扫描 App、自动驾驶汽车的"眼睛"、机器人建地图，都在做同一件事：一边移动相机拍摄，一边把二维图像还原成三维场景。',
      '本实验提供教室、实验室、校园建筑等场景。你可以看到相机一边运动一边拍摄 RGB 图像和深度图，再把每一帧"反投影"到三维空间，逐步拼出完整场景。'
    ],
    applications: [
      { icon: '自动驾驶', text: '车辆实时建图定位，知道自己在哪、周围有什么' },
      { icon: '数字孪生', text: '扫描真实建筑生成可漫游的三维模型' },
      { icon: 'AR 导航', text: '把虚拟信息准确叠加到真实空间中' }
    ],
    principle: {
      summary: '完整模型 Geo2DGS-SLAM 用 2D 高斯圆盘表示表面，通过跟踪相机位姿、无偏深度估计和全局优化实现实时建图。本实验用真实的针孔相机投影与深度反投影公式复现"2D→3D"的核心，高斯溅射以教学动画示意。',
      steps: [
        { title: '① 相机运动', text: '相机沿预设轨迹绕场景移动，同时拍摄彩色图和深度图。' },
        { title: '② 估计位姿', text: '利用相邻帧的对应关系，算出相机每一帧的位置和朝向。' },
        { title: '③ 深度反投影', text: '已知像素位置和深度，用相机内参把每个像素还原成三维点。' },
        { title: '④ 融合点云', text: '把多帧的点云合并去重，未观测到的背面逐渐被补齐。' },
        { title: '⑤ 表面渲染', text: '用扁平的高斯圆盘贴合表面，渲染出更真实的三维场景。' }
      ]
    },
    params: [
      { key: 'scene', label: '场景', unit: '', tip: '教室 / 实验室 / 校园建筑' },
      { key: 'frame', label: '累计帧数', unit: '帧', tip: '合并越多帧，场景越完整' },
      { key: 'angle', label: '观察角度', unit: '°', tip: '拖动旋转三维模型' },
      { key: 'elevation', label: '俯仰角', unit: '°', tip: '从上往下或从下往上看' },
      { key: 'zoom', label: '缩放', unit: '', tip: '拉近或推远观察' },
      { key: 'display', label: '显示模式', unit: '', tip: '原始图像 / 点云 / 三维场景' }
    ],
    metrics: [
      { key: 'frames', label: '已合并帧数', unit: '帧', hint: '参与重建的图像帧数量' },
      { key: 'points', label: '三维点数', unit: '个', hint: '融合后的去重三维点数量' },
      { key: 'coverage', label: '场景覆盖度', unit: '%', hint: '已观测表面占完整场景的比例' }
    ],
    source: {
      patent: 'CN120070794B',
      patentTitle: '一种基于2D高斯溅射的三维场景重建与实时SLAM系统及方法',
      owner: '烟台大学',
      paper: 'Geo2DGS-SLAM · Geometry-Driven SLAM with 2D Gaussian Splatting',
      paperUrl: 'https://github.com/Able1231/Geo2DGS-SLAM',
      license: '研究代码与专利内容仅用于教学讲解与原理演示'
    },
    simulationNote: '场景几何为程序化生成的教学场景（非真实采集数据集）；针孔相机投影与深度反投影为真实公式计算；相机轨迹为预设路径而非 SLAM 位姿估计结果；高斯溅射以二维椭圆动画示意，非原始 CUDA 渲染。',
    guide: {
      principle: '从二维图像恢复三维，关键是"深度"：知道每个像素离相机多远，再结合相机内参，就能反投影出三维点。多角度的点云融合起来，就是完整场景。',
      operation: '点击播放看相机绕场景运动并逐帧重建。拖动三维视图可以旋转观察，切到"原始图像"模式能看每一帧的 RGB 和深度图。',
      param: '帧数越多，场景背面越完整。把帧数从 1 拖到 7，注意观察点数增长和遮挡面被补齐。',
      extend: '如果相机只从一个角度拍，能重建出物体背面吗？这就是 SLAM 必须移动相机的主要原因。'
    }
  }
}

export const experimentOrder = ['registration', 'clustering', 'reconstruction']
