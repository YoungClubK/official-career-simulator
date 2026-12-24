// 信访处置中心

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { archiveCalendarEntry } from '@/db/gameApi';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { DossierCode, HairlineRule, SealBadge, TickScale } from '@/components/DetailDecor';
import { C, F, SHADOW } from '@/lib/ds';

// ─── 数据类型 ──────────────────────────────────────────────────────────────────
type CaseCategory = 'personal' | 'group' | 'special';
type CaseUrgency = 'urgent' | 'normal' | 'low';
type IncidentType = 'collective_visit' | 'strike' | 'gathering' | 'assault_gov' | 'blockade';

interface PetitionCase {
  id: string;
  category: CaseCategory;
  title: string;
  description: string;
  urgency: CaseUrgency;
  daySubmitted: number;
}

interface PetitionResolution {
  method: 'mediate' | 'legal' | 'report';
  label: string;
  description: string;
  meritChange: number;
  moralChange: number;
  bossFavorChange: number;
  livelihoodChange: number;
}

interface HistoryRecord {
  caseTitle: string;
  method: string;
  meritChange: number;
  moralChange: number;
  bossFavorChange: number;
  day: number;
}

interface GroupIncident {
  type: IncidentType;
  title: string;
  description: string;
  strategies: GroupStrategy[];
}

interface GroupStrategy {
  label: string;
  description: string;
  meritChange: number;
  moralChange: number;
  livelihoodChange: number;
  securityChange: number;
  bossFavorChange: number;
  risk: 'low' | 'medium' | 'high';
}

// ─── 静态数据 ──────────────────────────────────────────────────────────────────
const CASE_CATEGORY_LABEL: Record<CaseCategory, string> = {
  personal: '个人申诉',
  group: '群体上访',
  special: '特殊信访',
};

const CASE_CATEGORY_COLOR: Record<CaseCategory, string> = {
  personal: '#2A7A3B',
  group: '#9B7340',
  special: '#A62121',
};

const URGENCY_LABEL: Record<CaseUrgency, string> = {
  urgent: '紧急',
  normal: '一般',
  low: '低优',
};

const URGENCY_COLOR: Record<CaseUrgency, string> = {
  urgent: '#A62121',
  normal: '#9B7340',
  low: '#888',
};

const RESOLUTION_METHODS: PetitionResolution[] = [
  {
    method: 'mediate',
    label: '调解化解',
    description: '组织专班对接诉求，协调相关部门妥善化解，以情感和实际行动化解矛盾。',
    meritChange: 15, moralChange: 8, bossFavorChange: 3, livelihoodChange: 5,
  },
  {
    method: 'legal',
    label: '依法处理',
    description: '严格依照法律法规处理，引导信访人通过司法渠道解决，维护法律权威。',
    meritChange: 10, moralChange: 5, bossFavorChange: 2, livelihoodChange: 2,
  },
  {
    method: 'report',
    label: '隐患上报',
    description: '将案件认定为重大社会隐患，上报上级主管部门统筹处理，规避本级风险。',
    meritChange: 5, moralChange: -2, bossFavorChange: -1, livelihoodChange: 0,
  },
];

