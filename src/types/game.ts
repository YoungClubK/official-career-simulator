// 游戏核心类型定义

// ── 游戏时间常量 ──────────────────────────────────────────────
// 游戏年 = 12个月 × 30天 = 360天，与月度逻辑完全对齐
// 注意：gameDaysToDate 仍使用真实日历日期（用于任务截止日显示）
// 金融计算（贷款/投资）仍使用365天/年的财务年
export const GAME_YEAR_DAYS  = 360; // 1游戏年 = 360游戏天
export const GAME_MONTH_DAYS = 30;  // 1游戏月 = 30游戏天

export type AssessmentGrade = '优秀' | '良好' | '合格' | '不合格';
export type TimeGranularity = '天' | '周' | '月';
export type TaskStatus = 'active' | 'completed' | 'failed' | 'expired';
export type CaseStatus = 'pending' | 'solving' | 'solved' | 'failed';
export type EventType = 'disaster' | 'corruption' | 'opinion' | 'economic' | 'security';
export type CaseType = 'criminal' | 'corruption' | 'drug' | 'fraud';
export type FactionType = 'reform' | 'pragmatic';
export type MarriageStatus = 'single' | 'married';
export type MemberType = 'spouse' | 'child';

// ============ 职级定义（对应华夏人民共和国公务员体系）============
export type RankConfig = {
  name: string;
  cityType: string;          // 城市层级描述
  requiredMerit: number;
  requiredTenureYears: number;
  maxTenureYears: number;
  randomCity: boolean;       // 晋升时是否随机换城市
  bossTitle: string;         // 直属上司职衔
  bossTitle2: string;        // 上司2职衔
  bossTitle3: string;        // 上司3职衔
  department: string;        // 所在单位
};

export const RANK_CONFIG: Record<number, RankConfig> = {
  1:  { name: '乡镇科员',            cityType: '乡镇',    requiredMerit: 80,    requiredTenureYears: 2, maxTenureYears: 3, randomCity: false, bossTitle: '乡镇党委书记', bossTitle2: '乡镇长',   bossTitle3: '县委组织部长', department: '乡镇人民政府' },
  2:  { name: '副乡镇长',            cityType: '乡镇',    requiredMerit: 180,   requiredTenureYears: 2, maxTenureYears: 3, randomCity: false, bossTitle: '乡镇长',       bossTitle2: '乡镇党委书记', bossTitle3: '县委书记', department: '乡镇人民政府' },
  3:  { name: '乡镇长',              cityType: '乡镇',    requiredMerit: 320,   requiredTenureYears: 3, maxTenureYears: 5, randomCity: false, bossTitle: '县委书记',     bossTitle2: '县长',     bossTitle3: '县委组织部长', department: '乡镇人民政府' },
  4:  { name: '县委常委/副县长',     cityType: '县（区）', requiredMerit: 550,   requiredTenureYears: 3, maxTenureYears: 5, randomCity: false, bossTitle: '县长',         bossTitle2: '县委书记', bossTitle3: '市委组织部长', department: '县级人民政府' },
  5:  { name: '县长/区长',           cityType: '县（区）', requiredMerit: 900,   requiredTenureYears: 3, maxTenureYears: 5, randomCity: true,  bossTitle: '市委书记',     bossTitle2: '市长',     bossTitle3: '县委书记', department: '县级人民政府' },
  6:  { name: '县委书记/区委书记',   cityType: '县（区）', requiredMerit: 1300,  requiredTenureYears: 3, maxTenureYears: 5, randomCity: true,  bossTitle: '市委书记',     bossTitle2: '市长',     bossTitle3: '省委组织部长', department: '县委' },
  7:  { name: '副市长/市政府秘书长', cityType: '地级市',  requiredMerit: 1800,  requiredTenureYears: 4, maxTenureYears: 5, randomCity: false, bossTitle: '市长',         bossTitle2: '市委书记', bossTitle3: '省委组织部长', department: '市人民政府' },
  8:  { name: '市长',                cityType: '地级市',  requiredMerit: 2500,  requiredTenureYears: 4, maxTenureYears: 5, randomCity: true,  bossTitle: '省委书记',     bossTitle2: '省长',     bossTitle3: '市委书记', department: '市人民政府' },
  9:  { name: '市委书记',            cityType: '地级市',  requiredMerit: 3500,  requiredTenureYears: 4, maxTenureYears: 5, randomCity: true,  bossTitle: '省委书记',     bossTitle2: '省长',     bossTitle3: '中央组织部副部长', department: '市委' },
  10: { name: '省长/副省长',         cityType: '省级',    requiredMerit: 4000,  requiredTenureYears: 5, maxTenureYears: 5, randomCity: true,  bossTitle: '省委书记',     bossTitle2: '国务院副总理', bossTitle3: '中央组织部长', department: '省人民政府' },
  11: { name: '省委书记',            cityType: '省级',    requiredMerit: 5500,  requiredTenureYears: 5, maxTenureYears: 5, randomCity: true,  bossTitle: '中央组织部长', bossTitle2: '国务院总理', bossTitle3: '中央政治局委员', department: '省委' },
  12: { name: '国务院部长',          cityType: '国家级',  requiredMerit: 5000,  requiredTenureYears: 5, maxTenureYears: 5, randomCity: false, bossTitle: '国务院总理',   bossTitle2: '国务院副总理', bossTitle3: '国务院秘书长', department: '国务院' },
  13: { name: '国务院副总理',        cityType: '国家级',  requiredMerit: 5800,  requiredTenureYears: 5, maxTenureYears: 5, randomCity: false, bossTitle: '国务院总理',   bossTitle2: '中央政治局常委', bossTitle3: '国务院秘书长', department: '国务院' },
  14: { name: '国务院总理',          cityType: '国家级',  requiredMerit: 7000,  requiredTenureYears: 5, maxTenureYears: 5, randomCity: false, bossTitle: '中央政治局常委', bossTitle2: '全国人大委员长', bossTitle3: '中央纪委书记', department: '国务院' },
  15: { name: '总书记/国家主席/军委主席', cityType: '国家级', requiredMerit: 14000, requiredTenureYears: 5, maxTenureYears: 10, randomCity: false, bossTitle: '中央政治局常委会', bossTitle2: '全国人大常委会', bossTitle3: '中央军委', department: '中共中央' },
};

// ============ 城市池（按职级分层）============
export const CITY_POOLS: Record<string, string[]> = {
  乡镇: ['青河镇', '柳溪镇', '石桥镇', '双峰镇', '金沙镇', '桃园镇', '莲花镇', '银杏镇'],
  '县（区）': [
    '山东省章丘区', '山东省邹平市', '湖南省宁乡市', '湖南省浏阳市',
    '江苏省昆山市', '江苏省如皋市', '浙江省慈溪市', '浙江省义乌市',
    '广东省增城区', '广东省番禺区', '四川省简阳市', '河南省荥阳市',
    '安徽省肥西县', '福建省晋江市', '河北省迁安市', '湖北省仙桃市',
  ],
  地级市: [
    '山东省济南市', '山东省青岛市', '山东省烟台市',
    '浙江省杭州市', '浙江省宁波市', '浙江省温州市',
    '江苏省苏州市', '江苏省南京市', '江苏省无锡市',
    '广东省广州市', '广东省深圳市', '广东省佛山市',
    '湖南省长沙市', '湖北省武汉市', '四川省成都市',
    '河南省郑州市', '福建省厦门市', '安徽省合肥市',
    '云南省昆明市', '陕西省西安市', '辽宁省大连市',
  ],
  省级: [
    '山东省', '浙江省', '江苏省', '广东省',
    '湖南省', '湖北省', '四川省', '河南省',
    '安徽省', '福建省', '河北省', '云南省',
    '陕西省', '辽宁省', '黑龙江省', '贵州省',
  ],
  国家级: ['中央'],
};

/** 国务院部委池（26个实际部委）*/
export const MINISTRY_POOL = [
  { name: '外交部',     focus: '外交事务',   emoji: '🌐' },
  { name: '国防部',     focus: '国家安全',   emoji: '🛡️' },
  { name: '发展改革委', focus: 'GDP经济',    emoji: '📈' },
  { name: '教育部',     focus: '民生保障',   emoji: '📚' },
  { name: '科学技术部', focus: 'GDP经济',    emoji: '🔬' },
  { name: '工业和信息化部', focus: '营商环境', emoji: '🏭' },
  { name: '公安部',     focus: '社会治安',   emoji: '🚔' },
  { name: '民政部',     focus: '民生保障',   emoji: '🤝' },
  { name: '司法部',     focus: '社会治安',   emoji: '⚖️' },
  { name: '财政部',     focus: 'GDP经济',    emoji: '💰' },
  { name: '人力资源和社会保障部', focus: '民生保障', emoji: '👷' },
  { name: '自然资源部', focus: '生态文明',   emoji: '🌳' },
  { name: '生态环境部', focus: '生态文明',   emoji: '♻️' },
  { name: '住房和城乡建设部', focus: '民生保障', emoji: '🏗️' },
  { name: '交通运输部', focus: '营商环境',   emoji: '🚆' },
  { name: '水利部',     focus: '生态文明',   emoji: '💧' },
  { name: '农业农村部', focus: '民生保障',   emoji: '🌾' },
  { name: '商务部',     focus: '营商环境',   emoji: '🤝' },
  { name: '文化和旅游部', focus: '民生保障', emoji: '🎭' },
  { name: '国家卫生健康委员会', focus: '民生保障', emoji: '🏥' },
  { name: '应急管理部', focus: '社会治安',   emoji: '🚨' },
  { name: '审计署',     focus: '营商环境',   emoji: '📊' },
  { name: '海关总署',   focus: '营商环境',   emoji: '🛳️' },
  { name: '国家税务总局', focus: 'GDP经济',  emoji: '🧾' },
  { name: '国家市场监督管理总局', focus: '营商环境', emoji: '🏪' },
  { name: '国家统计局', focus: 'GDP经济',    emoji: '📉' },
] as const;

export type MinistryInfo = typeof MINISTRY_POOL[number];

export function getRandomMinistry(): MinistryInfo {
  return MINISTRY_POOL[Math.floor(Math.random() * MINISTRY_POOL.length)];
}

export function getRandomCityForRank(rankLevel: number): string {
  if (rankLevel >= 12) {
    const m = getRandomMinistry();
    return m.name;
  }
  const config = RANK_CONFIG[rankLevel];
  const pool = CITY_POOLS[config.cityType] ?? CITY_POOLS['地级市'];
  return pool[Math.floor(Math.random() * pool.length)];
}

// ============ 默认城市（固定起始）============
export const DEFAULT_CITY_BY_LEVEL: Record<number, string> = {
  1: '清河镇', 2: '清河镇', 3: '柳溪镇',
  4: '青山县', 5: '山东省章丘区', 6: '湖南省浏阳市',
  7: '河西市', 8: '山东省济南市', 9: '浙江省杭州市', 10: '山东省',
  11: '广东省', 12: '中央', 13: '中央',
};

