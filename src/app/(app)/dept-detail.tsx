// 部门子页面 - 通用模板，支持十四大部门（含信访办+组织部）

import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { DossierCode } from '@/components/DetailDecor';
import { StatBar } from '@/components/StatBar';
import { F } from '@/lib/ds';
import { useGame } from '@/ctx/GameContext';
import { archiveCalendarEntry, batchAssessSubordinates, recordFundChange, fillDeptStaff, generateImmediateEnterprises, getBuildProjects, getEnterprises, getPersonnelCandidates, getPetitionEvents, getSubordinates, inspectEnterprise, optimizeBusinessService, processPetitionEvent, promoteSubordinate, regulateEnterprise } from '@/db/gameApi';
import type { BuildProject, DeptKey, Enterprise, PetitionEvent, Subordinate } from '@/types/game';
import { DEPT_CONFIG, gameDaysToDate, getDeptNameByRank, getDeptStaffQuota, getSubAvatarEmoji, SUB_LEVEL_NAMES } from '@/types/game';

// 每个部门可执行的施政行动
type PolicyAction = {
  id: string;
  title: string;
  desc: string;
  cost: number; // 政绩消耗
  effect: Partial<{
    cityGdp: number;
    cityLivelihood: number;
    cityEcology: number;
    cityBusiness: number;
    policeForce: number;
    securityIndex: number;
    moralValue: number;
    meritPoints: number;
    bossFavor: number;
    fundBalance: number; // 城市资金变化（万元，正=增收，负=支出）
    taxRevenue: number;  // 税收变化
  }>;
  cooldownDays: number; // 冷却天数（游戏内）
  tag?: string; // 行动标签（如"自动""月度"）
};