const GROUP_INCIDENTS: GroupIncident[] = [
  {
    type: 'collective_visit',
    title: '集体赴省上访',
    description: '数十名群众集体前往省政府上访，诉求涉及辖区历史土地纠纷，上级维稳办已发出紧急提醒，要求48小时内妥善处置。',
    strategies: [
      {
        label: '主动赴省接访',
        description: '主要领导亲赴省城，主动接待上访群众，诚意化解矛盾，现场给予明确承诺。',
        meritChange: 20, moralChange: 10, livelihoodChange: 8, securityChange: 5, bossFavorChange: 6,
        risk: 'low',
      },
      {
        label: '派专班接返化解',
        description: '组织信访专班赴省接返，开展说服劝导，承诺启动专项调查处理。',
        meritChange: 12, moralChange: 5, livelihoodChange: 5, securityChange: 3, bossFavorChange: 3,
        risk: 'low',
      },
      {
        label: '协调省级截访',
        description: '请省级协助拦截上访人员，强制遣返，以堵代疏。',
        meritChange: -20, moralChange: -15, livelihoodChange: -10, securityChange: -8, bossFavorChange: -10,
        risk: 'high',
      },
    ],
  },
  {
    type: 'strike',
    title: '工人罢工停产',
    description: '辖区最大制造业企业因欠薪问题，引发2000余名工人集体停工，生产线全面停产，经济损失每日逾百万元，部分工人开始聚集厂门口。',
    strategies: [
      {
        label: '协商调解，启动欠薪垫付',
        description: '政府出面主持协商，启动欠薪应急保障机制先行垫付，缓解工人燃眉之急。',
        meritChange: 18, moralChange: 10, livelihoodChange: 12, securityChange: 5, bossFavorChange: 6,
        risk: 'low',
      },
      {
        label: '责令企业限期清偿',
        description: '向企业下达限期清偿令，劳动监察介入，追究拖欠工资法律责任。',
        meritChange: 10, moralChange: 6, livelihoodChange: 8, securityChange: 2, bossFavorChange: 3,
        risk: 'medium',
      },
      {
        label: '向工人施压要求复工',
        description: '以维护生产秩序为由，向工人代表施压要求先复工再谈判。',
        meritChange: -15, moralChange: -12, livelihoodChange: -8, securityChange: -10, bossFavorChange: -8,
        risk: 'high',
      },
    ],
  },
  {
    type: 'gathering',
    title: '群体性聚集事件',
    description: '辖区某拆迁项目引发数百名居民聚集，群众情绪激动，现场出现部分过激言论，围观人群不断增加，现场拍摄视频已在网络上流传。',
    strategies: [
      {
        label: '主要领导出面对话',
        description: '主要领导亲自赶赴现场，面对面倾听群众诉求，当场给出回应和承诺。',
        meritChange: 20, moralChange: 12, livelihoodChange: 8, securityChange: 5, bossFavorChange: 7,
        risk: 'low',
      },
      {
        label: '疏导引导，承诺调查',
        description: '公安负责维持秩序，镇街干部逐一沟通，承诺成立专项调查组。',
        meritChange: 12, moralChange: 5, livelihoodChange: 5, securityChange: 3, bossFavorChange: 3,
        risk: 'medium',
      },
      {
        label: '强制驱散现场人员',
        description: '调动警力强制清场，以维护公共秩序为由对组织者进行训诫。',
        meritChange: -18, moralChange: -15, livelihoodChange: -12, securityChange: -8, bossFavorChange: -10,
        risk: 'high',
      },
    ],
  },
  {
    type: 'assault_gov',
    title: '群众冲击政府大楼',
    description: '因对信访答复不满，数十名群众冲击区政府大楼，部分人员已进入大厅，与安保发生肢体冲突，现场混乱，事件已被多方拍摄记录，社会影响极大。',
    strategies: [
      {
        label: '紧急召见，当场回应诉求',
        description: '主要领导紧急接见代表，对合理诉求当场表态，派员当场核实处理。',
        meritChange: 22, moralChange: 15, livelihoodChange: 8, securityChange: 5, bossFavorChange: 8,
        risk: 'low',
      },
      {
        label: '稳住局面，联系信访局处置',
        description: '信访局局长出面安抚，疏散围观人员，约定三天内出具书面答复。',
        meritChange: 10, moralChange: 5, livelihoodChange: 3, securityChange: 2, bossFavorChange: 2,
        risk: 'medium',
      },
      {
        label: '以扰乱公共秩序拘留组织者',
        description: '对带头人员予以行政拘留，震慑其他人员。',
        meritChange: -25, moralChange: -20, livelihoodChange: -15, securityChange: -10, bossFavorChange: -15,
        risk: 'high',
      },
    ],
  },
  {
    type: 'blockade',
    title: '堵路封桥事件',
    description: '因道路征地补偿问题，村民自发封堵辖区主要干道，导致交通完全中断，造成大范围拥堵，物流企业损失惨重，多家媒体已到达现场。',
    strategies: [
      {
        label: '赶赴现场协调，推进补偿谈判',
        description: '带领相关部门负责人赶赴现场，当场核实补偿标准，与村民代表签署谅解协议。',
        meritChange: 20, moralChange: 10, livelihoodChange: 10, securityChange: 8, bossFavorChange: 6,
        risk: 'low',
      },
      {
        label: '交通部门疏导，信访部门跟进',
        description: '交通部门设置绕行方案，信访人员与村民持续沟通，争取在24小时内化解。',
        meritChange: 12, moralChange: 6, livelihoodChange: 5, securityChange: 5, bossFavorChange: 3,
        risk: 'medium',
      },
      {
        label: '强制清场，恢复交通',
        description: '动用警力强制清场，以破坏交通罪名对带头村民予以拘留。',
        meritChange: -22, moralChange: -18, livelihoodChange: -12, securityChange: -5, bossFavorChange: -12,
        risk: 'high',
      },
    ],
  },
];