// ============ 头像系统 ============
// 头像用 emoji 表示角色形象
export const MALE_AVATARS = ['👨‍💼', '👨‍🏫', '👨‍⚕️', '👨‍🔬', '🧑‍💼', '👮‍♂️', '👨‍⚖️', '🧔', '👨‍🦱', '👨‍🦲'];
export const FEMALE_AVATARS = ['👩‍💼', '👩‍🏫', '👩‍⚕️', '👩‍🔬', '🧑‍💼', '👮‍♀️', '👩‍⚖️', '👩‍🦱', '👩‍🦳', '👩'];
export const SUB_MALE_AVATARS = ['🧑‍💼', '👨‍💻', '👨‍🏭', '👨‍🌾', '👨', '🧔‍♂️', '👱‍♂️', '👨‍🦯'];
export const SUB_FEMALE_AVATARS = ['👩‍💻', '👩‍🏭', '👩‍🌾', '👩', '👱‍♀️', '👩‍🦰', '🧕'];

// ============ 官员头像系统（emoji，本地渲染无需网络）============
/** 根据 avatarId + 性别获取玩家头像 emoji */
export function getAvatarEmoji(avatarId: number, gender: string): string {
  const pool = gender === '女' ? FEMALE_AVATARS : MALE_AVATARS;
  return pool[avatarId % pool.length];
}

/** 根据 avatarId + 性别获取下属头像 emoji */
export function getSubAvatarEmoji(avatarId: number, gender: string): string {
  const pool = gender === '女' ? SUB_FEMALE_AVATARS : SUB_MALE_AVATARS;
  return pool[avatarId % pool.length];
}

/** 文字首字（备用占位符） */
export function getAvatarChar(name: string): string {
  return name ? name[0] : '员';
}

/** 派系背景色 */
export const AVATAR_BG_BY_FACTION: Record<string, string[]> = {
  reform:     ['#1D3B5E', '#1a4a7a', '#253f6a', '#2b527e'],
  pragmatic:  ['#1a4a2e', '#2a6040', '#2d5a35', '#1e5c38'],
  neutral:    ['#4a4a4a', '#5a5a5a', '#3d3d3d', '#444455'],
};

export function getAvatarBgColor(avatarId: number, faction: string): string {
  const pool = AVATAR_BG_BY_FACTION[faction] ?? AVATAR_BG_BY_FACTION['neutral'];
  return pool[avatarId % pool.length];
}

/** 兼容旧接口（不再使用图片URL，保留签名避免编译错误） */
export const MALE_AVATAR_URLS: string[] = [];
export const FEMALE_AVATAR_URLS: string[] = [];
export function getAvatarImageUrl(_avatarId: number, _gender: string): string { return ''; }

// ============ 学校影响 ============
export const SCHOOL_BONUS: Record<string, number> = {
  '985院校': 10,
  '211院校': 5,
  '普通本科': 0,
  '大专院校': -5,
};

// ============ 十四大职能部门（含信访办+组织部）============
export type DeptKey = 'police' | 'ndrc' | 'finance' | 'urban' | 'education' | 'health' | 'ecology' | 'market' | 'agriculture' | 'personnel' | 'invest' | 'tax' | 'petition' | 'organization';

// ============ 派系 ============
export type Faction = 'reform' | 'pragmatic' | 'neutral';
export const FACTION_LABEL: Record<Faction, string> = {
  reform: '改革派',
  pragmatic: '务实派',
  neutral: '中立',
};
export const FACTION_COLOR: Record<Faction, string> = {
  reform: '#1A3B66',
  pragmatic: '#6B2020',
  neutral: '#5A5A5A',
};

// ============ 12级干部职级体系 ============
export const SUB_LEVEL_NAMES = [
  '', // 0 占位
  '科员', '副科级', '科级', '副处级',
  '处级', '副厅级', '厅级', '副部级',
  '正部级', '副国级', '正国级', '副总理级',
];
export const SUB_LEVEL_COUNT = 12;

export interface DeptConfig {
  key: DeptKey;
  name: string;
  fullName: string;
  icon: string;
  headTitle: string;
  deputyTitle: string; // 副职称谓
  affectIndex: string;
  desc: string;
  functions: string[];
  // 有正职时每月自动执行的效果（按能力系数缩放）
  autoEffect: Partial<{
    cityGdp: number;
    cityLivelihood: number;
    cityEcology: number;
    cityBusiness: number;
    securityIndex: number;
    meritPoints: number;
    bossFavor: number;
    fundBalance: number;
    taxRevenue: number;
    policeForce: number;  // 公安局专属：每月自动恢复警力
  }>;
  autoActionName: string; // 自动行动的名称，用于日志/提示
}

export const DEPT_CONFIG: Record<DeptKey, DeptConfig> = {
  police: {
    key: 'police', name: '公安局', fullName: '公安局', icon: '🚔',
    headTitle: '公安局长', deputyTitle: '公安副局长', affectIndex: '治安→民生',
    desc: '维护社会治安，侦破刑事案件，保障人民群众生命财产安全。',
    functions: ['治安管理', '刑事侦查', '户籍管理', '交通管理'],
    autoActionName: '日常巡逻执勤',
    autoEffect: { securityIndex: 2, cityLivelihood: 1, meritPoints: 3, policeForce: 3 },
  },
  ndrc: {
    key: 'ndrc', name: '发展改革委', fullName: '发展和改革委员会', icon: '📈',
    headTitle: '发改委主任', deputyTitle: '发改委副主任', affectIndex: 'GDP发展',
    desc: '统筹谋划经济发展，审批重大投资项目，推进重点改革举措。',
    functions: ['经济规划', '项目审批', '价格管理', '产业政策'],
    autoActionName: '项目审批推进',
    autoEffect: { cityGdp: 2, cityBusiness: 1, meritPoints: 3 },
  },
  finance: {
    key: 'finance', name: '财政局', fullName: '财政局', icon: '💰',
    headTitle: '财政局长', deputyTitle: '财政副局长', affectIndex: '综合指数',
    desc: '管理财政收支，优化预算分配，保障重大项目资金来源。',
    functions: ['预算编制', '资金拨付', '财务监督', '政府债务'],
    autoActionName: '财政资金管理',
    autoEffect: { fundBalance: 15, meritPoints: 2 },
  },
  urban: {
    key: 'urban', name: '住建局', fullName: '住房和城乡建设局', icon: '🏗️',
    headTitle: '住建局长', deputyTitle: '住建副局长', affectIndex: 'GDP+民生',
    desc: '推进城市建设与基础设施建设，改善居住环境。',
    functions: ['房地产管理', '城镇建设', '市政设施', '工程质量'],
    autoActionName: '市政工程督查',
    autoEffect: { cityGdp: 1, cityLivelihood: 2, meritPoints: 2 },
  },
  education: {
    key: 'education', name: '教育局', fullName: '教育局', icon: '📚',
    headTitle: '教育局长', deputyTitle: '教育副局长', affectIndex: '民生满意',
    desc: '发展教育事业，均衡教育资源，提升民生满意度。',
    functions: ['学校管理', '师资建设', '教育资源配置', '职业教育'],
    autoActionName: '教学质量督导',
    autoEffect: { cityLivelihood: 3, meritPoints: 2 },
  },
  health: {
    key: 'health', name: '卫健委', fullName: '卫生健康委员会', icon: '🏥',
    headTitle: '卫健委主任', deputyTitle: '卫健委副主任', affectIndex: '民生满意',
    desc: '推进医疗卫生事业发展，保障群众基本医疗需求。',
    functions: ['医疗服务', '公共卫生', '卫生监督', '医改推进'],
    autoActionName: '医疗卫生巡查',
    autoEffect: { cityLivelihood: 3, meritPoints: 2 },
  },
  ecology: {
    key: 'ecology', name: '生态环保局', fullName: '生态环境局', icon: '🌿',
    headTitle: '生态局长', deputyTitle: '生态副局长', affectIndex: '生态环境',
    desc: '保护生态环境，开展环保专项行动，推进绿色发展。',
    functions: ['污染防治', '生态修复', '环境监测', '绿化建设'],
    autoActionName: '环境巡查监测',
    autoEffect: { cityEcology: 3, meritPoints: 2 },
  },
  market: {
    key: 'market', name: '市场监管局', fullName: '市场监督管理局', icon: '⚖️',
    headTitle: '市监局长', deputyTitle: '市监副局长', affectIndex: '营商环境',
    desc: '加强市场监管，维护市场秩序，优化营商环境。',
    functions: ['市场准入', '质量监管', '反垄断执法', '食品安全'],
    autoActionName: '日常市场监查',
    autoEffect: { cityBusiness: 2, cityLivelihood: 1, meritPoints: 2 },
  },
  agriculture: {
    key: 'agriculture', name: '农业农村局', fullName: '农业农村局', icon: '🌾',
    headTitle: '农业局长', deputyTitle: '农业副局长', affectIndex: 'GDP+民生',
    desc: '推进农业农村现代化，实施乡村振兴战略。',
    functions: ['农业生产', '农村建设', '农民增收', '农技推广'],
    autoActionName: '农业生产督导',
    autoEffect: { cityGdp: 1, cityLivelihood: 2, meritPoints: 2 },
  },
  personnel: {
    key: 'personnel', name: '人事局', fullName: '人事局', icon: '🎓',
    headTitle: '人事局长', deputyTitle: '人事副局长', affectIndex: '干部培养',
    desc: '负责干部人事管理，开展年度晋升评审，组织在职培训。',
    functions: ['干部考核', '职级晋升', '人才培养', '绩效评估'],
    autoActionName: '干部日常考勤管理',
    autoEffect: { meritPoints: 3, bossFavor: 1 },
  },
  invest: {
    key: 'invest', name: '招商局', fullName: '招商引资局', icon: '🏢',
    headTitle: '招商局长', deputyTitle: '招商副局长', affectIndex: 'GDP+营商',
    desc: '负责招商引资工作，吸引企业入驻，发展地方经济。',
    functions: ['招商引资', '企业服务', '项目跟踪', '经济合作'],
    autoActionName: '在谈企业跟进',
    autoEffect: { cityGdp: 1, cityBusiness: 2, meritPoints: 2, taxRevenue: 1 },
  },
  tax: {
    key: 'tax', name: '税务局', fullName: '税务局', icon: '🧾',
    headTitle: '税务局长', deputyTitle: '税务副局长', affectIndex: '城市资金',
    desc: '负责税收征管工作，确保税收收入，为城市发展提供资金支撑。',
    functions: ['税收征管', '纳税服务', '税务稽查', '税收政策执行'],
    autoActionName: '日常税收征管',
    autoEffect: { fundBalance: 20, taxRevenue: 2, meritPoints: 2 },
  },
  petition: {
    key: 'petition', name: '信访办', fullName: '信访办公室', icon: '📮',
    headTitle: '信访办主任', deputyTitle: '信访办副主任', affectIndex: '上司满意度',
    desc: '负责接收群众来信来访，化解社会矛盾，维护社会稳定，是政府与群众沟通的重要桥梁。',
    functions: ['信访接待', '矛盾调解', '维稳工作', '舆情处理'],
    autoActionName: '日常信访接待化解',
    autoEffect: { meritPoints: 3, bossFavor: 1, cityLivelihood: 1 },
  },
  organization: {
    key: 'organization', name: '组织部', fullName: '中共×××委员会组织部', icon: '🏛️',
    headTitle: '组织部部长', deputyTitle: '组织部副部长', affectIndex: '干部队伍建设',
    desc: '负责干部选拔任用、党员管理与考核培训，是领导班子建设的核心职能部门。',
    functions: ['干部考评', '正职任命', '党员管理', '后备干部培养'],
    autoActionName: '定期干部考核登记',
    autoEffect: { meritPoints: 4, bossFavor: 1 },
  },
};