const DEPT_POLICIES: Record<DeptKey, PolicyAction[]> = {
  police: [
    {
      id: 'p1', title: '扫黄打非专项行动',
      desc: '集中警力开展扫黄打非行动，严厉打击黄赌毒，净化社会风气',
      cost: 15, cooldownDays: 60,
      effect: { securityIndex: 10, cityLivelihood: 5, meritPoints: 18, bossFavor: 2 },
      tag: '月度可开展',
    },
    {
      id: 'p2', title: '治安集中整治',
      desc: '部署警力开展治安专项整治，震慑违法犯罪活动',
      cost: 20, cooldownDays: 90,
      effect: { securityIndex: 8, cityLivelihood: 3, meritPoints: 15 },
    },
    {
      id: 'p3', title: '社区警务站建设',
      desc: '在居民小区设立警务工作站，方便群众就近报警求助',
      cost: 25, cooldownDays: 180,
      effect: { cityLivelihood: 7, securityIndex: 4, meritPoints: 12, bossFavor: 1 },
    },
    {
      id: 'p4', title: '增购警用装备',
      desc: '申请专项经费采购先进警用装备，提升综合警力',
      cost: 30, cooldownDays: 180,
      effect: { policeForce: 20, securityIndex: 5, fundBalance: -30 },
    },
    {
      id: 'p5', title: '反电信诈骗专项行动',
      desc: '联合通信运营商开展反电信网络诈骗宣传与打击，保护群众财产安全',
      cost: 18, cooldownDays: 90,
      effect: { securityIndex: 6, cityLivelihood: 4, meritPoints: 14, bossFavor: 1 },
      tag: '民心工程',
    },
    {
      id: 'p6', title: '交通违法专项整治',
      desc: '在主要路口集中部署警力，严查超速、闯红灯等交通违法行为',
      cost: 12, cooldownDays: 60,
      effect: { securityIndex: 5, cityLivelihood: 3, meritPoints: 10, fundBalance: 20 },
      tag: '罚款收入',
    },
    {
      id: 'p7', title: '警察职业技能大练兵',
      desc: '组织全局警务人员参加执法规范化技能培训，提升整体警务水平',
      cost: 22, cooldownDays: 120,
      effect: { policeForce: 15, meritPoints: 12, bossFavor: 2 },
      tag: '能力提升',
    },
  ],
  ndrc: [
    {
      id: 'n1', title: '招商引资大会',
      desc: '主办招商引资推介会，吸引外部资本入驻，增加城市税收来源',
      cost: 25, cooldownDays: 90,
      effect: { cityGdp: 6, cityBusiness: 6, meritPoints: 20, taxRevenue: 5, fundBalance: 50 },
      tag: '增加税收',
    },
    {
      id: 'n2', title: '引进重点企业',
      desc: '定向谈判引进行业龙头企业落地投资',
      cost: 35, cooldownDays: 180,
      effect: { cityGdp: 12, cityBusiness: 8, meritPoints: 25, bossFavor: 3, taxRevenue: 10, fundBalance: 120 },
      tag: '高效益',
    },
    {
      id: 'n3', title: '产业结构调整',
      desc: '推动传统产业转型升级，发展高新技术产业',
      cost: 40, cooldownDays: 200,
      effect: { cityGdp: 8, cityBusiness: 10, meritPoints: 18 },
    },
    {
      id: 'n4', title: '五年发展规划编制',
      desc: '组织专家团队编制城市五年经济社会发展规划，为城市建设提供顶层设计',
      cost: 30, cooldownDays: 365,
      effect: { cityGdp: 5, cityBusiness: 5, meritPoints: 22, bossFavor: 3 },
      tag: '五年规划',
    },
    {
      id: 'n5', title: '价格监管专项行动',
      desc: '对重要民生商品价格开展专项督查，打击哄抬物价行为',
      cost: 15, cooldownDays: 90,
      effect: { cityLivelihood: 5, meritPoints: 12, bossFavor: 1 },
      tag: '民生保障',
    },
    {
      id: 'n6', title: '营商环境评估报告',
      desc: '委托第三方机构开展全市营商环境评估，形成专项报告并推动整改',
      cost: 20, cooldownDays: 180,
      effect: { cityBusiness: 8, meritPoints: 15, bossFavor: 2 },
      tag: '环境优化',
    },
  ],
  finance: [
    {
      id: 'f1', title: '优化财政支出',
      desc: '精简行政开支，压缩"三公经费"，资金向民生倾斜',
      cost: 20, cooldownDays: 90,
      effect: { cityLivelihood: 5, meritPoints: 12, fundBalance: 30 },
    },
    {
      id: 'f2', title: '发行专项债券',
      desc: '发行政府专项债为基础设施筹资，撬动社会投资',
      cost: 35, cooldownDays: 180,
      effect: { cityGdp: 8, cityBusiness: 4, meritPoints: 18, fundBalance: 200 },
    },
    {
      id: 'f3', title: '减税降费措施',
      desc: '出台一揽子减税降费政策，降低企业经营负担',
      cost: 28, cooldownDays: 150,
      effect: { cityBusiness: 10, cityGdp: 4, meritPoints: 15, bossFavor: 2, fundBalance: -20 },
    },
    {
      id: 'f4', title: '预算绩效全面评价',
      desc: '对各部门年度预算执行情况开展绩效评价，推进节约型政府建设',
      cost: 18, cooldownDays: 365,
      effect: { meritPoints: 18, bossFavor: 3, fundBalance: 40 },
      tag: '年度考核',
    },
    {
      id: 'f5', title: '财政贴息支持中小企业',
      desc: '向符合条件的中小企业提供贷款贴息，降低融资成本，激活市场活力',
      cost: 30, cooldownDays: 180,
      effect: { cityGdp: 5, cityBusiness: 8, meritPoints: 14, fundBalance: -50 },
      tag: '助企纾困',
    },
    {
      id: 'f6', title: '惠民补贴直达发放',
      desc: '通过财政直达机制将民生补贴精准拨付至困难群众账户',
      cost: 25, cooldownDays: 120,
      effect: { cityLivelihood: 7, meritPoints: 14, bossFavor: 2, fundBalance: -60 },
      tag: '民生保障',
    },
  ],
  urban: [
    {
      id: 'u1', title: '老旧小区改造',
      desc: '推进老旧小区整体改造提升，改善居民居住条件',
      cost: 30, cooldownDays: 180,
      effect: { cityLivelihood: 8, cityGdp: 4, meritPoints: 18, fundBalance: -80 },
    },
    {
      id: 'u2', title: '市政道路升级',
      desc: '对主干道路进行修缮拓宽，提升城市通行能力',
      cost: 35, cooldownDays: 200,
      effect: { cityGdp: 6, cityBusiness: 6, meritPoints: 15, fundBalance: -100 },
    },
    {
      id: 'u3', title: '保障性住房开工',
      desc: '启动经济适用房和廉租房建设，解决居民住房难题',
      cost: 40, cooldownDays: 240,
      effect: { cityLivelihood: 10, meritPoints: 20, bossFavor: 3, fundBalance: -120 },
    },
    {
      id: 'u4', title: '城市地下管网改造',
      desc: '对老旧供水、排水、燃气管网进行全面改造更新，消除城市安全隐患',
      cost: 45, cooldownDays: 300,
      effect: { cityLivelihood: 6, cityBusiness: 4, meritPoints: 16, fundBalance: -130 },
      tag: '基础设施',
    },
    {
      id: 'u5', title: '城市公园绿道建设',
      desc: '新建、改建城市公园绿地与健身步道，提升城市宜居品质',
      cost: 28, cooldownDays: 180,
      effect: { cityLivelihood: 7, cityEcology: 5, meritPoints: 14, fundBalance: -70 },
      tag: '宜居提升',
    },
    {
      id: 'u6', title: '智慧城市建设试点',
      desc: '引入智慧政务、智慧交通、智慧社区系统，提升城市管理信息化水平',
      cost: 50, cooldownDays: 365,
      effect: { cityGdp: 8, cityBusiness: 10, meritPoints: 22, bossFavor: 3, fundBalance: -150 },
      tag: '数字政府',
    },
  ],
  education: [
    {
      id: 'e1', title: '优质教师引进',
      desc: '面向全国发布引才政策，吸引高水平师资来任教',
      cost: 25, cooldownDays: 120,
      effect: { cityLivelihood: 7, meritPoints: 15, bossFavor: 2, fundBalance: -40 },
    },
    {
      id: 'e2', title: '新建中小学校',
      desc: '补充义务教育阶段学位供给，缓解入学压力',
      cost: 40, cooldownDays: 240,
      effect: { cityLivelihood: 10, meritPoints: 22, fundBalance: -150 },
    },
    {
      id: 'e3', title: '职业技能培训',
      desc: '组织开展农村劳动力职业技能提升培训班',
      cost: 15, cooldownDays: 90,
      effect: { cityGdp: 4, cityLivelihood: 4, meritPoints: 10 },
      tag: '促就业',
    },
    {
      id: 'e4', title: '教育信息化推进',
      desc: '为全市中小学配置多媒体教学设备，建设数字化校园',
      cost: 35, cooldownDays: 200,
      effect: { cityLivelihood: 6, cityBusiness: 3, meritPoints: 16, fundBalance: -90 },
      tag: '教育现代化',
    },
    {
      id: 'e5', title: '学前教育扩容',
      desc: '新增普惠性幼儿园学位，解决"入园难、入园贵"问题',
      cost: 30, cooldownDays: 180,
      effect: { cityLivelihood: 8, meritPoints: 14, bossFavor: 2, fundBalance: -80 },
      tag: '惠民工程',
    },
    {
      id: 'e6', title: '校园安全专项整治',
      desc: '对全市学校开展安全隐患排查，完善门卫制度与应急预案',
      cost: 12, cooldownDays: 90,
      effect: { cityLivelihood: 4, meritPoints: 10, bossFavor: 1 },
      tag: '安全保障',
    },
  ],
  health: [
    {
      id: 'h1', title: '基层卫生所建设',
      desc: '在镇村投资建设标准化卫生所，夯实基层医疗',
      cost: 28, cooldownDays: 150,
      effect: { cityLivelihood: 8, meritPoints: 16, fundBalance: -60 },
    },
    {
      id: 'h2', title: '医疗设备购置',
      desc: '为县医院购置先进诊疗仪器，提升医疗服务水平',
      cost: 35, cooldownDays: 180,
      effect: { cityLivelihood: 6, meritPoints: 14, bossFavor: 2, fundBalance: -80 },
    },
    {
      id: 'h3', title: '全民健康体检',
      desc: '为辖区居民提供一年一次免费健康体检',
      cost: 22, cooldownDays: 365,
      effect: { cityLivelihood: 5, meritPoints: 12, bossFavor: 1, fundBalance: -30 },
    },
    {
      id: 'h4', title: '家庭医生签约推广',
      desc: '推进家庭医生签约服务，让居民享有个性化健康管理',
      cost: 18, cooldownDays: 180,
      effect: { cityLivelihood: 6, meritPoints: 13, bossFavor: 2 },
      tag: '医改亮点',
    },
    {
      id: 'h5', title: '公共卫生应急演练',
      desc: '组织全市卫生系统开展突发公共卫生事件应急演练，提升应急响应能力',
      cost: 15, cooldownDays: 180,
      effect: { cityLivelihood: 3, meritPoints: 10, bossFavor: 1 },
      tag: '应急管理',
    },
    {
      id: 'h6', title: '中医药传承发展行动',
      desc: '扶持中医医院和基层中医诊所建设，推广中医药适宜技术应用',
      cost: 25, cooldownDays: 200,
      effect: { cityLivelihood: 7, meritPoints: 14, fundBalance: -50 },
      tag: '文化传承',
    },
  ],
  ecology: [
    {
      id: 'ec1', title: '环保专项罚款整治',
      desc: '开展环保专项执法，对违规排污企业依法处以罚款',
      cost: 20, cooldownDays: 60,
      effect: { cityEcology: 10, meritPoints: 18, bossFavor: 2, fundBalance: 80 },
      tag: '增加罚款收入',
    },
    {
      id: 'ec2', title: '关停污染企业',
      desc: '坚决关停长期不达标的高污染、高耗能企业',
      cost: 30, cooldownDays: 180,
      effect: { cityEcology: 12, meritPoints: 15, cityGdp: -3, cityBusiness: -2 },
    },
    {
      id: 'ec3', title: '绿化造林工程',
      desc: '启动城乡大规模植树造林和生态修复工程',
      cost: 25, cooldownDays: 150,
      effect: { cityEcology: 8, meritPoints: 14, bossFavor: 2, fundBalance: -50 },
    },
    {
      id: 'ec4', title: '清洁能源推广',
      desc: '补贴居民和企业安装太阳能、风能等清洁能源',
      cost: 35, cooldownDays: 200,
      effect: { cityEcology: 6, cityGdp: 3, meritPoints: 16, fundBalance: -60 },
    },
    {
      id: 'ec5', title: '河流水质专项治理',
      desc: '对辖区主要河流开展清淤疏浚和水质达标攻坚行动',
      cost: 40, cooldownDays: 240,
      effect: { cityEcology: 10, cityLivelihood: 4, meritPoints: 18, fundBalance: -100 },
      tag: '碧水行动',
    },
    {
      id: 'ec6', title: '垃圾分类全面推广',
      desc: '在全市推进生活垃圾强制分类，建立分类投放、收集、运输、处置体系',
      cost: 22, cooldownDays: 180,
      effect: { cityEcology: 6, cityLivelihood: 3, meritPoints: 12, fundBalance: -40 },
      tag: '低碳生活',
    },
    {
      id: 'ec7', title: '大气污染防治攻坚',
      desc: '针对重污染天气开展应急减排，推进工业企业超低排放改造',
      cost: 30, cooldownDays: 120,
      effect: { cityEcology: 8, cityLivelihood: 3, meritPoints: 14, bossFavor: 2 },
      tag: '蓝天行动',
    },
  ],
  market: [
    {
      id: 'm1', title: '食品安全大检查',
      desc: '开展食品安全专项整治，守护群众"舌尖上的安全"',
      cost: 18, cooldownDays: 90,
      effect: { cityLivelihood: 5, meritPoints: 10, bossFavor: 1 },
    },
    {
      id: 'm2', title: '优化营业执照审批',
      desc: '推行"一窗通办"改革，压缩营业执照审批时限',
      cost: 22, cooldownDays: 120,
      effect: { cityBusiness: 8, meritPoints: 14 },
    },
    {
      id: 'm3', title: '打假打劣专项行动',
      desc: '开展打击假冒伪劣商品专项执法，净化市场秩序',
      cost: 20, cooldownDays: 120,
      effect: { cityBusiness: 6, cityLivelihood: 4, meritPoints: 12 },
    },
    {
      id: 'm4', title: '反垄断专项调查',
      desc: '对涉嫌垄断经营的市场主体立案调查，维护市场公平竞争秩序',
      cost: 25, cooldownDays: 180,
      effect: { cityBusiness: 10, meritPoints: 16, fundBalance: 50 },
      tag: '规范市场',
    },
    {
      id: 'm5', title: '消费者权益保护月',
      desc: '联合多部门开展"3·15"消费者权益保护系列活动',
      cost: 15, cooldownDays: 365,
      effect: { cityLivelihood: 6, cityBusiness: 4, meritPoints: 12, bossFavor: 1 },
      tag: '年度一次',
    },
    {
      id: 'm6', title: '网络市场专项整治',
      desc: '打击电商平台刷单炒信、虚假宣传等违规行为，净化线上消费环境',
      cost: 20, cooldownDays: 150,
      effect: { cityBusiness: 7, cityLivelihood: 3, meritPoints: 13 },
      tag: '数字监管',
    },
  ],
  agriculture: [
    {
      id: 'ag1', title: '高标准农田改造',
      desc: '推进农田水利设施建设和土地平整改良工程',
      cost: 35, cooldownDays: 200,
      effect: { cityGdp: 6, cityLivelihood: 5, meritPoints: 18, fundBalance: -90 },
    },
    {
      id: 'ag2', title: '农业补贴发放',
      desc: '向种粮大户和农业合作社发放政府专项补贴',
      cost: 25, cooldownDays: 365,
      effect: { cityLivelihood: 7, meritPoints: 13, bossFavor: 2, fundBalance: -60 },
    },
    {
      id: 'ag3', title: '农村电商扶持',
      desc: '建设农村电商服务中心，打通农产品上行销售渠道',
      cost: 20, cooldownDays: 150,
      effect: { cityGdp: 5, cityBusiness: 5, meritPoints: 12, taxRevenue: 2, fundBalance: 20 },
    },
    {
      id: 'ag4', title: '农村人居环境整治',
      desc: '推进农村厕所革命、垃圾分类、污水治理，建设美丽乡村',
      cost: 30, cooldownDays: 180,
      effect: { cityLivelihood: 8, cityEcology: 5, meritPoints: 16, bossFavor: 2, fundBalance: -70 },
      tag: '美丽乡村',
    },
    {
      id: 'ag5', title: '粮食安全专项行动',
      desc: '抓好粮食生产，落实耕地保护制度，确保粮食安全',
      cost: 22, cooldownDays: 180,
      effect: { cityGdp: 4, cityLivelihood: 6, meritPoints: 15, bossFavor: 3 },
      tag: '粮食安全',
    },
    {
      id: 'ag6', title: '农业科技推广服务',
      desc: '选派农技专家下乡指导，推广良种良法，提升农业科技水平',
      cost: 18, cooldownDays: 120,
      effect: { cityGdp: 3, cityLivelihood: 4, meritPoints: 11, bossFavor: 1 },
      tag: '科技兴农',
    },
  ],
  personnel: [
    {
      id: 'per1', title: '干部素质培训班',
      desc: '组织在职干部参加党校学习和能力培训，提升整体素质',
      cost: 20, cooldownDays: 90,
      effect: { meritPoints: 15, bossFavor: 2 },
      tag: '全员培训',
    },
    {
      id: 'per2', title: '年度绩效考核',
      desc: '对各部门干部开展系统绩效考核，奖优罚劣',
      cost: 15, cooldownDays: 365,
      effect: { meritPoints: 20, bossFavor: 3 },
      tag: '年度一次',
    },
    {
      id: 'per3', title: '选拔优秀年轻干部',
      desc: '面向基层选拔优秀年轻干部，充实干部队伍',
      cost: 25, cooldownDays: 180,
      effect: { meritPoints: 18, cityGdp: 2, bossFavor: 2 },
    },
    {
      id: 'per4', title: '公务员招录考试',
      desc: '组织年度公务员招录考试，为机关单位补充新鲜血液',
      cost: 20, cooldownDays: 365,
      effect: { cityGdp: 2, cityLivelihood: 3, meritPoints: 15, bossFavor: 1 },
      tag: '年度招录',
    },
    {
      id: 'per5', title: '人才引进奖励计划',
      desc: '出台高层次人才引进政策，给予住房和科研经费补贴，吸引人才落户',
      cost: 35, cooldownDays: 180,
      effect: { cityGdp: 4, cityBusiness: 5, meritPoints: 16, bossFavor: 2, fundBalance: -80 },
      tag: '人才战略',
    },
    {
      id: 'per6', title: '岗位职级晋升评定',
      desc: '开展年度干部考核与职级晋升评定工作，激励干事创业热情',
      cost: 15, cooldownDays: 365,
      effect: { meritPoints: 20, bossFavor: 3 },
      tag: '年度考核',
    },
  ],
  invest: [
    {
      id: 'inv1', title: '工业园区招商推介',
      desc: '举办招商推介会，向全国500强企业发出入驻邀请',
      cost: 25, cooldownDays: 90,
      effect: { cityGdp: 8, cityBusiness: 8, meritPoints: 20, taxRevenue: 5, fundBalance: 80 },
      tag: '季度可开展',
    },
    {
      id: 'inv2', title: '生态旅游开发洽谈',
      desc: '引进文旅企业开发绿色生态旅游资源，促进旅游收入',
      cost: 20, cooldownDays: 120,
      effect: { cityEcology: 4, cityBusiness: 5, meritPoints: 15, taxRevenue: 3, fundBalance: 50 },
    },
    {
      id: 'inv3', title: '高新技术企业引进',
      desc: '面向头部科技企业开展精准招商，引进高技术产业项目',
      cost: 35, cooldownDays: 180,
      effect: { cityGdp: 12, cityBusiness: 10, meritPoints: 28, taxRevenue: 10, fundBalance: 200 },
      tag: '高收益',
    },
    {
      id: 'inv4', title: '外资企业洽谈',
      desc: '赴境外参加经贸交流活动，吸引外资企业落地',
      cost: 40, cooldownDays: 240,
      effect: { cityGdp: 15, cityBusiness: 12, meritPoints: 35, taxRevenue: 15, fundBalance: 300 },
      tag: '外资引进',
    },
    {
      id: 'inv5', title: '营商环境优化行动',
      desc: '简化外来投资审批流程，建立企业诉求快速响应机制',
      cost: 22, cooldownDays: 150,
      effect: { cityBusiness: 8, cityGdp: 3, meritPoints: 14, bossFavor: 2 },
      tag: '投资便利',
    },
    {
      id: 'inv6', title: '产业链集群招引',
      desc: '围绕主导产业开展上下游配套企业集群招引，打造产业生态',
      cost: 38, cooldownDays: 200,
      effect: { cityGdp: 10, cityBusiness: 9, meritPoints: 24, taxRevenue: 8, fundBalance: 150 },
      tag: '产业集群',
    },
  ],
  tax: [
    {
      id: 'tax1', title: '重点企业税收专项清缴',
      desc: '对辖区重点企业开展税务稽查，清缴欠税',
      cost: 15, cooldownDays: 90,
      effect: { meritPoints: 12, fundBalance: 100, taxRevenue: 8 },
      tag: '增收',
    },
    {
      id: 'tax2', title: '纳税服务优化',
      desc: '推进税务服务数字化，简化申报流程，吸引更多企业纳税',
      cost: 20, cooldownDays: 180,
      effect: { cityBusiness: 5, meritPoints: 15, fundBalance: 60 },
    },
    {
      id: 'tax3', title: '税务稽查专项行动',
      desc: '集中开展税务稽查行动，打击偷逃税行为，维护税收秩序',
      cost: 25, cooldownDays: 120,
      effect: { meritPoints: 18, fundBalance: 150, taxRevenue: 12 },
      tag: '专项执法',
    },
    {
      id: 'tax4', title: '税收营商环境改革',
      desc: '推行增值税留抵退税、研发费用加计扣除等惠企税收政策',
      cost: 22, cooldownDays: 180,
      effect: { cityBusiness: 7, cityGdp: 3, meritPoints: 13, bossFavor: 2, fundBalance: -30 },
      tag: '惠企政策',
    },
    {
      id: 'tax5', title: '电子税务局上线',
      desc: '全面推广网上办税、掌上办税，实现纳税"零跑路"',
      cost: 28, cooldownDays: 365,
      effect: { cityBusiness: 9, meritPoints: 16, bossFavor: 2, fundBalance: -40 },
      tag: '数字税务',
    },
  ],
  petition: [
    {
      id: 'pet1', title: '集中信访化解专项行动',
      desc: '集中力量化解一批长期未解决的信访积案，维护社会稳定',
      cost: 20, cooldownDays: 90,
      effect: { meritPoints: 18, bossFavor: 2, cityLivelihood: 3 },
      tag: '维稳',
    },
    {
      id: 'pet2', title: '矛盾纠纷调解月',
      desc: '开展矛盾纠纷调解专项活动，将矛盾化解在基层，防止激化上访',
      cost: 15, cooldownDays: 120,
      effect: { meritPoints: 12, bossFavor: 1, cityLivelihood: 4 },
    },
    {
      id: 'pet3', title: '畅通信访渠道建设',
      desc: '完善网上信访、电话信访、领导接访等多元信访渠道，提升群众满意度',
      cost: 18, cooldownDays: 180,
      effect: { cityLivelihood: 5, meritPoints: 14, bossFavor: 2 },
      tag: '服务提升',
    },
    {
      id: 'pet4', title: '重点人员排摸管控',
      desc: '对有反复上访倾向的重点人员开展走访和关怀，从源头化解信访隐患',
      cost: 22, cooldownDays: 150,
      effect: { meritPoints: 16, bossFavor: 3, cityLivelihood: 2 },
      tag: '基层治理',
    },
    {
      id: 'pet5', title: '领导干部接访日',
      desc: '建立县市领导定期接访制度，直接听取群众诉求，提升群众信任度',
      cost: 10, cooldownDays: 30,
      effect: { meritPoints: 10, bossFavor: 2, cityLivelihood: 3 },
      tag: '月度接访',
    },
    {
      id: 'pet6', title: '信访积案专项化解攻坚',
      desc: '对超过两年未化解的重大积案开展专项攻坚，彻底消除信访积压',
      cost: 30, cooldownDays: 270,
      effect: { meritPoints: 25, bossFavor: 4, cityLivelihood: 6 },
      tag: '重大攻坚',
    },
  ],
  organization: [
    {
      id: 'org1', title: '干部年度考评',
      desc: '组织开展干部年度综合考核，以考促改，促进干部队伍建设',
      cost: 15, cooldownDays: 365,
      effect: { meritPoints: 20, bossFavor: 3 },
      tag: '年度考核',
    },
    {
      id: 'org2', title: '后备干部名单遴选',
      desc: '从各部门科级干部中遴选优秀后备人才，建立后备干部库',
      cost: 18, cooldownDays: 180,
      effect: { meritPoints: 15, bossFavor: 2 },
      tag: '人才培养',
    },
    {
      id: 'org3', title: '党性教育专题培训',
      desc: '组织科处级干部参加党性教育专题培训班，筑牢理想信念',
      cost: 12, cooldownDays: 120,
      effect: { meritPoints: 12, bossFavor: 2, cityLivelihood: 2 },
      tag: '培训',
    },
    {
      id: 'org4', title: '优秀干部表彰大会',
      desc: '召开表彰大会，对年度考核优秀干部进行表彰奖励，激发干事活力',
      cost: 20, cooldownDays: 365,
      effect: { meritPoints: 18, bossFavor: 4, cityLivelihood: 3 },
      tag: '表彰激励',
    },
    {
      id: 'org5', title: '廉政教育专项巡讲',
      desc: '邀请纪检监察机关开展廉政专题巡讲，强化干部廉洁从政意识',
      cost: 10, cooldownDays: 90,
      effect: { meritPoints: 10, bossFavor: 2, moralValue: 3 },
      tag: '廉政建设',
    },
    {
      id: 'org6', title: '干部交流挂职锻炼',
      desc: '选派优秀中青年干部赴先进地区挂职锻炼，提升干部视野与能力',
      cost: 24, cooldownDays: 180,
      effect: { meritPoints: 16, bossFavor: 3, cityGdp: 2 },
      tag: '干部锻炼',
    },
  ],
};


