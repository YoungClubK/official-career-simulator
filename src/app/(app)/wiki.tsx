// 游戏百科页面 — 分类检索 + 全文搜索

import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// ─── 百科数据 ──────────────────────────────────────────────

interface WikiEntry {
  id: string;
  category: string;
  title: string;
  content: string;
  tags: string[];
}

// 分类配置：含图标、颜色、标签背景
const WIKI_CATEGORIES: { key: string; label: string; icon: string; color: string; bg: string }[] = [
  { key: 'all',       label: '全部',   icon: '📚', color: '#1D2D44', bg: '#EEF2F7' },
  { key: 'basic',     label: '基础概念', icon: '📖', color: '#2A5A8B', bg: '#E3EEF9' },
  { key: 'gameplay',  label: '核心玩法', icon: '🎮', color: '#7B3FA0', bg: '#F3E8FC' },
  { key: 'dept',      label: '职能部门', icon: '🏛️', color: '#1D6B50', bg: '#E2F3ED' },
  { key: 'family',    label: '家庭系统', icon: '🏡', color: '#B36800', bg: '#FDF3E3' },
  { key: 'promotion', label: '晋升机制', icon: '🚀', color: '#A62121', bg: '#FDEAEA' },
  { key: 'special',   label: '特殊功能', icon: '✨', color: '#5A5A00', bg: '#FAFAE0' },
  { key: 'advanced',  label: '高级玩法', icon: '🔥', color: '#8B3A1A', bg: '#FDF0EA' },
];