// ============ 职能部门名称随职级动态切换 ============
// 乡镇→所/站/办, 县市→局, 省→厅, 国→部委
export const DEPT_NAME_BY_RANK: Record<DeptKey, Record<'town'|'county'|'city'|'province'|'national', string>> = {
  police:       { town: '派出所',     county: '公安局',     city: '公安局',     province: '公安厅',       national: '公安部' },
  ndrc:         { town: '发改站',     county: '发展改革局', city: '发展改革局', province: '发展改革委',   national: '国家发展改革委' },
  finance:      { town: '财政所',     county: '财政局',     city: '财政局',     province: '财政厅',       national: '财政部' },
  urban:        { town: '建设站',     county: '住建局',     city: '住建局',     province: '住房建设厅',   national: '住房和城乡建设部' },
  education:    { town: '教育办',     county: '教育局',     city: '教育局',     province: '教育厅',       national: '教育部' },
  health:       { town: '卫生站',     county: '卫健局',     city: '卫健委',     province: '卫健委',       national: '国家卫生健康委' },
  ecology:      { town: '环保站',     county: '生态环保局', city: '生态环境局', province: '生态环境厅',   national: '生态环境部' },
  market:       { town: '市监所',     county: '市场监管局', city: '市场监管局', province: '市场监管局',   national: '市场监管总局' },
  agriculture:  { town: '农业站',     county: '农业农村局', city: '农业农村局', province: '农业农村厅',   national: '农业农村部' },
  personnel:    { town: '人事办',     county: '人社局',     city: '人社局',     province: '人力资源厅',   national: '人力资源和社会保障部' },
  invest:       { town: '招商办',     county: '招商局',     city: '投资促进局', province: '投资促进厅',   national: '商务部' },
  tax:          { town: '税务所',     county: '税务局',     city: '税务局',     province: '税务局',       national: '国家税务总局' },
  petition:     { town: '信访室',     county: '信访局',     city: '信访局',     province: '信访局',       national: '国家信访局' },
  organization: { town: '党务办',     county: '组织部',     city: '组织部',     province: '组织部',       national: '中央组织部' },
};

/** 根据主角职级返回对应部门显示名称 */
export function getDeptNameByRank(key: DeptKey, rankLevel: number): string {
  const map = DEPT_NAME_BY_RANK[key];
  if (!map) return DEPT_CONFIG[key]?.name ?? key;
  if (rankLevel <= 3) return map.town;
  if (rankLevel <= 6) return map.county;
  if (rankLevel <= 9) return map.city;
  if (rankLevel <= 11) return map.province;
  return map.national;
}

/** 各部门按层级的正职称谓 */
export const DEPT_HEAD_TITLE_BY_RANK: Record<DeptKey, Record<'town'|'county'|'city'|'province'|'national', string>> = {
  police:       { town: '所长',   county: '局长',   city: '局长',     province: '厅长',     national: '部长' },
  ndrc:         { town: '站长',   county: '局长',   city: '委主任',   province: '委主任',   national: '主任' },
  finance:      { town: '所长',   county: '局长',   city: '局长',     province: '厅长',     national: '部长' },
  urban:        { town: '站长',   county: '局长',   city: '局长',     province: '厅长',     national: '部长' },
  education:    { town: '办主任', county: '局长',   city: '局长',     province: '厅长',     national: '部长' },
  health:       { town: '站长',   county: '局长',   city: '委主任',   province: '委主任',   national: '主任' },
  ecology:      { town: '站长',   county: '局长',   city: '局长',     province: '厅长',     national: '部长' },
  market:       { town: '所长',   county: '局长',   city: '局长',     province: '局长',     national: '总局长' },
  agriculture:  { town: '站长',   county: '局长',   city: '局长',     province: '厅长',     national: '部长' },
  personnel:    { town: '办主任', county: '局长',   city: '局长',     province: '厅长',     national: '部长' },
  invest:       { town: '办主任', county: '局长',   city: '促进局长', province: '促进厅长', national: '部长' },
  tax:          { town: '所长',   county: '局长',   city: '局长',     province: '局长',     national: '总局长' },
  petition:     { town: '室主任', county: '局长',   city: '局长',     province: '局长',     national: '局长' },
  organization: { town: '书记',   county: '部长',   city: '部长',     province: '部长',     national: '部长' },
};

/** 各部门按层级的副职称谓 */
export const DEPT_DEPUTY_TITLE_BY_RANK: Record<DeptKey, Record<'town'|'county'|'city'|'province'|'national', string>> = {
  police:       { town: '副所长',   county: '副局长',   city: '副局长',     province: '副厅长',     national: '副部长' },
  ndrc:         { town: '副站长',   county: '副局长',   city: '委副主任',   province: '委副主任',   national: '副主任' },
  finance:      { town: '副所长',   county: '副局长',   city: '副局长',     province: '副厅长',     national: '副部长' },
  urban:        { town: '副站长',   county: '副局长',   city: '副局长',     province: '副厅长',     national: '副部长' },
  education:    { town: '副主任',   county: '副局长',   city: '副局长',     province: '副厅长',     national: '副部长' },
  health:       { town: '副站长',   county: '副局长',   city: '委副主任',   province: '委副主任',   national: '副主任' },
  ecology:      { town: '副站长',   county: '副局长',   city: '副局长',     province: '副厅长',     national: '副部长' },
  market:       { town: '副所长',   county: '副局长',   city: '副局长',     province: '副局长',     national: '副总局长' },
  agriculture:  { town: '副站长',   county: '副局长',   city: '副局长',     province: '副厅长',     national: '副部长' },
  personnel:    { town: '副主任',   county: '副局长',   city: '副局长',     province: '副厅长',     national: '副部长' },
  invest:       { town: '副主任',   county: '副局长',   city: '副促进局长', province: '副促进厅长', national: '副部长' },
  tax:          { town: '副所长',   county: '副局长',   city: '副局长',     province: '副局长',     national: '副总局长' },
  petition:     { town: '副主任',   county: '副局长',   city: '副局长',     province: '副局长',     national: '副局长' },
  organization: { town: '副书记',   county: '副部长',   city: '副部长',     province: '副部长',     national: '副部长' },
};

/** 根据部门key和职级返回正职动态称谓（带机构名前缀）*/
export function getDeptHeadTitle(key: DeptKey, rankLevel: number): string {
  const deptName = getDeptNameByRank(key, rankLevel);
  const titleMap = DEPT_HEAD_TITLE_BY_RANK[key];
  let title: string;
  if (rankLevel <= 3) title = titleMap.town;
  else if (rankLevel <= 6) title = titleMap.county;
  else if (rankLevel <= 9) title = titleMap.city;
  else if (rankLevel <= 11) title = titleMap.province;
  else title = titleMap.national;
  return `${deptName}${title}`;
}

/** 根据部门key和职级返回副职动态称谓（带机构名前缀）*/
export function getDeptDeputyTitle(key: DeptKey, rankLevel: number): string {
  const deptName = getDeptNameByRank(key, rankLevel);
  const titleMap = DEPT_DEPUTY_TITLE_BY_RANK[key];
  let title: string;
  if (rankLevel <= 3) title = titleMap.town;
  else if (rankLevel <= 6) title = titleMap.county;
  else if (rankLevel <= 9) title = titleMap.city;
  else if (rankLevel <= 11) title = titleMap.province;
  else title = titleMap.national;
  return `${deptName}${title}`;
}

/** 根据主角职级返回职能部门编制人数 */
export function getDeptStaffQuota(rankLevel: number): number {
  if (rankLevel <= 3) return 10;
  if (rankLevel <= 6) return 40;
  if (rankLevel <= 9) return 100;
  if (rankLevel <= 11) return 300;
  return 560;
}

// ============ 玩家存档 ============
export interface PlayerSave {
  id: string;
  userId: string;
  playerName: string;
  playerGender: string;
  playerAge: number;
  playerBirthDay: number;
  avatarId: number;
  school: string;
  needsCharacterCreation: boolean;
  rankLevel: number;
  rankName: string;
  meritPoints: number;
  moralValue: number;
  assessmentGrade: AssessmentGrade;
  tenureYears: number;
  tenureDays: number;
  maxTenureYears: number;
  gameDays: number;
  cityName: string;
  cityGdp: number;
  cityLivelihood: number;
  cityEcology: number;
  cityBusiness: number;
  policeForce: number;
  securityIndex: number;
  policeChiefName: string | null;
  reformFaction: number;
  pragmaticFaction: number;
  bossName: string;
  bossFavor: number;
  requiredMerit: number;
  requiredTenureYears: number;
  isPromotionAvailable: boolean;
  isEventPending: boolean;
  familyHappiness: number;
  marriageStatus: MarriageStatus;
  eventsThisYear: number;
  lastRankDay: number;
  annualRankPct: number;
  isExcellentRank: boolean;
  // 民生扩展字段
  cityPopulation: number;
  residentIncome: number;
  eduLevel: number;
  healthcareRate: number;
  housingRate: number;
  // 资金余额
  fundBalance: number;
  // 三上司字段
  boss2Name: string;
  boss2Favor: number;
  boss3Name: string;
  boss3Favor: number;
  // 年度招募追踪
  lastRecruitYear: number;
  // 季度招募追踪（gameDays / 91 的商值）
  lastRecruitQuarter: number;
  // 城市税收
  cityTaxRate: number;
  cityTaxIncome: number;
  taxRevenue: number;  // 税收指数（招商引资累积提升）
  // 月度报告追踪
  lastMonthDay: number;
  // 年度KPI
  kpiGdpTarget: number;
  kpiLivelihoodTarget: number;
  kpiEcologyTarget: number;
  kpiBusinessTarget: number;
  kpiYear: number;
  // 下属拜访
  subVisitPending: boolean;
  subVisitSubId: string | null;
  subVisitSubName: string | null;
  // 人事局年底评审追踪
  lastPersonnelYear: number;
  // 部门月度汇报追踪
  deptReportDay: number;
  // 干部交流任职追踪（每180天触发）
  lastExchangeDay: number;
  // 部委轮换追踪（级别12时每365天触发）
  lastMinistryRotateDay: number;
  // 配偶关系值与结婚纪念日
  spouseRelationValue: number;
  marriageDay: number;
  // 玩家当前职务名称（晋升时同步更新）
  playerPosition: string;
  // 职务兼职（记录担任的兼职key列表）
  concurrentPosts: string[];
  // 投票支持率（晋升总理用）
  voteSupport: number;
  lastVoteDay: number;
  // 全国GDP总量（亿元，rank12+显示）
  nationalGdp: number;
  // 科技委研发数据
  sciTechInvestTotal: number;
  sciTechResearchDir: string;
  sciTechProgress: number;
  sciTechLastActDay: number;
  // 纪检委案件追踪
  disciplineLastActDay: number;
  // 公众舆情听证会冷却
  hearingLastDay: number;
  // KPI述职排名（总理办公室用）
  kpiRankingYear: number;
  kpiRankingResult: string;
  // 年度提报晋升追踪
  lastAnnualPromoteYear: number;
  // 调研视察冷却（key=路线id, value=最后执行gameDays）
  researchCooldowns: Record<string, number>;
  // 干部培训冷却（key=培训项目id, value=最后执行gameDays）
  trainingCooldowns: Record<string, number>;
  // 副总理行动冷却（key=行动id, value=最后执行gameDays）
  vpActionDays: Record<string, number>;
  // 国家中枢行动冷却（key=行动id, value=最后执行gameDays）
  centralActionDays: Record<string, number>;
  // 反腐案件持久化状态
  antiCorruptionCases: AntiCorruptionCaseState[];
  // 民意调查持久化状态
  surveyProjects: SurveyProjectState[];
  // 政策研究持久化状态
  policyProjects: PolicyProjectState[];
  /** 真实历史采样：每 30 游戏天记录一次四维城市指数与综合满意度 */
  governanceHistory: GovernanceHistoryPoint[];
  createdAt: string;
  updatedAt: string;
}

