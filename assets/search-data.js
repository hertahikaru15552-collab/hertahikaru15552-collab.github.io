window.BLOG_SEARCH_DATA = [
{"title": "RoboGuard OSS · 控制软件", "summary": "力矩没有超限，机械臂为什么还会撞上限位？在 30 ms 延迟的双关节仿真中，提前制动使越界时长从 86 ms 降至 0 ms。", "tags": ["RoboGuard OSS", "控制软件 · C++20 / WebAssembly", "HOCBF 力矩保护"], "url": "../roboguard-oss/"},
{"title": "UR5e ContactLab · 接触控制", "summary": "让球头沿未知曲面擦拭，压力更稳，路径也会更准吗？三轮共 33,792 个仿真回合，记录压力、路径和失载之间的取舍。", "tags": ["UR5e ContactLab", "接触控制 · MuJoCo / Python", "ContactLab 擦拭 曲面 10 N"], "url": "../contactlab/"},
{"title": "LEAP-AMR · 移动机器人", "summary": "用激光雷达拟合墙角，修正麦轮底盘的位置和朝向。一次实车闭环的平面残差从 88.66 降至 5.38 mm，另做了 30 次配对仿真。", "tags": ["LEAP-AMR", "移动机器人 · 实车 / ROS 2", "LEAP-AMR 全向底盘 机器人"], "url": "../leap-amr/"},
{"title": "UR5e · 速度上限改变时，阻尼怎么选？", "summary": "共 521 次扫描。近腕位形的指令峰值上限从 0.30 放宽到 0.40 rad/s 后，固定阻尼和自适应阻尼的位置误差排序反转。", "tags": ["ur5e", "Pareto 阻尼 三目标"], "url": "../projects/ur5e-motion-control/#pareto"},
{"title": "G1 · 网络拥塞时，提前执行能改善落地吗？", "summary": "180 回合仿真。重拥塞落地时，三种策略各完成 2/10，指令龄估计带来的参考前移没有提高完成数。", "tags": ["g1", "马尔可夫 信道 EWMA"], "url": "../projects/g1-delay-lab/#markov_delay"},
{"title": "RoboGuard 研究版 · 机器人力矩护栏与载荷诊断", "summary": "在 UR5e、Go2 与 G1 的历史仿真中，对比原始指令、静态限幅和力矩护栏。打开诊断台可查看故障发生前后的力矩波形、跟踪误差与机械载荷。", "tags": ["RoboGuard", "UR5e", "Go2", "C++20", "ROS 2", "MuJoCo", "力矩护栏", "机械载荷"], "url": "../roboguard/"},
{"title": "Go2 四足机器人运动控制仿真与抗扰验证", "summary": "对照三档 MPC 求解频率，测量速度跟踪、侧推恢复，以及规划延迟对闭环运行的影响。", "tags": ["Go2", "MuJoCo", "MPC", "ROS 2", "acados", "四足机器人"], "url": "../projects/go2-mpc-validation/index.html"},
{"title": "UR5e 机械臂轨迹跟踪与运动控制验证", "summary": "用画圆轨迹测量末端误差，用单关节扰动检验雅可比近似，并对照奇异位形附近的控制表现。", "tags": ["UR5e", "MuJoCo", "雅可比", "奇异位形", "机械臂", "C++"], "url": "../projects/ur5e-motion-control/index.html"},
  {
    title: "机电一体化智能装备小车",
    summary: "基于 STM32/LUBY 控制器、机械臂、视觉识别、语音控制和红外避障的智能移动式采摘与喷药项目。",
    tags: ["项目", "STM32", "机械臂", "视觉识别", "语音控制", "避障"],
    url: "../projects/smart-car/index.html"
  },
  {"title": "G1 人形机器人全身动作跟踪与延迟补偿", "summary": "在 MuJoCo 中给 G1 的关节指令加入延迟，用 C++ 前移参考窗口，比较双脚支撑、转身和单脚落地时的跟踪误差。", "tags": ["G1", "人形机器人", "延迟补偿", "MuJoCo", "C++17"], "url": "../projects/g1-delay-lab/index.html"},
  {"title": "LIBERO 双视角机械臂抓放智能体", "summary": "外部相机定位目标，腕部相机校正抓放位置。C++ 根据位姿误差生成机械臂与夹爪的七维动作。", "tags": ["LIBERO", "抓放", "双相机", "具身智能", "C++17"], "url": "../projects/libero-dual-view-agent/index.html"},
  {"title": "Booster Champion 3v3 机器人足球", "summary": "行为树分配抢球、接应和补位。C++ 根据球员位姿和场上障碍计算行走方向、前进速度和避让动作。", "tags": ["Booster", "3v3", "机器人足球", "行为树", "C++17"], "url": "../projects/booster-3v3-soccer/index.html"},
  {"title": "F1 赛车车轮中央锁止结构设计与疲劳评估", "summary": "四零件装配在轴向力、径向力和扭矩联合作用下，轴尾是基准方案最先累积疲劳损伤的部位。课程设计比较了局部改型的收益和代价。", "tags": ["赛车车轮", "SolidWorks", "ANSYS", "疲劳"], "url": "../projects/wheel-center-lock/index.html"},
  {
    title: "直注式玉米秸秆粉碎深埋还田机设计",
    summary: "本科毕业设计，包含整机方案、SolidWorks 三维建模、开沟器有限元分析和 C51 简易控制系统。",
    tags: ["毕业设计", "SolidWorks", "ANSYS", "C51", "农业机械"],
    url: "../projects/thesis/index.html"
  }
];