const WIKI_DATA: WikiEntry[] = [
  // ── 基础概念 ────────────────────────────────────────────
  {
    id: 'rank-system', category: 'basic', title: '职级体系',
    content: '游戏共设15个职级，从乡镇科员（1级）到总书记/国家主席（15级）。每级晋升需满足：任职年限、政绩值、考评等级、道德值、上司好感度五项条件。年度排名超过80%对手（即前20%）可将所需任职年限缩短一半。',
    tags: ['职级', '晋升', '条件'],
  },
  {
    id: 'merit-points', category: 'basic', title: '政绩值',
    content: '政绩值是衡量执政成果的核心指标，通过推进时间自然增长、完成上司任务、执行施政行动、处理突发事件等方式积累。晋升成功后政绩值清零，重新开始新任期积累。',
    tags: ['政绩', '积累', '清零'],
  },
  {
    id: 'moral-value', category: 'basic', title: '道德值',
    content: '道德值反映主角的廉洁与品德状况，范围0-100。家庭幸福度过低、下属贪腐举报等事件会降低道德值。道德值低于30触发纪检警告，低于20触发调查事件，归零则游戏结束。晋升要求道德值≥40。',
    tags: ['道德', '廉洁', '纪检'],
  },
  {
    id: 'assessment', category: 'basic', title: '考评等级',
    content: '考评等级由城市四项指数（GDP、民生、生态、营商环境）综合均值决定。均值≥75为「优秀」，≥60为「良好」，<35为「不合格」，其余为「合格」。晋升要求考评等级为良好及以上。',
    tags: ['考评', '等级', '指数'],
  },
  {
    id: 'boss-favor', category: 'basic', title: '上司好感度',
    content: '上司好感度分三级（直属、二级、三级），影响晋升成功率。完成上司任务可提升好感度，超时未完成会扣减好感度。晋升要求直属上司好感度≥50，二三级上司≥40。',
    tags: ['好感度', '上司', '关系'],
  },
  {
    id: 'city-indexes', category: 'basic', title: '城市四项指数',
    content: 'GDP指数、民生指数、生态指数、营商环境指数，各自范围0-100，初始值50。由职能部门施政行动、城市建设、突发事件处理共同影响。任期结束时综合均值决定考评等级与政绩奖励。',
    tags: ['指数', 'GDP', '民生', '生态', '营商'],
  },
  {
    id: 'fund-balance', category: 'basic', title: '资金余额',
    content: '资金余额是城市财政的流动资产，单位为万元。主要来源：企业月度税收、税务局征管行动、财政局施政行动。主要支出：施政行动成本、城市建设投入、城市金融贷款偿还。显示时自动简写（如1.2亿）。',
    tags: ['资金', '财政', '税收'],
  },
  // ── 核心玩法 ────────────────────────────────────────────
  {
    id: 'time-advance', category: 'gameplay', title: '时间推进',
    content: '主界面点击「开始」按钮可自动推进时间，支持天/周/月三种粒度切换。时间推进过程中各项城市指数、政绩值、年龄等自动更新。每月触发部门汇报、月度报告、各类事件检测。',
    tags: ['时间', '推进', '月度'],
  },
  {
    id: 'subordinate-mgmt', category: 'gameplay', title: '下属管理',
    content: '下属拥有能力、忠诚、廉洁、魄力、经验五维属性，范围0-100。级别5+后可将下属任命至职能部门正职。任命后系统自动补充2-4名科员。忠诚或廉洁降至20以下可能触发贪腐举报事件。',
    tags: ['下属', '任命', '属性'],
  },
  {
    id: 'boss-tasks', category: 'gameplay', title: '上司任务',
    content: '每位上司（直属、二级、三级）分别提供任务，完成可获政绩奖励与晋升推荐。任务超期未完成自动扣减政绩-15和好感度-5。任务剩余天数<10天时标注「紧急」。可消耗10点好感度申请减负，延期30天（每任务限用一次）。',
    tags: ['任务', '超期', '减负'],
  },
  {
    id: 'faction', category: 'gameplay', title: '派系关系',
    content: '游戏内设改革派与务实派两个派系，各有关系值（0-100）。两派差值超过60时触发派系冲突，扣减政绩20并两派各降10。晋升时派系关系影响晋升成功率。',
    tags: ['派系', '改革', '务实', '冲突'],
  },
  {
    id: 'events', category: 'gameplay', title: '突发事件',
    content: '突发事件随机触发，每年不超过6次。每个事件提供2-4个分支选项，影响城市指数、政绩、道德值。新手期（游戏前30天）事件触发概率降低50%。仅级别1-11显示此功能。',
    tags: ['突发', '事件', '选项'],
  },
  {
    id: 'annual-rank', category: 'gameplay', title: '年度排名',
    content: '每游戏年结束时自动触发年度排名结算，根据城市四项指数综合评分与全国同级城市比较。排名前20%获「优秀」评定，将当前晋升所需任职年限缩短一半。',
    tags: ['排名', '年度', '优秀'],
  },
  // ── 职能部门 ────────────────────────────────────────────
  {
    id: 'dept-overview', category: 'dept', title: '职能部门概览',
    content: '游戏共有14个职能部门：公安、发改、财政、住建、教育、卫健、生态环境、市场监管、农业农村、人事、招商、税务、信访办、组织部。部门名称随职级自动切换（如「公安所→公安局→公安厅」）。',
    tags: ['部门', '职能', '名称'],
  },
  {
    id: 'dept-actions', category: 'dept', title: '施政行动',
    content: '每个职能部门提供多个施政行动，各有冷却时间与资金成本。执行后影响城市指数、政绩、资金等。「一键实施推荐行动」执行第一个可用行动；「一键全部布置」一次性执行所有未冷却行动，累积效果单次写入，不产生状态覆盖。',
    tags: ['施政', '行动', '冷却'],
  },
  {
    id: 'dept-police', category: 'dept', title: '公安局',
    content: '负责治安与社会稳定，影响安全指数与警力值。包含警力部署面板，提供警务调配、刑事侦查、交通整治三类一键操作。破案率受警力值影响。',
    tags: ['公安', '治安', '警力'],
  },
  {
    id: 'dept-invest', category: 'dept', title: '招商局',
    content: '负责招商引资，执行招商推介行动（inv1/inv2/inv3）后立即生成入驻企业。企业每月贡献税收，累计提升城市营商环境和资金余额。招商局局长能力越高，引进企业质量越好。',
    tags: ['招商', '企业', '税收'],
  },
  {
    id: 'dept-organization', category: 'dept', title: '组织部',
    content: '提供一键考评、正职任命、干部考察、提携干部功能。干部考察可发现四维属性均高于70的潜力下属，提携后其能力、忠诚、经验加速成长。市委以上人员由组织部每年一次提报晋升。',
    tags: ['组织部', '考察', '提携'],
  },
  {
    id: 'dept-ecology', category: 'dept', title: '生态环境局',
    content: '负责环境保护，影响生态指数。包含排污监察面板，可查看高污染企业列表，支持逐企业整治或一键全部限产。整治行动提升生态指数但可能影响营商环境。',
    tags: ['生态', '环保', '排污'],
  },
  // ── 家庭系统 ────────────────────────────────────────────
  {
    id: 'marriage', category: 'family', title: '婚姻系统',
    content: '主角年龄≥25岁可进行恋爱与结婚。配偶关系值范围0-100，每月自然衰减2点。配偶关系值降至0触发婚姻危机。点击「约会」消耗10政绩值，提升配偶关系值+15。',
    tags: ['婚姻', '配偶', '约会'],
  },
  {
    id: 'children', category: 'family', title: '子女培养',
    content: '子女拥有学业、健康、品德三维属性（0-100）。投入时间或资金可提升属性。学业达到80时解锁「重点高校」奖励（+30政绩），品德达到80时获「品学兼优」称号（+20政绩）。子女成年后可选择工作方向。',
    tags: ['子女', '培养', '里程碑'],
  },
  {
    id: 'family-happiness', category: 'family', title: '家庭幸福度',
    content: '家庭幸福度由配偶关系值（权重0.6）与子女平均分（权重0.4）综合计算。幸福度<20每月扣道德值1，>80每月加道德值0.5。幸福度降至0触发家庭危机事件。',
    tags: ['幸福度', '家庭', '道德'],
  },
  // ── 晋升机制 ────────────────────────────────────────────
  {
    id: 'promotion-conditions', category: 'promotion', title: '晋升条件',
    content: '同时满足以下全部条件方可申请晋升：①任职年限达标（年度优秀可减半）②政绩值达标 ③考评等级「良好」及以上 ④道德值≥40 ⑤直属上司好感度≥50 ⑥二三级上司好感度≥40。晋升成功后政绩值清零。',
    tags: ['晋升', '条件', '年限'],
  },
  {
    id: 'promotion-vote', category: 'promotion', title: '总理晋升投票',
    content: '从13级（国务院副总理）晋升至14级（国务院总理）需通过全国领导人名单投票，支持率达到65%以上方可晋升；晋升15级（总书记/国家主席）需党代会选举支持率≥75%。支持率受派系关系、上司好感度等综合影响。',
    tags: ['投票', '总理', '支持率'],
  },
  {
    id: 'rank-names', category: 'promotion', title: '完整职级一览',
    content: '1级：乡镇科员 / 2级：副乡镇长 / 3级：乡镇长 / 4级：县委常委/副县长 / 5级：县长/区长 / 6级：县委书记/区委书记 / 7级：副市长/市政府秘书长 / 8级：市长 / 9级：市委书记 / 10级：省长/副省长 / 11级：省委书记 / 12级：国务院部长 / 13级：国务院副总理 / 14级：国务院总理 / 15级：总书记/国家主席/军委主席',
    tags: ['职级', '名称', '一览'],
  },
  // ── 特殊功能 ────────────────────────────────────────────
  {
    id: 'secretary', category: 'special', title: '秘书系统',
    content: '级别5+自动配备专属秘书，能力值每月+1（上限100）。提供：喊人谈话、整理公文、安排日程、协助起草文件、辅助申请配合等功能。秘书能力越高，各项辅助效果越好。',
    tags: ['秘书', '辅助', '能力'],
  },
  {
    id: 'exchange-officer', category: 'special', title: '干部交流任职',
    content: '每180天自动触发一次干部交流任职事件，玩家可选择接收或婉拒来自其他城市的干部。接收后该干部成为下属，其属性由随机生成。仅级别8+显示此功能。',
    tags: ['交流', '干部', '任职'],
  },
  {
    id: 'construction', category: 'special', title: '城市建设',
    content: '级别1-11显示城市建设功能。可建设民生类、经济类、环境类项目，各有建设周期与成本。项目竣工后自动提升对应城市指数并给予一次性政绩奖励。建设中无法取消。',
    tags: ['建设', '项目', '竣工'],
  },
  {
    id: 'ministry-rotation', category: 'special', title: '国务院部委轮换',
    content: '晋升至12级（国务院部长）后不再管理城市，改为负责全国专项工作。每365天自动轮换到新的部委，政绩持续积累不清零，直到满足条件晋升至13级（副总理）。',
    tags: ['部委', '轮换', '国务院'],
  },
  {
    id: 'newbie-phase', category: 'special', title: '新手期保护',
    content: '游戏前30天（新手期）享有特殊保护：突发事件触发概率降低50%；上司任务宽限期自动延长30天；上级来访考察概率降低50%。新手期结束后恢复正常难度，帮助新玩家平稳上手。',
    tags: ['新手', '保护', '难度'],
  },
  // ── 高级玩法 ────────────────────────────────────────────
  {
    id: 'anti-corruption', category: 'advanced', title: '反腐专项行动',
    content: '高级别（市委书记以上）解锁反腐专项行动。系统随机生成贪腐案件（来源：群众举报、巡视组移交、审计发现等）。点击案件可启动调查，调查进度随游戏时间推进。调查完成后需作出最终处置决定：双开（+道德值+政绩，-派系关系）、降职、警告、无罪释放（-道德值）。严厉处置提升廉洁声望，宽松处置则有利于特定派系关系。',
    tags: ['反腐', '案件', '调查', '处置'],
  },
  {
    id: 'public-survey', category: 'advanced', title: '民意调查系统',
    content: '高级别（市委书记以上）可发起民意调查项目，了解辖区民众诉求。共有四类调查：民生满意度（30天/15万）、政策支持度（20天/10万）、干部评价（25天/12万）、城市发展意见征集（35天/18万）。调查完成后生成结果报告，包含满意度评分、主要诉求、改进建议等。采纳调查建议可提升对应城市指数并获得政绩奖励。同时只能运行一项调查。',
    tags: ['民意', '调查', '满意度', '建议'],
  },
  {
    id: 'policy-research', category: 'advanced', title: '政策研究院',
    content: '高级别解锁政策研究院，可立项研究五类政策方向：经济政策、民生政策、生态政策、科技政策、教育政策。研究完成后形成政策草案，草案包含政策目标、实施路径、预期效果和预算说明。颁布实施后持续影响城市指数，并给予一次性政绩奖励。正在研究或已颁布的政策无法重复立项，需等待现有政策实施完毕。',
    tags: ['政策', '研究', '草案', '颁布'],
  },
  {
    id: 'petition-center', category: 'advanced', title: '信访处置中心',
    content: '信访处置中心负责受理并处置来自辖区群众的上访案件。案件分三类：个人申诉（绿色）、群体上访（橙色）、特殊信访（红色），以及紧急/一般/低优三个优先级。对个人案件可选择「调解化解」（+政绩+15、+道德+8）、「依法处理」或「隐患上报」三种处置方式。群体上访额外触发「群体性事件」，需从主动接访、派专班接返、协调截访等策略中选择——强制截访会严重扣减政绩和道德值，需谨慎选择。妥善处置信访可显著提升政绩、民生指数与上司好感度。',
    tags: ['信访', '上访', '群体事件', '调解'],
  },
  {
    id: 'public-opinion', category: 'advanced', title: '公众舆情',
    content: '公众舆情页面管理辖区舆情热度（0-100），热度来源于民生指数偏低和未处理的投诉热点。舆情状态分五级：平稳（<20）→关注→发酵→危机→爆发（≥80），高热度持续不处理将扣减政绩与道德值。功能包含三个标签页：①「投诉热点」列出6项民生诉求（交通/医疗/教育/住房/生态），处理后降低舆情热度并提升民生指数；②「听证会」每60天可召开一次，全面降低舆情热度+10并加政绩；③「媒体公关」提供新闻发布会、权威专访、官方互动平台、删帖管控四种手段，可快速压降舆情但各有代价。',
    tags: ['舆情', '投诉', '听证会', '媒体公关'],
  },
  {
    id: 'special-campaign', category: 'advanced', title: '专项整治行动',
    content: '专项整治行动共五类，各有冷却时间与资金成本：①扫黑除恶（90天冷却/40万，+治安+15、-营商-3）②环保专项整治（60天/30万，+生态+18、-GDP-5）③食品安全专项整治（45天/20万，+民生+10）④违法建筑专项清查（75天/25万，+民生+6）⑤交通秩序专项整治（30天/15万，+治安+8+民生+7）。每类行动分「准备→打击→总结」三阶段，可激活「派系协调」加成（需对应派系关系值达标），获额外指数奖励与政绩加成。行动存档至「整治成果档案」，可查看历史执行记录。',
    tags: ['专项', '整治', '行动', '扫黑', '环保', '派系'],
  },
];