/** 治理历史采样点（供首页城市趋势与满意度仪表盘读取真实走势） */
export interface GovernanceHistoryPoint {
  day: number;
  gdp: number;
  livelihood: number;
  ecology: number;
  business: number;
  satisfaction: number;
}

// ── 反腐案件持久化类型 ──────────────────────────────────────────
// 反腐专项行动中的案件状态类型（与 AntiCorruptionCaseState 对齐）
export type AntiCaseStatus = 'pending' | 'investigating' | 'closed';
export type Disposal   = '双开' | '降职' | '警告' | '无罪释放';
export interface AntiCorruptionCaseState {
  id: string;
  caseNo: string;
  suspect: string;
  position: string;
  amount: number;
  source: string;
  status: AntiCaseStatus;
  progress: number;
  daysLeft: number;
  startDay?: number; // 开始调查时的 gameDays
  disposal?: Disposal;
}

// ── 民意调查持久化类型 ──────────────────────────────────────────
export type SurveyStatus = 'available' | 'running' | 'completed';
export interface SurveyProjectState {
  id: string;
  status: SurveyStatus;
  progress: number;
  daysLeft: number;
  startDay?: number;
  result?: {
    score: number;
    topDemand: string;
    suggestion: string;
    hotTopic: string;
    indexDelta: number;
  };
}

// ── 政策研究持久化类型 ──────────────────────────────────────────
export type ResearchStatus = 'available' | 'researching' | 'draft' | 'implemented';
export interface PolicyProjectState {
  id: string;
  status: ResearchStatus;
  progress: number;
  daysLeft: number;
  startDay?: number;
  draft?: {
    goal: string;
    path: string;
    effect: string;
    budget: number;
    meritDelta: number;
  };
}

// ============ 月度报告 ============
// ============ 信访事件 ============
export interface PetitionEvent {
  id: string;
  saveId: string;
  userId: string;
  eventType: 'complaint' | 'praise';
  title: string;
  content: string;
  gameDay: number;
  monthKey: number;
  bosFavorDelta: number;
  meritDelta: number;
  isProcessed: boolean;
  createdAt: string;
}

export interface MonthlyReport {
  id: string;
  saveId: string;
  monthKey: number;
  yearKey: number;
  deptKey: string;
  title: string;
  content: string;
  gdpChange: number;
  livelihoodChange: number;
  ecologyChange: number;
  businessChange: number;
  meritReward: number;
  isRead: boolean;
  createdAt: string;
}

// ============ 领导班子 ============
export interface LeadershipMember {
  id: string;
  saveId: string;
  subId: string | null;
  roleKey: string;
  roleLabel: string;
  subName: string;
  subAvatar: number;
  subGender: string;
  assignedDay: number;
}

// 各级别的领导班子角色
export const LEADERSHIP_ROLES: Record<number, { key: string; label: string; tierLabel: string }[]> = {
  1: [],
  2: [],
  3: [
    { key: 'village_dir', label: '村（社区）主任', tierLabel: '乡镇级' },
    { key: 'village_party', label: '村党支部书记', tierLabel: '乡镇级' },
  ],
  4: [
    { key: 'town_deputy_mayor', label: '副乡镇长', tierLabel: '乡镇级' },
    { key: 'town_party_sec', label: '乡镇党委副书记', tierLabel: '乡镇级' },
    { key: 'town_office_dir', label: '乡镇政府办主任', tierLabel: '乡镇级' },
  ],
  5: [
    { key: 'county_deputy_mayor1', label: '副县长一', tierLabel: '县（区）级' },
    { key: 'county_deputy_mayor2', label: '副县长二', tierLabel: '县（区）级' },
    { key: 'county_office_dir', label: '县政府办主任', tierLabel: '县（区）级' },
    { key: 'county_npc_chair', label: '县人大主任', tierLabel: '县（区）级' },
  ],
  6: [
    { key: 'county_standing1', label: '县委常委一', tierLabel: '县委级' },
    { key: 'county_standing2', label: '县委常委二', tierLabel: '县委级' },
    { key: 'county_party_sec', label: '县委副书记', tierLabel: '县委级' },
    { key: 'county_disc', label: '县纪委书记', tierLabel: '县委级' },
  ],
  7: [
    { key: 'city_deputy_mayor1', label: '副市长一', tierLabel: '地级市级' },
    { key: 'city_deputy_mayor2', label: '副市长二', tierLabel: '地级市级' },
    { key: 'city_deputy_mayor3', label: '副市长三', tierLabel: '地级市级' },
    { key: 'city_office_dir', label: '市政府办主任', tierLabel: '地级市级' },
  ],
  8: [
    { key: 'city_party_sec', label: '市委秘书长', tierLabel: '市委级' },
    { key: 'city_npc_chair', label: '市人大主任', tierLabel: '市委级' },
    { key: 'city_standing1', label: '市委常委一', tierLabel: '市委级' },
    { key: 'city_standing2', label: '市委常委二', tierLabel: '市委级' },
  ],
  9: [
    { key: 'city_disc', label: '市纪委书记', tierLabel: '市委书记级' },
    { key: 'city_org_dir', label: '市委组织部长', tierLabel: '市委书记级' },
    { key: 'city_prop_dir', label: '市委宣传部长', tierLabel: '市委书记级' },
  ],
  10: [
    { key: 'prov_deputy_gov1', label: '副省长一', tierLabel: '省级' },
    { key: 'prov_deputy_gov2', label: '副省长二', tierLabel: '省级' },
    { key: 'prov_deputy_gov3', label: '副省长三', tierLabel: '省级' },
    { key: 'prov_gov_sec', label: '省政府秘书长', tierLabel: '省级' },
  ],
  11: [
    { key: 'prov_party_sec', label: '省委秘书长', tierLabel: '省委级' },
    { key: 'prov_npc_chair', label: '省人大主任', tierLabel: '省委级' },
    { key: 'prov_disc', label: '省纪委书记', tierLabel: '省委级' },
    { key: 'prov_org_dir', label: '省委组织部长', tierLabel: '省委级' },
  ],
  12: [
    { key: 'vice_minister1', label: '副部长一', tierLabel: '部级' },
    { key: 'vice_minister2', label: '副部长二', tierLabel: '部级' },
    { key: 'dept_dir', label: '部门司局长', tierLabel: '部级' },
  ],
  13: [
    { key: 'vice_premier1', label: '国务院副总理一', tierLabel: '国家级' },
    { key: 'vice_premier2', label: '国务院副总理二', tierLabel: '国家级' },
    { key: 'state_councilor', label: '国务委员', tierLabel: '国家级' },
  ],
};

// ============ 下属 ============
export interface Subordinate {
  id: string;
  saveId: string;
  userId: string;
  name: string;
  position: string;
  role: string;
  avatarId: number;
  gender: string;
  ability: number;
  loyalty: number;
  integrity: number;
  experience: number;
  faction: Faction;      // 派系归属
  subLevel: number;      // 干部职级 1-12
  isAppointed: boolean;
  appointedRole: string | null;
  appointedDept: DeptKey | null;
  deptPosition: 'head' | 'deputy' | 'staff'; // 部门正职/副职/科员
  transferredCity: string | null;  // 调任城市记录
  lastAssessedDay: number;
  createdAt: string;
}

// ============ 下属履历 ============
export interface SubResume {
  id: string;
  saveId: string;
  subId: string;
  position: string;    // 职务名称
  deptName: string;    // 所在部门
  startDay: number;    // 开始游戏天
  endDay: number | null; // 离任游戏天（null=仍在职）
  note: string;
  createdAt: string;
}

// ============ 招商引资企业 ============
export interface Enterprise {
  id: string;
  saveId: string;
  userId: string;
  name: string;
  industry: string;       // 行业类型
  scale: 'small' | 'medium' | 'large'; // 规模
  investAmount: number;   // 投资额（万元）
  taxContribution: number; // 月税收贡献（万元）
  employeeCount: number;  // 从业人数
  introducedMonth: number; // 引进月份（游戏月）
  status: 'operating' | 'suspended' | 'closed';
  foundedDay: number;
  createdAt: string;
}

export const INDUSTRY_TYPES = [
  '制造业', '信息技术', '新能源', '生物医药', '高端装备',
  '商贸零售', '农业产业化', '文化旅游', '现代物流', '金融服务',
];

export const ENTERPRISE_NAME_PREFIXES = [
  '华盛', '鼎兴', '腾远', '宏达', '聚力', '鑫源', '瑞丰', '卓越', '恒信', '晨阳',
  '盛世', '创合', '博远', '同兴', '智汇', '龙腾', '福瑞', '康泰', '永业', '嘉和',
];
export const ENTERPRISE_NAME_SUFFIXES = [
  '科技有限公司', '实业有限公司', '投资集团', '新材料有限公司', '装备制造有限公司',
  '生物科技有限公司', '能源科技有限公司', '集团有限公司', '产业有限公司', '发展有限公司',
];

