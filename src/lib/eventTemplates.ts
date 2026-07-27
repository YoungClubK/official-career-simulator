// 突发事件模板数据库
import type { EventTemplate, RegionType } from '@/types/game';
import { getCityRegionType } from '@/types/game';

// ============================================================
// 基础事件库（通用，适用于所有职级和地域）
// ============================================================
export const EVENT_TEMPLATES: EventTemplate[] = [
  // ── 自然灾害 ──────────────────────────────────────────────
  {
    type: 'disaster',
    title: '洪涝灾害突袭',
    description: '近日连续强降雨，辖区内多个村镇遭受严重洪涝灾害，农田受损、道路冲毁，数千居民需要紧急安置。群众情绪激动，上级部门已关注此事。',
    chainId: 'flood_1',
    chainNext: 'flood_2',
    choices: [
      {
        text: '立即启动应急预案，亲赴一线指挥',
        meritChange: 20, moralChange: 5, gdpChange: -5, livelihoodChange: 10, ecologyChange: -5, businessChange: -5,
        description: '亲赴灾区组织救援，展现担当，民众信任度大幅提升。',
      },
      {
        text: '拨付专项救灾资金，委托下属处理',
        meritChange: 10, moralChange: 0, gdpChange: -8, livelihoodChange: 5, ecologyChange: -3, businessChange: -3,
        description: '资金到位但领导缺位，效果一般。',
      },
      {
        text: '上报等待上级指示，按规程办理',
        meritChange: 5, moralChange: -5, gdpChange: -10, livelihoodChange: -5, ecologyChange: -5, businessChange: -8,
        description: '贻误救援时机，民众不满，媒体负面报道。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '洪水过后疾病蔓延',
    description: '前期洪涝灾害导致水源污染，辖区多处出现肠道传染病病例，患者持续增加，卫生防疫形势严峻，上级卫健部门要求立即上报并处置。',
    chainId: 'flood_2',
    choices: [
      {
        text: '立即启动公共卫生应急响应，隔离救治',
        meritChange: 18, moralChange: 8, gdpChange: -5, livelihoodChange: 12, ecologyChange: 0, businessChange: -5,
        description: '防疫措施有力，疫情得到有效控制，上级给予表扬。',
      },
      {
        text: '申请上级支援，同时动员本地医疗资源',
        meritChange: 12, moralChange: 3, gdpChange: -3, livelihoodChange: 8, ecologyChange: 0, businessChange: -3,
        description: '疫情基本控制，但反应稍显迟缓。',
      },
      {
        text: '低调处理，避免引发社会恐慌',
        meritChange: -12, moralChange: -8, gdpChange: -8, livelihoodChange: -15, ecologyChange: 0, businessChange: -10,
        description: '疫情扩散，被上级通报批评，造成严重负面影响。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '重大交通事故',
    description: '辖区一处山路发生车辆侧翻事故，造成多人伤亡。初步调查显示道路年久失修是主因，此前曾有村民反映但未受重视。',
    choices: [
      {
        text: '第一时间救援，启动事故调查',
        meritChange: 10, moralChange: 5, gdpChange: -3, livelihoodChange: 5, ecologyChange: 0, businessChange: -3,
        description: '救援及时，调查透明，赢得群众信任。',
      },
      {
        text: '积极配合上级调查，做好善后工作',
        meritChange: 5, moralChange: 0, gdpChange: -5, livelihoodChange: 0, ecologyChange: 0, businessChange: -5,
        description: '基本处置妥当，未引发更大问题。',
      },
      {
        text: '淡化处理，避免追责',
        meritChange: -15, moralChange: -10, gdpChange: -5, livelihoodChange: -10, ecologyChange: 0, businessChange: -8,
        description: '被媒体曝光渎职行为，上级严厉处分。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '危险品泄漏事故',
    description: '辖区工业园区一化工企业发生危险品泄漏，周边居民已有刺激性反应，部分企业工人求救，紧急疏散工作刻不容缓。',
    choices: [
      {
        text: '立即启动化学事故应急预案，疏散居民',
        meritChange: 18, moralChange: 6, gdpChange: -8, livelihoodChange: 8, ecologyChange: -10, businessChange: -8,
        description: '疏散及时，危险得到控制，环保部门配合整治。',
      },
      {
        text: '通知环保和应急部门协同处置',
        meritChange: 10, moralChange: 2, gdpChange: -5, livelihoodChange: 3, ecologyChange: -6, businessChange: -5,
        description: '处置过程有序，伤亡降到最低。',
      },
      {
        text: '责令企业自行处置，政府监督跟进',
        meritChange: -8, moralChange: -5, gdpChange: -10, livelihoodChange: -8, ecologyChange: -15, businessChange: -10,
        description: '企业处置不力，泄漏扩散，环境损失惨重，引发群体投诉。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '农业病虫害暴发',
    description: '辖区农业主产区出现大规模病虫害，粮食作物受损严重，农民损失惨重，部分农户情绪激动，向政府寻求救助。',
    choices: [
      {
        text: '紧急调配农资补贴，组织专家指导防治',
        meritChange: 15, moralChange: 5, gdpChange: -5, livelihoodChange: 10, ecologyChange: -3, businessChange: -3,
        description: '及时应对，将损失降到最低，农民感激不尽。',
      },
      {
        text: '争取上级补贴，指导农民自救',
        meritChange: 8, moralChange: 3, gdpChange: -8, livelihoodChange: 3, ecologyChange: -2, businessChange: -2,
        description: '灾情基本控制，但农民损失仍然较大。',
      },
      {
        text: '纳入年度农业损失统计，按程序申报',
        meritChange: 2, moralChange: -3, gdpChange: -12, livelihoodChange: -5, ecologyChange: 0, businessChange: -5,
        description: '程序太慢，农民损失惨重，信访投诉大幅增加。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '煤矿透水事故',
    description: '辖区一处煤矿发生透水事故，数十名矿工被困井下，救援情况紧急。矿主否认安全生产违规，家属聚集在矿区情绪失控。',
    rankMin: 3,
    choices: [
      {
        text: '亲赴现场指挥救援，追责安全违规',
        meritChange: 20, moralChange: 8, gdpChange: -5, livelihoodChange: 12, ecologyChange: 0, businessChange: -8,
        description: '矿工获救，矿主受到依法处置，民众对政府信任度提高。',
      },
      {
        text: '调度专业救援队，委托下属跟进',
        meritChange: 10, moralChange: 2, gdpChange: -3, livelihoodChange: 5, ecologyChange: 0, businessChange: -5,
        description: '救援有序推进，但公众对领导层能力有所质疑。',
      },
      {
        text: '先稳住矿主，避免负面消息扩散',
        meritChange: -15, moralChange: -12, gdpChange: -5, livelihoodChange: -12, ecologyChange: 0, businessChange: -8,
        description: '媒体曝光，上级问责，政治前途受到严重影响。',
      },
    ],
  },

  // ── 廉洁腐败事件 ──────────────────────────────────────────
  {
    type: 'corruption',
    title: '匿名举报风波',
    description: '辖区内有群众向纪委匿名举报，称某项目存在违规操作，疑似利益输送。纪委已致函询问，上级也在关注。',
    choices: [
      {
        text: '主动配合调查，立即核查整改',
        meritChange: 15, moralChange: 10, gdpChange: -5, livelihoodChange: 5, ecologyChange: 0, businessChange: -5,
        description: '展现廉洁自律，纪委反馈良好，赢得上级信任。',
      },
      {
        text: '强调程序合规，提供相关材料佐证',
        meritChange: 5, moralChange: 0, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '事件平息，但外界疑虑未消。',
      },
      {
        text: '试图内部压下，不让消息扩散',
        meritChange: -10, moralChange: -15, gdpChange: 0, livelihoodChange: -5, ecologyChange: 0, businessChange: -5,
        description: '被媒体曝光，形象受损严重。',
      },
    ],
  },
  {
    type: 'corruption',
    title: '下属廉洁问题',
    description: '纪检部门通报，你辖区内一名局级干部涉嫌收受贿赂，正在接受调查。该干部曾是你提拔的干将，消息一旦扩散可能影响你本人政治声誉。',
    rankMin: 4,
    choices: [
      {
        text: '立即与其划清界限，主动向纪检汇报',
        meritChange: 12, moralChange: 12, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -3,
        description: '展现高度廉洁自觉，纪检对你给予高度评价。',
      },
      {
        text: '静观其变，等待调查结果',
        meritChange: 0, moralChange: -5, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '保持距离，事件平稳落幕，但风险仍在。',
      },
      {
        text: '悄悄为其疏通关系',
        meritChange: -20, moralChange: -20, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '被纪委察觉，立案调查，仕途受到严重威胁。',
      },
    ],
  },
  {
    type: 'corruption',
    title: '工程招标暗箱操作',
    description: '有内部举报称辖区重点工程招标存在内定情况，竞标企业集体向上级纪委申诉。纪委已要求你方给出书面说明。',
    rankMin: 3,
    choices: [
      {
        text: '主动重新开展招标，全程公开透明',
        meritChange: 15, moralChange: 10, gdpChange: -5, livelihoodChange: 3, ecologyChange: 0, businessChange: 8,
        description: '重新招标赢得各方信任，营商环境大幅改善。',
      },
      {
        text: '向纪委提供说明材料，坚持原招标结果',
        meritChange: 3, moralChange: -3, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -5,
        description: '事件勉强平息，但留有隐患。',
      },
      {
        text: '找关系压制申诉企业',
        meritChange: -15, moralChange: -18, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -10,
        description: '媒体曝光，上级问责，违规招标成为政治污点。',
      },
    ],
  },

  // ── 舆情危机事件 ──────────────────────────────────────────
  {
    type: 'opinion',
    title: '网络舆情发酵',
    description: '一段视频在社交媒体迅速传播，内容涉及辖区某执法人员态度粗暴。舆论哗然，多家媒体介入，评论区一片谩骂，上级已点名要求处置。',
    choices: [
      {
        text: '公开道歉，当事人停职调查',
        meritChange: 5, moralChange: 5, gdpChange: 0, livelihoodChange: 10, ecologyChange: 0, businessChange: 0,
        description: '态度诚恳，舆情快速平息，公众基本满意。',
      },
      {
        text: '发表声明说明情况，强调依法处理',
        meritChange: 3, moralChange: 0, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0,
        description: '舆情有所缓解，但仍有质疑声音。',
      },
      {
        text: '低调处理，回避媒体采访',
        meritChange: -8, moralChange: -5, gdpChange: 0, livelihoodChange: -8, ecologyChange: 0, businessChange: -5,
        description: '沉默被解读为袒护，舆情持续发酵，上级通报批评。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '教育乱收费曝光',
    description: '本地一所公立学校被家长在社交平台曝光乱收费、搭售辅导材料问题，话题迅速登上热搜，教育局被点名批评。',
    choices: [
      {
        text: '立即叫停乱收费行为，全额退款并公示整改',
        meritChange: 12, moralChange: 5, gdpChange: 0, livelihoodChange: 10, ecologyChange: 0, businessChange: 0,
        description: '迅速回应赢得家长掌声，舆情平息。',
      },
      {
        text: '要求学校提交说明，内部调查',
        meritChange: 4, moralChange: 0, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0,
        description: '事件趋于平缓，但舆论仍有质疑。',
      },
      {
        text: '为学校背书，认为家长反映不实',
        meritChange: -10, moralChange: -8, gdpChange: 0, livelihoodChange: -8, ecologyChange: 0, businessChange: 0,
        description: '激怒家长群体，舆情进一步扩大，上级严肃批评。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '医院医闹事件发酵',
    description: '辖区某医院发生医患纠纷，家属在网上直播维权，声称院方存在医疗事故并强行瞒报，事件在网络上引发大量关注。',
    choices: [
      {
        text: '介入调查，保障患者权益，推动依法处置',
        meritChange: 10, moralChange: 8, gdpChange: 0, livelihoodChange: 8, ecologyChange: 0, businessChange: 0,
        description: '妥善处置，双方达成和解，展现了善于化解矛盾的能力。',
      },
      {
        text: '要求卫健部门牵头处理，政府配合跟进',
        meritChange: 5, moralChange: 2, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0,
        description: '事件基本平息，但舆论认为政府态度滞后。',
      },
      {
        text: '维护医院方权威，对家属直播进行限制',
        meritChange: -10, moralChange: -10, gdpChange: 0, livelihoodChange: -10, ecologyChange: 0, businessChange: 0,
        description: '打压维权引发更大舆论反弹，成为负面典型。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '政府大楼豪华装修曝光',
    description: '有市民拍下辖区某政府办公楼装修奢华的图片并上传网络，引发"三公消费"讨论，当地官场形象受损，中央媒体也已关注此事。',
    rankMin: 4,
    choices: [
      {
        text: '立即公示相关支出，证明合规并公开整改',
        meritChange: 10, moralChange: 8, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0,
        description: '主动透明化，舆情平息，廉洁形象得到加分。',
      },
      {
        text: '以正当项目申报为由回应，坚称合规',
        meritChange: 2, moralChange: -2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '舆论半信半疑，事件低调平息。',
      },
      {
        text: '删除帖子，压制网络讨论',
        meritChange: -15, moralChange: -10, gdpChange: 0, livelihoodChange: -5, ecologyChange: 0, businessChange: 0,
        description: '引发更大反弹，中央媒体追踪报道，形象严重受损。',
      },
    ],
  },

  // ── 经济事件 ──────────────────────────────────────────────
  {
    type: 'economic',
    title: '重大招商引资机会',
    description: '一家知名企业有意在辖区投资建厂，预计带来大量就业和税收。但该地块涉及部分农业用地，若征用需妥善处理村民诉求。',
    choices: [
      {
        text: '优先推进项目，妥善安置补偿村民',
        meritChange: 15, moralChange: 0, gdpChange: 15, livelihoodChange: 5, ecologyChange: -5, businessChange: 15,
        description: '项目顺利落地，GDP大幅提升，营商环境改善。',
      },
      {
        text: '充分论证，寻找替代地块再推进',
        meritChange: 8, moralChange: 5, gdpChange: 5, livelihoodChange: 5, ecologyChange: 0, businessChange: 8,
        description: '项目延迟但矛盾最小化，长远效果更好。',
      },
      {
        text: '拒绝项目，保护耕地和农民权益',
        meritChange: -5, moralChange: 10, gdpChange: -5, livelihoodChange: 5, ecologyChange: 5, businessChange: -8,
        description: '上级对错失投资机会表示遗憾，GDP指数下滑。',
      },
    ],
  },
  {
    type: 'economic',
    title: '企业倒闭风险',
    description: '辖区一家纳税大户因资金链断裂面临倒闭，员工数千人面临失业。企业负责人请求政府出面协调银行续贷。',
    choices: [
      {
        text: '出面协调银行，争取政策性救助',
        meritChange: 10, moralChange: 0, gdpChange: 8, livelihoodChange: 8, ecologyChange: 0, businessChange: 10,
        description: '企业成功渡过难关，就业和税收得以保全。',
      },
      {
        text: '提供部分补贴，帮助平稳过渡',
        meritChange: 5, moralChange: 3, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 3,
        description: '部分员工得到安置，局面基本稳定。',
      },
      {
        text: '按市场规律，不予干预',
        meritChange: -5, moralChange: 5, gdpChange: -10, livelihoodChange: -10, ecologyChange: 0, businessChange: -8,
        description: '企业倒闭，失业潮导致社会不稳定。',
      },
    ],
  },
  {
    type: 'economic',
    title: '土地出让违规争议',
    description: '辖区一块土地出让价格明显低于市场价，开发商关系网络复杂。上级审计部门已关注此问题，要求给出说明。',
    rankMin: 4,
    choices: [
      {
        text: '主动委托第三方审计评估，公开结果',
        meritChange: 12, moralChange: 8, gdpChange: -5, livelihoodChange: 0, ecologyChange: 0, businessChange: -5,
        description: '以透明化回应质疑，赢得公信力，获上级认可。',
      },
      {
        text: '提供相关评估报告，坚持程序合规',
        meritChange: 3, moralChange: -2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '应付了审计部门，但隐患仍在。',
      },
      {
        text: '通过关系影响审计结论',
        meritChange: -15, moralChange: -15, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '干预审计事发，被移交纪委查处，政治前途蒙阴。',
      },
    ],
  },
  {
    type: 'economic',
    title: '银行坏账风险',
    description: '辖区某地方银行因大量违规贷款面临流动性危机，储户出现挤兑苗头，金融局紧急上报要求防范系统性风险。',
    rankMin: 5,
    choices: [
      {
        text: '立即启动金融稳定预案，组织协调资金',
        meritChange: 20, moralChange: 3, gdpChange: -5, livelihoodChange: 5, ecologyChange: 0, businessChange: -5,
        description: '化解金融风险，挤兑平息，展现优秀的危机处理能力。',
      },
      {
        text: '上报省级金融监管部门，等待指导',
        meritChange: 8, moralChange: 0, gdpChange: -8, livelihoodChange: -3, ecologyChange: 0, businessChange: -8,
        description: '危机暂时稳住，但等待时间让部分储户损失加重。',
      },
      {
        text: '压制消息，减少公众恐慌',
        meritChange: -12, moralChange: -8, gdpChange: -15, livelihoodChange: -10, ecologyChange: 0, businessChange: -15,
        description: '挤兑失控，区域金融信用受损，上级严肃追责。',
      },
    ],
  },

  // ── 治安事件 ──────────────────────────────────────────────
  {
    type: 'security',
    title: '群体性事件预警',
    description: '某企业拖欠工资，百余名工人聚集在政府门前讨薪，情绪激动。少数人员携带横幅，现场秩序紧张，媒体已到场直播。',
    choices: [
      {
        text: '亲自出面对话，承诺协调解决',
        meritChange: 12, moralChange: 8, gdpChange: 0, livelihoodChange: 10, ecologyChange: 0, businessChange: -3,
        description: '当场安抚工人情绪，协调企业分期支付，事件妥善解决。',
      },
      {
        text: '派遣调解部门处理，适当给予援助',
        meritChange: 5, moralChange: 3, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0,
        description: '问题基本解决，但部分工人仍不满。',
      },
      {
        text: '维稳处置，驱散人群',
        meritChange: -5, moralChange: -10, gdpChange: 0, livelihoodChange: -8, ecologyChange: 0, businessChange: -5,
        description: '强硬措施引发更大反弹，媒体负面报道，上级点名批评。',
      },
    ],
  },
  {
    type: 'security',
    title: '校园霸凌事件曝光',
    description: '辖区一所中学发生严重霸凌事件，受害学生家长在网络公开视频，引发大量社会关注，教育部门和公安部门均被点名。',
    choices: [
      {
        text: '联合公安、教育部门迅速介入处置',
        meritChange: 15, moralChange: 6, gdpChange: 0, livelihoodChange: 10, ecologyChange: 0, businessChange: 0,
        description: '涉事学生受到处分，校方整改，社会反响正面。',
      },
      {
        text: '要求学校自行处理，政府跟进监督',
        meritChange: 5, moralChange: 0, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0,
        description: '事件基本处置，但社会认为政府介入不够。',
      },
      {
        text: '以保护未成年人隐私为由淡化事件',
        meritChange: -8, moralChange: -8, gdpChange: 0, livelihoodChange: -8, ecologyChange: 0, businessChange: 0,
        description: '被认为是袒护校方，引发家长和媒体更大反弹。',
      },
    ],
  },
  {
    type: 'security',
    title: '跨省追逃重大嫌疑人',
    description: '公安系统通报，本辖区一名涉重大刑案人员已潜逃，上级要求在72小时内完成追缉工作，公安力量正在部署中。',
    rankMin: 3,
    choices: [
      {
        text: '协调多部门联动，高效部署追缉力量',
        meritChange: 18, moralChange: 5, gdpChange: 0, livelihoodChange: 8, ecologyChange: 0, businessChange: 0,
        description: '嫌疑人顺利归案，获上级高度评价。',
      },
      {
        text: '全权授权公安负责，政府提供后勤支持',
        meritChange: 8, moralChange: 0, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0,
        description: '追缉工作推进有序，最终成功抓获。',
      },
      {
        text: '按常规程序处置，不增加额外资源',
        meritChange: -5, moralChange: -3, gdpChange: 0, livelihoodChange: -5, ecologyChange: 0, businessChange: 0,
        description: '追缉滞后，上级对辖区公安综合能力提出质疑。',
      },
    ],
  },
  {
    type: 'security',
    title: '电信网络诈骗猖獗',
    description: '辖区连续多起电信网络诈骗案件，受害人经济损失巨大，舆论对当地公安部门反应慢进行批评，上级要求专项整治。',
    choices: [
      {
        text: '开展专项打击行动，深化部门协作',
        meritChange: 14, moralChange: 4, gdpChange: 0, livelihoodChange: 8, ecologyChange: 0, businessChange: 3,
        description: '打击成效显著，破案率提升，民众安全感增强。',
      },
      {
        text: '加强宣传引导，教育群众防范诈骗',
        meritChange: 6, moralChange: 2, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0,
        description: '宣传效果一般，但政府态度积极，获得认可。',
      },
      {
        text: '以案件复杂为由拖延处置',
        meritChange: -8, moralChange: -5, gdpChange: 0, livelihoodChange: -8, ecologyChange: 0, businessChange: -5,
        description: '诈骗案件持续增加，公众对政府失望。',
      },
    ],
  },

  // ── 连续强降雨→洪水→瘟疫事件链 ──────────────────────────
  {
    type: 'disaster',
    title: '持续强降雨预警',
    description: '气象部门发布橙色预警，未来七天将持续强降雨，辖区多条河流水位已接近警戒线，上级要求各地提前做好防汛准备。',
    chainId: 'rain_chain_1',
    chainNext: 'rain_chain_2',
    choices: [
      {
        text: '立即启动防汛预案，提前转移风险区群众',
        meritChange: 15, moralChange: 5, gdpChange: -3, livelihoodChange: 8, ecologyChange: 0, businessChange: -3,
        description: '未雨绸缪，防汛到位，后续灾情大幅减轻。',
      },
      {
        text: '加强监测，安排应急队伍待命',
        meritChange: 8, moralChange: 2, gdpChange: -2, livelihoodChange: 4, ecologyChange: 0, businessChange: -2,
        description: '准备工作基本到位，有一定隐患。',
      },
      {
        text: '等到灾情发生再行应对',
        meritChange: -5, moralChange: -3, gdpChange: -5, livelihoodChange: -3, ecologyChange: 0, businessChange: -5,
        description: '防汛准备不足，为后续洪涝埋下隐患。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '强降雨引发洪涝',
    description: '持续强降雨造成辖区多处发生严重洪涝，道路冲毁、农田被淹，数千居民被困，救援队伍告急，上级已特别关注。',
    chainId: 'rain_chain_2',
    chainNext: 'rain_chain_3',
    choices: [
      {
        text: '全力组织救援，调动一切可用资源',
        meritChange: 20, moralChange: 8, gdpChange: -10, livelihoodChange: 15, ecologyChange: -8, businessChange: -8,
        description: '救援工作出色，民众获救率高，上级给予高度肯定。',
      },
      {
        text: '申请上级增援，分批推进救援',
        meritChange: 10, moralChange: 3, gdpChange: -8, livelihoodChange: 8, ecologyChange: -5, businessChange: -5,
        description: '救援有序，局面基本可控。',
      },
      {
        text: '保存实力，优先救援核心区域',
        meritChange: -5, moralChange: -8, gdpChange: -15, livelihoodChange: -10, ecologyChange: -10, businessChange: -10,
        description: '偏远村镇受灾严重，救援不力遭受严厉批评。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '灾后爆发传染性疾病',
    description: '洪涝过后，多处出现钩端螺旋体病、血吸虫病疑似病例，医疗机构人满为患，公共卫生形势极为严峻，省卫健委要求立即上报。',
    chainId: 'rain_chain_3',
    choices: [
      {
        text: '启动公共卫生应急一级响应，全面防控',
        meritChange: 22, moralChange: 8, gdpChange: -8, livelihoodChange: 15, ecologyChange: 0, businessChange: -8,
        description: '疫情迅速控制，未向外扩散，树立了高效应对形象。',
      },
      {
        text: '划定隔离区，调配医疗力量',
        meritChange: 12, moralChange: 4, gdpChange: -5, livelihoodChange: 8, ecologyChange: 0, businessChange: -5,
        description: '疫情得到控制，损失控制在合理范围。',
      },
      {
        text: '对外低调，防止引发大规模恐慌',
        meritChange: -18, moralChange: -12, gdpChange: -10, livelihoodChange: -18, ecologyChange: 0, businessChange: -12,
        description: '疫情大规模扩散，被中央媒体曝光渎职，引发严重政治后果。',
      },
    ],
  },
];

// ============================================================
// 沿海地域特色事件
// ============================================================
export const COASTAL_EVENT_TEMPLATES: EventTemplate[] = [
  {
    type: 'disaster',
    title: '强台风正面来袭',
    description: '气象局发布台风红色预警，预计12小时后在辖区沿海登陆，最大风力可达15级。大量渔船尚未回港，沿岸居民需紧急撤离，省应急厅已电话督导。',
    regionType: 'coastal',
    chainId: 'typhoon_1',
    chainNext: 'typhoon_2',
    choices: [
      {
        text: '立即发布强制撤离令，调动一切力量护送',
        meritChange: 22, moralChange: 8, gdpChange: -8, livelihoodChange: 12, ecologyChange: -10, businessChange: -8,
        description: '台风过境，因提前撤离人员零伤亡，获省级表彰。',
      },
      {
        text: '发布预警通知，安排引导性撤离',
        meritChange: 12, moralChange: 3, gdpChange: -5, livelihoodChange: 6, ecologyChange: -8, businessChange: -5,
        description: '大部分居民安全撤离，少数伤亡难以避免。',
      },
      {
        text: '过于依赖天气预报，观望后再做决定',
        meritChange: -15, moralChange: -10, gdpChange: -15, livelihoodChange: -15, ecologyChange: -12, businessChange: -12,
        description: '台风来袭导致重大人员伤亡，上级严厉追责。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '台风过境基础设施损毁',
    description: '台风过境后，港口码头、沿岸路桥受损严重，渔业损失惨重，大量渔民生计受到影响，灾后恢复重建任务十分繁重。',
    regionType: 'coastal',
    chainId: 'typhoon_2',
    choices: [
      {
        text: '优先推进渔港修复，争取中央专项补贴',
        meritChange: 18, moralChange: 5, gdpChange: -8, livelihoodChange: 12, ecologyChange: 0, businessChange: -5,
        description: '重建工作高效，渔民尽快恢复生产，经济损失降到最低。',
      },
      {
        text: '制定重建计划，有序组织修复',
        meritChange: 10, moralChange: 2, gdpChange: -5, livelihoodChange: 8, ecologyChange: 0, businessChange: -3,
        description: '重建基本到位，渔民满意度有所提升。',
      },
      {
        text: '等待上级拨款后再启动重建',
        meritChange: -5, moralChange: -3, gdpChange: -12, livelihoodChange: -8, ecologyChange: 0, businessChange: -8,
        description: '等待时间太长，渔民恢复生产受阻，民怨滋生。',
      },
    ],
  },
  {
    type: 'security',
    title: '海上走私大案',
    description: '海关和公安联合通报，辖区海域近期走私活动猖獗，已查扣大量走私物品，幕后组织犯罪团伙仍在运作，上级要求强力打击。',
    regionType: 'coastal',
    choices: [
      {
        text: '成立专案组，多部门联合打击走私',
        meritChange: 18, moralChange: 5, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 8,
        description: '走私团伙被捣毁，营商环境净化，获省级嘉奖。',
      },
      {
        text: '加强海上巡逻，联合海关布控',
        meritChange: 10, moralChange: 2, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 5,
        description: '走私活动受到打压，局面有所好转。',
      },
      {
        text: '移交专职部门处理，政府配合即可',
        meritChange: 2, moralChange: -2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -3,
        description: '打击力度不足，走私活动仍较活跃。',
      },
    ],
  },
  {
    type: 'economic',
    title: '外资港口项目落地谈判',
    description: '一家知名国际航运集团拟与辖区合作投资建设深水港项目，带动数万就业岗位，但涉及大片滩涂湿地开发，环评争议较大。',
    regionType: 'coastal',
    choices: [
      {
        text: '积极推进，同步开展生态补偿方案',
        meritChange: 18, moralChange: 0, gdpChange: 18, livelihoodChange: 8, ecologyChange: -5, businessChange: 15,
        description: '港口项目落地，区域经济腾飞，营商环境大幅改善。',
      },
      {
        text: '先完成环评再推进，保持审慎',
        meritChange: 8, moralChange: 5, gdpChange: 5, livelihoodChange: 3, ecologyChange: 5, businessChange: 5,
        description: '生态和经济兼顾，项目延迟但前景向好。',
      },
      {
        text: '因环保压力拒绝项目',
        meritChange: -5, moralChange: 8, gdpChange: -8, livelihoodChange: -3, ecologyChange: 10, businessChange: -8,
        description: '生态得到保护，但错失重大经济机遇，上级遗憾表达。',
      },
    ],
  },
];

// ============================================================
// 内陆/北方地域特色事件
// ============================================================
export const INLAND_EVENT_TEMPLATES: EventTemplate[] = [
  {
    type: 'disaster',
    title: '严重旱情告急',
    description: '持续高温少雨，辖区农业主产区出现严重旱情，水库水位告急，居民饮用水受到威胁，农业损失已超过千万元。省农业农村厅要求上报应对方案。',
    regionType: 'inland',
    chainId: 'drought_1',
    chainNext: 'drought_2',
    choices: [
      {
        text: '启动抗旱应急预案，组织拉水送水',
        meritChange: 18, moralChange: 6, gdpChange: -8, livelihoodChange: 10, ecologyChange: -5, businessChange: -5,
        description: '饮水保障到位，农业损失降到最低，民众满意。',
      },
      {
        text: '申请跨区域调水，紧急安排资金补贴',
        meritChange: 10, moralChange: 2, gdpChange: -5, livelihoodChange: 5, ecologyChange: -3, businessChange: -3,
        description: '灾情基本控制，但整体响应较慢。',
      },
      {
        text: '等待降雨，指导农民自救',
        meritChange: -8, moralChange: -5, gdpChange: -15, livelihoodChange: -10, ecologyChange: -8, businessChange: -8,
        description: '旱情持续加重，农民损失惨重，信访量大幅上升。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '旱灾引发森林火险',
    description: '持续干旱造成山林极度干燥，辖区已发生多起山火，消防力量告急，多个村庄面临威胁，省应急管理厅紧急督导。',
    regionType: 'inland',
    chainId: 'drought_2',
    choices: [
      {
        text: '调动一切力量扑救，启动最高级应急响应',
        meritChange: 20, moralChange: 8, gdpChange: -5, livelihoodChange: 10, ecologyChange: -10, businessChange: -5,
        description: '火势得到有效控制，人员零伤亡，树立良好形象。',
      },
      {
        text: '重点保护居民点，林区交由专业队伍',
        meritChange: 12, moralChange: 4, gdpChange: -3, livelihoodChange: 8, ecologyChange: -15, businessChange: -3,
        description: '居民安全，但林区损毁较大。',
      },
      {
        text: '等待降雨自然熄灭，维持常规巡逻',
        meritChange: -15, moralChange: -10, gdpChange: -10, livelihoodChange: -12, ecologyChange: -25, businessChange: -10,
        description: '火灾蔓延成重大事故，生态损失严重，被省级通报批评。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '重大沙尘暴侵袭',
    description: '北方冷空气南下，携带大量沙尘侵袭辖区，能见度不足50米，多条高速公路被迫关闭，航班取消，城市运行受到严重影响。',
    regionType: 'north',
    choices: [
      {
        text: '启动大气污染应急预案，停课停工',
        meritChange: 12, moralChange: 5, gdpChange: -8, livelihoodChange: 5, ecologyChange: -5, businessChange: -8,
        description: '居民防护到位，公众对政府快速响应给予好评。',
      },
      {
        text: '发布预警通知，建议市民减少外出',
        meritChange: 6, moralChange: 2, gdpChange: -5, livelihoodChange: 2, ecologyChange: -3, businessChange: -5,
        description: '基本应对到位，部分居民出行受影响。',
      },
      {
        text: '按常规处置，不做特别安排',
        meritChange: -5, moralChange: -3, gdpChange: -10, livelihoodChange: -8, ecologyChange: -8, businessChange: -10,
        description: '交通瘫痪、居民投诉激增，政府应对受到批评。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '极端冻害天气来袭',
    description: '辖区突遭极端低温冻害，农业受损严重，部分基础设施发生冻裂，独居老人面临安全威胁，低保家庭取暖问题告急。',
    regionType: 'north',
    choices: [
      {
        text: '优先保障弱势群体取暖，紧急调配物资',
        meritChange: 16, moralChange: 8, gdpChange: -5, livelihoodChange: 12, ecologyChange: 0, businessChange: -3,
        description: '民心向背，特别是老弱群体对政府感恩戴德。',
      },
      {
        text: '启动低温应急预案，分级分类应对',
        meritChange: 10, moralChange: 4, gdpChange: -3, livelihoodChange: 8, ecologyChange: 0, businessChange: -3,
        description: '应对有序，冻害损失控制在合理范围。',
      },
      {
        text: '按常规保障机制处置',
        meritChange: -3, moralChange: -5, gdpChange: -8, livelihoodChange: -5, ecologyChange: 0, businessChange: -5,
        description: '部分独居老人出现意外，引发舆论对政府冷漠的批评。',
      },
    ],
  },
];

// ============================================================
// 职级特色事件（高职级专属）
// ============================================================
export const RANK_SPECIAL_EVENT_TEMPLATES: EventTemplate[] = [
  // ── 部长级：政策争议事件（rank 12-13）────────────────────
  {
    type: 'economic',
    title: '重大政策草案争议',
    description: '你主导制定的新政策草案在征求意见阶段遭到强烈反对，部分专家学者联名上书，认为政策激进、脱离实际，社会各界争论激烈。',
    rankMin: 12,
    rankMax: 13,
    choices: [
      {
        text: '广纳意见，大幅修改调整，重新研究论证',
        meritChange: 15, moralChange: 8, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 5,
        description: '政策更加完善，获得广泛认可，树立务实改革形象。',
      },
      {
        text: '选择性吸纳意见，坚持核心方向',
        meritChange: 8, moralChange: 2, gdpChange: 3, livelihoodChange: 3, ecologyChange: 0, businessChange: 3,
        description: '政策推进，但争议仍在，前途未定。',
      },
      {
        text: '强行推进，压制反对声音',
        meritChange: -10, moralChange: -8, gdpChange: 0, livelihoodChange: -5, ecologyChange: 0, businessChange: -5,
        description: '政策强推引发更大反弹，被多家媒体批评，上级表示关切。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '部委预算被质询',
    description: '全国人大财经委对你主管部门近三年预算执行情况提出质询，部分代表认为支出结构不合理、存在浪费。媒体也对此展开跟踪报道。',
    rankMin: 12,
    rankMax: 14,
    choices: [
      {
        text: '正面接受质询，公开详细说明并承诺整改',
        meritChange: 18, moralChange: 10, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '坦诚姿态赢得人大代表和公众的尊重，廉洁形象加分。',
      },
      {
        text: '书面答复，强调程序合规',
        meritChange: 6, moralChange: 0, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '基本应付了质询，但未能消除疑虑。',
      },
      {
        text: '试图回避质询，强调保密事项',
        meritChange: -12, moralChange: -10, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '回避姿态适得其反，被认为是心虚，引发更大关注。',
      },
    ],
  },
  {
    type: 'economic',
    title: '跨部委改革方案受阻',
    description: '你推进的跨部委联动改革遭到相关部委消极应对，执行严重滞后。牵头部门的强力推进引发了部际摩擦，高层已注意到此矛盾。',
    rankMin: 12,
    choices: [
      {
        text: '向上级专题汇报，寻求协调推进',
        meritChange: 15, moralChange: 3, gdpChange: 5, livelihoodChange: 0, ecologyChange: 0, businessChange: 5,
        description: '高层介入，改革重新提速，展现了你推动改革的决心。',
      },
      {
        text: '召开部际协调会，寻求共识',
        meritChange: 8, moralChange: 2, gdpChange: 3, livelihoodChange: 0, ecologyChange: 0, businessChange: 3,
        description: '多方协调有进展，但改革进度仍偏慢。',
      },
      {
        text: '放缓步伐，等待更有利的时机',
        meritChange: -5, moralChange: -2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -3,
        description: '改革停滞，外界认为你缺乏推进改革的能力与魄力。',
      },
    ],
  },
  // ── 省部级政治博弈事件（rank 10-11）──────────────────────
  {
    type: 'corruption',
    title: '省委系统派系暗斗',
    description: '省委内部多位领导之间出现明显裂痕，涉及重要干部提名和政策走向的分歧，你所处的派系正在分化，需要明确表态。',
    rankMin: 10,
    rankMax: 11,
    choices: [
      {
        text: '坚守中立，以原则划线，不参与派系斗争',
        meritChange: 10, moralChange: 8, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '以大局为重，赢得中央组织部的信任。',
      },
      {
        text: '巧妙斡旋，尝试化解分歧',
        meritChange: 12, moralChange: 3, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '化解了部分矛盾，展现高超的政治智慧。',
      },
      {
        text: '选边站队，争取有利的政治资本',
        meritChange: -5, moralChange: -8, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '站队后派系斗争加剧，你的政治风险大幅上升。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '重大政策执行争议',
    description: '中央某重大政策在辖区执行过程中出现明显偏差，被巡视组点名，要求辖区给出说明并明确整改时间表。',
    rankMin: 9,
    choices: [
      {
        text: '深刻检讨，制定具体整改方案并及时上报',
        meritChange: 15, moralChange: 6, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '以务实态度应对巡视组，整改成效获得肯定。',
      },
      {
        text: '解释客观困难，争取延长整改期限',
        meritChange: 5, moralChange: -2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '获得一定理解，但问题仍待解决。',
      },
      {
        text: '强调执行中的特殊情况，为现状辩护',
        meritChange: -12, moralChange: -8, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '被巡视组认定态度不端正，被写入巡视报告，政治影响极大。',
      },
    ],
  },
  // ── 地级市特色事件（rank 7-9）──────────────────────────────
  {
    type: 'economic',
    title: '城市债务危机预警',
    description: '审计部门内部通报，辖区城投公司平台债务规模已接近警戒线，部分债务即将到期，若不及时处置可能引发债务违约，影响地方信用评级。',
    rankMin: 7,
    rankMax: 9,
    choices: [
      {
        text: '立即启动债务风险化解方案，协调展期重组',
        meritChange: 18, moralChange: 3, gdpChange: -5, livelihoodChange: 0, ecologyChange: 0, businessChange: -5,
        description: '债务危机得到化解，地方财政信用得到维护。',
      },
      {
        text: '上报省级财政厅，争取统筹解决',
        meritChange: 10, moralChange: 2, gdpChange: -3, livelihoodChange: 0, ecologyChange: 0, businessChange: -3,
        description: '省级介入，危机暂时控制，但主动性不足受到批评。',
      },
      {
        text: '依靠新增融资拆东墙补西墙',
        meritChange: -8, moralChange: -5, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -8,
        description: '短期解决，但债务规模进一步扩大，为更大危机埋下伏笔。',
      },
    ],
  },
  {
    type: 'security',
    title: '重大群体性上访事件',
    description: '数百名群众组成大规模上访队伍进京上访，涉及辖区多年历史遗留的土地权益纠纷，上级维稳办已电话催促，要求48小时内处置。',
    rankMin: 6,
    rankMax: 9,
    choices: [
      {
        text: '立即赶赴京城接访，诚意化解矛盾',
        meritChange: 20, moralChange: 10, gdpChange: 0, livelihoodChange: 10, ecologyChange: 0, businessChange: 0,
        description: '主动担当，群众回访，历史遗留问题得到妥善解决。',
      },
      {
        text: '派遣专班赴京接访，同步启动调查',
        meritChange: 10, moralChange: 4, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0,
        description: '问题基本处置，主要矛盾有所化解。',
      },
      {
        text: '先截访阻止上访群众',
        meritChange: -20, moralChange: -15, gdpChange: 0, livelihoodChange: -10, ecologyChange: 0, businessChange: 0,
        description: '截访行为被曝光，引发严重政治后果，信访问题进一步激化。',
      },
    ],
  },
];

// ============================================================
// 重大危机事件库（rank8+ 解锁）
// ============================================================
export const MAJOR_CRISIS_TEMPLATES: EventTemplate[] = [
  // ── 安全生产 ──────────────────────────────────────────────
  {
    type: 'security',
    title: '煤矿透水重大事故',
    description: '辖区一处煤矿发生透水事故，已确认25名矿工被困井下，生死未卜。国家安全生产监督管理总局已介入，中央媒体抢先赶赴现场。舆论压力巨大，上级要求你亲赴现场坐镇指挥。',
    isMajorCrisis: true,
    rankMin: 8,
    rankMax: 11,
    choices: [
      {
        text: '立即亲赴现场坐镇指挥，全力调集救援力量',
        riskTag: 'best',
        meritChange: 30, moralChange: 12, gdpChange: -8, livelihoodChange: 5, ecologyChange: -5, businessChange: -5, securityChange: -3,
        bossFavorChange: 8,
        description: '你的果断担当获得各方高度评价，救援顺利推进，被树立为安全生产先进典型。',
      },
      {
        text: '召开紧急会议，指派分管副职负责',
        riskTag: 'low',
        meritChange: 8, moralChange: -5, gdpChange: -5, livelihoodChange: -5, ecologyChange: -3, businessChange: -5, securityChange: -5,
        bossFavorChange: -3,
        description: '事故处置较慢，媒体指责主要领导失职，上级对你的担当精神提出批评。',
      },
      {
        text: '第一时间封锁消息，先控制舆论再救援',
        riskTag: 'high',
        meritChange: -25, moralChange: -20, gdpChange: -10, livelihoodChange: -15, ecologyChange: -5, businessChange: -10, securityChange: -8,
        bossFavorChange: -15,
        description: '封锁失败，矿难真相被深度媒体曝光，激起公众愤怒，上级给予严肃处分。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '城市内涝重大灾情',
    description: '强台风登陆辖区，24小时内降雨量突破历史极值。市内多处低洼地带积水达2米，1.5万名群众被困，主要交通干线中断，城市部分区域断电断供。民政部已启动Ⅱ级响应。',
    isMajorCrisis: true,
    rankMin: 8,
    rankMax: 11,
    choices: [
      {
        text: '宣布城市进入紧急状态，全面统筹军地联动救援',
        riskTag: 'best',
        meritChange: 35, moralChange: 15, gdpChange: -10, livelihoodChange: 8, ecologyChange: -8, businessChange: -8, securityChange: 5,
        bossFavorChange: 10,
        description: '军地联动高效，被困群众全数获救，你的应急指挥能力受到中央肯定。',
      },
      {
        text: '动员消防和社会力量，重点救援被困群众',
        riskTag: 'low',
        meritChange: 18, moralChange: 5, gdpChange: -8, livelihoodChange: 3, ecologyChange: -6, businessChange: -6, securityChange: 0,
        description: '救援有序，但进度较慢，部分群众等待时间过长，引发不满。',
      },
      {
        text: '要求各区自行救援，以免劳动力重复调配',
        riskTag: 'high',
        meritChange: -20, moralChange: -10, gdpChange: -12, livelihoodChange: -15, ecologyChange: -8, businessChange: -10, securityChange: -8,
        bossFavorChange: -12,
        description: '分散救援导致重大伤亡，被国家问责组通报批评，直接影响晋升评定。',
      },
    ],
  },
  {
    type: 'economic',
    title: '银行系统性流动性危机',
    description: '辖区内一家地方性银行出现大规模挤兑，储户排队取款现象在多个网点蔓延，恐慌情绪迅速扩散至其他银行，短短72小时内累计提现超60亿元，金融系统岌岌可危。',
    isMajorCrisis: true,
    rankMin: 9,
    rankMax: 12,
    choices: [
      {
        text: '紧急注资并联合央行发声，稳定市场预期',
        riskTag: 'best',
        meritChange: 28, moralChange: 5, gdpChange: -5, livelihoodChange: 5, ecologyChange: 0, businessChange: -5, securityChange: 0,
        bossFavorChange: 8,
        description: '联合声明有效平息恐慌，金融秩序迅速恢复，你的危机处置能力获得高度认可。',
      },
      {
        text: '向银保监会汇报，等待上级统一部署',
        riskTag: 'low',
        meritChange: 10, moralChange: 0, gdpChange: -8, livelihoodChange: -5, ecologyChange: 0, businessChange: -8, securityChange: -3,
        description: '等待期间危机加深，最终虽控制，但损失已经扩大。',
      },
      {
        text: '以稳定为名强制暂停该银行业务',
        riskTag: 'high',
        meritChange: -15, moralChange: -8, gdpChange: -15, livelihoodChange: -12, ecologyChange: 0, businessChange: -15, securityChange: -10,
        bossFavorChange: -10,
        description: '强制暂停引发更大恐慌，引发多地群众维权，事件升级为社会稳定问题。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '网络舆论重大风暴',
    description: '辖区某执法事件视频被广泛传播，网络上讨论量3小时内突破5000万，多个热搜被相关词条占满，数十名知名博主和律师联合撰文，中央纪委官方媒体也发表了评论性文章，舆情已经失控。',
    isMajorCrisis: true,
    rankMin: 8,
    rankMax: 12,
    choices: [
      {
        text: '第一时间公开发布调查结果，依法依规处理涉事人员',
        riskTag: 'best',
        meritChange: 25, moralChange: 15, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0, securityChange: -3,
        bossFavorChange: 6,
        description: '果断处置获得舆论高度赞誉，负面舆情迅速平息，你的公信力大幅提升。',
      },
      {
        text: '进行内部处理，发表简短声明表示关切',
        riskTag: 'low',
        meritChange: 5, moralChange: -3, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -3, securityChange: -3,
        description: '回应力度不足，舆论评价两极，关注度在三天后才逐渐消散。',
      },
      {
        text: '向平台施压删帖，要求各媒体不得转发',
        riskTag: 'high',
        meritChange: -30, moralChange: -20, gdpChange: 0, livelihoodChange: -5, ecologyChange: 0, businessChange: -8, securityChange: -8,
        bossFavorChange: -15,
        description: '删帖截图被截图传播，引发更大爆发，被多位人大代表联名要求追责。',
      },
    ],
  },
  {
    type: 'corruption',
    title: '核心班子成员腐败窝案',
    description: '中央纪委收到举报线索，指称辖区党委班子中两名成员长期收受工程回扣，涉案金额逾亿元，已有多名关键证人向纪委主动配合。中央纪委巡察组已抵达辖区，要求你配合调查。',
    isMajorCrisis: true,
    rankMin: 9,
    rankMax: 12,
    choices: [
      {
        text: '主动向中央纪委汇报掌握的情况，全力配合调查',
        riskTag: 'best',
        meritChange: 20, moralChange: 20, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0, securityChange: 0,
        bossFavorChange: 10,
        description: '你的廉洁自律和主动担当赢得了中央纪委的充分肯定，树立了良好的廉政形象。',
      },
      {
        text: '等待纪委调查结果，保持中立姿态',
        riskTag: 'low',
        meritChange: 5, moralChange: 2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0, securityChange: 0,
        description: '保持距离看似安全，但被认为缺乏担当，纪委将其列入重点观察对象。',
      },
      {
        text: '出面为当事人说情，认为举报材料存在问题',
        riskTag: 'high',
        meritChange: -35, moralChange: -30, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0, securityChange: 0,
        bossFavorChange: -20,
        description: '此举被认为是包庇腐败，你本人也被纳入纪委调查范围，政治前途面临重大危机。',
      },
    ],
  },
  // ── 群体性事件 ──────────────────────────────────────────────
  {
    type: 'security',
    title: '房企暴雷引发业主集体维权',
    description: '辖区一家大型房企资金链断裂，名下3个楼盘停工"烂尾"，涉及数千名已付款业主。业主们自发集结，联署停贷声明，并多次在市政府门前聚集，事态有进一步扩大的趋势。',
    isMajorCrisis: true,
    rankMin: 8,
    rankMax: 11,
    choices: [
      {
        text: '建立政府专项保障小组，牵头协调续建并监管资金托管',
        riskTag: 'best',
        meritChange: 30, moralChange: 10, gdpChange: -5, livelihoodChange: 15, ecologyChange: 0, businessChange: -5, securityChange: 5,
        bossFavorChange: 8,
        description: '保障房建设有序推进，业主情绪稳定，你的主动担当获广泛好评。',
      },
      {
        text: '约谈房企，要求其自行解决，政府提供政策支持',
        riskTag: 'low',
        meritChange: 10, moralChange: 2, gdpChange: -8, livelihoodChange: -5, ecologyChange: 0, businessChange: -8, securityChange: -5,
        description: '房企无力自救，局面改善缓慢，业主维权持续。',
      },
      {
        text: '以维稳为由驱散聚集业主，责成城管介入处置',
        riskTag: 'high',
        meritChange: -25, moralChange: -18, gdpChange: -8, livelihoodChange: -15, ecologyChange: 0, businessChange: -10, securityChange: -12,
        bossFavorChange: -12,
        description: '强制清场引发激烈冲突，视频广泛传播，上级连夜召开紧急会议研究处置措施。',
      },
    ],
  },
  {
    type: 'security',
    title: '大规模劳资纠纷',
    description: '辖区最大劳动密集型工厂以"经营困难"为由拖欠2000名工人三个月工资，临近春节工人忍无可忍，自发组成维权队伍，包围厂区并封堵了附近高速公路出入口，交通部门报告已造成严重拥堵。',
    isMajorCrisis: true,
    rankMin: 7,
    rankMax: 10,
    choices: [
      {
        text: '亲自出面与工人代表对话，并启动欠薪保障金预付机制',
        riskTag: 'best',
        meritChange: 28, moralChange: 12, gdpChange: -3, livelihoodChange: 15, ecologyChange: 0, businessChange: -3, securityChange: 5,
        bossFavorChange: 7,
        description: '工资问题迅速解决，工人顺利返乡，你的爱民形象深入人心。',
      },
      {
        text: '协调劳动局介入调解，限期企业清偿欠薪',
        riskTag: 'low',
        meritChange: 12, moralChange: 5, gdpChange: -3, livelihoodChange: 5, ecologyChange: 0, businessChange: -3, securityChange: -2,
        description: '问题基本解决，但时间拖长，部分工人仍未足额拿到工资。',
      },
      {
        text: '派警力清场恢复交通，再处理欠薪问题',
        riskTag: 'high',
        meritChange: -20, moralChange: -15, gdpChange: -3, livelihoodChange: -10, ecologyChange: 0, businessChange: -5, securityChange: -10,
        bossFavorChange: -10,
        description: '清场引发激烈冲突，被全国多家媒体报道，"用警力对付讨薪工人"成为热议话题。',
      },
    ],
  },
];

// ============================================================
// 通用深化事件库（补充各职级细节玩法）
// ============================================================
export const ENHANCED_EVENT_TEMPLATES: EventTemplate[] = [
  // ── 经济类 ──────────────────────────────────────────────
  {
    type: 'economic',
    title: '明星企业意外倒闭',
    description: '辖区纳税大户、被列为"龙头企业"的科技公司突然宣布破产清算，涉及3500名员工失业，当地税收预期缺口超2亿元，多家供应链企业也面临连锁危机。',
    choices: [
      {
        text: '迅速协调接管，引进战略重组投资人',
        riskTag: 'best',
        meritChange: 20, moralChange: 3, gdpChange: -5, livelihoodChange: 2, ecologyChange: 0, businessChange: -3,
        bossFavorChange: 5,
        description: '重组成功，就业问题基本化解，营商环境实力展示赢得区域招商口碑。',
      },
      {
        text: '启动失业保障预案，优先稳定工人情绪',
        riskTag: 'low',
        meritChange: 10, moralChange: 8, gdpChange: -8, livelihoodChange: 3, ecologyChange: 0, businessChange: -6,
        description: '民生稳定，但经济损失较大，税收缺口难以短期弥补。',
      },
      {
        text: '要求其他招商部门紧急招新企业填补',
        riskTag: 'high',
        meritChange: -5, moralChange: -3, gdpChange: -10, livelihoodChange: -5, ecologyChange: 0, businessChange: -10,
        description: '招商仓促，引进质量差，工人就业问题拖延未解。',
      },
    ],
  },
  {
    type: 'economic',
    title: '土地出让收入大幅下滑',
    description: '今年土地出让收入同比下降45%，造成财政支出出现明显缺口，多项民生工程面临停工风险，年底奖金及部分工程款能否按时兑付成为大问题。',
    choices: [
      {
        text: '推出优化财政支出方案，削减非急需行政开支',
        riskTag: 'best',
        meritChange: 15, moralChange: 5, gdpChange: -3, livelihoodChange: 3, ecologyChange: 0, businessChange: -2,
        description: '财政压力有效缓解，民生重点项目顺利完工，内部对你的决策给予肯定。',
      },
      {
        text: '向省级财政申请转移支付，争取补助',
        riskTag: 'low',
        meritChange: 8, moralChange: 0, gdpChange: -5, livelihoodChange: 0, ecologyChange: 0, businessChange: -3,
        description: '获得部分补助，但等待周期长，部分民生项目仍受影响。',
      },
      {
        text: '强推多块地块出让，低价吸引开发商',
        riskTag: 'high',
        meritChange: -8, moralChange: -8, gdpChange: 0, livelihoodChange: -8, ecologyChange: -5, businessChange: -5,
        description: '低价出让导致资产流失，引发媒体和审计部门关注，得不偿失。',
      },
    ],
  },
  {
    type: 'economic',
    title: '粮食价格异常波动',
    description: '受极端天气及囤积炒作双重影响，辖区粮食主要品种价格一周内上涨逾30%，引发居民抢购，超市部分品类出现短暂断货，物价局已发出风险预警。',
    rankMax: 9,
    choices: [
      {
        text: '启动平抑物价预案，投放储备粮稳定市场',
        riskTag: 'best',
        meritChange: 18, moralChange: 8, gdpChange: 0, livelihoodChange: 8, ecologyChange: 0, businessChange: 3,
        description: '储备粮投放有效稳定价格，居民恐慌情绪消散，受到好评。',
      },
      {
        text: '约谈商贩查处哄抬物价行为',
        riskTag: 'low',
        meritChange: 10, moralChange: 5, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: -3,
        description: '打击炒作行为有一定效果，但价格完全恢复仍需时间。',
      },
      {
        text: '等待市场自行调节',
        riskTag: 'high',
        meritChange: -10, moralChange: -5, gdpChange: 0, livelihoodChange: -10, ecologyChange: 0, businessChange: 0,
        description: '价格持续高位维持数周，居民对政府的信任度明显下降。',
      },
    ],
  },
  // ── 安全生产 ──────────────────────────────────────────────
  {
    type: 'security',
    title: '化工厂泄漏事故',
    description: '辖区一家化工企业发生苯类物质泄漏事故，扩散范围波及周边5个村庄，约2000名居民接到紧急疏散通知。事故原因初步判定为设备老化，该企业曾三次被通报整改未果。',
    choices: [
      {
        text: '立即关停相关企业，启动居民紧急安置与医学救治',
        riskTag: 'best',
        meritChange: 22, moralChange: 10, gdpChange: -5, livelihoodChange: 5, ecologyChange: -8, businessChange: -5,
        bossFavorChange: 5,
        description: '雷厉风行，被疏散居民和媒体赞誉，事故控制及时，未引发人员伤亡。',
      },
      {
        text: '组织环保部门评估，边处置边生产',
        riskTag: 'low',
        meritChange: 5, moralChange: -5, gdpChange: 0, livelihoodChange: -5, ecologyChange: -15, businessChange: 0,
        description: '生产未全停，泄漏持续，媒体介入曝光，上级对你的拖延态度提出批评。',
      },
      {
        text: '以保障就业为名，压下事故信息，协调内部处理',
        riskTag: 'high',
        meritChange: -28, moralChange: -22, gdpChange: 0, livelihoodChange: -15, ecologyChange: -20, businessChange: -8,
        bossFavorChange: -15,
        description: '内部处理被泄露，引发重大舆论危机，成为典型负面案例。',
      },
    ],
  },
  {
    type: 'security',
    title: '工地塌陷致人伤亡',
    description: '市内在建地铁工程施工区域发生地面塌陷，造成3名路人受伤、1名施工人员当场遇难。事故现场距市中心仅500米，大量围观群众聚集，被多名市民拍照上传网络。',
    rankMin: 7,
    rankMax: 11,
    choices: [
      {
        text: '第一时间赶赴现场，主持救援并宣布全市在建工程停工复查',
        riskTag: 'best',
        meritChange: 20, moralChange: 8, gdpChange: -3, livelihoodChange: 2, ecologyChange: 0, businessChange: -5, securityChange: -2,
        bossFavorChange: 5,
        description: '主动担当获舆论认可，复查举措彰显安全第一理念，上级表示肯定。',
      },
      {
        text: '召开新闻发布会，发布事故通报',
        riskTag: 'low',
        meritChange: 10, moralChange: 3, gdpChange: -3, livelihoodChange: 0, ecologyChange: 0, businessChange: -3, securityChange: -3,
        description: '回应及时，媒体评价中性，但公众认为处置力度不足。',
      },
      {
        text: '委托施工方赔偿遇难者家属，不暂停其他工程',
        riskTag: 'high',
        meritChange: -18, moralChange: -12, gdpChange: -3, livelihoodChange: -8, ecologyChange: 0, businessChange: -8, securityChange: -8,
        description: '赔偿被媒体曝光，舆论质疑"用钱买平安"，遇难者家属拒绝接受并公开维权。',
      },
    ],
  },
  // ── 廉洁类 ──────────────────────────────────────────────
  {
    type: 'corruption',
    title: '干部亲属涉嫌寻租',
    description: '媒体爆料称，你的一名下属领导干部的配偶，以该领导名义多次向辖区承包商索取"好处费"，涉及项目总金额逾千万。纪委已收到举报材料，要求你予以说明。',
    choices: [
      {
        text: '主动上报，配合纪委调查，对当事干部先行停职',
        riskTag: 'best',
        meritChange: 18, moralChange: 18, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        bossFavorChange: 8,
        description: '主动处置展现廉洁担当，赢得纪委和上级充分肯定，树立廉洁标杆。',
      },
      {
        text: '先进行内部核实，掌握更多证据再上报',
        riskTag: 'low',
        meritChange: 5, moralChange: 3, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '内部核查有延迟，纪委认为有"保护"之嫌，最终在压力下才推进调查。',
      },
      {
        text: '以"情况复杂"为由，安排该干部暗中转移财产后再报',
        riskTag: 'high',
        meritChange: -35, moralChange: -30, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        bossFavorChange: -20,
        description: '此举构成袒护罪，纪委在掌握证据后将你一并立案审查，政治生涯面临重大危机。',
      },
    ],
  },
  {
    type: 'corruption',
    title: '招投标暗箱操作举报',
    description: '辖区某重点基建项目招投标过程中，多家落标企业联合向上级检举，称中标结果存在暗箱操作，中标企业与项目主管部门领导关系密切，涉嫌利益输送。检察院已决定立案初查。',
    choices: [
      {
        text: '主动邀请上级部门重新审计，全流程公开透明',
        riskTag: 'best',
        meritChange: 15, moralChange: 15, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 3,
        bossFavorChange: 8,
        description: '阳光招标示范效应显著，重新审计未发现实质问题，你的廉洁声誉得到巩固。',
      },
      {
        text: '配合检察院初查，等待调查结果',
        riskTag: 'low',
        meritChange: 8, moralChange: 5, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -2,
        description: '被动配合，最终未发现严重问题，但举报阴云仍在，对外形象有所受损。',
      },
      {
        text: '通过关系向检察院施压，阻止深入调查',
        riskTag: 'high',
        meritChange: -30, moralChange: -25, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -8,
        bossFavorChange: -18,
        description: '干预调查的行为被举报人掌握证据，事态升级，你本人被列入重点调查对象。',
      },
    ],
  },
  // ── 舆情危机 ──────────────────────────────────────────────
  {
    type: 'opinion',
    title: '官方账号发布不当内容',
    description: '辖区政务官方微博账号意外发布了一条调侃灾情的内容，三分钟内截图疯传，话题词条迅速冲上热搜前五，舆论强烈要求官方道歉并追责相关责任人。',
    choices: [
      {
        text: '立即删帖，在主账号发布真诚道歉声明并通报处理结果',
        riskTag: 'best',
        meritChange: 10, moralChange: 8, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        bossFavorChange: 3,
        description: '快速响应、诚恳道歉，危机在6小时内基本平息，整改力度获舆论认可。',
      },
      {
        text: '删帖后发布情况说明，称系工作失误',
        riskTag: 'low',
        meritChange: 3, moralChange: 2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '被动回应，部分网友追究责任，热度持续数日才消退。',
      },
      {
        text: '试图以技术故障为由推脱责任',
        riskTag: 'high',
        meritChange: -20, moralChange: -12, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: -3,
        bossFavorChange: -8,
        description: '推卸责任的态度激怒舆论，事件持续发酵，上级批示要求深入查处。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '调研走秀被深度曝光',
    description: '一位有影响力的调查记者发布了一篇深度报告，记录了你近期的几次"下基层调研"实为表演性参观，批评"事先清场、事后回归"的形式主义严重问题，该文章在圈内广泛转发。',
    choices: [
      {
        text: '深刻检讨，承诺开展真实不打招呼调研，公布暗访计划',
        riskTag: 'best',
        meritChange: 12, moralChange: 10, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0,
        bossFavorChange: 3,
        description: '以行动回应质疑，后续不打招呼的暗访赢得基层干部群众好评。',
      },
      {
        text: '对外低调处理，向媒体传达"内部已重视"的信号',
        riskTag: 'low',
        meritChange: 2, moralChange: -2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        description: '舆论热度自然消退，但形式主义标签在圈内已附着。',
      },
      {
        text: '向平台投诉该文章存在不实内容，要求删除',
        riskTag: 'high',
        meritChange: -18, moralChange: -12, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0,
        bossFavorChange: -8,
        description: '投诉失败且被更多人关注，"打压记者"的争议彻底盖过原来的舆情话题。',
      },
    ],
  },
  // ── 自然灾害 ──────────────────────────────────────────────
  {
    type: 'disaster',
    title: '持续干旱引发农业危机',
    description: '辖区经历近60年来最严重的持续干旱，多个县区农作物大面积减产甚至绝收，农民损失严重，地下水位持续下降，部分村庄出现饮水困难，省农业厅已发出减产预警。',
    rankMax: 9,
    choices: [
      {
        text: '启动抗旱应急预案，调配水源并发放补贴',
        riskTag: 'best',
        meritChange: 20, moralChange: 8, gdpChange: -3, livelihoodChange: 8, ecologyChange: -5, businessChange: 0,
        bossFavorChange: 5,
        description: '应急措施有效，农民损失得到补偿，民心稳定，获基层干部群众普遍好评。',
      },
      {
        text: '组织农业部门向上级争取减产政策补贴',
        riskTag: 'low',
        meritChange: 10, moralChange: 3, gdpChange: -5, livelihoodChange: 3, ecologyChange: -8, businessChange: 0,
        description: '等待补贴期间部分农民陷入困难，虽最终获得补贴，口碑仍受影响。',
      },
      {
        text: '要求农业局优化数据上报，降低减产严重程度',
        riskTag: 'high',
        meritChange: -18, moralChange: -15, gdpChange: -8, livelihoodChange: -10, ecologyChange: -10, businessChange: -3,
        description: '数据造假被上级核查发现，成为典型批评案例，相关人员受到处分。',
      },
    ],
  },
  {
    type: 'disaster',
    title: '地震预警引发次生恐慌',
    description: '辖区发布地震预警信号，虽然地震仅造成轻微震感，但大量居民涌上街头，部分学校和医院人群聚集，恐慌性情绪导致多人踩踏受伤，网络谣言四起称有更大地震即将来临。',
    choices: [
      {
        text: '第一时间发布权威信息辟谣，组织专家公开答疑',
        riskTag: 'best',
        meritChange: 18, moralChange: 8, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0, securityChange: 5,
        description: '信息透明有效平息恐慌，辟谣工作获媒体和民众赞誉，展现高效治理能力。',
      },
      {
        text: '要求相关部门正常营业，通过舆论引导稳定秩序',
        riskTag: 'low',
        meritChange: 8, moralChange: 2, gdpChange: 0, livelihoodChange: 0, ecologyChange: 0, businessChange: 0, securityChange: 2,
        description: '局势逐渐稳定，但恐慌情绪持续时间较长，公众评价一般。',
      },
      {
        text: '向平台申请屏蔽相关词条，控制讨论范围',
        riskTag: 'high',
        meritChange: -15, moralChange: -10, gdpChange: 0, livelihoodChange: -5, ecologyChange: 0, businessChange: 0, securityChange: -5,
        description: '屏蔽引发反效果，居民以为震情被隐瞒，恐慌反而加剧，引发更大舆论波澜。',
      },
    ],
  },
  // ── 民生教育 ──────────────────────────────────────────────
  {
    type: 'opinion',
    title: '学区房乱象引发家长联名投诉',
    description: '辖区内某知名学区的入学政策被曝出严重不透明，多名官员子女通过非正常渠道入学，数百名家长联名上书，并在网络平台发起#教育公平#话题讨论，引发广泛共鸣。',
    choices: [
      {
        text: '成立独立调查组彻查入学资格，公开名单',
        riskTag: 'best',
        meritChange: 20, moralChange: 15, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0,
        bossFavorChange: 5,
        description: '调查结果公开透明，违规入学者被清退，教育公平形象大幅提升。',
      },
      {
        text: '要求教育局整改，承诺今后公开指标分配',
        riskTag: 'low',
        meritChange: 8, moralChange: 5, gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0,
        description: '整改承诺部分兑现，家长情绪基本稳定，但网络上仍有持续质疑声音。',
      },
      {
        text: '以保护学生隐私为由拒绝公开名单',
        riskTag: 'high',
        meritChange: -20, moralChange: -15, gdpChange: 0, livelihoodChange: -5, ecologyChange: 0, businessChange: 0,
        description: '"教育腐败"标签迅速放大，舆论持续发酵，上级收到多份转办件。',
      },
    ],
  },
  {
    type: 'opinion',
    title: '幼儿园安全事故',
    description: '辖区一所民办幼儿园发生食物中毒事件，数十名儿童出现腹痛、呕吐症状，多人住院观察，家长聚集医院要求彻查，多家自媒体跟踪直播，事件快速发酵。',
    choices: [
      {
        text: '第一时间赶赴医院探视，宣布启动事故责任调查',
        riskTag: 'best',
        meritChange: 18, moralChange: 10, gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0, securityChange: 2,
        bossFavorChange: 5,
        description: '主动担当展现为民情怀，家长情绪逐渐稳定，媒体评价积极。',
      },
      {
        text: '要求卫健部门介入处理，发布情况通报',
        riskTag: 'low',
        meritChange: 8, moralChange: 3, gdpChange: 0, livelihoodChange: 2, ecologyChange: 0, businessChange: 0,
        description: '处理合规，但家长对官方回应不够及时表示不满，舆情持续数日。',
      },
      {
        text: '安排工作人员约谈家长协商私了',
        riskTag: 'high',
        meritChange: -22, moralChange: -18, gdpChange: 0, livelihoodChange: -8, ecologyChange: 0, businessChange: 0,
        bossFavorChange: -10,
        description: '"私了"方案被拒绝并被网络曝光，事件升级为重大舆论危机，被要求上级介入处置。',
      },
    ],
  },
  // ── 环境生态 ──────────────────────────────────────────────
  {
    type: 'disaster',
    title: '突发环境污染举报',
    description: '环保公益组织曝光辖区某工业园区内多家企业长期夜间非法排污，附近多个村庄饮用水源被检出严重超标，省生态环境厅官方媒体账号已转发了相关报道，要求调查核实。',
    choices: [
      {
        text: '立即成立联合调查组，对涉事企业全面停产检查',
        riskTag: 'best',
        meritChange: 22, moralChange: 12, gdpChange: -5, livelihoodChange: 5, ecologyChange: 10, businessChange: -5,
        bossFavorChange: 5,
        description: '重拳整治赢得生态文明建设形象，省厅通报表扬，营商环境短期受损但长期获益。',
      },
      {
        text: '开展专项整治行动，分批限期整改',
        riskTag: 'low',
        meritChange: 10, moralChange: 5, gdpChange: -3, livelihoodChange: 3, ecologyChange: 5, businessChange: -3,
        description: '整改分批推进，排污问题逐步改善，但整体进度偏慢，受到一定批评。',
      },
      {
        text: '以维护企业正常生产经营为由，拒绝全面停产',
        riskTag: 'high',
        meritChange: -20, moralChange: -15, gdpChange: 0, livelihoodChange: -8, ecologyChange: -15, businessChange: -5,
        bossFavorChange: -10,
        description: '包庇企业的态度引发强烈谴责，省厅专项督察进驻，形成重大环保典型问题。',
      },
    ],
  },
];

// ============================================================
// 辅助函数：筛选事件
// ============================================================

/**
 * 根据玩家职级和城市名称获取适合的随机事件
 * - 优先从适合当前职级/地域的事件池中随机选取
 * - 沿海城市加入沿海特色事件，内陆/北方城市加入对应事件
 * - 事件池按 (rankLevel, regionType) 缓存，避免每次触发都重新 filter
 */
const _eventPoolCache = new Map<string, EventTemplate[]>();

function buildEventPool(rankLevel: number, regionType: ReturnType<typeof getCityRegionType>): EventTemplate[] {
  const cacheKey = `${rankLevel}:${regionType}`;
  const cached = _eventPoolCache.get(cacheKey);
  if (cached) return cached;

  let pool: EventTemplate[] = EVENT_TEMPLATES.filter(e =>
    (e.rankMin ?? 1) <= rankLevel && (e.rankMax ?? 16) >= rankLevel
  );

  if (regionType === 'coastal') {
    const coastalPool = COASTAL_EVENT_TEMPLATES.filter(e =>
      (e.rankMin ?? 1) <= rankLevel && (e.rankMax ?? 16) >= rankLevel
    );
    pool = [...pool, ...coastalPool, ...coastalPool];
  } else if (regionType === 'north') {
    const northPool = INLAND_EVENT_TEMPLATES.filter(e =>
      (e.regionType === 'inland' || e.regionType === 'north') &&
      (e.rankMin ?? 1) <= rankLevel && (e.rankMax ?? 16) >= rankLevel
    );
    pool = [...pool, ...northPool, ...northPool];
  } else {
    const inlandPool = INLAND_EVENT_TEMPLATES.filter(e =>
      e.regionType === 'inland' &&
      (e.rankMin ?? 1) <= rankLevel && (e.rankMax ?? 16) >= rankLevel
    );
    pool = [...pool, ...inlandPool, ...inlandPool];
  }

  const rankPool = RANK_SPECIAL_EVENT_TEMPLATES.filter(e =>
    (e.rankMin ?? 1) <= rankLevel && (e.rankMax ?? 16) >= rankLevel
  );
  if (rankPool.length > 0) {
    pool = [...pool, ...rankPool, ...rankPool];
  }

  // 通用深化事件（增加游戏深度）
  const enhancedPool = ENHANCED_EVENT_TEMPLATES.filter(e =>
    (e.rankMin ?? 1) <= rankLevel && (e.rankMax ?? 16) >= rankLevel
  );
  if (enhancedPool.length > 0) {
    pool = [...pool, ...enhancedPool];
  }

  if (pool.length === 0) pool = [EVENT_TEMPLATES[0]];

  _eventPoolCache.set(cacheKey, pool);
  return pool;
}

/** 获取重大危机事件（rank8+） */
export function getMajorCrisisEvent(rankLevel: number): EventTemplate {
  const eligible = MAJOR_CRISIS_TEMPLATES.filter(e =>
    (e.rankMin ?? 1) <= rankLevel && (e.rankMax ?? 16) >= rankLevel
  );
  const pool = eligible.length > 0 ? eligible : MAJOR_CRISIS_TEMPLATES;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getRandomEventFiltered(rankLevel: number, cityName: string): EventTemplate {
  const regionType = getCityRegionType(cityName);
  const pool = buildEventPool(rankLevel, regionType);
  return pool[Math.floor(Math.random() * pool.length)];
}

/**
 * 旧版getRandomEvent（兼容性保留），不区分职级/地域
 */
export function getRandomEvent(): EventTemplate {
  return getRandomEventFiltered(1, '');
}

/**
 * 根据chainId获取链式后续事件
 */
export function getChainEvent(chainId: string): EventTemplate | null {
  const allEvents = [...EVENT_TEMPLATES, ...COASTAL_EVENT_TEMPLATES, ...INLAND_EVENT_TEMPLATES, ...RANK_SPECIAL_EVENT_TEMPLATES, ...ENHANCED_EVENT_TEMPLATES, ...MAJOR_CRISIS_TEMPLATES];
  return allEvents.find(e => e.chainId === chainId) ?? null;
}