// ─── 版本更新说明 ─────────────────────────────────────────────
interface UpdateLog {
  version: string;
  date: string;
  items: string[];
}

// 每次版本更新只需在此数组头部追加一条记录，百科页面会自动展示最新说明
const UPDATE_LOGS: UpdateLog[] = [
  {
    version: 'v51',
    date: '2026-05-17',
    items: [
      '🗂️ 百科页面取消分类标签栏，改为按分类自动分组展示',
      '📋 新增版本更新说明区块，每次更新自动展示最新内容',
    ],
  },
  {
    version: 'v50',
    date: '2026-05-17',
    items: [
      '🎨 全面优化百科页面视觉：词条卡片左侧彩色指示条、标签彩色胶囊',
      '📂 全部模式下词条按分类自动分组，更易导航',
      '🔧 修复分类标签栏竖向显示过长 BUG',
    ],
  },
  {
    version: 'v47',
    date: '2026-05-16',
    items: [
      '📝 新增「信访处置中心」「公众舆情」「专项整治行动」三条高级玩法词条',
      '🐛 修复百科页面顶部过长 BUG（动态适配安全区高度）',
    ],
  },
  {
    version: 'v46',
    date: '2026-05-16',
    items: [
      '📚 新增高级玩法分类（反腐专项行动/民意调查系统/政策研究院）',
      '🔒 新增「新手期保护」特殊功能词条，共 25 个词条',
    ],
  },
];