// ============ 招募候选人 ============
export interface RecruitCandidate {
  id: string;
  saveId: string;
  userId: string;
  yearKey: number;
  name: string;
  gender: string;
  avatarId: number;
  ability: number;
  loyalty: number;
  integrity: number;
  experience: number;
  trait: string;
  rankOrder: number | null;
  status: 'pending' | 'selected' | 'dismissed';
  createdAt: string;
}

// 下属特质标签（招募时随机带1个）
export const SUB_TRAITS = ['实干型', '才思敏捷', '忠诚可靠', '善于协调', '创新思维', '稳健务实', '敢于担当', '廉洁自律', '善于汇报', '执行力强'];


// ============ 家庭成员 ============
export interface FamilyMember {
  id: string;
  saveId: string;
  userId: string;
  memberType: MemberType;
  name: string;
  gender: string;
  birthDay: number;
  personality: string;
  job: string;
  studyScore: number;
  healthScore: number;
  moralScore: number;
  isAdult: boolean;
  adultPath: string | null;
  createdAt: string;
}

// ============ 上司任务 ============
export interface BossTask {
  id: string;
  saveId: string;
  userId: string;
  title: string;
  description: string;
  taskType: string;
  targetValue: number;
  currentValue: number;
  rewardMerit: number;
  rewardFavor: number;
  status: TaskStatus;
  deadlineDays: number;
  createdDay: number;
  bossLevel: number; // 1=直属 2=二级 3=三级
  isPostponed: boolean;
  createdAt: string;
}

// ============ 事件记录 ============
export interface EventRecord {
  id: string;
  saveId: string;
  userId: string;
  eventType: EventType;
  title: string;
  description: string;
  choiceIndex: number | null;
  choiceText: string | null;
  meritChange: number;
  moralChange: number;
  gdpChange: number;
  livelihoodChange: number;
  ecologyChange: number;
  businessChange: number;
  gameDay: number;
  createdAt: string;
}

// ============ 案件 ============
export interface PoliceCase {
  id: string;
  saveId: string;
  userId: string;
  title: string;
  description: string;
  caseType: CaseType;
  difficulty: number;
  requiredPolice: number;
  rewardMerit: number;
  securityChange: number;
  status: CaseStatus;
  createdDay: number;
  solvedDay: number | null;
  createdAt: string;
}

// ============ 突发事件 ============
export interface EventChoice {
  text: string;
  meritChange: number;
  moralChange: number;
  gdpChange: number;
  livelihoodChange: number;
  ecologyChange: number;
  businessChange: number;
  description: string;
  /** 风险标注：低风险/高风险/最优解 */
  riskTag?: 'low' | 'high' | 'best';
  /** 治安变化 */
  securityChange?: number;
  /** 上司好感变化 */
  bossFavorChange?: number;
}

export type RegionType = 'coastal' | 'inland' | 'north' | 'all';

export interface EventTemplate {
  type: EventType;
  title: string;
  description: string;
  choices: EventChoice[];
  /** 是否为重大危机事件（rank8+触发） */
  isMajorCrisis?: boolean;
  /** 最低触发职级（默认1） */
  rankMin?: number;
  /** 最高触发职级（默认16） */
  rankMax?: number;
  /** 地域限制 */
  regionType?: RegionType;
  /** 事件链ID（同chainId的事件属于一条链） */
  chainId?: string;
  /** 此事件结束后触发下一环节的chainId（需对应chainId存在） */
  chainNext?: string;
}

// ============ 下属数量上限（每级增加10人）============
export const SUBORDINATE_LIMIT: Record<number, number> = {
  1: 10, 2: 20, 3: 30, 4: 40, 5: 50,
  6: 60, 7: 70, 8: 80, 9: 90, 10: 100,
  11: 110, 12: 120, 13: 130,
};

// ============ 建设项目 ============
export type BuildCategory = 'town' | 'county' | 'city' | 'province';
export type EffectType = 'gdp' | 'livelihood' | 'ecology' | 'business';

export interface BuildProject {
  id: string;
  saveId: string;
  userId: string;
  name: string;
  category: BuildCategory;
  costMerit: number;
  durationDays: number;
  startDay: number;
  finishDay: number;
  status: 'building' | 'done';
  effectType: EffectType;
  effectValue: number;
  meritReward: number;
  createdAt: string;
}

export interface BuildProjectTemplate {
  name: string;
  category: BuildCategory;
  costMerit: number;
  durationDays: number;
  effectType: EffectType;
  effectValue: number;
  meritReward: number;
  desc: string;
}

// 分级建设项目模板
export const BUILD_TEMPLATES: BuildProjectTemplate[] = [
  // 乡镇级（2-3级）
  { name: '村路硬化工程', category: 'town', costMerit: 30, durationDays: 60, effectType: 'livelihood', effectValue: 6, meritReward: 25, desc: '硬化乡村道路，改善出行条件' },
  { name: '乡镇卫生院升级', category: 'town', costMerit: 40, durationDays: 90, effectType: 'livelihood', effectValue: 8, meritReward: 35, desc: '升级改造乡镇卫生院，提升医疗服务' },
  { name: '农贸市场建设', category: 'town', costMerit: 25, durationDays: 45, effectType: 'business', effectValue: 5, meritReward: 20, desc: '新建规范化农贸市场，促进乡镇商贸' },
  { name: '污水处理站', category: 'town', costMerit: 35, durationDays: 75, effectType: 'ecology', effectValue: 7, meritReward: 30, desc: '建设乡镇污水处理设施，改善生态环境' },
  { name: '文化活动中心', category: 'town', costMerit: 20, durationDays: 40, effectType: 'livelihood', effectValue: 4, meritReward: 18, desc: '建设乡镇文化活动中心，丰富群众生活' },
  // 县级（4-6级）
  { name: '县人民医院扩建', category: 'county', costMerit: 80, durationDays: 180, effectType: 'livelihood', effectValue: 12, meritReward: 80, desc: '扩建县级综合医院，提升医疗服务能力' },
  { name: '工业园区建设', category: 'county', costMerit: 100, durationDays: 240, effectType: 'gdp', effectValue: 15, meritReward: 100, desc: '规划建设县级工业园区，吸引企业入驻' },
  { name: '职业技术学校', category: 'county', costMerit: 70, durationDays: 150, effectType: 'livelihood', effectValue: 10, meritReward: 65, desc: '建设职业技术学校，培养技能型人才' },
  { name: '物流配送中心', category: 'county', costMerit: 60, durationDays: 120, effectType: 'business', effectValue: 10, meritReward: 55, desc: '建设现代物流中心，完善供应链体系' },
  { name: '生态湿地公园', category: 'county', costMerit: 55, durationDays: 130, effectType: 'ecology', effectValue: 12, meritReward: 50, desc: '建设生态湿地公园，改善县域生态环境' },
  // 市级（7-9级）
  { name: '高铁站建设', category: 'city', costMerit: 300, durationDays: 730, effectType: 'gdp', effectValue: 25, meritReward: 350, desc: '建设高铁客运站，提升城市交通枢纽地位' },
  { name: '大学城规划', category: 'city', costMerit: 250, durationDays: 600, effectType: 'livelihood', effectValue: 20, meritReward: 280, desc: '规划建设大学城，引进高等院校' },
  { name: '科技创新园区', category: 'city', costMerit: 200, durationDays: 500, effectType: 'business', effectValue: 22, meritReward: 230, desc: '建设科技创新园区，吸引高科技企业' },
  { name: '城市快速路网', category: 'city', costMerit: 180, durationDays: 450, effectType: 'gdp', effectValue: 18, meritReward: 200, desc: '建设城市快速路网，畅通内部交通' },
  { name: '城市污染整治', category: 'city', costMerit: 150, durationDays: 360, effectType: 'ecology', effectValue: 20, meritReward: 170, desc: '开展大规模城市污染综合整治' },
  // 省级/国家级（10-13级）
  { name: '国际机场扩建', category: 'province', costMerit: 600, durationDays: 1200, effectType: 'gdp', effectValue: 30, meritReward: 700, desc: '扩建省域国际机场，提升对外开放水平' },
  { name: '自由贸易试验区', category: 'province', costMerit: 800, durationDays: 1500, effectType: 'business', effectValue: 35, meritReward: 900, desc: '设立自贸试验区，打造高水平开放高地' },
  { name: '国家级开发区', category: 'province', costMerit: 700, durationDays: 1300, effectType: 'gdp', effectValue: 28, meritReward: 800, desc: '建设国家级经济开发区，引进重大产业项目' },
  { name: '生态文明示范区', category: 'province', costMerit: 500, durationDays: 900, effectType: 'ecology', effectValue: 30, meritReward: 580, desc: '创建国家生态文明建设示范区' },
  { name: '高铁枢纽城市群', category: 'province', costMerit: 900, durationDays: 1800, effectType: 'livelihood', effectValue: 25, meritReward: 1000, desc: '主导推进城市群高铁网络建设' },
];

// 获取当前级别可用的项目
export function getAvailableProjects(rankLevel: number): BuildProjectTemplate[] {
  if (rankLevel <= 1) return [];
  if (rankLevel <= 3) return BUILD_TEMPLATES.filter(p => p.category === 'town');
  if (rankLevel <= 6) return BUILD_TEMPLATES.filter(p => p.category === 'county');
  if (rankLevel <= 9) return BUILD_TEMPLATES.filter(p => p.category === 'city');
  return BUILD_TEMPLATES.filter(p => p.category === 'province');
}

// ============ 管辖区域 ============
export interface GoverningArea {
  id: string;
  saveId: string;
  userId: string;
  areaName: string;
  areaType: 'village' | 'town' | 'district' | 'city_level';
  devIndex: number;
  favorIndex: number;
  lastVisitedDay: number;
  lastInvestedDay: number;
  createdAt: string;
}

// 各级地名池
const VILLAGE_NAMES = ['红星村', '幸福村', '桃花村', '青山村', '石桥村', '梅岭村', '竹溪村', '金沙村', '双龙村', '白云村', '清泉村', '丰收村'];
const TOWN_NAMES = ['清河镇', '桥头镇', '金桥镇', '阳光镇', '新华镇', '红旗镇', '兴隆镇', '庙街镇', '平原镇', '双溪镇', '白马镇', '梅林镇'];
const DISTRICT_NAMES = ['新城区', '东城区', '西城区', '南湖区', '开发区', '滨江区', '高新区', '经开区', '工业区', '文化区'];
const CITY_NAMES = ['清远市', '龙江市', '兴安市', '平川市', '云峰市', '临泉市', '桂林市', '锦州市', '合阳市', '秀水市', '金明市'];

/** areaType 对应的中文标签 */
export const AREA_TYPE_LABEL: Record<GoverningArea['areaType'], string> = {
  village: '下辖村庄',
  town: '下辖乡镇',
  district: '下辖区县',
  city_level: '下辖地级市',
};