// 生成随机信访案件库
function generateCases(gameDays: number): PetitionCase[] {
  const pool: Omit<PetitionCase, 'id' | 'daySubmitted'>[] = [
    { category: 'personal', urgency: 'normal', title: '工伤赔偿申诉', description: '某工厂工人因工伤后企业拒绝支付赔偿，多次协商无果，特来信访寻求帮助。' },
    { category: 'personal', urgency: 'urgent', title: '违章建筑强拆投诉', description: '居民反映其自建房屋被强制拆除，认定违章程序不规范，要求重新审查并赔偿损失。' },
    { category: 'personal', urgency: 'low', title: '社保待遇核定异议', description: '退休职工对社保局核定的养老金数额存在异议，认为计算标准有误，申请复核。' },
    { category: 'personal', urgency: 'normal', title: '土地确权纠纷', description: '农民反映其承包地被邻村侵占，乡镇调解多次未果，要求上级部门介入解决。' },
    { category: 'personal', urgency: 'urgent', title: '子女教育安置投诉', description: '随迁子女家长反映孩子因户籍问题被拒绝入读公立学校，认为违反义务教育法规定。' },
    { category: 'group', urgency: 'urgent', title: '化工厂污染联名投诉', description: '周边3个村庄共计86户村民联名投诉，反映化工企业排放恶臭气体严重影响生活，多次举报未见处理。' },
    { category: 'group', urgency: 'urgent', title: '棚改安置不公集体申诉', description: '旧城改造项目12栋楼共130余户居民反映安置方案不公平，要求提高补偿标准。' },
    { category: 'group', urgency: 'normal', title: '道路噪音群体投诉', description: '高速公路沿线村庄共60余户居民联名反映夜间噪音严重影响睡眠，要求安装隔音设施。' },
    { category: 'group', urgency: 'low', title: '历史遗留拆迁补偿', description: '十年前一期棚改未解决的20余户历史遗留户，再次集体来访要求落实当年承诺的补偿方案。' },
    { category: 'special', urgency: 'urgent', title: '退役军人待遇申诉', description: '35名退役军人反映其安置待遇未按规定落实，集体至信访局要求答复并追究相关部门责任。' },
    { category: 'special', urgency: 'urgent', title: '残疾人权益保障投诉', description: '残疾人权益组织代理78名重度残疾人来访，反映辖区残疾人补贴发放不规范、无障碍设施缺失等问题。' },
    { category: 'special', urgency: 'normal', title: '宗教活动场所纠纷', description: '某宗教团体反映其合法的活动场所被强制拆除，要求相关部门给予明确答复和补偿处理。' },
  ];

  // 取随机5-8个案件
  const count = 5 + (gameDays % 4);
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((c, i) => ({
    ...c,
    id: `case_${i}_${gameDays}`,
    daySubmitted: gameDays - Math.floor(Math.random() * 30),
  }));
}

const RISK_COLOR: Record<'low' | 'medium' | 'high', string> = {
  low: '#2A7A3B',
  medium: '#9B7340',
  high: '#A62121',
};
const RISK_LABEL: Record<'low' | 'medium' | 'high', string> = {
  low: '低风险',
  medium: '中等',
  high: '⚠ 高风险',
};

function ChangeTag({ value, label }: { value: number; label: string }) {
  if (value === 0) return null;
  const color = value > 0 ? '#2A7A3B' : '#A62121';
  return (
    <View style={{ borderWidth: 1, borderColor: color, paddingHorizontal: 5, paddingVertical: 1 }}>
      <Text style={{ fontSize: 10, color, fontVariant: ['tabular-nums'] }}>
        {label}{value > 0 ? `+${value}` : value}
      </Text>
    </View>
  );
}