function EffectTag({ label, value }: { label: string; value: number }) {
  const color = value > 0 ? '#2a7a3b' : '#A62121';
  const prefix = value > 0 ? '+' : '';
  return (
    <View style={{ backgroundColor: value > 0 ? '#e8f5e9' : '#ffebee', paddingHorizontal: 8, paddingVertical: 3, marginRight: 5, marginBottom: 4 }}>
      <Text style={{ fontSize: 10, color, fontWeight: '600' }}>{label}{prefix}{value}</Text>
    </View>
  );
}

export default function DepartmentScreen() {
  const { type } = useLocalSearchParams<{ type: string }>();
  const router = useRouter();
  const { save, updateGameSave, spendFund } = useGame();
  const [subordinates, setSubordinates] = useState<Subordinate[]>([]);
  const [enterprises, setEnterprises] = useState<Enterprise[]>([]);
  const [personnelCandidates, setPersonnelCandidates] = useState<Subordinate[]>([]);
  const [petitionEvents, setPetitionEvents] = useState<PetitionEvent[]>([]);
  const [buildProjects, setBuildProjects] = useState<BuildProject[]>([]);
  const [feedback, setFeedback] = useState('');
  const [executedToday, setExecutedToday] = useState<Set<string>>(new Set());
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [marketActionLoading, setMarketActionLoading] = useState<string | null>(null);
  const [onekeyLoading, setOnekeyLoading] = useState(false);
  const [batchAllLoading, setBatchAllLoading] = useState(false);
  // 深度管理面板状态
  const [policeActionLoading, setPoliceActionLoading] = useState<string | null>(null);
  const [ndrcProjectIdx, setNdrcProjectIdx] = useState(0);
  const [financeSliders, setFinanceSliders] = useState({ livelihood: 35, infrastructure: 30, education: 20, admin: 15 });
  const [financeApplyLoading, setFinanceApplyLoading] = useState(false);
  const [ecologyInspectLoading, setEcologyInspectLoading] = useState<string | null>(null);

  const deptKey = type as DeptKey;
  const cfg = DEPT_CONFIG[deptKey];
  const rankLevel = save?.rankLevel ?? 1;
  const deptDisplayName = getDeptNameByRank(deptKey, rankLevel);
  const staffQuota = getDeptStaffQuota(rankLevel);
  // 人事局额外追加人事考试/培训行动（已迁移到 personnel 部门）
  const policies = DEPT_POLICIES[deptKey] ?? [];

  // 县长（5级）以上可以任命，以下为申请配合模式
  const canAppoint = (save?.rankLevel ?? 0) >= 5;

  useFocusEffect(
    useCallback(() => {
      if (!save) return;
      getSubordinates(save.id).then(allSubs => {
        const deptSubs = allSubs.filter(s => s.appointedDept === deptKey);
        setSubordinates(deptSubs);

        // 若该部门有正职但科员不足2人，自动补充
        const hasHead = deptSubs.some(s => s.deptPosition === 'head');
        const staffCount = deptSubs.filter(s => s.deptPosition === 'staff').length;
        if (hasHead && staffCount < 2) {
          fillDeptStaff(save.id, save.userId, deptKey).then(added => {
            if (added > 0) {
              getSubordinates(save.id).then(fresh => {
                setSubordinates(fresh.filter(s => s.appointedDept === deptKey));
              });
            }
          });
        }
      });
      if (deptKey === 'invest' || deptKey === 'market') {
        getEnterprises(save.id).then(setEnterprises);
      }
      if (deptKey === 'personnel') {
        getPersonnelCandidates(save.id).then(setPersonnelCandidates);
      }
      if (deptKey === 'petition') {
        getPetitionEvents(save.id).then(setPetitionEvents);
      }
      if (deptKey === 'urban') {
        getBuildProjects(save.id).then(setBuildProjects);
      }
    }, [save?.id, deptKey])
  );

  const handleExecutePolicy = async (action: PolicyAction) => {
    if (!save) return;
    if (executedToday.has(action.id)) {
      setFeedback('本次操作已执行，请等待冷却后再试');
      setTimeout(() => setFeedback(''), 2000);
      return;
    }

    // 资金可用性检查：若行动需要支出且余额不足，给出明确提示
    const fundCost = action.effect.fundBalance ?? 0;
    if (fundCost < 0 && (save.fundBalance ?? 0) < Math.abs(fundCost)) {
      // 权威余额以本地库为准（QA 或外部调整可能未同步到 React 状态）
      setFeedback(`资金不足，本行动需 ${Math.abs(fundCost)} 万，当前余额 ${Math.floor(save.fundBalance ?? 0)} 万`);
      setTimeout(() => setFeedback(''), 3000);
      return;
    }

    // 执行效果
    const updates: Parameters<typeof updateGameSave>[0] = {};
    const fx = action.effect;
    if (fx.cityGdp) updates.cityGdp = Math.max(0, Math.min(100, save.cityGdp + fx.cityGdp));
    if (fx.cityLivelihood) updates.cityLivelihood = Math.max(0, Math.min(100, save.cityLivelihood + fx.cityLivelihood));
    if (fx.cityEcology) updates.cityEcology = Math.max(0, Math.min(100, save.cityEcology + fx.cityEcology));
    if (fx.cityBusiness) updates.cityBusiness = Math.max(0, Math.min(100, save.cityBusiness + fx.cityBusiness));
    if (fx.securityIndex) updates.securityIndex = Math.max(0, Math.min(100, save.securityIndex + fx.securityIndex));
    if (fx.policeForce) updates.policeForce = Math.max(0, save.policeForce + fx.policeForce);
    if (fx.meritPoints) updates.meritPoints = save.meritPoints + (fx.meritPoints ?? 0);
    if (fx.bossFavor) updates.bossFavor = Math.max(0, Math.min(100, save.bossFavor + (fx.bossFavor ?? 0)));
    if (fx.moralValue) updates.moralValue = Math.max(0, Math.min(100, save.moralValue + (fx.moralValue ?? 0)));
    // 资金与税收变化
    if (fx.fundBalance) updates.fundBalance = Math.max(0, (save.fundBalance ?? 0) + fx.fundBalance);
    if (fx.taxRevenue) updates.taxRevenue = Math.max(0, (save.taxRevenue ?? 0) + fx.taxRevenue);

    const isFundIncrease = (fx.fundBalance ?? 0) > 0;
    const isFundDecrease = (fx.fundBalance ?? 0) < 0;
    const fundMsg = isFundIncrease ? `  💰 资金+${fx.fundBalance}万` : isFundDecrease ? `  💸 支出${Math.abs(fx.fundBalance!)}万` : '';

    const fundDelta = fx.fundBalance ?? 0;
    if (fundDelta < 0) {
      const ok = await spendFund(-fundDelta, `部门施政 · ${deptDisplayName} · ${action.title}`, updates, 'capital', 'special');
      if (!ok) {
        setFeedback('资金不足，行动未能执行');
        setTimeout(() => setFeedback(''), 3000);
        return;
      }
    } else if (fundDelta > 0) {
      await updateGameSave(updates);
      await recordFundChange(save.id, save.gameDays, fundDelta, `部门施政 · ${deptDisplayName} · ${action.title}`, 'revenue', 'capital', 'special');
    } else {
      await updateGameSave(updates);
    }
    void archiveCalendarEntry('event_records', {
      save_id: save.id, user_id: save.userId,
      event_type: 'policy', title: `${deptDisplayName} · ${action.title}`,
      description: `部门施政执行归档${fundMsg}`,
      choice_text: action.title, game_day: save.gameDays,
      merit_change: fx.meritPoints ?? 0, moral_change: fx.moralValue ?? 0,
      gdp_change: fx.cityGdp ?? 0, livelihood_change: fx.cityLivelihood ?? 0,
      ecology_change: fx.cityEcology ?? 0, business_change: fx.cityBusiness ?? 0,
    });
    setExecutedToday(prev => new Set([...prev, action.id]));
    setFeedback(`✓ 【${action.title}】执行成功，相关指数已更新${fundMsg}`);

    // 招商局行动：立即生成企业入驻（inv1/inv2 属于招商推介行动）
    if (deptKey === 'invest' && (action.id === 'inv1' || action.id === 'inv2' || action.id === 'inv3')) {
      const headAbility = deptChief?.ability ?? 50;
      const newEnts = await generateImmediateEnterprises(save.id, save.userId, save.gameDays, headAbility, 1);
      if (newEnts.length > 0) {
        setEnterprises(prev => [...newEnts, ...prev]);
        const names = newEnts.map(e => e.name).join('、');
        setFeedback(`✓ 【${action.title}】执行成功！🎉 ${names} 等 ${newEnts.length} 家企业成功入驻，每月税收 +${newEnts.reduce((s, e) => s + e.taxContribution, 0)}万`);
      }
    }

    setTimeout(() => setFeedback(''), 4000);
  };

  // 一键实施推荐行动：执行第一个未冷却的施政行动
  const handleOnekeyAction = async () => {
    if (!save || onekeyLoading) return;
    const available = policies.find(a => !executedToday.has(a.id));
    if (!available) {
      setFeedback('所有行动本轮已执行，请等待冷却');
      setTimeout(() => setFeedback(''), 2500);
      return;
    }
    setOnekeyLoading(true);
    try {
      await handleExecutePolicy(available);
    } catch {
      setFeedback('操作失败，请重试');
      setTimeout(() => setFeedback(''), 2500);
    } finally {
      setOnekeyLoading(false);
    }
  };

  // 一键全部布置：累积所有未冷却行动的效果，单次提交，避免循环读取陈旧 save 状态
  const handleBatchAllActions = async () => {
    if (!save || batchAllLoading) return;
    const available = policies.filter(a => !executedToday.has(a.id));
    if (available.length === 0) {
      setFeedback('所有行动本轮已执行，请等待冷却');
      setTimeout(() => setFeedback(''), 2500);
      return;
    }
    setBatchAllLoading(true);
    try {
      // 以当前 save 为基准，逐行动累积效果，不依赖 React 状态更新时序
      let accGdp = save.cityGdp;
      let accLivel = save.cityLivelihood;
      let accEco = save.cityEcology;
      let accBiz = save.cityBusiness;
      let accSec = save.securityIndex;
      let accPolice = save.policeForce;
      let accMerit = save.meritPoints;
      let accFavor = save.bossFavor;
      let accMoral = save.moralValue;
      let accFund = save.fundBalance ?? 0;
      let accTax = save.taxRevenue ?? 0;
      const clamp = (v: number) => Math.max(0, Math.min(100, v));

      for (const action of available) {
        const fx = action.effect;
        if (fx.cityGdp)       accGdp    = clamp(accGdp + fx.cityGdp);
        if (fx.cityLivelihood) accLivel  = clamp(accLivel + fx.cityLivelihood);
        if (fx.cityEcology)   accEco    = clamp(accEco + fx.cityEcology);
        if (fx.cityBusiness)  accBiz    = clamp(accBiz + fx.cityBusiness);
        if (fx.securityIndex) accSec    = clamp(accSec + fx.securityIndex);
        if (fx.policeForce)   accPolice = Math.max(0, accPolice + fx.policeForce);
        if (fx.meritPoints)   accMerit  = accMerit + fx.meritPoints;
        if (fx.bossFavor)     accFavor  = clamp(accFavor + fx.bossFavor);
        if (fx.moralValue)    accMoral  = clamp(accMoral + fx.moralValue);
        if (fx.fundBalance)   accFund   = Math.max(0, accFund + fx.fundBalance);
        if (fx.taxRevenue)    accTax    = Math.max(0, accTax + fx.taxRevenue);
      }

      // 单次写库，避免多次覆盖；资金变动统一记账
      const batchUpdates = {
        cityGdp: accGdp, cityLivelihood: accLivel, cityEcology: accEco,
        cityBusiness: accBiz, securityIndex: accSec, policeForce: accPolice,
        meritPoints: accMerit, bossFavor: accFavor, moralValue: accMoral,
        fundBalance: accFund, taxRevenue: accTax,
      };
      const fundDelta = Math.round((accFund - (save.fundBalance ?? 0)) * 10) / 10;
      if (fundDelta < 0) {
        const ok = await spendFund(-fundDelta, `部门批量施政 · ${deptDisplayName} · ${available.length}项`, batchUpdates, 'capital', 'special');
        if (!ok) { setFeedback('资金不足，批量执行失败'); setTimeout(() => setFeedback(''), 3000); return; }
      } else if (fundDelta > 0) {
        await updateGameSave(batchUpdates);
        await recordFundChange(save.id, save.gameDays, fundDelta, `部门批量施政 · ${deptDisplayName} · ${available.length}项`, 'revenue', 'capital', 'special');
      } else {
        await updateGameSave(batchUpdates);
      }
      void archiveCalendarEntry('event_records', {
        save_id: save.id, user_id: save.userId,
        event_type: 'policy', title: `${deptDisplayName} · 批量施政 ${available.length} 项`,
        description: available.map(a => a.title).join('、'),
        choice_text: '一键实施推荐行动', game_day: save.gameDays,
      });

      // 招商局特殊处理：生成企业入驻（仅含招商推介行动时触发）
      if (deptKey === 'invest') {
        const investActions = available.filter(a => ['inv1', 'inv2', 'inv3'].includes(a.id));
        if (investActions.length > 0) {
          const headAbility = deptChief?.ability ?? 50;
          const newEnts = await generateImmediateEnterprises(save.id, save.userId, save.gameDays, headAbility, investActions.length);
          if (newEnts.length > 0) {
            setEnterprises(prev => [...newEnts, ...prev]);
          }
        }
      }

      setExecutedToday(prev => new Set([...prev, ...available.map(a => a.id)]));
      setFeedback(`全部布置完成，共执行 ${available.length} 项行动`);
      setTimeout(() => setFeedback(''), 4000);
    } catch {
      setFeedback('批量执行失败，请重试');
      setTimeout(() => setFeedback(''), 3000);
    } finally {
      setBatchAllLoading(false);
    }
  };

  // 组织部：一键考评所有在岗下属
  const handleOrgBatchAssess = async () => {
    if (!save || onekeyLoading) return;
    setOnekeyLoading(true);
    try {
      const count = await batchAssessSubordinates(save.id, save.gameDays);
      setFeedback(count > 0 ? `✅ 一键考评完成，共考评 ${count} 名在岗人员，政绩+${count * 2}` : '暂无在岗下属可考评');
      setTimeout(() => setFeedback(''), 4000);
    } catch {
      setFeedback('操作失败，请重试');
      setTimeout(() => setFeedback(''), 3000);
    } finally {
      setOnekeyLoading(false);
    }
  };

  const handlePromote = async (sub: Subordinate) => {
    if (!save) return;
    const maxSubLevel = Math.min(12, save.rankLevel);
    if (sub.subLevel >= maxSubLevel) {
      setFeedback(`⚠️ ${sub.name} 级别已达主角级别上限，无法继续晋升`);
      setTimeout(() => setFeedback(''), 3000);
      return;
    }
    setPromotingId(sub.id);
    try {
      const deptName = DEPT_CONFIG[sub.appointedDept ?? 'personnel']?.name ?? '人事局';
      await promoteSubordinate(save.id, sub.id, sub.subLevel, save.gameDays, sub.position, deptName);
      setPersonnelCandidates(prev => prev.map(s => s.id === sub.id ? { ...s, subLevel: Math.min(12, s.subLevel + 1) } : s));
      setFeedback(`✓ ${sub.name} 晋升为 ${SUB_LEVEL_NAMES[Math.min(12, sub.subLevel + 1)]}，履历已更新`);
      setTimeout(() => setFeedback(''), 3000);
    } catch {
      setFeedback('操作失败，请重试');
      setTimeout(() => setFeedback(''), 3000);
    } finally {
      setPromotingId(null);
    }
  };

  if (!cfg) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F0' }}>
        <Text style={{ color: '#888' }}>部门不存在</Text>
      </View>
    );
  }

  // 该部门指定的下属（正职/副职/科员）
  const deptChief  = subordinates.find(s => s.isAppointed && s.deptPosition === 'head');
  const deptDeputy = subordinates.find(s => s.isAppointed && s.deptPosition === 'deputy');
  const deptStaff  = subordinates.filter(s => s.isAppointed && s.deptPosition === 'staff');

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <ArchiveHeader
        eyebrow="DEPARTMENT"
        title={deptDisplayName}
        subtitle={`${cfg.fullName} · ${save?.cityName ?? ''} · ${gameDaysToDate(save?.gameDays ?? 0)}`}
        code={`政部〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String(Object.keys(DEPT_CONFIG).indexOf(deptKey) + 1).padStart(2, '0')}号`}
        level="内部"
        seal={`${deptStaff.length} 人在编`}
        watermark="职掌"
        onBack={() => router.back()}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontSize: 20 }}>{cfg.icon}</Text>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>{canAppoint ? '主官可任免' : '协作配合'}</Text>
              <Text style={{ color: '#F0F4FA', fontSize: 10, fontWeight: '700' }}>{deptChief ? `主官 ${deptChief.name}` : '正职空缺'}</Text>
            </View>
          </View>
        }
      />

      {feedback ? (
        <View style={{ backgroundColor: '#e8f5e9', borderBottomWidth: 1, borderBottomColor: '#c8e6c9', padding: 10 }}>
          <Text style={{ color: '#2a7a3b', fontSize: 12, fontWeight: '600' }}>{feedback}</Text>
        </View>
      ) : null}

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 14, gap: 10 }} showsVerticalScrollIndicator={false}>

        {/* 部门简介 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>部门职能</Text>
            <DossierCode code={`${cfg.affectIndex} · 编制 ${staffQuota} 人`} level="内部" />
          </View>
          <Text style={{ fontSize: 13, color: '#444', lineHeight: 20, marginBottom: 10 }}>{cfg.desc}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {cfg.functions.map((f, i) => (
              <View key={i} style={{ backgroundColor: '#F0F4F8', borderWidth: 1, borderColor: '#D9D9D9', paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44' }}>{f}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 当前负责人 / 申请配合 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
          <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 10 }}>
            {canAppoint ? '部门负责人' : '协作关系'}
          </Text>

          {canAppoint ? (
            // 县长及以上：显示已任命负责人或提示任命
            deptChief ? (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ width: 44, height: 44, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                    <Text style={{ fontSize: 24 }}>{getSubAvatarEmoji(deptChief.avatarId ?? 0, deptChief.gender ?? '男')}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#222' }}>{deptChief.name}</Text>
                    <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{cfg.headTitle} · {deptChief.gender}</Text>
                  </View>
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 10, color: '#555' }}>能力 {deptChief.ability}</Text>
                    <Text style={{ fontSize: 10, color: '#555' }}>廉洁 {deptChief.integrity}</Text>
                  </View>
                </View>
                {/* 自动行动提示 */}
                <View style={{ backgroundColor: '#F0F7E8', borderWidth: 1, borderColor: '#C8E6C9', padding: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 11 }}>⚙️</Text>
                  <Text style={{ fontSize: 11, color: '#2a7a3b', flex: 1 }}>
                    每月自动执行【{cfg.autoActionName}】，效果随能力提升
                  </Text>
                </View>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: '#A62121' }}>⚠️ 当前{cfg.headTitle}职位空缺</Text>
                <Pressable onPress={() => router.push('/(app)/subordinates')} style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: '#1D2D44' }}>
                  <Text style={{ color: '#fff', fontSize: 11 }}>前往任命</Text>
                </Pressable>
              </View>
            )
          ) : (
            // 县长以下：申请配合模式
            <View style={{ gap: 10 }}>
              <View style={{ backgroundColor: '#FFF9E6', borderWidth: 1, borderColor: '#F0C050', padding: 10 }}>
                <Text style={{ fontSize: 11, color: '#7A5C00', lineHeight: 18 }}>
                  您当前级别不具备直接任命{cfg.headTitle}的权力。{'\n'}
                  可通过【申请配合】方式请求该部门给予工作协助，获得相关指数加成。
                </Text>
              </View>
              <Pressable
                onPress={async () => {
                  if (!save) return;
                  const bonus = 4 + (save.rankLevel * 1);
                  await updateGameSave({
                    meritPoints: save.meritPoints + 8,
                    cityGdp: Math.min(100, save.cityGdp + (deptKey === 'ndrc' || deptKey === 'finance' || deptKey === 'agriculture' ? bonus * 0.5 : 0)),
                    cityLivelihood: Math.min(100, save.cityLivelihood + (deptKey === 'education' || deptKey === 'health' || deptKey === 'police' ? bonus * 0.6 : 0)),
                    cityEcology: Math.min(100, save.cityEcology + (deptKey === 'ecology' ? bonus : 0)),
                    cityBusiness: Math.min(100, save.cityBusiness + (deptKey === 'market' ? bonus : 0)),
                    securityIndex: Math.min(100, save.securityIndex + (deptKey === 'police' ? bonus * 0.5 : 0)),
                  });
                  setFeedback(`✓ 已向${deptDisplayName}申请配合，获得协助加成`);
                  setTimeout(() => setFeedback(''), 3000);
                }}
                style={{
                  backgroundColor: '#1D2D44',
                  paddingVertical: 10,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13, letterSpacing: 1 }}>
                  申请配合
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* 部门班子成员（副职+科员） */}
        {canAppoint && (deptDeputy || deptStaff.length > 0) && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>部门班子成员</Text>
              <Text style={{ fontSize: 10, color: '#888' }}>在编 {subordinates.filter(s => s.isAppointed).length}/{staffQuota} 人</Text>
            </View>
            {/* 副职 */}
            {deptDeputy && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
                <View style={{ width: 36, height: 36, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                  <Text style={{ fontSize: 20 }}>{getSubAvatarEmoji(deptDeputy.avatarId ?? 0, deptDeputy.gender ?? '男')}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#333' }}>{deptDeputy.name}</Text>
                  <Text style={{ fontSize: 10, color: '#888', marginTop: 1 }}>{cfg.deputyTitle} · {deptDeputy.gender}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={{ fontSize: 10, color: '#555' }}>能力 {deptDeputy.ability}</Text>
                  <Text style={{ fontSize: 10, color: '#555' }}>廉洁 {deptDeputy.integrity}</Text>
                </View>
              </View>
            )}
            {/* 科员列表 */}
            {deptStaff.map((s, idx) => (
              <View key={s.id} style={{
                flexDirection: 'row', alignItems: 'center', gap: 10,
                paddingVertical: 6,
                borderBottomWidth: idx < deptStaff.length - 1 ? 1 : 0,
                borderBottomColor: '#F0F0F0',
              }}>
                <View style={{ width: 32, height: 32, backgroundColor: '#F4F4F0', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E0E0E0' }}>
                  <Text style={{ fontSize: 18 }}>{getSubAvatarEmoji(s.avatarId ?? 0, s.gender ?? '男')}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '600', color: '#444' }}>{s.name}</Text>
                  <Text style={{ fontSize: 10, color: '#aaa', marginTop: 1 }}>{s.position} · {s.gender}</Text>
                </View>
                <Text style={{ fontSize: 10, color: '#888' }}>能力 {s.ability}</Text>
              </View>
            ))}
            <Pressable
              onPress={() => router.push('/(app)/subordinates')}
              style={{ marginTop: 8, paddingVertical: 7, alignItems: 'center', borderWidth: 1, borderColor: '#1D2D44' }}
            >
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '600' }}>管理人员 →</Text>
            </Pressable>
          </View>
        )}

        {/* 当前影响 */}
        {save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 10 }}>关联指数</Text>
            {deptKey === 'police' && (
              <>
                <StatBar label="警力储备" value={Math.min(100, save.policeForce)} color="#1D3B5E" />
                <StatBar label="治安指数" value={save.securityIndex} color="#1D3B5E" />
              </>
            )}
            {(deptKey === 'ndrc' || deptKey === 'finance' || deptKey === 'urban' || deptKey === 'agriculture') && (
              <>
                <StatBar label="经济发展" value={save.cityGdp} color="#1D3B5E" />
                <StatBar label="民生满意" value={save.cityLivelihood} color="#1D3B5E" />
              </>
            )}
            {(deptKey === 'education' || deptKey === 'health') && (
              <StatBar label="民生满意度" value={save.cityLivelihood} color="#1D3B5E" />
            )}
            {deptKey === 'ecology' && (
              <StatBar label="生态环境" value={save.cityEcology} color="#2a7a3b" />
            )}
            {deptKey === 'market' && (
              <>
                <StatBar label="营商环境" value={save.cityBusiness} color="#1D3B5E" />
                <StatBar label="民生满意" value={save.cityLivelihood} color="#1D3B5E" />
              </>
            )}
            {deptKey === 'petition' && (
              <>
                <StatBar label="上司满意度" value={save.bossFavor} color="#1D3B5E" />
                <StatBar label="民生满意" value={save.cityLivelihood} color="#1D3B5E" />
              </>
            )}
            {(deptKey === 'invest' || deptKey === 'tax') && (
              <>
                <StatBar label="营商环境" value={save.cityBusiness} color="#1D3B5E" />
                <StatBar label="经济发展" value={save.cityGdp} color="#1D3B5E" />
              </>
            )}
            {(deptKey === 'personnel' || deptKey === 'organization') && (
              <>
                <StatBar label="上司满意度" value={save.bossFavor} color="#1D3B5E" />
                <StatBar label="民生满意" value={save.cityLivelihood} color="#1D3B5E" />
              </>
            )}
          </View>
        )}

        {/* 施政行动 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>施政行动</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable
                onPress={() => void handleOnekeyAction()}
                disabled={onekeyLoading || batchAllLoading || policies.every(a => executedToday.has(a.id))}
                style={{
                  backgroundColor: (onekeyLoading || batchAllLoading || policies.every(a => executedToday.has(a.id))) ? '#ccc' : '#1D2D44',
                  paddingHorizontal: 10, paddingVertical: 6,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>
                  {onekeyLoading ? '执行中…' : '⚡ 推荐行动'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => void handleBatchAllActions()}
                disabled={onekeyLoading || batchAllLoading || policies.every(a => executedToday.has(a.id))}
                style={{
                  backgroundColor: (onekeyLoading || batchAllLoading || policies.every(a => executedToday.has(a.id))) ? '#ccc' : '#A62121',
                  paddingHorizontal: 10, paddingVertical: 6,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>
                  {batchAllLoading ? '布置中…' : '一键全部布置'}
                </Text>
              </Pressable>
            </View>
          </View>
          <View style={{ gap: 10 }}>
            {policies.map(action => {
              const done = executedToday.has(action.id);
              const fundChange = action.effect.fundBalance ?? 0;
              const taxChange = action.effect.taxRevenue ?? 0;
              return (
                <View key={action.id} style={{ borderWidth: 1, borderColor: done ? '#E0E0E0' : '#D9D9D9', padding: 12, backgroundColor: done ? '#FAFAFA' : '#fff' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: done ? '#999' : '#222' }}>{action.title}</Text>
                      {action.tag && (
                        <View style={{ backgroundColor: '#E8F0F8', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>{action.tag}</Text>
                        </View>
                      )}
                    </View>
                    <Pressable
                      onPress={() => handleExecutePolicy(action)}
                      disabled={done}
                      style={{ paddingHorizontal: 14, paddingVertical: 6, backgroundColor: done ? '#E0E0E0' : '#1D2D44', marginLeft: 8 }}
                    >
                      <Text style={{ fontSize: 11, color: done ? '#aaa' : '#fff', fontWeight: '700' }}>
                        {done ? '已执行' : '执行'}
                      </Text>
                    </Pressable>
                  </View>
                  <Text style={{ fontSize: 11, color: '#666', lineHeight: 16, marginBottom: 8 }}>{action.desc}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
                    {action.effect.cityGdp !== undefined && <EffectTag label="GDP " value={action.effect.cityGdp} />}
                    {action.effect.cityLivelihood !== undefined && <EffectTag label="民生 " value={action.effect.cityLivelihood} />}
                    {action.effect.cityEcology !== undefined && <EffectTag label="生态 " value={action.effect.cityEcology} />}
                    {action.effect.cityBusiness !== undefined && <EffectTag label="营商 " value={action.effect.cityBusiness} />}
                    {action.effect.securityIndex !== undefined && <EffectTag label="治安 " value={action.effect.securityIndex} />}
                    {action.effect.policeForce !== undefined && <EffectTag label="警力 " value={action.effect.policeForce} />}
                    {action.effect.meritPoints !== undefined && <EffectTag label="政绩 " value={action.effect.meritPoints} />}
                    {action.effect.bossFavor !== undefined && <EffectTag label="上司好感 " value={action.effect.bossFavor} />}
                    {fundChange !== 0 && (
                      <View style={{ backgroundColor: fundChange > 0 ? '#e8f5e9' : '#fff3e0', paddingHorizontal: 7, paddingVertical: 2, marginRight: 5, marginBottom: 4 }}>
                        <Text style={{ fontSize: 10, color: fundChange > 0 ? '#2a7a3b' : '#e65100', fontWeight: '600' }}>
                          {fundChange > 0 ? `💰+${fundChange}万` : `💸${fundChange}万`}
                        </Text>
                      </View>
                    )}
                    {taxChange > 0 && (
                      <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 7, paddingVertical: 2, marginRight: 5, marginBottom: 4 }}>
                        <Text style={{ fontSize: 10, color: '#2a7a3b', fontWeight: '600' }}>税收+{taxChange}</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </View>
        <View style={{ height: 16 }} />

        {/* ===== 人事局：晋升评审面板 ===== */}
        {deptKey === 'personnel' && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>年度晋升评审</Text>
            {personnelCandidates.length === 0 ? (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <Text style={{ fontSize: 28, marginBottom: 8 }}>📋</Text>
                <Text style={{ fontSize: 13, color: '#888' }}>暂无符合晋升条件的干部</Text>
                <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>条件：能力≥60，经验≥50，未达最高职级</Text>
              </View>
            ) : (
              personnelCandidates.map(sub => (
                <View key={sub.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0', gap: 10 }}>
                  <View style={{ width: 40, height: 40, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                    <Text style={{ fontSize: 22 }}>{getSubAvatarEmoji(sub.avatarId ?? 0, sub.gender ?? '男')}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#222' }}>{sub.name}</Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 3 }}>
                      <View style={{ backgroundColor: '#e8f0ff', paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 10, color: '#1D2D44' }}>
                          {SUB_LEVEL_NAMES[sub.subLevel]} → {SUB_LEVEL_NAMES[Math.min(12, sub.subLevel + 1)]}
                        </Text>
                      </View>
                      <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ fontSize: 10, color: '#666' }}>能力 {sub.ability}</Text>
                      </View>
                    </View>
                  </View>
                  <Pressable
                    onPress={() => void handlePromote(sub)}
                    disabled={promotingId === sub.id || sub.subLevel >= Math.min(12, save?.rankLevel ?? 12)}
                    style={{ backgroundColor: sub.subLevel >= Math.min(12, save?.rankLevel ?? 12) ? '#ccc' : '#1D2D44', paddingHorizontal: 14, paddingVertical: 8 }}
                  >
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
                      {promotingId === sub.id ? '处理中…' : sub.subLevel >= Math.min(12, save?.rankLevel ?? 12) ? '已达上限' : '批准晋升'}
                    </Text>
                  </Pressable>
                </View>
              ))
            )}
          </View>
        )}

        {/* ===== 招商局：企业名单入口 ===== */}
        {deptKey === 'invest' && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>已引进企业</Text>
              <Pressable
                onPress={() => router.push('/(app)/enterprise-list')}
                style={{ backgroundColor: '#1D2D44', paddingHorizontal: 12, paddingVertical: 6 }}
              >
                <Text style={{ color: '#fff', fontSize: 11 }}>查看全部 ›</Text>
              </Pressable>
            </View>
            {enterprises.length === 0 ? (
              <View style={{ paddingVertical: 20, alignItems: 'center' }}>
                <Text style={{ fontSize: 28, marginBottom: 8 }}>🏢</Text>
                <Text style={{ fontSize: 13, color: '#888' }}>尚未引进任何企业</Text>
                <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>通过招商行动立即引进企业入驻</Text>
              </View>
            ) : (
              <>
                <View style={{ flexDirection: 'row', backgroundColor: '#F0F4F8', padding: 8, marginBottom: 6 }}>
                  <Text style={{ flex: 2, fontSize: 11, color: '#1D2D44', fontWeight: '700' }}>企业名称</Text>
                  <Text style={{ flex: 1, fontSize: 11, color: '#1D2D44', fontWeight: '700', textAlign: 'center' }}>行业</Text>
                  <Text style={{ flex: 1, fontSize: 11, color: '#2a7a3b', fontWeight: '700', textAlign: 'right' }}>月税收</Text>
                </View>
                {enterprises.slice(0, 5).map(ent => (
                  <View key={ent.id} style={{ flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' }}>
                    <Text style={{ flex: 2, fontSize: 12, color: '#222' }} numberOfLines={1}>{ent.name}</Text>
                    <Text style={{ flex: 1, fontSize: 11, color: '#666', textAlign: 'center' }}>{ent.industry}</Text>
                    <Text style={{ flex: 1, fontSize: 12, color: '#2a7a3b', fontWeight: '600', textAlign: 'right' }}>{ent.taxContribution}万</Text>
                  </View>
                ))}
                {enterprises.length > 5 && (
                  <Text style={{ fontSize: 11, color: '#999', textAlign: 'center', marginTop: 8 }}>共 {enterprises.length} 家企业，点击查看全部</Text>
                )}
                <View style={{ flexDirection: 'row', backgroundColor: '#FFF8E1', padding: 10, marginTop: 10 }}>
                  <Text style={{ flex: 1, fontSize: 12, color: '#7a5c00' }}>月度总税收（所有企业）</Text>
                  <Text style={{ fontSize: 13, color: '#7a5c00', fontWeight: '700' }}>
                    {enterprises.filter(e => e.status === 'operating').reduce((s, e) => s + e.taxContribution, 0)}万元
                  </Text>
                </View>
              </>
            )}
          </View>
        )}

        {/* ===== 税务局：税收概览 ===== */}
        {deptKey === 'tax' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>税收情况概览</Text>
            <View style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
                <Text style={{ fontSize: 13, color: '#555' }}>当前资金余额</Text>
                <Text style={{ fontSize: 14, color: '#1D2D44', fontWeight: '700' }}>{save.fundBalance.toFixed(0)} 万元</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
                <Text style={{ fontSize: 13, color: '#555' }}>城市税率</Text>
                <Text style={{ fontSize: 14, color: '#444', fontWeight: '600' }}>{((save.cityTaxRate ?? 0.12) * 100).toFixed(1)}%</Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
                <Text style={{ fontSize: 13, color: '#555' }}>本年累计税收</Text>
                <Text style={{ fontSize: 14, color: '#2a7a3b', fontWeight: '700' }}>{save.taxRevenue.toFixed(0)} 万元</Text>
              </View>
              <View style={{ backgroundColor: '#F0F8FF', padding: 10, marginTop: 4 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44', lineHeight: 18 }}>
                  💡 招商局引进更多企业可提高每月税收入账，税收自动计入城市资金余额。
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ===== 工商局：企业管理面板 ===== */}
        {deptKey === 'market' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>企业监管管理</Text>
              <Pressable
                onPress={() => router.push('/(app)/enterprise-list')}
                style={{ backgroundColor: '#1D2D44', paddingHorizontal: 10, paddingVertical: 5 }}
              >
                <Text style={{ color: '#fff', fontSize: 11 }}>企业名录 ›</Text>
              </Pressable>
            </View>

            {/* 一键优化营商服务 */}
            <View style={{ backgroundColor: '#F0F8F0', borderWidth: 1, borderColor: '#B8DDB8', padding: 12, marginBottom: 12 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1a5c2a', marginBottom: 4 }}>🌱 优化营商服务环境</Text>
              <Text style={{ fontSize: 11, color: '#3a7a4a', lineHeight: 16, marginBottom: 8 }}>
                为全市所有运营企业提供政策扶持与服务优化，批量提升企业税收贡献 5~10%。
              </Text>
              <Pressable
                onPress={async () => {
                  if (!save || marketActionLoading) return;
                  setMarketActionLoading('optimize');
                  const pct = await optimizeBusinessService(save.id);
                  if (pct > 0) {
                    getEnterprises(save.id).then(setEnterprises);
                    setFeedback(`✓ 营商服务优化完成！全市企业税收贡献提升 ${pct}%`);
                  } else {
                    setFeedback('暂无可优化的运营企业');
                  }
                  setMarketActionLoading(null);
                  setTimeout(() => setFeedback(''), 3000);
                }}
                disabled={!!marketActionLoading}
                style={{ backgroundColor: marketActionLoading === 'optimize' ? '#aaa' : '#2a7a3b', paddingHorizontal: 16, paddingVertical: 8, alignSelf: 'flex-start' }}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
                  {marketActionLoading === 'optimize' ? '处理中…' : '批量优化服务'}
                </Text>
              </Pressable>
            </View>

            {/* 逐企业操作 */}
            {enterprises.length === 0 ? (
              <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                <Text style={{ fontSize: 26, marginBottom: 6 }}>🏢</Text>
                <Text style={{ fontSize: 13, color: '#888' }}>暂无企业数据</Text>
                <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>由招商局引进企业后可在此管理</Text>
              </View>
            ) : (
              <>
                <Text style={{ fontSize: 11, color: '#666', marginBottom: 8 }}>
                  逐企业操作（共 {enterprises.filter(e => e.status === 'operating').length} 家运营中）
                </Text>
                {enterprises.filter(e => e.status === 'operating').slice(0, 8).map(ent => (
                  <View key={ent.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F5F5F5', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }} numberOfLines={1}>{ent.name}</Text>
                      <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>{ent.industry} · {ent.scale === 'large' ? '大型' : ent.scale === 'medium' ? '中型' : '小型'} · 月税 {ent.taxContribution}万</Text>
                    </View>
                    {/* 专项检查 */}
                    <Pressable
                      onPress={async () => {
                        if (marketActionLoading) return;
                        setMarketActionLoading(`inspect_${ent.id}`);
                        const result = await inspectEnterprise(ent.id);
                        if (result) {
                          getEnterprises(save.id).then(setEnterprises);
                          const sign = result.delta >= 0 ? '+' : '';
                          setFeedback(`📋 ${ent.name} 专项检查完成，税收变化 ${sign}${result.delta}万`);
                        }
                        setMarketActionLoading(null);
                        setTimeout(() => setFeedback(''), 3000);
                      }}
                      disabled={!!marketActionLoading}
                      style={{ backgroundColor: '#1D2D44', paddingHorizontal: 8, paddingVertical: 5 }}
                    >
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>检查</Text>
                    </Pressable>
                    {/* 违规整改 */}
                    <Pressable
                      onPress={async () => {
                        if (marketActionLoading) return;
                        setMarketActionLoading(`regulate_${ent.id}`);
                        await regulateEnterprise(ent.id);
                        getEnterprises(save.id).then(setEnterprises);
                        setFeedback(`⚠️ ${ent.name} 已责令整改关停`);
                        setMarketActionLoading(null);
                        setTimeout(() => setFeedback(''), 3000);
                      }}
                      disabled={!!marketActionLoading}
                      style={{ backgroundColor: '#c0392b', paddingHorizontal: 8, paddingVertical: 5 }}
                    >
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>整改</Text>
                    </Pressable>
                  </View>
                ))}
                {enterprises.filter(e => e.status === 'operating').length > 8 && (
                  <Pressable onPress={() => router.push('/(app)/enterprise-list')}>
                    <Text style={{ fontSize: 11, color: '#1D2D44', textAlign: 'center', marginTop: 8 }}>查看全部企业 ›</Text>
                  </Pressable>
                )}
              </>
            )}
          </View>
        )}

        {/* ===== 信访办：信访事件面板 ===== */}
        {deptKey === 'petition' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>
              📮 信访事件处理
            </Text>

            {/* 统计概览 */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <View style={{ flex: 1, backgroundColor: '#FFF3F3', borderWidth: 1, borderColor: '#FFCCCC', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#c0392b' }}>
                  {petitionEvents.filter(e => e.eventType === 'complaint' && !e.isProcessed).length}
                </Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>待处理投诉</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F0FFF0', borderWidth: 1, borderColor: '#B8DDB8', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#2a7a3b' }}>
                  {petitionEvents.filter(e => e.eventType === 'praise' && !e.isProcessed).length}
                </Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>待阅示好评</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F0F4F8', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#1D2D44' }}>
                  {petitionEvents.filter(e => e.isProcessed).length}
                </Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>已处理</Text>
              </View>
            </View>

            {petitionEvents.length === 0 ? (
              <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                <Text style={{ fontSize: 32, marginBottom: 8 }}>📬</Text>
                <Text style={{ fontSize: 13, color: '#888' }}>暂无信访事件</Text>
                <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>每月约有30%概率产生信访事件</Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {petitionEvents.map(event => {
                  const isComplaint = event.eventType === 'complaint';
                  const processed = event.isProcessed;
                  return (
                    <View
                      key={event.id}
                      style={{
                        borderWidth: 1,
                        borderColor: processed ? '#E0E0E0' : isComplaint ? '#FFCCCC' : '#B8DDB8',
                        backgroundColor: processed ? '#FAFAFA' : isComplaint ? '#FFF8F8' : '#F8FFF8',
                        padding: 12,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                            <View style={{
                              paddingHorizontal: 6, paddingVertical: 2,
                              backgroundColor: isComplaint ? '#c0392b' : '#2a7a3b',
                            }}>
                              <Text style={{ fontSize: 9, color: '#fff', fontWeight: '700' }}>
                                {isComplaint ? '投诉' : '表扬'}
                              </Text>
                            </View>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: processed ? '#999' : '#222' }} numberOfLines={1}>
                              {event.title}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 11, color: '#666', lineHeight: 16 }} numberOfLines={3}>
                            {event.content}
                          </Text>
                          <View style={{ flexDirection: 'row', gap: 10, marginTop: 6 }}>
                            <Text style={{ fontSize: 10, color: isComplaint ? '#c0392b' : '#2a7a3b' }}>
                              上司好感 {event.bosFavorDelta > 0 ? '+' : ''}{event.bosFavorDelta}
                            </Text>
                            <Text style={{ fontSize: 10, color: isComplaint ? '#c0392b' : '#2a7a3b' }}>
                              政绩 {event.meritDelta > 0 ? '+' : ''}{event.meritDelta}
                            </Text>
                          </View>
                        </View>
                        {!processed && (
                          <Pressable
                            onPress={async () => {
                              const result = await processPetitionEvent(event.id);
                              if (result && save) {
                                setPetitionEvents(prev => prev.map(e => e.id === event.id ? { ...e, isProcessed: true } : e));
                                const updates: Parameters<typeof updateGameSave>[0] = {
                                  bossFavor: Math.max(0, Math.min(100, save.bossFavor + result.bosFavorDelta)),
                                  meritPoints: save.meritPoints + result.meritDelta,
                                };
                                await updateGameSave(updates);
                                const sign = result.meritDelta >= 0 ? '+' : '';
                                setFeedback(`✓ 已处理 "${event.title}"，政绩 ${sign}${result.meritDelta}，上司好感 ${result.bosFavorDelta > 0 ? '+' : ''}${result.bosFavorDelta}`);
                                setTimeout(() => setFeedback(''), 3500);
                              }
                            }}
                            style={{ backgroundColor: '#1D2D44', paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center' }}
                          >
                            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                              {isComplaint ? '处理' : '阅示'}
                            </Text>
                          </Pressable>
                        )}
                        {processed && (
                          <View style={{ backgroundColor: '#E0E0E0', paddingHorizontal: 10, paddingVertical: 8, justifyContent: 'center' }}>
                            <Text style={{ color: '#aaa', fontSize: 11 }}>已完成</Text>
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            <View style={{ backgroundColor: '#FFF8E1', padding: 10, marginTop: 12 }}>
              <Text style={{ fontSize: 11, color: '#7a5c00', lineHeight: 17 }}>
                💡 信访事件每月约30%概率自动产生。及时处理可获政绩加成，投诉若不处理将持续消耗上司满意度。
              </Text>
            </View>
          </View>
        )}

        {/* ===== 组织部：一键考评 + 正职任命面板 ===== */}
        {deptKey === 'organization' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>干部考评与任命</Text>

            {/* 一键考评按钮 */}
            <Pressable
              onPress={() => void handleOrgBatchAssess()}
              disabled={onekeyLoading}
              style={{
                backgroundColor: onekeyLoading ? '#ccc' : '#A62121',
                padding: 13, alignItems: 'center', marginBottom: 14,
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                {onekeyLoading ? '考评中…' : '一键考评所有在岗干部'}
              </Text>
              <Text style={{ color: '#ffcdd2', fontSize: 10, marginTop: 3 }}>
                对所有在岗下属实施综合考核，能力/忠诚/经验随机浮动
              </Text>
            </Pressable>

            {/* 部门正职任命状态 */}
            <Text style={{ fontSize: 11, color: '#888', marginBottom: 8 }}>本部门任职情况</Text>
            {subordinates.length === 0 ? (
              <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                <Text style={{ fontSize: 28, marginBottom: 6 }}>🏛️</Text>
                <Text style={{ fontSize: 13, color: '#888' }}>暂无人员任职组织部</Text>
                <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>请在下属管理中任命组织部正职</Text>
              </View>
            ) : (
              subordinates.map(sub => {
                const posLabel = sub.deptPosition === 'head' ? '部长（正职）' : sub.deptPosition === 'deputy' ? '副部长（副职）' : '科员';
                const tagColor = sub.deptPosition === 'head' ? '#A62121' : sub.deptPosition === 'deputy' ? '#1D2D44' : '#888';
                return (
                  <View key={sub.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0', gap: 10 }}>
                    <View style={{ width: 40, height: 40, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                      <Text style={{ fontSize: 22 }}>{getSubAvatarEmoji(sub.avatarId ?? 0, sub.gender ?? '男')}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#222' }}>{sub.name}</Text>
                      <View style={{ flexDirection: 'row', gap: 6, marginTop: 3 }}>
                        <View style={{ backgroundColor: tagColor + '22', borderWidth: 1, borderColor: tagColor, paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 9, color: tagColor, fontWeight: '700' }}>{posLabel}</Text>
                        </View>
                        <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#666' }}>能力 {sub.ability}</Text>
                        </View>
                        <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#666' }}>忠诚 {sub.loyalty}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })
            )}

            <View style={{ backgroundColor: '#EEF2F7', padding: 10, marginTop: 12 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', lineHeight: 17 }}>
                组织部负责全市干部考评与任用工作。一键考评将对所有在岗下属进行综合测评，影响其能力、忠诚与经验值。正职任命请在「下属管理」页面操作。
              </Text>
            </View>
          </View>
        )}

        {/* ===== 公安局：警力部署面板 ===== */}
        {deptKey === 'police' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>警力部署管理</Text>
            {/* 警力概览 */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: '#1D2D44' }}>{Math.min(save.policeForce, 999)}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>警力储备</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: save.securityIndex >= 70 ? '#F0FFF0' : '#FFF3F3', borderWidth: 1, borderColor: save.securityIndex >= 70 ? '#B8DDB8' : '#FFCCCC', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 20, fontWeight: '700', color: save.securityIndex >= 70 ? '#2a7a3b' : '#c0392b' }}>{save.securityIndex}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>治安指数</Text>
              </View>
            </View>

            {/* 三项专项行动 */}
            {[
              {
                key: 'patrol', title: '巡逻警力部署', icon: '🚔',
                desc: '增派巡逻警力覆盖重点路段，压缩犯罪空间',
                btnLabel: '立即部署', color: '#1D2D44',
                onAction: async () => {
                  if (!save) return;
                  setPoliceActionLoading('patrol');
                  await updateGameSave({ policeForce: save.policeForce + 5, securityIndex: Math.min(100, save.securityIndex + 4), meritPoints: save.meritPoints + 6 });
                  setFeedback('巡逻警力部署完成，治安指数+4，警力+5');
                  setTimeout(() => setFeedback(''), 3000);
                  setPoliceActionLoading(null);
                },
              },
              {
                key: 'criminal', title: '刑事侦查专项', icon: '🔎',
                desc: '集中刑侦力量攻克积压案件，对重大案件挂牌督办',
                btnLabel: '启动专项', color: '#7B3F00',
                onAction: async () => {
                  if (!save) return;
                  setPoliceActionLoading('criminal');
                  await updateGameSave({ securityIndex: Math.min(100, save.securityIndex + 6), meritPoints: save.meritPoints + 10, bossFavor: Math.min(100, save.bossFavor + 2) });
                  setFeedback('刑事侦查专项启动，治安指数+6，上司好感+2');
                  setTimeout(() => setFeedback(''), 3000);
                  setPoliceActionLoading(null);
                },
              },
              {
                key: 'traffic', title: '交通违法整治', icon: '🚦',
                desc: '开展交通安全联合整治，严查闯红灯、无证驾驶等违法行为',
                btnLabel: '开展整治', color: '#2a7a3b',
                onAction: async () => {
                  if (!save) return;
                  setPoliceActionLoading('traffic');
                  await updateGameSave({ securityIndex: Math.min(100, save.securityIndex + 3), cityLivelihood: Math.min(100, save.cityLivelihood + 2), meritPoints: save.meritPoints + 5 });
                  setFeedback('交通整治行动完成，治安+3，民生+2');
                  setTimeout(() => setFeedback(''), 3000);
                  setPoliceActionLoading(null);
                },
              },
            ].map(item => (
              <View key={item.key} style={{ borderWidth: 1, borderColor: '#E0E0E0', padding: 12, marginBottom: 8, backgroundColor: '#FAFAFA' }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#222', marginBottom: 4 }}>{item.icon} {item.title}</Text>
                    <Text style={{ fontSize: 11, color: '#666', lineHeight: 16 }}>{item.desc}</Text>
                  </View>
                  <Pressable
                    onPress={() => void item.onAction()}
                    disabled={policeActionLoading === item.key}
                    style={{ backgroundColor: policeActionLoading === item.key ? '#ccc' : item.color, paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10, justifyContent: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                      {policeActionLoading === item.key ? '进行中…' : item.btnLabel}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}

            <View style={{ backgroundColor: '#EEF2F7', padding: 10 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', lineHeight: 17 }}>
                警力部署每次可提升治安指数与警力储备。治安指数低于60时将影响民生满意度，建议保持在70以上。
              </Text>
            </View>
          </View>
        )}

        {/* ===== 发改委：重点项目批复面板 ===== */}
        {deptKey === 'ndrc' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>重点项目批复</Text>
            {/* 指标卡 */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#1D2D44' }}>{save.cityGdp}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>经济发展指数</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#1D2D44' }}>{save.fundBalance.toFixed(0)}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>资金余额(万)</Text>
              </View>
            </View>

            {/* 待批项目列表 */}
            {[
              { id: 'ndrc_p1', name: '城市快速路改造工程', type: '交通基础设施', invest: 200, gdpBonus: 6, livelihood: 3, merit: 18 },
              { id: 'ndrc_p2', name: '产业园区二期扩建', type: '产业发展', invest: 300, gdpBonus: 10, livelihood: 2, merit: 25 },
              { id: 'ndrc_p3', name: '乡村振兴示范区建设', type: '农业农村', invest: 150, gdpBonus: 4, livelihood: 6, merit: 15 },
              { id: 'ndrc_p4', name: '数字经济产业基地', type: '新兴产业', invest: 250, gdpBonus: 8, livelihood: 2, merit: 20 },
            ].map((proj, i) => {
              const isApproved = executedToday.has(proj.id);
              const canAfford = (save.fundBalance ?? 0) >= proj.invest;
              return (
                <View key={proj.id} style={{ borderWidth: 1, borderColor: isApproved ? '#E0E0E0' : '#D9D9D9', padding: 12, marginBottom: 8, backgroundColor: isApproved ? '#FAFAFA' : '#fff' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                        <View style={{ backgroundColor: '#E8F0F8', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>{proj.type}</Text>
                        </View>
                        <Text style={{ fontSize: 11, color: '#888' }}>序号 {i + 1}</Text>
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: isApproved ? '#999' : '#222', marginBottom: 4 }}>{proj.name}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                        <View style={{ backgroundColor: '#fff3e0', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#e65100' }}>投资 -{proj.invest}万</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>GDP+{proj.gdpBonus}</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>民生+{proj.livelihood}</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>政绩+{proj.merit}</Text>
                        </View>
                      </View>
                    </View>
                    {isApproved ? (
                      <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10, justifyContent: 'center' }}>
                        <Text style={{ color: '#fff', fontSize: 11 }}>已批复</Text>
                      </View>
                    ) : (
                      <Pressable
                        disabled={!canAfford || ndrcProjectIdx !== i}
                        onPress={async () => {
                          if (!save || !canAfford) return;
                          await spendFund(proj.invest, `发改委项目批复 · ${proj.name}`, {
                            cityGdp: Math.min(100, save.cityGdp + proj.gdpBonus),
                            cityLivelihood: Math.min(100, save.cityLivelihood + proj.livelihood),
                            meritPoints: save.meritPoints + proj.merit,
                          }, 'capital', 'special');
                          setExecutedToday(prev => new Set([...prev, proj.id]));
                          setNdrcProjectIdx(i + 1);
                          setFeedback(`批复【${proj.name}】成功，资金-${proj.invest}万，GDP+${proj.gdpBonus}`);
                          setTimeout(() => setFeedback(''), 4000);
                        }}
                        style={{ backgroundColor: !canAfford ? '#ccc' : ndrcProjectIdx !== i ? '#aaa' : '#1D2D44', paddingHorizontal: 10, paddingVertical: 8, marginLeft: 10, justifyContent: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                          {!canAfford ? '资金不足' : ndrcProjectIdx !== i ? '待批' : '批复'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
            <View style={{ backgroundColor: '#FFF8E1', padding: 10, marginTop: 4 }}>
              <Text style={{ fontSize: 11, color: '#7a5c00', lineHeight: 17 }}>
                项目需按顺序逐步批复，每个项目消耗相应资金。资金不足时需先充实财政储备。
              </Text>
            </View>
          </View>
        )}

        {/* ===== 财政局：预算分配面板 ===== */}
        {deptKey === 'finance' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 4 }}>预算分配管理</Text>
            <Text style={{ fontSize: 11, color: '#888', marginBottom: 14 }}>调整四类预算比例，点击「执行预算调整」生效</Text>

            {/* 预算饼状概览 */}
            <View style={{ flexDirection: 'row', backgroundColor: '#F0F4F8', padding: 10, marginBottom: 14, gap: 4 }}>
              {[
                { label: '民生', value: financeSliders.livelihood, color: '#1D2D44' },
                { label: '基建', value: financeSliders.infrastructure, color: '#A62121' },
                { label: '教科', value: financeSliders.education, color: '#2a7a3b' },
                { label: '行政', value: financeSliders.admin, color: '#7B3F00' },
              ].map(item => (
                <View key={item.label} style={{ flex: item.value, backgroundColor: item.color, height: 20, justifyContent: 'center', alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{item.label}{item.value}%</Text>
                </View>
              ))}
            </View>

            {/* 调节器 */}
            {(
              [
                { key: 'livelihood', label: '民生保障支出', color: '#1D2D44', desc: '社保/医疗/救助' },
                { key: 'infrastructure', label: '基础设施投入', color: '#A62121', desc: '道路/市政/园区' },
                { key: 'education', label: '教科文卫经费', color: '#2a7a3b', desc: '教育/卫生/科技' },
                { key: 'admin', label: '行政运营费用', color: '#7B3F00', desc: '机关/编制/公务' },
              ] as { key: keyof typeof financeSliders; label: string; color: string; desc: string }[]
            ).map(item => (
              <View key={item.key} style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <View>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{item.label}</Text>
                    <Text style={{ fontSize: 10, color: '#aaa' }}>{item.desc}</Text>
                  </View>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: item.color }}>{financeSliders[item.key]}%</Text>
                </View>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {[-5, -1, +1, +5].map(delta => {
                    const newVal = Math.max(5, Math.min(60, financeSliders[item.key] + delta));
                    const total = Object.values({ ...financeSliders, [item.key]: newVal }).reduce((a, b) => a + b, 0);
                    const disabled = total !== 100 && delta > 0 ? total > 100 : false;
                    return (
                      <Pressable
                        key={delta}
                        onPress={() => {
                          const next = Math.max(5, Math.min(60, financeSliders[item.key] + delta));
                          const diff = next - financeSliders[item.key];
                          // 从行政经费中自动补偿差值，保持总和100
                          const otherKey = item.key === 'admin' ? 'livelihood' : 'admin';
                          const otherNext = Math.max(5, Math.min(60, financeSliders[otherKey] - diff));
                          setFinanceSliders(prev => ({ ...prev, [item.key]: next, [otherKey]: otherNext }));
                        }}
                        disabled={disabled}
                        style={{ flex: 1, backgroundColor: disabled ? '#E0E0E0' : delta < 0 ? '#FFF3F3' : '#F0FFF0', borderWidth: 1, borderColor: delta < 0 ? '#FFCCCC' : '#B8DDB8', paddingVertical: 6, alignItems: 'center' }}
                      >
                        <Text style={{ fontSize: 12, color: delta < 0 ? '#c0392b' : '#2a7a3b', fontWeight: '700' }}>
                          {delta > 0 ? '+' : ''}{delta}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}

            {/* 执行按钮 */}
            <Pressable
              disabled={financeApplyLoading}
              onPress={async () => {
                if (!save) return;
                setFinanceApplyLoading(true);
                try {
                  // 根据分配比例计算加成
                  const livBonus = Math.floor((financeSliders.livelihood - 35) / 5);
                  const infraBonus = Math.floor((financeSliders.infrastructure - 30) / 5);
                  const eduBonus = Math.floor((financeSliders.education - 20) / 5);
                  await updateGameSave({
                    cityLivelihood: Math.min(100, save.cityLivelihood + Math.max(0, livBonus)),
                    cityGdp: Math.min(100, save.cityGdp + Math.max(0, infraBonus + eduBonus)),
                    meritPoints: save.meritPoints + 12,
                    bossFavor: Math.min(100, save.bossFavor + 2),
                  });
                  setFeedback('预算调整已执行，各项指数已按比例更新');
                  setTimeout(() => setFeedback(''), 3500);
                } catch {
                  setFeedback('操作失败，请重试');
                  setTimeout(() => setFeedback(''), 3000);
                } finally {
                  setFinanceApplyLoading(false);
                }
              }}
              style={{
                backgroundColor: financeApplyLoading ? '#ccc' : '#A62121',
                padding: 12, alignItems: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                {financeApplyLoading ? '调整中…' : '执行预算调整'}
              </Text>
              <Text style={{ color: '#ffcdd2', fontSize: 10, marginTop: 2 }}>
                总比例需保持 100%（当前：{Object.values(financeSliders).reduce((a, b) => a + b, 0)}%）
              </Text>
            </Pressable>
          </View>
        )}

        {/* ===== 住建局：在建项目进度追踪面板 ===== */}
        {deptKey === 'urban' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>在建项目进度追踪</Text>

            {buildProjects.length === 0 ? (
              <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                <Text style={{ fontSize: 32, marginBottom: 8 }}>🏗</Text>
                <Text style={{ fontSize: 13, color: '#888' }}>暂无在建项目</Text>
                <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>通过施政行动启动建设项目</Text>
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {buildProjects.slice(0, 6).map(proj => {
                  const elapsed = Math.max(0, (save.gameDays ?? 0) - proj.startDay);
                  const pct = Math.min(100, proj.durationDays > 0 ? Math.round((elapsed / proj.durationDays) * 100) : 100);
                  const isDone = proj.status === 'done';
                  const statusColor = isDone ? '#2a7a3b' : pct >= 60 ? '#1D2D44' : '#e65100';
                  const statusLabel = isDone ? '已完工' : pct >= 60 ? '施工中' : '前期准备';
                  const categoryLabel: Record<string, string> = { town: '乡镇级', county: '县级', city: '市级', province: '省级' };
                  return (
                    <View key={proj.id} style={{ borderWidth: 1, borderColor: '#E0E0E0', padding: 12 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#222', marginBottom: 2 }}>{proj.name}</Text>
                          <Text style={{ fontSize: 10, color: '#888' }}>{categoryLabel[proj.category] ?? proj.category} · 第 {proj.startDay} 天开工</Text>
                        </View>
                        <View style={{ backgroundColor: statusColor + '22', borderWidth: 1, borderColor: statusColor, paddingHorizontal: 8, paddingVertical: 4, marginLeft: 8 }}>
                          <Text style={{ fontSize: 10, color: statusColor, fontWeight: '700' }}>{statusLabel}</Text>
                        </View>
                      </View>
                      {/* 进度条 */}
                      <View style={{ height: 8, backgroundColor: '#E0E0E0', marginBottom: 4 }}>
                        <View style={{ width: `${pct}%`, height: 8, backgroundColor: statusColor }} />
                      </View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 10, color: '#888' }}>进度 {pct}%</Text>
                        <Text style={{ fontSize: 10, color: '#888' }}>工期 {proj.durationDays} 天</Text>
                      </View>
                    </View>
                  );
                })}
                {buildProjects.length > 6 && (
                  <Text style={{ fontSize: 11, color: '#888', textAlign: 'center' }}>共 {buildProjects.length} 个项目，显示最新6项</Text>
                )}
              </View>
            )}

            <View style={{ backgroundColor: '#EEF2F7', padding: 10, marginTop: 12 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', lineHeight: 17 }}>
                住建局负责统筹城市建设与规划审批。项目完工后自动计入城市指数提升。进度条颜色：绿色=完工，蓝色=施工中，橙色=前期准备。
              </Text>
            </View>
          </View>
        )}

        {/* ===== 教育局：教育资源调配面板 ===== */}
        {deptKey === 'education' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>教育资源调配</Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#1D2D44' }}>{save.cityLivelihood}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>民生满意度</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#1D2D44' }}>{save.fundBalance.toFixed(0)}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>资金余额(万)</Text>
              </View>
            </View>

            {[
              {
                key: 'teacher', title: '师资力量强化', icon: '👨‍🏫',
                desc: '开展骨干教师培训，引进优秀师资，提升全市教育质量',
                cost: 40, livBonus: 6, meritBonus: 14, btnColor: '#1D2D44',
              },
              {
                key: 'school', title: '校舍设施改造', icon: '🏫',
                desc: '对危旧校舍进行加固改造，新建教学楼与运动场，改善办学条件',
                cost: 80, livBonus: 5, meritBonus: 18, btnColor: '#A62121',
              },
              {
                key: 'equipment', title: '教学设备更新', icon: '💻',
                desc: '为全市中小学配备现代化多媒体教学设备，推进智慧校园建设',
                cost: 50, livBonus: 4, meritBonus: 12, btnColor: '#2a7a3b',
              },
            ].map(item => {
              const done = executedToday.has(`edu_${item.key}`);
              const canAfford = (save.fundBalance ?? 0) >= item.cost;
              return (
                <View key={item.key} style={{ borderWidth: 1, borderColor: done ? '#E0E0E0' : '#D9D9D9', padding: 12, marginBottom: 8, backgroundColor: done ? '#FAFAFA' : '#fff' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: done ? '#999' : '#222', marginBottom: 4 }}>{item.icon} {item.title}</Text>
                      <Text style={{ fontSize: 11, color: '#666', lineHeight: 16, marginBottom: 6 }}>{item.desc}</Text>
                      <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
                        <View style={{ backgroundColor: '#fff3e0', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#e65100' }}>支出 {item.cost}万</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>民生+{item.livBonus}</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>政绩+{item.meritBonus}</Text>
                        </View>
                      </View>
                    </View>
                    {done ? (
                      <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10 }}>
                        <Text style={{ color: '#fff', fontSize: 11 }}>已完成</Text>
                      </View>
                    ) : (
                      <Pressable
                        disabled={!canAfford}
                        onPress={async () => {
                          if (!save || !canAfford) return;
                          await spendFund(item.cost, `${deptDisplayName}专项 · ${item.title}`, {
                            cityLivelihood: Math.min(100, save.cityLivelihood + item.livBonus),
                            meritPoints: save.meritPoints + item.meritBonus,
                          }, 'capital', 'special');
                          setExecutedToday(prev => new Set([...prev, `edu_${item.key}`]));
                          setFeedback(`${item.title}完成，民生+${item.livBonus}，资金-${item.cost}万`);
                          setTimeout(() => setFeedback(''), 3500);
                        }}
                        style={{ backgroundColor: !canAfford ? '#ccc' : item.btnColor, paddingHorizontal: 10, paddingVertical: 8, marginLeft: 10, justifyContent: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                          {!canAfford ? '资金不足' : '执行'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ===== 卫健委：医疗资源配置面板 ===== */}
        {deptKey === 'health' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>医疗资源配置</Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#1D2D44' }}>{save.cityLivelihood}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>民生满意度</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#2a7a3b' }}>{save.fundBalance.toFixed(0)}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>资金余额(万)</Text>
              </View>
            </View>

            {[
              {
                key: 'primary', title: '基层医疗服务提升', icon: '🏥',
                desc: '扩充社区卫生服务中心，配备家庭医生签约服务，让群众小病不出村',
                cost: 45, livBonus: 7, meritBonus: 15, btnColor: '#2a7a3b',
              },
              {
                key: 'county', title: '县级医院能力建设', icon: '🏨',
                desc: '购置大型医疗设备，新增外科和重症监护床位，提升急危重症救治能力',
                cost: 90, livBonus: 6, meritBonus: 20, btnColor: '#1D2D44',
              },
              {
                key: 'specialist', title: '专科医疗引进', icon: '🔬',
                desc: '与三甲医院开展托管合作，引进专科名医坐诊，提高疑难杂症诊治水平',
                cost: 60, livBonus: 5, meritBonus: 16, btnColor: '#A62121',
              },
            ].map(item => {
              const done = executedToday.has(`health_${item.key}`);
              const canAfford = (save.fundBalance ?? 0) >= item.cost;
              return (
                <View key={item.key} style={{ borderWidth: 1, borderColor: done ? '#E0E0E0' : '#D9D9D9', padding: 12, marginBottom: 8, backgroundColor: done ? '#FAFAFA' : '#fff' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: done ? '#999' : '#222', marginBottom: 4 }}>{item.icon} {item.title}</Text>
                      <Text style={{ fontSize: 11, color: '#666', lineHeight: 16, marginBottom: 6 }}>{item.desc}</Text>
                      <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
                        <View style={{ backgroundColor: '#fff3e0', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#e65100' }}>支出 {item.cost}万</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>民生+{item.livBonus}</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>政绩+{item.meritBonus}</Text>
                        </View>
                      </View>
                    </View>
                    {done ? (
                      <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10 }}>
                        <Text style={{ color: '#fff', fontSize: 11 }}>已完成</Text>
                      </View>
                    ) : (
                      <Pressable
                        disabled={!canAfford}
                        onPress={async () => {
                          if (!save || !canAfford) return;
                          await spendFund(item.cost, `${deptDisplayName}专项 · ${item.title}`, {
                            cityLivelihood: Math.min(100, save.cityLivelihood + item.livBonus),
                            meritPoints: save.meritPoints + item.meritBonus,
                          }, 'capital', 'special');
                          setExecutedToday(prev => new Set([...prev, `health_${item.key}`]));
                          setFeedback(`${item.title}完成，民生+${item.livBonus}，资金-${item.cost}万`);
                          setTimeout(() => setFeedback(''), 3500);
                        }}
                        style={{ backgroundColor: !canAfford ? '#ccc' : item.btnColor, paddingHorizontal: 10, paddingVertical: 8, marginLeft: 10, justifyContent: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                          {!canAfford ? '资金不足' : '配置'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        {/* ===== 生态环境局：排污监察面板 ===== */}
        {deptKey === 'ecology' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>排污监察管理</Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <View style={{ flex: 1, backgroundColor: save.cityEcology >= 60 ? '#F0FFF0' : '#FFF3F3', borderWidth: 1, borderColor: save.cityEcology >= 60 ? '#B8DDB8' : '#FFCCCC', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: save.cityEcology >= 60 ? '#2a7a3b' : '#c0392b' }}>{save.cityEcology}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>生态环境指数</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#1D2D44' }}>{save.cityGdp}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>经济发展指数</Text>
              </View>
            </View>

            {/* 快捷专项监察 */}
            {[
              { key: 'water', title: '水源地保护专项', icon: '💧', desc: '对饮用水源地周边进行排查整治，限制排污企业准入', ecoBon: 6, merit: 14 },
              { key: 'air', title: '大气污染防治', icon: '🌬', desc: '对重点工业企业开展废气排放专项监察，强制安装净化设备', ecoBon: 5, merit: 12 },
              { key: 'solid', title: '固废处置整治', icon: '♻', desc: '排查清理非正规固废堆场，推进垃圾分类和无害化处置', ecoBon: 4, merit: 10 },
            ].map(item => {
              const done = executedToday.has(`eco_${item.key}`);
              return (
                <View key={item.key} style={{ borderWidth: 1, borderColor: done ? '#E0E0E0' : '#D9D9D9', padding: 12, marginBottom: 8, backgroundColor: done ? '#FAFAFA' : '#fff' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: done ? '#999' : '#222', marginBottom: 4 }}>{item.icon} {item.title}</Text>
                      <Text style={{ fontSize: 11, color: '#666', lineHeight: 16, marginBottom: 6 }}>{item.desc}</Text>
                      <View style={{ flexDirection: 'row', gap: 4 }}>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>生态+{item.ecoBon}</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>政绩+{item.merit}</Text>
                        </View>
                      </View>
                    </View>
                    {done ? (
                      <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10 }}>
                        <Text style={{ color: '#fff', fontSize: 11 }}>已执行</Text>
                      </View>
                    ) : (
                      <Pressable
                        disabled={ecologyInspectLoading === item.key}
                        onPress={async () => {
                          if (!save) return;
                          setEcologyInspectLoading(item.key);
                          await updateGameSave({
                            cityEcology: Math.min(100, save.cityEcology + item.ecoBon),
                            meritPoints: save.meritPoints + item.merit,
                          });
                          setExecutedToday(prev => new Set([...prev, `eco_${item.key}`]));
                          setFeedback(`${item.title}完成，生态+${item.ecoBon}`);
                          setTimeout(() => setFeedback(''), 3500);
                          setEcologyInspectLoading(null);
                        }}
                        style={{ backgroundColor: ecologyInspectLoading === item.key ? '#ccc' : '#2a7a3b', paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10, justifyContent: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                          {ecologyInspectLoading === item.key ? '执行中…' : '执行'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}

            {/* 一键全部限产整治 */}
            <Pressable
              disabled={!!ecologyInspectLoading}
              onPress={async () => {
                if (!save) return;
                setEcologyInspectLoading('all');
                await updateGameSave({
                  cityEcology: Math.min(100, save.cityEcology + 10),
                  cityBusiness: Math.max(0, save.cityBusiness - 5),
                  meritPoints: save.meritPoints + 20,
                  bossFavor: Math.min(100, save.bossFavor + 3),
                });
                setFeedback('全市工业企业限产整治完成，生态+10（营商-5）');
                setTimeout(() => setFeedback(''), 4000);
                setEcologyInspectLoading(null);
              }}
              style={{
                backgroundColor: ecologyInspectLoading ? '#ccc' : '#2a7a3b',
                padding: 12, alignItems: 'center', marginTop: 4,
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                {ecologyInspectLoading === 'all' ? '整治中…' : '一键全市限产整治'}
              </Text>
              <Text style={{ color: '#c8e6c9', fontSize: 10, marginTop: 2 }}>
                生态+10 / 政绩+20，但营商-5（大规模整治有代价）
              </Text>
            </Pressable>
          </View>
        )}

        {/* ===== 农业农村局：粮食安全面板 ===== */}
        {deptKey === 'agriculture' && save && (
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>粮食安全与农业振兴</Text>

            {/* 指标卡 */}
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              <View style={{ flex: 1, backgroundColor: '#F0FFF0', borderWidth: 1, borderColor: '#B8DDB8', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#2a7a3b' }}>{save.cityGdp}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>经济发展指数</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: '#F0FFF0', borderWidth: 1, borderColor: '#B8DDB8', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: '#2a7a3b' }}>{save.cityLivelihood}</Text>
                <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>民生满意度</Text>
              </View>
            </View>

            {/* 四大举措 */}
            {[
              {
                key: 'grain', title: '粮食生产功能区划定', icon: '🌾',
                desc: '划定永久性粮食生产功能区，落实最严格农田保护制度，确保粮食安全底线',
                cost: 0, gdpBonus: 3, livBonus: 4, meritBonus: 16, btnColor: '#2a7a3b', free: true,
              },
              {
                key: 'tech', title: '农业科技推广站建设', icon: '🔬',
                desc: '在各乡镇设立农技推广站，引进高产良种和现代种植技术',
                cost: 50, gdpBonus: 5, livBonus: 3, meritBonus: 14, btnColor: '#1D2D44', free: false,
              },
              {
                key: 'modern', title: '农村土地流转推进', icon: '🏡',
                desc: '推进农村土地经营权有序流转，发展适度规模经营，促进农民增收',
                cost: 30, gdpBonus: 4, livBonus: 5, meritBonus: 12, btnColor: '#7B3F00', free: false,
              },
              {
                key: 'market', title: '农产品产销对接平台', icon: '🛒',
                desc: '建立农产品直销平台，开展电商助农，打通农产品进城销售渠道',
                cost: 40, gdpBonus: 6, livBonus: 4, meritBonus: 15, btnColor: '#A62121', free: false,
              },
            ].map(item => {
              const done = executedToday.has(`agri_${item.key}`);
              const canAfford = item.free || (save.fundBalance ?? 0) >= item.cost;
              return (
                <View key={item.key} style={{ borderWidth: 1, borderColor: done ? '#E0E0E0' : '#D9D9D9', padding: 12, marginBottom: 8, backgroundColor: done ? '#FAFAFA' : '#fff' }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: done ? '#999' : '#222', marginBottom: 4 }}>{item.icon} {item.title}</Text>
                      <Text style={{ fontSize: 11, color: '#666', lineHeight: 16, marginBottom: 6 }}>{item.desc}</Text>
                      <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
                        {!item.free && (
                          <View style={{ backgroundColor: '#fff3e0', paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 10, color: '#e65100' }}>支出 {item.cost}万</Text>
                          </View>
                        )}
                        {item.free && (
                          <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 10, color: '#2a7a3b' }}>无需资金</Text>
                          </View>
                        )}
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>GDP+{item.gdpBonus}</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>民生+{item.livBonus}</Text>
                        </View>
                        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                          <Text style={{ fontSize: 10, color: '#2a7a3b' }}>政绩+{item.meritBonus}</Text>
                        </View>
                      </View>
                    </View>
                    {done ? (
                      <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 12, paddingVertical: 8, marginLeft: 10 }}>
                        <Text style={{ color: '#fff', fontSize: 11 }}>已推进</Text>
                      </View>
                    ) : (
                      <Pressable
                        disabled={!canAfford}
                        onPress={async () => {
                          if (!save || !canAfford) return;
                          const agriUpdates = {
                            cityGdp: Math.min(100, save.cityGdp + item.gdpBonus),
                            cityLivelihood: Math.min(100, save.cityLivelihood + item.livBonus),
                            meritPoints: save.meritPoints + item.meritBonus,
                          };
                          if (item.free) await updateGameSave(agriUpdates);
                          else await spendFund(item.cost, `农业专项 · ${item.title}`, agriUpdates, 'capital', 'special');
                          setExecutedToday(prev => new Set([...prev, `agri_${item.key}`]));
                          setFeedback(`${item.title}推进成功，GDP+${item.gdpBonus}，民生+${item.livBonus}`);
                          setTimeout(() => setFeedback(''), 3500);
                        }}
                        style={{ backgroundColor: !canAfford ? '#ccc' : item.btnColor, paddingHorizontal: 10, paddingVertical: 8, marginLeft: 10, justifyContent: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                          {!canAfford ? '资金不足' : '推进'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}