export function generateAreas(rankLevel: number, cityName: string): { name: string; type: GoverningArea['areaType'] }[] {
  let pool: string[];
  let type: GoverningArea['areaType'];
  let count: number;

  if (rankLevel <= 3) {
    pool = VILLAGE_NAMES; type = 'village'; count = 6;
  } else if (rankLevel <= 6) {
    pool = TOWN_NAMES; type = 'town'; count = 6;
  } else if (rankLevel <= 9) {
    pool = DISTRICT_NAMES; type = 'district'; count = 5;
  } else {
    pool = CITY_NAMES; type = 'city_level'; count = 5;
  }

  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const prefix = cityName.length > 2 ? cityName.slice(0, 2) : cityName;
  return shuffled.slice(0, count).map((n, i) => ({
    name: i === 0 ? n : `${prefix.charAt(i % prefix.length)}${n}`,
    type,
  }));
}

// ============ 游戏日期工具 ============
export function gameDaysToDate(days: number): string {
  const startDate = new Date(2020, 0, 1);
  startDate.setDate(startDate.getDate() + days);
  const year = startDate.getFullYear();
  const month = startDate.getMonth() + 1;
  const day = startDate.getDate();
  return `${year}年${month}月${day}日`;
}

// 根据出生日（游戏天数）和当前天数计算年龄
export function calcAge(birthDay: number, currentDay: number): number {
  return 22 + Math.floor((currentDay - birthDay) / GAME_YEAR_DAYS);
}

// ============ 月度工作会议 ============
export type KpiType = 'gdp' | 'livelihood' | 'ecology' | 'business';
export const KPI_LABELS: Record<KpiType, string> = {
  gdp: 'GDP增长', livelihood: '民生提升', ecology: '生态改善', business: '营商环境',
};

export interface MeetingTask {
  subordinateId: string;
  subordinateName: string;
  kpiType: KpiType;
  targetValue: number; // 目标提升点数
  deadlineDay: number;
  status: 'pending' | 'done' | 'failed';
  completedDay: number | null;
}

export interface MonthlyMeeting {
  id: string;
  saveId: string;
  userId: string;
  monthKey: string;  // Math.floor(gameDays/30).toString()
  heldDay: number;
  tasks: MeetingTask[];
  createdAt: string;
}

// ============ 秘书 ============
export interface Secretary {
  id: string;
  saveId: string;
  userId: string;
  name: string;
  avatarId: number;
  ability: number;      // 0-100 秘书能力值
  lastDocworkDay: number;
  dailySchedule: string | null;
  createdAt: string;
}

// ============ 城市金融 ============
export interface LoanRecord {
  id: string;
  amount: number;       // 万元
  rate: number;         // 年利率 0.xx
  startDay: number;
  dueDay: number;
  monthlyPay: number;
  status: 'active' | 'paid';
}

export interface InvestmentRecord {
  id: string;
  name: string;
  amount: number;       // 万元
  startDay: number;
  endDay: number;
  effectType: EffectType;
  effectValue: number;  // 到期时提升城市指数点数
  status: 'running' | 'done';
  profit?: number;      // 累计已计提收益（万元）
}

/** 资金流水台账条目：贷款/还本付息/投资拨付/投资收益对账 */
export interface FundLedgerEntry {
  id: string;
  day: number;
  type: 'loan' | 'repay' | 'invest' | 'profit' | 'expense' | 'revenue';
  /** 预算口径：经常性收支参与月度预算对账，专项收支单列核实 */
  category?: 'current' | 'capital';
  /** 语义别名：recurring=经常性，special=专项资本 */
  budgetClass?: 'recurring' | 'special';
  title: string;
  amount: number;       // 正=入账，负=支出（万元）
  balanceAfter: number; // 记账后的权威资金余额
  createdAt?: string;
}

export interface CityFinance {
  id: string;
  saveId: string;
  userId: string;
  fundBalance: number;
  debtTotal: number;
  loans: LoanRecord[];
  investments: InvestmentRecord[];
  investGroupEstDay: number | null;
  ledger: FundLedgerEntry[];
  originBalance?: number; // 建账期初余额，供总账勾稽
  createdAt: string;
  updatedAt: string;
}

// 贷款模板
export interface LoanTemplate {
  name: string;
  amount: number;
  rateYearly: number;
  durationDays: number;
  desc: string;
}
export const LOAN_TEMPLATES: LoanTemplate[] = [
  { name: '小额政策贷款', amount: 500, rateYearly: 0.038, durationDays: 365, desc: '小额短期政策性贷款，支持乡镇基础设施建设' },
  { name: '县域发展专项贷款', amount: 2000, rateYearly: 0.042, durationDays: 730, desc: '县域经济发展专项贷款' },
  { name: '城市建设债券', amount: 8000, rateYearly: 0.035, durationDays: 1825, desc: '城投债，用于市政基础设施建设' },
  { name: '省级重点项目贷款', amount: 30000, rateYearly: 0.030, durationDays: 3650, desc: '省级重点项目政策性低息贷款' },
];

// 招商引资项目模板
export interface InvestTemplate {
  name: string;
  amount: number;
  durationDays: number;
  effectType: EffectType;
  effectValue: number;
  profitRate: number;   // 年化盈利率（如 0.08 = 8%）
  desc: string;
}
export const INVEST_TEMPLATES: InvestTemplate[] = [
  { name: '🌾 乡镇农业招商', amount: 200, durationDays: 180, effectType: 'gdp', effectValue: 5, profitRate: 0.12, desc: '引进农业龙头企业，带动乡镇经济发展，提升GDP指数' },
  { name: '🏭 工业园区招商', amount: 1000, durationDays: 365, effectType: 'business', effectValue: 8, profitRate: 0.15, desc: '招引制造业企业入驻工业园区，改善营商环境' },
  { name: '🏙 商业综合体开发', amount: 2000, durationDays: 450, effectType: 'business', effectValue: 12, profitRate: 0.18, desc: '引进商业地产企业开发综合体，带动商业繁荣' },
  { name: '💡 科技产业园招商', amount: 3000, durationDays: 540, effectType: 'gdp', effectValue: 15, profitRate: 0.20, desc: '引进高新技术企业，优化产业结构，大幅提升GDP' },
  { name: '🌿 生态旅游开发', amount: 1500, durationDays: 360, effectType: 'ecology', effectValue: 10, profitRate: 0.14, desc: '开发绿色生态旅游资源，改善生态环境同时带来税收' },
  { name: '🏗 省级平台公司投资', amount: 10000, durationDays: 730, effectType: 'business', effectValue: 20, profitRate: 0.10, desc: '省级城投平台开展跨区域基础设施投资，稳定收益' },
];


// ============ 职务兼职系统 ============
export interface ConcurrentPost {
  key: string;         // 唯一标识
  label: string;       // 显示名称
  category: string;    // 分类：人大/政协/党委/其他
  minRank: number;     // 最低所需职级
  maxRank: number;     // 最高适用职级（-1不限）
  meritBonus: number;  // 每次会议/活动政绩加成
  favorBonus: number;  // 好感度加成
  desc: string;        // 职位描述
  icon: string;
}

/** 可担任的兼职职务配置（按级别分组） */
export const CONCURRENT_POST_CONFIG: ConcurrentPost[] = [
  // 全国人大相关（全国级，12+）
  { key: 'npc_member',        label: '全国人大代表',       category: '全国人大',   minRank: 8,  maxRank: -1, meritBonus: 80,  favorBonus: 5,  desc: '参与全国人民代表大会年度会议，审议国家法律法规，提交议案建议。', icon: '🏛️' },
  { key: 'npc_standing',      label: '全国人大常委',       category: '全国人大',   minRank: 11, maxRank: -1, meritBonus: 150, favorBonus: 10, desc: '全国人民代表大会常务委员会委员，参与法律审议和重大事项决定。', icon: '⚖️' },
  { key: 'npc_vice_chair',    label: '全国人大副委员长',   category: '全国人大',   minRank: 13, maxRank: -1, meritBonus: 300, favorBonus: 15, desc: '全国人大常委会副委员长，协助委员长工作，领导专项委员会。', icon: '🎖️' },
  // 全国政协相关
  { key: 'cppcc_member',      label: '全国政协委员',       category: '全国政协',   minRank: 8,  maxRank: -1, meritBonus: 60,  favorBonus: 5,  desc: '参与全国政治协商会议，就国家重大事务提出政协提案与意见。', icon: '🤝' },
  { key: 'cppcc_standing',    label: '全国政协常委',       category: '全国政协',   minRank: 11, maxRank: -1, meritBonus: 120, favorBonus: 8,  desc: '全国政协常务委员会委员，参与协商议事和重要提案审查。', icon: '📋' },
  { key: 'cppcc_vice_chair',  label: '全国政协副主席',     category: '全国政协',   minRank: 13, maxRank: -1, meritBonus: 250, favorBonus: 12, desc: '全国政协副主席，协助主席开展政治协商工作。', icon: '🌟' },
  // 党委相关兼职
  { key: 'central_committee', label: '中央委员',           category: '党委',       minRank: 11, maxRank: -1, meritBonus: 200, favorBonus: 12, desc: '中国共产党中央委员会委员，参与党的重大方针政策讨论。', icon: '🔴' },
  { key: 'alternate_cc',      label: '中央候补委员',       category: '党委',       minRank: 10, maxRank: 12, meritBonus: 120, favorBonus: 8,  desc: '中央委员会候补委员，可列席中央会议，为正式委员资格储备。', icon: '🟠' },
  { key: 'politburo',         label: '中央政治局委员',     category: '党委',       minRank: 13, maxRank: -1, meritBonus: 500, favorBonus: 20, desc: '中央政治局委员，参与最高政治决策，主导重要政策制定。', icon: '⭐' },
  // 省/市级人大政协（地方级）
  { key: 'prov_npc_member',   label: '省人大代表',         category: '地方人大',   minRank: 6,  maxRank: 10, meritBonus: 30,  favorBonus: 3,  desc: '省级人民代表大会代表，参与地方立法和监督工作。', icon: '🏠' },
  { key: 'prov_cppcc_member', label: '省政协委员',         category: '地方政协',   minRank: 6,  maxRank: 10, meritBonus: 25,  favorBonus: 3,  desc: '省级政治协商会议委员，就地方重大事务提案。', icon: '💬' },
  { key: 'city_npc_member',   label: '市人大代表',         category: '地方人大',   minRank: 4,  maxRank: 8,  meritBonus: 15,  favorBonus: 2,  desc: '地级市人民代表大会代表，参与市级立法与监督。', icon: '🏙️' },
  // 其他专项职务
  { key: 'discipline_insp',   label: '纪检监察特派员',     category: '纪检',       minRank: 9,  maxRank: -1, meritBonus: 100, favorBonus: -3, desc: '负责专项纪检监察工作，开展廉政督查，提升整体廉洁度。', icon: '🔍' },
  { key: 'cyber_security',    label: '网络安全工作领导组成员', category: '专项',    minRank: 10, maxRank: -1, meritBonus: 80,  favorBonus: 4,  desc: '参与国家网络安全领导协调，推动数字治理体系建设。', icon: '💻' },
  { key: 'ecology_leader',    label: '生态文明建设专项组组长', category: '专项',    minRank: 9,  maxRank: -1, meritBonus: 90,  favorBonus: 5,  desc: '牵头推进生态文明建设重点工作，统筹协调绿色发展政策落地。', icon: '🌿' },
];