// ─── 主组件 ───────────────────────────────────────────────────────────────────
export default function PetitionCenterScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();

  // 视图切换
  type View = 'overview' | 'case_list' | 'case_detail' | 'group_incident' | 'history' | 'trend';
  const [view, setView] = useState<View>('overview');

  const [cases, setCases] = useState<PetitionCase[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<CaseCategory>('personal');
  const [selectedCase, setSelectedCase] = useState<PetitionCase | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<GroupIncident | null>(null);
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [resolved, setResolved] = useState(false);
  const [resolvedResult, setResolvedResult] = useState<{ method: string; meritChange: number; moralChange: number; bossFavorChange: number } | null>(null);

  useFocusEffect(
    useCallback(() => {
      setCases(generateCases(save?.gameDays ?? 0));
      setView('overview');
      setResolved(false);
      setResolvedResult(null);
    }, [save?.gameDays])
  );

  const categoryCounts: Record<CaseCategory, number> = {
    personal: cases.filter(c => c.category === 'personal').length,
    group: cases.filter(c => c.category === 'group').length,
    special: cases.filter(c => c.category === 'special').length,
  };

  const handleResolveCase = async (resolution: PetitionResolution) => {
    if (!save || !selectedCase) return;
    await updateGameSave({
      meritPoints: save.meritPoints + resolution.meritChange,
      moralValue: Math.max(0, Math.min(100, save.moralValue + resolution.moralChange)),
      cityLivelihood: Math.max(0, Math.min(100, save.cityLivelihood + resolution.livelihoodChange)),
    });
    const record: HistoryRecord = {
      caseTitle: selectedCase.title,
      method: resolution.label,
      meritChange: resolution.meritChange,
      moralChange: resolution.moralChange,
      bossFavorChange: resolution.bossFavorChange,
      day: save.gameDays,
    };
    setHistory(prev => [record, ...prev]);
    setCases(prev => prev.filter(c => c.id !== selectedCase.id));
    void archiveCalendarEntry('petition_events', {
      save_id: save.id,
      user_id: save.userId,
      title: selectedCase.title,
      description: `处置方式：${resolution.label} · 政绩 ${resolution.meritChange >= 0 ? '+' : ''}${resolution.meritChange} · 道德 ${resolution.moralChange >= 0 ? '+' : ''}${resolution.moralChange}`,
      game_day: save.gameDays,
    });
    setResolvedResult({ method: resolution.label, meritChange: resolution.meritChange, moralChange: resolution.moralChange, bossFavorChange: resolution.bossFavorChange });
    setResolved(true);
  };

  const handleGroupStrategy = async (strategy: GroupStrategy) => {
    if (!save || !selectedIncident) return;
    await updateGameSave({
      meritPoints: save.meritPoints + strategy.meritChange,
      moralValue: Math.max(0, Math.min(100, save.moralValue + strategy.moralChange)),
      cityLivelihood: Math.max(0, Math.min(100, save.cityLivelihood + strategy.livelihoodChange)),
    });
    const record: HistoryRecord = {
      caseTitle: `[群体性] ${selectedIncident.title}`,
      method: strategy.label,
      meritChange: strategy.meritChange,
      moralChange: strategy.moralChange,
      bossFavorChange: strategy.bossFavorChange,
      day: save.gameDays,
    };
    setHistory(prev => [record, ...prev]);
    setResolvedResult({ method: strategy.label, meritChange: strategy.meritChange, moralChange: strategy.moralChange, bossFavorChange: strategy.bossFavorChange });
    setResolved(true);
    void archiveCalendarEntry('petition_events', {
      save_id: save.id,
      user_id: save.userId,
      title: `[群体性] ${selectedIncident.title}`,
      description: `处置策略：${strategy.label} · 政绩 ${strategy.meritChange >= 0 ? '+' : ''}${strategy.meritChange} · 道德 ${strategy.moralChange >= 0 ? '+' : ''}${strategy.moralChange}`,
      game_day: save.gameDays,
    });
  };

  const goBack = () => {
    setResolved(false);
    setResolvedResult(null);
    setSelectedCase(null);
    setSelectedIncident(null);
    if (view === 'case_detail' || view === 'case_list') setView('overview');
    else if (view === 'group_incident') setView('overview');
    else if (view === 'history') setView('overview');
    else if (view === 'trend') setView('overview');
    else router.back();
  };

  const headerTitle = {
    overview: '信访处置中心',
    case_list: `${CASE_CATEGORY_LABEL[selectedCategory]}列表`,
    case_detail: '处置方案',
    group_incident: '群体性事件应急',
    history: '处置历史',
    trend: '信访趋势分析',
  }[view];

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>

      <ArchiveHeader
        eyebrow="PETITION"
        title={headerTitle}
        subtitle={`${save?.rankName ?? ''} · ${save?.cityName} · 待办 ${cases.length} 件`}
        code={`信档〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String(cases.length + history.length).padStart(3, '0')}号`}
        level="内部"
        seal="信访归档"
        watermark="信访"
        onBack={goBack}
        right={
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable onPress={() => setView('history')} style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(196,154,108,0.4)', paddingHorizontal: 8, paddingVertical: 4 }}>
              <Text style={{ color: '#DCE6F2', fontSize: F.sm }}>处置历史</Text>
            </Pressable>
            <Pressable onPress={() => setView('trend')} style={{ backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(196,154,108,0.4)', paddingHorizontal: 8, paddingVertical: 4 }}>
              <Text style={{ color: '#DCE6F2', fontSize: F.sm }}>📊趋势</Text>
            </Pressable>
          </View>
        }
      />

      <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>

        {/* ─── 总览页 ─── */}
        {view === 'overview' && (
          <>
            {/* 状态摘要 */}
            <View style={{ backgroundColor: '#fff', borderLeftWidth: 4, borderLeftColor: '#1D2D44', padding: 14, marginBottom: 16 }}>
              <Text style={{ fontSize: 12, color: '#888', letterSpacing: 1, marginBottom: 4 }}>当前待办</Text>
              <Text style={{ fontSize: 22, fontWeight: '700', color: '#1D2D44' }}>{cases.length} 件</Text>
              <Text style={{ fontSize: 11, color: '#888888', marginTop: 4 }}>共处置历史记录 {history.length} 件</Text>
            </View>

            {/* 信访办理进度细节 */}
            <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 12, marginBottom: 14, ...SHADOW.xs }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: F.sm, color: C.navy, fontWeight: F.bold, letterSpacing: F.wider }}>办理进度</Text>
                <SealBadge label={history.length > 0 ? '已归档' : '待办理'} tone={history.length > 0 ? 'success' : 'gold'} />
              </View>
              <DossierCode code={`信办〔第${save?.gameDays ?? 0}天〕`} level="公开" />
              <HairlineRule />
              <TickScale value={cases.length + history.length > 0 ? (history.length / (cases.length + history.length)) * 100 : 0} color={C.navy} ticks={12} />
              <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 4 }}>
                化解率 {cases.length + history.length > 0 ? Math.round((history.length / (cases.length + history.length)) * 100) : 0}%　·　已办 {history.length} 件 / 待办 {cases.length} 件
              </Text>
            </View>

            {/* 三类案件入口 */}
            <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 10 }}>信访案件分类</Text>
            {(Object.keys(CASE_CATEGORY_LABEL) as CaseCategory[]).map(cat => (
              <Pressable
                key={cat}
                onPress={() => { setSelectedCategory(cat); setView('case_list'); }}
                style={{
                  backgroundColor: '#fff',
                  borderWidth: 1,
                  borderColor: '#D9D9D9',
                  borderLeftWidth: 4,
                  borderLeftColor: CASE_CATEGORY_COLOR[cat],
                  padding: 14,
                  marginBottom: 10,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#262626', marginBottom: 2 }}>
                    {CASE_CATEGORY_LABEL[cat]}
                  </Text>
                  <Text style={{ fontSize: 11, color: '#888' }}>
                    {cat === 'personal' ? '个人权益申诉、行政纠纷' : cat === 'group' ? '多人联名、集体诉求' : '特殊群体、敏感类别'}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <View style={{ backgroundColor: CASE_CATEGORY_COLOR[cat], paddingHorizontal: 10, paddingVertical: 4, borderRadius: 2 }}>
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>{categoryCounts[cat]}</Text>
                  </View>
                  <Text style={{ fontSize: 10, color: '#888888' }}>件待处置</Text>
                </View>
              </Pressable>
            ))}

            {/* 群体性事件应急入口 */}
            <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '700', letterSpacing: 2, marginBottom: 10, marginTop: 8 }}>群体性事件应急处置</Text>
            <Pressable
              onPress={() => { setSelectedIncident(GROUP_INCIDENTS[Math.floor(Math.random() * GROUP_INCIDENTS.length)]); setView('group_incident'); setResolved(false); setResolvedResult(null); }}
              style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#A62121', borderTopWidth: 3, padding: 14, marginBottom: 10 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <View style={{ backgroundColor: '#A62121', paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>紧急</Text>
                </View>
                <Text style={{ fontSize: 13, color: '#A62121', fontWeight: '700' }}>模拟处置突发群体性事件</Text>
              </View>
              <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18 }}>
                集体上访 · 罢工停产 · 群体聚集 · 冲击政府 · 堵路封桥{'\n'}
                5种情景，每种提供3种应对策略，结果因策略而异
              </Text>
            </Pressable>
          </>
        )}

        {/* ─── 案件列表页 ─── */}
        {view === 'case_list' && (
          <>
            {cases.filter(c => c.category === selectedCategory).length === 0 ? (
              <View style={{ alignItems: 'center', marginTop: 60 }}>
                <Text style={{ fontSize: 15, color: '#888' }}>该类别暂无待处置案件</Text>
                <Pressable onPress={() => setView('overview')} style={{ marginTop: 20, backgroundColor: '#1D2D44', paddingHorizontal: 24, paddingVertical: 10 }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>返回总览</Text>
                </Pressable>
              </View>
            ) : (
              cases.filter(c => c.category === selectedCategory).map(item => (
                <Pressable
                  key={item.id}
                  onPress={() => { setSelectedCase(item); setView('case_detail'); setResolved(false); setResolvedResult(null); }}
                  style={{
                    backgroundColor: '#fff',
                    borderWidth: 1,
                    borderColor: '#D9D9D9',
                    padding: 14,
                    marginBottom: 10,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <View style={{ borderWidth: 1, borderColor: URGENCY_COLOR[item.urgency], paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ fontSize: 10, color: URGENCY_COLOR[item.urgency], fontWeight: '600' }}>
                        {URGENCY_LABEL[item.urgency]}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 10, color: '#888888' }}>提交于第 {item.daySubmitted} 天</Text>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#262626', marginBottom: 4 }}>{item.title}</Text>
                  <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18 }} numberOfLines={2}>{item.description}</Text>
                  <Text style={{ fontSize: 11, color: '#888888', marginTop: 6, textAlign: 'right' }}>点击查看处置方案 ›</Text>
                </Pressable>
              ))
            )}
          </>
        )}

        {/* ─── 案件处置页 ─── */}
        {view === 'case_detail' && selectedCase && !resolved && (
          <>
            {/* 案件详情 */}
            <View style={{ backgroundColor: '#fff', borderLeftWidth: 4, borderLeftColor: CASE_CATEGORY_COLOR[selectedCase.category], padding: 14, marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <View style={{ backgroundColor: CASE_CATEGORY_COLOR[selectedCase.category], paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>{CASE_CATEGORY_LABEL[selectedCase.category]}</Text>
                </View>
                <View style={{ borderWidth: 1, borderColor: URGENCY_COLOR[selectedCase.urgency], paddingHorizontal: 6, paddingVertical: 1 }}>
                  <Text style={{ fontSize: 10, color: URGENCY_COLOR[selectedCase.urgency], fontWeight: '600' }}>{URGENCY_LABEL[selectedCase.urgency]}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#262626', marginBottom: 8 }}>{selectedCase.title}</Text>
              <Text style={{ fontSize: 13, color: '#595959', lineHeight: 20 }}>{selectedCase.description}</Text>
            </View>

            <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 10 }}>选择处置方案</Text>
            {RESOLUTION_METHODS.map((res, idx) => (
              <Pressable
                key={idx}
                onPress={() => handleResolveCase(res)}
                style={{
                  backgroundColor: '#fff',
                  borderWidth: 1,
                  borderColor: '#D9D9D9',
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D2D44', marginBottom: 6 }}>{res.label}</Text>
                <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 8 }}>{res.description}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <ChangeTag value={res.meritChange} label="政绩" />
                  <ChangeTag value={res.moralChange} label="道德" />
                  <ChangeTag value={res.bossFavorChange} label="上司" />
                  <ChangeTag value={res.livelihoodChange} label="民生" />
                </View>
              </Pressable>
            ))}
          </>
        )}

        {/* ─── 案件处置结果 ─── */}
        {(view === 'case_detail' || view === 'group_incident') && resolved && resolvedResult && (
          <View>
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderTopWidth: 3, borderColor: '#2A7A3B', padding: 16, marginBottom: 16 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#2A7A3B', marginBottom: 8, letterSpacing: 1 }}>处置完成</Text>
              <Text style={{ fontSize: 13, color: '#595959', marginBottom: 12 }}>方案：{resolvedResult.method}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <ChangeTag value={resolvedResult.meritChange} label="政绩" />
                <ChangeTag value={resolvedResult.moralChange} label="道德" />
                <ChangeTag value={resolvedResult.bossFavorChange} label="上司好感" />
              </View>
            </View>
            <Pressable onPress={() => { setView('overview'); setResolved(false); setResolvedResult(null); }} style={{ backgroundColor: '#1D2D44', paddingVertical: 14, alignItems: 'center' }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14, letterSpacing: 2 }}>返回总览</Text>
            </Pressable>
          </View>
        )}

        {/* ─── 群体性事件处置 ─── */}
        {view === 'group_incident' && selectedIncident && !resolved && (
          <>
            {/* 情景描述 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderTopWidth: 3, borderTopColor: '#A62121', borderColor: '#A62121', padding: 14, marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <View style={{ backgroundColor: '#A62121', paddingHorizontal: 8, paddingVertical: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>群体性事件</Text>
                </View>
              </View>
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#A62121', marginBottom: 8 }}>{selectedIncident.title}</Text>
              <Text style={{ fontSize: 13, color: '#595959', lineHeight: 20 }}>{selectedIncident.description}</Text>
            </View>

            <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 10 }}>选择应对策略</Text>
            {selectedIncident.strategies.map((st, idx) => (
              <Pressable
                key={idx}
                onPress={() => handleGroupStrategy(st)}
                style={{
                  backgroundColor: '#fff',
                  borderWidth: 1,
                  borderColor: RISK_COLOR[st.risk],
                  padding: 14,
                  marginBottom: 10,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#262626', flex: 1 }}>{st.label}</Text>
                  <View style={{ borderWidth: 1, borderColor: RISK_COLOR[st.risk], paddingHorizontal: 6, paddingVertical: 1, marginLeft: 8 }}>
                    <Text style={{ fontSize: 10, color: RISK_COLOR[st.risk], fontWeight: '600' }}>{RISK_LABEL[st.risk]}</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 8 }}>{st.description}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  <ChangeTag value={st.meritChange} label="政绩" />
                  <ChangeTag value={st.moralChange} label="道德" />
                  <ChangeTag value={st.livelihoodChange} label="民生" />
                  <ChangeTag value={st.securityChange} label="治安" />
                  <ChangeTag value={st.bossFavorChange} label="上司" />
                </View>
              </Pressable>
            ))}
          </>
        )}

        {/* ─── 信访趋势分析与预警 ─── */}
        {view === 'trend' && (() => {
          const gameDays = save?.gameDays ?? 0;
          const livelihood = save?.cityLivelihood ?? 50;
          const bossFavor = save?.bossFavor ?? 50;
          const totalResolved = history.length;

          // 推算信访压力指数（0-100）：民生越低压力越高，历史未解决案件越多压力越高
          const pressureBase = Math.max(0, 100 - livelihood);
          const unresolvedPressure = Math.max(0, (cases.length - history.length) * 5);
          const pressureIdx = Math.min(100, pressureBase + unresolvedPressure);

          // 预警等级
          const alertLevels = [
            { min: 0,  max: 25, label: '绿色预警（平稳）',  color: '#2A7A3B', bg: '#E8F5E9', desc: '信访总量处于正常区间，无重大群体性风险，继续保持常态化管理即可。' },
            { min: 25, max: 50, label: '蓝色预警（关注）',  color: '#1D2D44', bg: '#E8EDF5', desc: '信访量有所上升，需关注热点诉求，加强矛盾排查，防止问题积累。' },
            { min: 50, max: 75, label: '黄色预警（警惕）',  color: '#B36800', bg: '#FFF3E0', desc: '信访压力较大，存在群体性事件苗头，应启动重点排查和领导接访机制。' },
            { min: 75, max: 101, label: '红色预警（紧急）', color: '#A62121', bg: '#FFEBEE', desc: '信访形势严峻，多个重大诉求未化解，须立即启动应急处置预案，上报上级。' },
          ];
          const currentAlert = alertLevels.find(a => pressureIdx >= a.min && pressureIdx < a.max)!;

          // 模拟近5个周期趋势数据（用gameDays和历史推算）
          const trendCycles = 5;
          const trendData = Array.from({ length: trendCycles }, (_, i) => {
            const cycleOffset = (trendCycles - 1 - i);
            const cycleDay = Math.max(0, gameDays - cycleOffset * 30);
            const cycleResolved = Math.min(totalResolved, Math.floor(totalResolved * (i + 1) / trendCycles));
            const cyclePressure = Math.max(10, pressureIdx - (trendCycles - 1 - i) * 6 + Math.floor(cycleDay % 13) - 6);
            return { label: `第${Math.floor(cycleDay / 30) + 1}月`, pressure: Math.min(100, Math.max(0, cyclePressure)), resolved: cycleResolved };
          });

          // 关键指标影响分析
          const impactOnBoss = pressureIdx > 75 ? -8 : pressureIdx > 50 ? -4 : pressureIdx > 25 ? -1 : 0;

          return (
            <View style={{ paddingBottom: 40 }}>
              {/* 预警状态卡 */}
              <View style={{ backgroundColor: currentAlert.bg, borderWidth: 1, borderColor: currentAlert.color, padding: 16, marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', letterSpacing: 2 }}>当前信访预警等级</Text>
                  <View style={{ backgroundColor: currentAlert.color, paddingHorizontal: 10, paddingVertical: 3 }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{currentAlert.label}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 }}>
                  <Text style={{ fontSize: 36, fontWeight: '900', color: currentAlert.color, fontVariant: ['tabular-nums'] as const }}>{pressureIdx}</Text>
                  <View style={{ flex: 1 }}>
                    <View style={{ height: 8, backgroundColor: '#EDEBE6', borderRadius: 4 }}>
                      <View style={{ height: 8, width: `${pressureIdx}%` as `${number}%`, backgroundColor: currentAlert.color, borderRadius: 4 }} />
                    </View>
                    <Text style={{ fontSize: 10, color: '#595959', marginTop: 4 }}>信访压力指数（0-100）</Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18 }}>{currentAlert.desc}</Text>
              </View>

              {/* 指标影响分析 */}
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D2D44', letterSpacing: 2, marginBottom: 8 }}>指标影响分析</Text>
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, marginBottom: 14 }}>
                {[
                  { label: '上司好感影响', value: impactOnBoss, note: impactOnBoss < 0 ? '信访压力高时上司评分持续扣减' : '信访管控良好，上司评分稳定' },
                  { label: '民生指数', value: livelihood, isRaw: true, note: livelihood < 50 ? '民生偏低是信访高发的主因' : '民生尚可，信访压力相对可控' },
                  { label: '本期已处置', value: totalResolved, isRaw: true, note: `本届任期内已处置 ${totalResolved} 件信访案件` },
                  { label: '当前未结案件', value: Math.max(0, cases.length - history.length), isRaw: true, note: '未处置案件持续积累将加大压力' },
                ].map(row => (
                  <View key={row.label} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0EDE8' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, color: '#262626', fontWeight: '600', marginBottom: 2 }}>{row.label}</Text>
                      <Text style={{ fontSize: 11, color: '#888' }}>{row.note}</Text>
                    </View>
                    <Text style={{ fontSize: 16, fontWeight: '900', fontVariant: ['tabular-nums'] as const, color: row.isRaw ? '#1D2D44' : (row.value < 0 ? '#A62121' : '#2A7A3B'), marginLeft: 12 }}>
                      {row.isRaw ? row.value : (row.value <= 0 ? row.value : `+${row.value}`)}
                    </Text>
                  </View>
                ))}
              </View>

              {/* 近期压力趋势（柱状图文字版） */}
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D2D44', letterSpacing: 2, marginBottom: 8 }}>近期信访压力走势</Text>
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-end', height: 80 }}>
                  {trendData.map((d, i) => {
                    const barH = Math.max(4, Math.floor(d.pressure * 0.72));
                    const barColor = d.pressure > 75 ? '#A62121' : d.pressure > 50 ? '#B36800' : d.pressure > 25 ? '#1D2D44' : '#2A7A3B';
                    const isLast = i === trendData.length - 1;
                    return (
                      <View key={i} style={{ flex: 1, alignItems: 'center', gap: 3 }}>
                        {isLast && <View style={{ position: 'absolute', top: -14, backgroundColor: barColor, paddingHorizontal: 4, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 8, color: '#fff', fontWeight: '700' }}>当前</Text>
                        </View>}
                        <View style={{ height: barH, width: '70%', backgroundColor: barColor, borderTopWidth: isLast ? 2 : 0, borderTopColor: '#fff' }} />
                        <Text style={{ fontSize: 9, color: '#888', textAlign: 'center' }}>{d.label}</Text>
                        <Text style={{ fontSize: 9, color: barColor, fontWeight: '700' }}>{d.pressure}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* 4级预警说明 */}
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D2D44', letterSpacing: 2, marginBottom: 8 }}>四级预警体系说明</Text>
              <View style={{ gap: 6 }}>
                {alertLevels.map(a => (
                  <View key={a.label} style={{ backgroundColor: a.bg, borderWidth: 1, borderColor: a.color, borderLeftWidth: 4, padding: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: a.color }}>{a.label}</Text>
                      <Text style={{ fontSize: 10, color: '#888' }}>压力指数 {a.min}–{a.max === 101 ? '100' : a.max}</Text>
                    </View>
                    <Text style={{ fontSize: 11, color: '#595959', lineHeight: 16 }}>{a.desc}</Text>
                  </View>
                ))}
              </View>

              {/* 化解建议 */}
              <View style={{ backgroundColor: '#FFF9E6', borderWidth: 1, borderColor: '#C49A6C', padding: 14, marginTop: 14 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#9B7340', marginBottom: 6 }}>💡 化解建议</Text>
                <Text style={{ fontSize: 11, color: '#595959', lineHeight: 18 }}>
                  {pressureIdx > 75
                    ? '建议立即启动领导包案机制，对重大诉求一一落实责任领导，并向上级报告信访形势，争取支持资源。'
                    : pressureIdx > 50
                    ? '建议加密领导接访频次，重点处置群体性诉求，结合"民意调查"模块优先处置高热度投诉。'
                    : pressureIdx > 25
                    ? '信访形势总体可控，建议每月开展一次集中排查，对苗头性问题早发现早化解。'
                    : '信访工作成效良好！继续保持，可适当减少专项接待频次，将资源转向主动服务。'}
                </Text>
              </View>
            </View>
          );
        })()}

        {/* ─── 历史记录页 ─── */}
        {view === 'history' && (
          <>
            {history.length === 0 ? (
              <View style={{ alignItems: 'center', marginTop: 60 }}>
                <Text style={{ fontSize: 14, color: '#888888' }}>暂无处置历史记录</Text>
              </View>
            ) : (
              history.map((rec, idx) => (
                <View key={idx} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, marginBottom: 8 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#262626', flex: 1 }}>{rec.caseTitle}</Text>
                    <Text style={{ fontSize: 11, color: '#888888' }}>第 {rec.day} 天</Text>
                  </View>
                  <Text style={{ fontSize: 11, color: '#888', marginBottom: 6 }}>处置方式：{rec.method}</Text>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <ChangeTag value={rec.meritChange} label="政绩" />
                    <ChangeTag value={rec.moralChange} label="道德" />
                    <ChangeTag value={rec.bossFavorChange} label="上司" />
                  </View>
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