// ─── 辅助：每个分类对应左侧指示条颜色 ────────────────────────
function getCatConfig(key: string) {
  return WIKI_CATEGORIES.find(c => c.key === key) ?? WIKI_CATEGORIES[0];
}

// ─── 词条卡片 ──────────────────────────────────────────────
interface EntryCardProps {
  item: WikiEntry;
  expanded: boolean;
  onToggle: () => void;
  onTagPress: (tag: string) => void;
}

function EntryCard({ item, expanded, onToggle, onTagPress }: EntryCardProps) {
  const cat = getCatConfig(item.category);
  return (
    <Pressable
      onPress={onToggle}
      style={{
        backgroundColor: '#FFFFFF',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: expanded ? cat.color : '#EBEBEA',
        overflow: 'hidden',
        // iOS smooth corners
        ...(({ borderCurve: 'continuous' }) as object),
      }}
    >
      {/* 左侧彩色指示条 + 内容 */}
      <View style={{ flexDirection: 'row' }}>
        {/* 左侧色条 */}
        <View style={{ width: 4, backgroundColor: cat.color, borderTopLeftRadius: 10, borderBottomLeftRadius: expanded ? 0 : 10 }} />

        {/* 词条头部 */}
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 13 }}>
          <View style={{ flex: 1 }}>
            {/* 标题行 */}
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A' }}>{item.title}</Text>
              <View style={{ backgroundColor: cat.bg, borderRadius: 20, paddingHorizontal: 7, paddingVertical: 2 }}>
                <Text style={{ fontSize: 10, color: cat.color, fontWeight: '600' }}>{cat.icon} {cat.label}</Text>
              </View>
            </View>
            {/* 未展开时显示首行预览 */}
            {!expanded && (
              <Text style={{ fontSize: 12, color: '#999999', marginTop: 4, lineHeight: 17 }} numberOfLines={1}>
                {item.content}
              </Text>
            )}
          </View>
          {/* 展开箭头 */}
          <View style={{
            marginLeft: 10, width: 22, height: 22, borderRadius: 11,
            backgroundColor: expanded ? cat.color : '#F2F2F0',
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Text style={{ fontSize: 10, color: expanded ? '#FFFFFF' : '#888888', lineHeight: 12 }}>
              {expanded ? '▲' : '▼'}
            </Text>
          </View>
        </View>
      </View>

      {/* 展开详情区 */}
      {expanded && (
        <View style={{
          marginLeft: 4,
          paddingHorizontal: 12, paddingTop: 10, paddingBottom: 14,
          borderTopWidth: 1, borderTopColor: '#F2F2F0',
          backgroundColor: '#FAFAF8',
        }}>
          <Text style={{ fontSize: 13, color: '#2A2A2A', lineHeight: 23, letterSpacing: 0.2 }}>
            {item.content}
          </Text>
          {/* 标签胶囊 */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 12 }}>
            {item.tags.map(tag => (
              <Pressable
                key={tag}
                onPress={() => onTagPress(tag)}
                style={{
                  backgroundColor: cat.bg,
                  borderRadius: 20,
                  paddingHorizontal: 9, paddingVertical: 3,
                  borderWidth: 1, borderColor: cat.color + '33',
                }}
              >
                <Text style={{ fontSize: 11, color: cat.color, fontWeight: '600' }}># {tag}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={{ fontSize: 10, color: '#BBBBBB', marginTop: 8 }}>
            点击标签可快速检索相关词条
          </Text>
        </View>
      )}
    </Pressable>
  );
}

// ─── 主页面 ──────────────────────────────────────────────────

export default function WikiScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [searchText, setSearchText] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [logExpanded, setLogExpanded] = useState(false);

  const filteredData = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    if (!q) return WIKI_DATA;
    return WIKI_DATA.filter(entry =>
      entry.title.toLowerCase().includes(q) ||
      entry.content.toLowerCase().includes(q) ||
      entry.tags.some(t => t.includes(q))
    );
  }, [searchText]);

  // 未搜索时按分类分组；搜索时扁平展示
  const showGrouped = searchText.trim() === '';

  type ListItem =
    | { type: 'header'; catKey: string; label: string; icon: string; color: string; count: number }
    | { type: 'entry'; entry: WikiEntry };

  const listData: ListItem[] = useMemo(() => {
    if (!showGrouped) {
      return filteredData.map(e => ({ type: 'entry' as const, entry: e }));
    }
    const result: ListItem[] = [];
    WIKI_CATEGORIES.filter(c => c.key !== 'all').forEach(cat => {
      const entries = WIKI_DATA.filter(e => e.category === cat.key);
      if (entries.length === 0) return;
      result.push({ type: 'header', catKey: cat.key, label: cat.label, icon: cat.icon, color: cat.color, count: entries.length });
      entries.forEach(e => result.push({ type: 'entry', entry: e }));
    });
    return result;
  }, [showGrouped, filteredData]);

  // 版本更新说明卡片（展示最新 1 条，折叠后可查看更多）
  const latestLog = UPDATE_LOGS[0];
  const olderLogs = UPDATE_LOGS.slice(1);

  const UpdateLogCard = (
    <View style={{
      marginHorizontal: 12, marginTop: 12, marginBottom: 4,
      backgroundColor: '#FFFFFF', borderRadius: 12,
      borderWidth: 1, borderColor: '#E3EEF9',
      overflow: 'hidden',
    }}>
      {/* 标题栏 */}
      <Pressable
        onPress={() => setLogExpanded(v => !v)}
        style={{
          flexDirection: 'row', alignItems: 'center',
          paddingHorizontal: 14, paddingVertical: 11,
          backgroundColor: '#EEF4FB', gap: 8,
        }}
      >
        <Text style={{ fontSize: 14 }}>📋</Text>
        <Text style={{ flex: 1, fontSize: 13, fontWeight: '700', color: '#1D2D44' }}>版本更新说明</Text>
        <View style={{
          backgroundColor: '#1D2D44', borderRadius: 10,
          paddingHorizontal: 7, paddingVertical: 2, marginRight: 6,
        }}>
          <Text style={{ fontSize: 10, color: '#FFFFFF', fontWeight: '700' }}>{latestLog.version}</Text>
        </View>
        <Text style={{ fontSize: 11, color: '#888' }}>{logExpanded ? '▲' : '▼'}</Text>
      </Pressable>

      {/* 最新版本条目 */}
      <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: logExpanded ? 4 : 12 }}>
        <Text style={{ fontSize: 10, color: '#AAAAAA', marginBottom: 6 }}>{latestLog.date}</Text>
        {latestLog.items.map((item, i) => (
          <Text key={i} style={{ fontSize: 12, color: '#333', lineHeight: 20, marginBottom: 3 }}>{item}</Text>
        ))}
      </View>

      {/* 历史版本（折叠展开） */}
      {logExpanded && olderLogs.map(log => (
        <View key={log.version} style={{
          paddingHorizontal: 14, paddingTop: 8, paddingBottom: 10,
          borderTopWidth: 1, borderTopColor: '#F2F2F0',
        }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 5 }}>
            <View style={{
              backgroundColor: '#F2F2F0', borderRadius: 8,
              paddingHorizontal: 6, paddingVertical: 1,
            }}>
              <Text style={{ fontSize: 10, color: '#555', fontWeight: '600' }}>{log.version}</Text>
            </View>
            <Text style={{ fontSize: 10, color: '#AAAAAA' }}>{log.date}</Text>
          </View>
          {log.items.map((item, i) => (
            <Text key={i} style={{ fontSize: 12, color: '#555', lineHeight: 19, marginBottom: 2 }}>{item}</Text>
          ))}
        </View>
      ))}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F5F8' }}>
      <StatusBar style="light" backgroundColor="#1D2D44" />

      {/* 顶部导航 */}
      <View style={{
        backgroundColor: '#1D2D44',
        paddingTop: insets.top + 12, paddingBottom: 16,
        paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center',
      }}>
        <Pressable onPress={() => router.back()} style={{
          marginRight: 12, width: 32, height: 32, borderRadius: 16,
          backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center',
        }}>
          <Text style={{ color: '#FFFFFF', fontSize: 16 }}>←</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 19, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.5 }}>
            📚 游戏百科
          </Text>
          <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 2 }}>
            共 {WIKI_DATA.length} 个词条 · {WIKI_CATEGORIES.length - 1} 个分类
          </Text>
        </View>
      </View>

      {/* 搜索框 */}
      <View style={{
        backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 10,
        borderBottomWidth: 1, borderBottomColor: '#EBEBEA',
      }}>
        <View style={{
          flexDirection: 'row', alignItems: 'center',
          backgroundColor: '#F4F5F8', borderRadius: 10,
          paddingHorizontal: 12, paddingVertical: 9,
          borderWidth: 1, borderColor: '#E8E8E6',
        }}>
          <Text style={{ fontSize: 14, color: '#AAAAAA', marginRight: 8 }}>🔍</Text>
          <TextInput
            placeholder="搜索词条、机制、术语..."
            placeholderTextColor="#BBBBBB"
            value={searchText}
            onChangeText={t => { setSearchText(t); setExpandedId(null); }}
            style={{ flex: 1, fontSize: 13, color: '#1A1A1A', padding: 0 }}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {searchText.trim() !== '' && (
            <Pressable onPress={() => setSearchText('')} style={{ marginLeft: 4, padding: 2 }}>
              <Text style={{ fontSize: 12, color: '#AAAAAA' }}>✕</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* 搜索结果提示 */}
      {searchText.trim() !== '' && (
        <View style={{
          paddingHorizontal: 16, paddingVertical: 7,
          backgroundColor: '#FFF8F0', borderBottomWidth: 1, borderBottomColor: '#FFE8CC',
          flexDirection: 'row', alignItems: 'center', gap: 6,
        }}>
          <Text style={{ fontSize: 13 }}>🔍</Text>
          <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '600' }}>
            「{searchText.trim()}」找到 {filteredData.length} 条结果
          </Text>
        </View>
      )}

      {/* 词条列表 */}
      <FlatList
        style={{ flex: 1 }}
        data={listData}
        keyExtractor={item => item.type === 'header' ? `hdr-${item.catKey}` : item.entry.id}
        contentContainerStyle={{ paddingBottom: 48, gap: 7 }}
        contentInsetAdjustmentBehavior="automatic"
        ListHeaderComponent={searchText.trim() === '' ? UpdateLogCard : null}
        ListHeaderComponentStyle={{ marginBottom: 5 }}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingVertical: 64 }}>
            <Text style={{ fontSize: 44, marginBottom: 14 }}>📭</Text>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#555', marginBottom: 6 }}>未找到相关词条</Text>
            <Text style={{ fontSize: 13, color: '#999', textAlign: 'center', lineHeight: 20 }}>
              试试其他关键词
            </Text>
          </View>
        }
        renderItem={({ item, index }) => {
          // 列表内容区 padding（避免放在 contentContainerStyle 影响 gap）
          const isFirst = index === 0;
          const extraTop = isFirst ? 0 : 0;
          if (item.type === 'header') {
            return (
              <View style={{
                flexDirection: 'row', alignItems: 'center', gap: 7,
                marginTop: isFirst ? 0 : 4, marginBottom: 2,
                paddingHorizontal: 14,
                ...(extraTop ? { paddingTop: extraTop } : {}),
              }}>
                <Text style={{ fontSize: 14 }}>{item.icon}</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: item.color, flex: 1 }}>
                  {item.label}
                </Text>
                <View style={{
                  backgroundColor: item.color + '18',
                  borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2,
                }}>
                  <Text style={{ fontSize: 10, color: item.color, fontWeight: '600' }}>
                    {item.count} 词条
                  </Text>
                </View>
              </View>
            );
          }
          const { entry } = item;
          const expanded = expandedId === entry.id;
          return (
            <View style={{ paddingHorizontal: 12 }}>
              <EntryCard
                item={entry}
                expanded={expanded}
                onToggle={() => setExpandedId(expanded ? null : entry.id)}
                onTagPress={tag => { setSearchText(tag); setExpandedId(null); }}
              />
            </View>
          );
        }}
      />
    </View>
  );
}