/** 获取当前职级可担任的兼职职务 */
export function getAvailableConcurrentPosts(rankLevel: number): ConcurrentPost[] {
  return CONCURRENT_POST_CONFIG.filter(
    p => p.minRank <= rankLevel && (p.maxRank === -1 || p.maxRank >= rankLevel),
  );
}

// ============ 资金自动简写（全局通用）============
export function formatMoney(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1_000_000_000_000) return `${sign}${(abs / 1_000_000_000_000).toFixed(1)}万亿`;
  if (abs >= 100_000_000)       return `${sign}${(abs / 100_000_000).toFixed(1)}亿`;
  if (abs >= 10_000_000)        return `${sign}${(abs / 10_000_000).toFixed(1)}千万`;
  if (abs >= 10_000)            return `${sign}${(abs / 10_000).toFixed(1)}万`;
  return `${sign}${abs.toLocaleString()}`;
}

// 全国GDP估算（根据rankLevel和cityGdp指数计算，单位亿）
export function estimateNationalGdp(rankLevel: number, cityGdp: number): number {
  // 基础值：模拟全国GDP约120万亿，根据指数上下浮动
  const base = 1_200_000_000_000_000; // 1200万亿分（显示为120万亿）
  const factor = 0.7 + (cityGdp / 100) * 0.6;
  return Math.round((base * factor) / 100_000_000); // 返回亿元
}

// ============ 仕途履历 ============
export interface CareerRecord {
  id: string;
  saveId: string;
  rankLevel: number;      // 任职时职级
  rankName: string;       // 职级名称
  cityName: string;       // 任职城市/机构
  startedDay: number;     // 任职起始游戏天
  endedDay: number;       // 任职结束游戏天
  meritTotal: number;     // 任期累计政绩
  cityScore: number;      // 任期末城市综合分（0-100）
  eventCount: number;     // 任期内重大决策/事件次数
  createdAt: string;
}

// ============ 政绩成就 ============
export type AchievementCategory = 'career' | 'city' | 'personnel' | 'family' | 'integrity' | 'special';

export interface PlayerAchievement {
  id: string;
  saveId: string;
  achievementKey: string;
  category: AchievementCategory;
  title: string;
  description: string;
  gameDay: number;
  createdAt: string;
}

export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface AchievementDef {
  key: string;
  category: AchievementCategory;
  title: string;
  description: string;
  icon: string;
  rarity: AchievementRarity;
  /** 未解锁时的解锁提示，告诉玩家如何达成 */
  hint?: string;
  /** 检测条件（由checkAndGrantAchievements调用时评估） */
  check: (save: PlayerSave, extra?: AchievementCheckExtra) => boolean;
}

export interface AchievementCheckExtra {
  careerRecords?: CareerRecord[];
  eventCount?: number;
  promotionCount?: number;
  childCount?: number;
  /** 历史所有任期累计政绩 + 当前任期政绩之和（用于成就检测，避免晋升后meritPoints归零导致漏判） */
  totalMerit?: number;
}

// ============ 地域类型判断 ============
// 沿海城市关键词
const COASTAL_KEYWORDS = [
  '上海', '广州', '深圳', '厦门', '宁波', '温州', '大连', '青岛',
  '烟台', '佛山', '珠海', '汕头', '湛江', '北海', '海口', '三亚',
  '福州', '泉州', '宁德', '舟山', '天津', '沧州', '连云港', '南通',
  '盐城', '广东', '福建', '浙江', '上海', '天津', '辽宁', '山东',
  '江苏', '广西', '海南',
];

export function getCityRegionType(cityName: string): RegionType {
  const name = cityName ?? '';
  if (COASTAL_KEYWORDS.some(k => name.includes(k))) return 'coastal';
  if (['黑龙江', '吉林', '辽宁', '内蒙古', '北京', '天津', '河北', '山西', '河南', '陕西', '山东'].some(k => name.includes(k))) return 'north';
  return 'inland';
}

// ============ 所有成就定义 ============
export const ACHIEVEMENT_DEFS: AchievementDef[] = [
  // ══════════════════════════════════════════════════════════
  // 仕途晋升类
  // ══════════════════════════════════════════════════════════
  { key: 'first_promotion',    category: 'career',    rarity: 'common',
    title: '初入仕途',    icon: '🎖️',
    description: '完成首次晋升，踏上仕途之路。',
    hint: '累积足够政绩并满足任期要求，即可晋升。',
    check: (s) => s.rankLevel >= 2 },
  { key: 'excellent_grade',    category: 'career',    rarity: 'common',
    title: '年度优秀',    icon: '🥇',
    description: '年度考核获得优秀等级，政绩出众。',
    hint: '将四项城市指数均保持在较高水平以获得优秀考评。',
    check: (s) => s.assessmentGrade === '优秀' },
  { key: 'boss_favor_triple',  category: 'career',    rarity: 'rare',
    title: '上司信任',    icon: '🤝',
    description: '三位直属上司好感度均达到80以上。',
    hint: '完成上司任务并维持高道德值，提升好感度。',
    check: (s) => s.bossFavor >= 80 && s.boss2Favor >= 80 && s.boss3Favor >= 80 },
  { key: 'faction_balance',    category: 'career',    rarity: 'rare',
    title: '左右逢源',    icon: '⚡',
    description: '改革派与务实派声望均达到70以上。',
    hint: '在派系选择事件中轮流支持两派，保持平衡。',
    check: (s) => s.reformFaction >= 70 && s.pragmaticFaction >= 70 },
  { key: 'national_top',       category: 'career',    rarity: 'rare',
    title: '全国前列',    icon: '🎯',
    description: '年度排名进入全国前10%，政绩有目共睹。',
    hint: '在考评年份保持四项城市指数均衡且高于全国平均。',
    check: (s) => s.isExcellentRank && s.annualRankPct <= 10 },
  { key: 'county_level',       category: 'career',    rarity: 'common',
    title: '县域主官',    icon: '🏛️',
    description: '晋升至县级正职，独当一面。',
    hint: '在乡镇级完成任期并积累足够政绩。',
    check: (s) => s.rankLevel >= 5 },
  { key: 'city_leader',        category: 'career',    rarity: 'rare',
    title: '一城之主',    icon: '🌆',
    description: '晋升至地级市市长，执掌一方。',
    hint: '从县处级积累足量政绩，历经至少两段任期。',
    check: (s) => s.rankLevel >= 8 },
  { key: 'provincial_head',    category: 'career',    rarity: 'epic',
    title: '封疆大吏',    icon: '🗺️',
    description: '晋升至省部级，位列一方封疆。',
    hint: '在地级市积累海量政绩，考评连续优秀。',
    check: (s) => s.rankLevel >= 10 },
  { key: 'minister',           category: 'career',    rarity: 'epic',
    title: '部长重器',    icon: '⭐',
    description: '跻身国务院部长，位居庙堂之上。',
    hint: '省部级任期内政绩卓越，获上司高度认可。',
    check: (s) => s.rankLevel >= 12 },
  { key: 'vice_premier_rank',  category: 'career',    rarity: 'legendary',
    title: '国务副相',    icon: '🏅',
    description: '晋升为国务院副总理，参与最高决策。',
    hint: '在部委级表现极为突出，政治声望达到顶峰。',
    check: (s) => s.rankLevel >= 13 },
  { key: 'premier',            category: 'career',    rarity: 'legendary',
    title: '执政总理',    icon: '👑',
    description: '登上国务院总理之位，执掌国务。',
    hint: '历经数十年仕途，达到人臣之最高境界。',
    check: (s) => s.rankLevel >= 14 },
  { key: 'chairman',           category: 'career',    rarity: 'legendary',
    title: '国家主席',    icon: '🌟',
    description: '当选国家主席，登顶权力巅峰。',
    hint: '完成所有仕途成就，达到游戏最高职级。',
    check: (s) => s.rankLevel >= 15 },
  { key: 'fast_riser',         category: 'career',    rarity: 'rare',
    title: '少年得志',    icon: '🚀',
    description: '在1000游戏天内晋升至地级市级别。',
    hint: '尽早规划仕途，快速积累政绩以提速晋升。',
    check: (s) => s.rankLevel >= 8 && s.gameDays <= 1000 },
  { key: 'long_career',        category: 'career',    rarity: 'common',
    title: '老骥伏枥',    icon: '🐎',
    description: '任职总天数超过5000天，宦海沉浮。',
    hint: '坚持游玩，随着时间积累自然达成。',
    check: (s) => s.gameDays >= 5000 },
  { key: 'multi_city',         category: 'career',    rarity: 'rare',
    title: '走遍山河',    icon: '🗾',
    description: '历经5个不同城市/地区任职。',
    hint: '多次晋升并接受异地调任，积累多地任职经历。',
    check: (s, ex) => (ex?.careerRecords?.map(r => r.cityName).filter((v, i, a) => a.indexOf(v) === i).length ?? 0) >= 5 },

  // ══════════════════════════════════════════════════════════
  // 城市建设类
  // ══════════════════════════════════════════════════════════
  { key: 'gdp_good',           category: 'city',      rarity: 'common',
    title: '经济稳健',    icon: '💹',
    description: 'GDP指数达到70以上，经济稳步增长。',
    hint: '持续投入基础设施项目，提升GDP。',
    check: (s) => s.cityGdp >= 70 },
  { key: 'gdp_excellent',      category: 'city',      rarity: 'rare',
    title: 'GDP飞跃',     icon: '📈',
    description: 'GDP指数达到90以上，经济腾飞。',
    hint: '大力推进经济类建设项目，优先发展GDP。',
    check: (s) => s.cityGdp >= 90 },
  { key: 'livelihood_good',    category: 'city',      rarity: 'common',
    title: '民生关怀',    icon: '🫶',
    description: '民生指数达到70以上，民众生活改善。',
    hint: '推进民生类项目，关注社会福利。',
    check: (s) => s.cityLivelihood >= 70 },
  { key: 'livelihood_star',    category: 'city',      rarity: 'rare',
    title: '民心所向',    icon: '❤️',
    description: '民生指数达到90以上，民众幸福安康。',
    hint: '持续推进民生改善项目，关注医疗教育。',
    check: (s) => s.cityLivelihood >= 90 },
  { key: 'ecology_guardian',   category: 'city',      rarity: 'rare',
    title: '绿水青山',    icon: '🌿',
    description: '生态指数达到90以上，绿化建设显著。',
    hint: '优先推进生态保护和环境治理项目。',
    check: (s) => s.cityEcology >= 90 },
  { key: 'business_hub',       category: 'city',      rarity: 'rare',
    title: '营商沃土',    icon: '🏢',
    description: '营商环境指数达到90以上，企业云集。',
    hint: '积极推进营商环境改革，吸引投资。',
    check: (s) => s.cityBusiness >= 90 },
  { key: 'all_round_city',     category: 'city',      rarity: 'epic',
    title: '全面发展',    icon: '🏆',
    description: '四项城市指数均达到80以上，全面繁荣。',
    hint: '均衡发展四项指数，避免短板。',
    check: (s) => s.cityGdp >= 80 && s.cityLivelihood >= 80 && s.cityEcology >= 80 && s.cityBusiness >= 80 },
  { key: 'perfect_city',       category: 'city',      rarity: 'legendary',
    title: '人间天堂',    icon: '✨',
    description: '四项城市指数均达到95以上，登峰造极。',
    hint: '在高级职位上坚持均衡发展，并完成大量建设项目。',
    check: (s) => s.cityGdp >= 95 && s.cityLivelihood >= 95 && s.cityEcology >= 95 && s.cityBusiness >= 95 },
  { key: 'rich_treasury',      category: 'city',      rarity: 'rare',
    title: '财政充盈',    icon: '💰',
    description: '资金余额达到10000以上，国库充裕。',
    hint: '克制花费，积累资金，通过项目提升GDP增加收入。',
    check: (s) => s.fundBalance >= 10000 },
  { key: 'security_master',    category: 'city',      rarity: 'rare',
    title: '治安铁拳',    icon: '🛡️',
    description: '社会安全指数达到90以上，路不拾遗。',
    hint: '积极处置公安事件，加强治安管理。',
    check: (s) => s.securityIndex >= 90 },
  { key: 'balanced_dev',       category: 'city',      rarity: 'epic',
    title: '协调发展',    icon: '⚖️',
    description: '四项城市指数差值不超过10，均衡发展。',
    hint: '精心规划，避免城市发展失衡。',
    check: (s) => {
      const vals = [s.cityGdp, s.cityLivelihood, s.cityEcology, s.cityBusiness];
      return Math.max(...vals) - Math.min(...vals) <= 10 && Math.min(...vals) >= 60;
    } },

  // ══════════════════════════════════════════════════════════
  // 干部人事类
  // ══════════════════════════════════════════════════════════
  { key: 'merit_1000',         category: 'personnel', rarity: 'common',
    title: '政绩初成',    icon: '📋',
    description: '累计获得1000点政绩，仕途起步顺利。',
    hint: '日常推进城市发展，完成事件选择即可积累政绩。',
    check: (s, ex) => (ex?.totalMerit ?? s.meritPoints) >= 1000 },
  { key: 'merit_10k',          category: 'personnel', rarity: 'rare',
    title: '政绩卓著',    icon: '📊',
    description: '累计获得10000点政绩，功绩斐然。',
    hint: '长期任职，持续积累政绩，完成高难度事件。',
    check: (s, ex) => (ex?.totalMerit ?? s.meritPoints) >= 10000 },
  { key: 'merit_50k',          category: 'personnel', rarity: 'epic',
    title: '盖世功勋',    icon: '🏵️',
    description: '累计获得50000点政绩，彪炳史册。',
    hint: '晋升至高级职位后，政绩积累速度大幅提升。',
    check: (s, ex) => (ex?.totalMerit ?? s.meritPoints) >= 50000 },
  { key: 'sub_promoter',       category: 'personnel', rarity: 'rare',
    title: '识才伯乐',    icon: '🎓',
    description: '累计提拔下属5次以上，培养干部有功。',
    hint: '定期对优秀下属进行晋升操作，提升团队战斗力。',
    check: (s, ex) => (ex?.promotionCount ?? 0) >= 5 },
  { key: 'big_sub_promoter',   category: 'personnel', rarity: 'epic',
    title: '桃李满天下',  icon: '🌸',
    description: '累计提拔下属15次以上，门生遍及四方。',
    hint: '长期坚持培育并晋升优秀下属干部。',
    check: (s, ex) => (ex?.promotionCount ?? 0) >= 15 },
  { key: 'full_dept',          category: 'personnel', rarity: 'rare',
    title: '机构健全',    icon: '🏗️',
    description: '累计提拔下属8次以上，组织架构完善。',
    hint: '在人事管理页面频繁晋升优秀下属，完善机构建设。',
    check: (s, ex) => (ex?.promotionCount ?? 0) >= 8 },

  // ══════════════════════════════════════════════════════════
  // 廉洁典范类
  // ══════════════════════════════════════════════════════════
  { key: 'high_moral',         category: 'integrity', rarity: 'rare',
    title: '清正廉洁',    icon: '⚖️',
    description: '道德值保持在90以上，刚正不阿。',
    hint: '在廉洁相关事件中始终选择正确选项，拒绝诱惑。',
    check: (s) => s.moralValue >= 90 },
  { key: 'zero_corruption',    category: 'integrity', rarity: 'epic',
    title: '廉洁如玉',    icon: '🪷',
    description: '道德值从未低于70，任期内一尘不染。',
    hint: '全程维持高道德值，拒绝所有腐败选项。',
    check: (s) => s.moralValue >= 70 && s.rankLevel >= 5 },
  { key: 'moral_guardian',     category: 'integrity', rarity: 'legendary',
    title: '道德楷模',    icon: '🕊️',
    description: '道德值达到100且职级不低于10，功德圆满。',
    hint: '在所有道德选择中坚守原则，直至晋升省部级。',
    check: (s) => s.moralValue >= 100 && s.rankLevel >= 10 },
  { key: 'crisis_resolved',    category: 'integrity', rarity: 'epic',
    title: '力挽狂澜',    icon: '🌊',
    description: '成功化解道德危机事件，维护廉洁形象。',
    hint: '在道德危机弹窗中选择正确处置方案。',
    check: (s) => s.moralValue >= 75 && s.rankLevel >= 6 },

  // ══════════════════════════════════════════════════════════
  // 家庭生活类
  // ══════════════════════════════════════════════════════════
  { key: 'married',            category: 'family',    rarity: 'common',
    title: '喜结良缘',    icon: '💍',
    description: '与伴侣步入婚姻殿堂，共赴人生旅程。',
    hint: '在家庭事件中选择结婚选项，开始婚姻生活。',
    check: (s) => s.marriageStatus === 'married' },
  { key: 'parent',             category: 'family',    rarity: 'common',
    title: '为人父母',    icon: '👶',
    description: '孕育子女，传承家风，延续血脉。',
    hint: '结婚后选择生育选项，迎接新生命。',
    check: (s, ex) => (ex?.childCount ?? 0) >= 1 },
  { key: 'family_happiness',   category: 'family',    rarity: 'rare',
    title: '家庭幸福',    icon: '🏠',
    description: '家庭幸福度达到90以上，其乐融融。',
    hint: '多陪伴家人，处理好家庭危机事件。',
    check: (s) => s.familyHappiness >= 90 },
  { key: 'devoted_spouse',     category: 'family',    rarity: 'rare',
    title: '伴侣知音',    icon: '💑',
    description: '配偶关系值达到90以上，琴瑟和鸣。',
    hint: '在婚姻危机事件中以家庭为重，增进夫妻感情。',
    check: (s) => s.spouseRelationValue >= 90 },
  { key: 'happy_family',       category: 'family',    rarity: 'epic',
    title: '幸福满溢',    icon: '🌈',
    description: '家庭幸福度与配偶关系值均达到95以上。',
    hint: '长期坚守家庭与仕途的平衡，两者兼得。',
    check: (s) => s.familyHappiness >= 95 && s.spouseRelationValue >= 95 },
  { key: 'big_family',         category: 'family',    rarity: 'rare',
    title: '儿女成群',    icon: '👨‍👩‍👧‍👦',
    description: '育有2名以上子女，家丁兴旺。',
    hint: '在家庭事件中多次选择生育，养育多名子女。',
    check: (s, ex) => (ex?.childCount ?? 0) >= 2 },

  // ══════════════════════════════════════════════════════════
  // 特殊成就类
  // ══════════════════════════════════════════════════════════
  { key: 'long_service',       category: 'special',   rarity: 'rare',
    title: '老黄牛精神',  icon: '🐂',
    description: '连续服务30个游戏年，兢兢业业。',
    hint: '坚持游玩至第10800天即可达成。',
    check: (s) => s.gameDays >= GAME_YEAR_DAYS * 30 },
  { key: 'events_handler',     category: 'special',   rarity: 'rare',
    title: '危机处理专家', icon: '🚨',
    description: '处理突发事件累计20次以上，临危不乱。',
    hint: '积极应对各类突发事件，不要跳过。',
    check: (s, ex) => (ex?.eventCount ?? 0) >= 20 },
  { key: 'events_master',      category: 'special',   rarity: 'epic',
    title: '百战老兵',    icon: '🎖️',
    description: '处理突发事件累计50次以上，见多识广。',
    hint: '长期任职，遭遇并处置大量突发事件。',
    check: (s, ex) => (ex?.eventCount ?? 0) >= 50 },
  { key: 'first_year',         category: 'special',   rarity: 'common',
    title: '初心不改',    icon: '🌱',
    description: '完成前360天的仕途，安然度过第一年。',
    hint: '坚持游玩360天，完成入门考验。',
    check: (s) => s.gameDays >= GAME_YEAR_DAYS },
  { key: 'decade_service',     category: 'special',   rarity: 'rare',
    title: '十年磨一剑',  icon: '⚔️',
    description: '累计任职10年（3600天），默默耕耘。',
    hint: '长期坚守岗位，岁月见证成长。',
    check: (s) => s.gameDays >= GAME_YEAR_DAYS * 10 },
  { key: 'inspection_ace',     category: 'special',   rarity: 'epic',
    title: '巡察过关',    icon: '🔍',
    description: '成功通过3次以上上级巡察，清廉有据。',
    hint: '保持高道德值，在巡察事件中应对得当。',
    check: (s) => s.moralValue >= 80 && s.gameDays >= 1500 && s.rankLevel >= 6 },
  { key: 'all_categories',     category: 'special',   rarity: 'legendary',
    title: '全能官员',    icon: '🌐',
    description: '在仕途、城市、人事、家庭、廉洁五类中各解锁至少一个成就。',
    hint: '全面发展，不偏科，覆盖各类成就。',
    check: (s, ex) => {
      // 宽松检测：覆盖五类典型条件，totalMerit 优先（晋升后meritPoints会归零）
      return s.rankLevel >= 5 && (ex?.totalMerit ?? s.meritPoints) >= 500 && s.marriageStatus === 'married' && s.moralValue >= 75;
    } },
  { key: 'speed_run',          category: 'special',   rarity: 'legendary',
    title: '疾风仕途',    icon: '⚡',
    description: '在3000天内晋升至省部级（10级），效率极高。',
    hint: '优化资源分配，最大化每日政绩收益。',
    check: (s) => s.rankLevel >= 10 && s.gameDays <= 3000 },
];

