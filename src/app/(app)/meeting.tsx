// 月度工作会议页面 — 参会人员：正职+副职+领导班子；支持一键分配指标+完成进度+临时议题
// 国家级（rank 12+）切换为国务院/政治局常委会模式

import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { DossierCode, HairlineRule, SealBadge, TickScale } from '@/components/DetailDecor';
import { useGame } from '@/ctx/GameContext';
import { C, F } from '@/lib/ds';
import { archiveCalendarEntry, createMeeting, getLeadershipBand, getMeetingByMonth, getRecentMeetings, getSubordinates } from '@/db/gameApi';
import type { DeptKey, KpiType, LeadershipMember, MeetingTask, MonthlyMeeting, Subordinate } from '@/types/game';
import { DEPT_CONFIG, gameDaysToDate, getDeptNameByRank, KPI_LABELS } from '@/types/game';

const KPI_OPTIONS: { type: KpiType; target: number; label: string }[] = [
  { type: 'gdp',        target: 5,  label: 'GDP +5' },
  { type: 'livelihood', target: 5,  label: '民生 +5' },
  { type: 'ecology',    target: 5,  label: '生态 +5' },
  { type: 'business',   target: 5,  label: '营商 +5' },
];

// ── 临时议题资料库 ──────────────────────────────────────────────
type AgendaVote = 'yes' | 'no' | null;
interface TempAgenda {
  id: string;
  dept: DeptKey;
  issue: string;
  detail: string;
  vote: AgendaVote;   // 玩家表决
  yesCount: number;   // 班子赞成票（AI随机）
  noCount: number;
  passed: boolean | null;
}

const AGENDA_POOL: { dept: DeptKey; issue: string; detail: string }[] = [
  { dept: 'police',      issue: '关于加强城区夜间巡逻力度的议案',    detail: '近期辖区夜间治安事件有所上升，公安部门提请增派警力，延长巡逻时段至凌晨2时。' },
  { dept: 'ndrc',        issue: '关于引进新能源产业园项目的议案',      detail: '发改部门汇报，有企业意向在本辖区投资建设新能源产业园，预计带动就业500人，请审议立项。' },
  { dept: 'finance',     issue: '关于追加民生补贴预算的紧急议案',      detail: '财政部门反映部分低收入群体生活困难，建议本月追加专项补贴资金200万元。' },
  { dept: 'urban',       issue: '关于老旧小区改造工程立项的议案',      detail: '住建部门申请对辖区三个老旧小区进行外立面及管网改造，改善居民居住条件。' },
  { dept: 'education',   issue: '关于新建小学招生扩容的议案',          detail: '教育部门称现有小学学位紧张，建议新建一所小学或扩建现有学校，以满足适龄儿童入学需求。' },
  { dept: 'health',      issue: '关于成立社区卫生巡回医疗队的议案',    detail: '卫健部门提议组建巡回医疗队，每月深入农村社区开展义诊，提升基层医疗服务覆盖率。' },
  { dept: 'ecology',     issue: '关于河道污染整治专项行动的议案',      detail: '生态环保部门汇报，辖区主要河道水质下降，建议启动为期三个月的专项整治行动。' },
  { dept: 'market',      issue: '关于整顿食品市场违规经营的议案',      detail: '市场监管部门提出对近期存在问题的食品生产经营主体开展专项整治，保障食品安全。' },
  { dept: 'agriculture', issue: '关于推广农业病虫害绿色防控的议案',    detail: '农业农村部门建议推广生物农药替代化学农药，减少农业面源污染，惠及农户约2000户。' },
  { dept: 'personnel',   issue: '关于开展干部能力素质培训的议案',      detail: '人事部门申请组织科级干部赴省委党校开展为期一周的能力素质提升专题培训班。' },
  { dept: 'invest',      issue: '关于设立招商引资激励基金的议案',      detail: '招商部门建议设立百万元招商奖励基金，对引进重大项目的相关人员给予专项奖励。' },
  { dept: 'tax',         issue: '关于小微企业减税降费专项方案的议案',  detail: '税务部门提出对辖区小微企业实施减税降费一年，预计惠及企业300家，减免税费约80万元。' },
  { dept: 'petition',    issue: '关于化解历史遗留信访积案的议案',      detail: '信访局汇报辖区存在5件三年以上积案，建议成立专项工作组，争取本季度内实现化解清零。' },
  { dept: 'organization', issue: '关于后备干部动态管理机制的议案',     detail: '组织部门提请建立后备干部动态进出机制，每年对后备人选进行评估调整，优化干部梯队建设。' },
];

// ── 国家级议题池（国务院/政治局级别） ───────────────────────────────
const NATIONAL_AGENDA_POOL: { dept: DeptKey; issue: string; detail: string }[] = [
  { dept: 'ndrc',        issue: '关于全国年度GDP目标执行情况的专项报告',   detail: '国家发改委汇报本年度GDP增速完成情况及下半年调控重点，提请常委会审议确定下一步宏观调控措施。' },
  { dept: 'finance',     issue: '关于国家财政赤字率调整方案的议案',         detail: '财政部提出适度扩大赤字率，支持基础设施建设和民生保障，预计释放财政资金万亿量级，请审议。' },
  { dept: 'ecology',     issue: '关于碳达峰碳中和路线图优化调整的报告',    detail: '生态环境部就"双碳"时间表进行阶段性评估，建议调整重点行业节奏，报请常委会审定。' },
  { dept: 'education',   issue: '关于义务教育均衡发展国家考核指标方案',     detail: '教育部汇报全国义务教育均衡达标情况，提请审议新一轮国家义务教育考核方案及时间节点。' },
  { dept: 'health',      issue: '关于深化医药卫生体制改革综合方案',         detail: '国家卫健委提出新一轮医改方案，重点优化分级诊疗和医保支付制度，预计惠及全国群众10亿人次。' },
  { dept: 'police',      issue: '关于打击跨境电信网络诈骗专项行动方案',     detail: '公安部汇报跨境电信诈骗高发态势，申请启动跨部门联合打击专项行动，重点攻克境外诈骗窝点。' },
  { dept: 'organization','issue': '关于中央深化改革委员会年度工作要点',    detail: '中央改革办汇报本年度改革推进情况，提请审议下年度重点改革任务清单和责任分工安排。' },
  { dept: 'agriculture', issue: '关于粮食安全战略性储备能力提升方案',       detail: '农业农村部汇报全国粮食储备现状，建议启动新一轮粮食安全保障工程，确保口粮绝对安全。' },
  { dept: 'market',      issue: '关于规范平台经济健康发展实施细则',         detail: '国家市场监管总局提出完善平台经济反垄断监管细则，强化算法合规监管，报请审议发布。' },
  { dept: 'invest',      issue: '关于进一步扩大高水平对外开放综合方案',     detail: '商务部提请审议扩大外资准入、优化营商环境的系列措施，重点深化自贸区先行先试改革。' },
];

// ── 国家级会议参会人员配置 ─────────────────────────────────────────
interface NationalAttendee {
  id: string;
  name: string;
  title: string;
  dept: string;
  isCore: boolean;
  kpiDomain: KpiType;
}

function generateNationalAttendees(rankLevel: number): NationalAttendee[] {
  if (rankLevel === 12) {
    return [
      { id: 'n1', name: '李副总理', title: '国务院第一副总理', dept: '国务院', isCore: true, kpiDomain: 'gdp' },
      { id: 'n2', name: '王副总理', title: '主管经济的副总理', dept: '国务院', isCore: true, kpiDomain: 'business' },
      { id: 'n3', name: '张副总理', title: '主管民生的副总理', dept: '国务院', isCore: true, kpiDomain: 'livelihood' },
      { id: 'n4', name: '刘副总理', title: '主管生态的副总理', dept: '国务院', isCore: true, kpiDomain: 'ecology' },
      { id: 'n5', name: '陈国务委员', title: '国务委员（经济）', dept: '国务院', isCore: false, kpiDomain: 'gdp' },
      { id: 'n6', name: '赵国务委员', title: '国务委员（外交）', dept: '国务院', isCore: false, kpiDomain: 'business' },
      { id: 'n7', name: '孙秘书长', title: '国务院秘书长', dept: '国务院办公厅', isCore: false, kpiDomain: 'livelihood' },
    ];
  }
  if (rankLevel === 13) {
    return [
      { id: 'n1', name: '王常委', title: '中央政治局常委（排名第二）', dept: '中央', isCore: true, kpiDomain: 'gdp' },
      { id: 'n2', name: '张常委', title: '中央政治局常委（经济）', dept: '中央', isCore: true, kpiDomain: 'business' },
      { id: 'n3', name: '刘常委', title: '中央政治局常委（民生）', dept: '中央', isCore: true, kpiDomain: 'livelihood' },
      { id: 'n4', name: '李常委', title: '中央政治局常委（纪委）', dept: '中央纪委', isCore: false, kpiDomain: 'ecology' },
      { id: 'n5', name: '陈组织部长', title: '中央组织部部长', dept: '中央组织部', isCore: false, kpiDomain: 'gdp' },
      { id: 'n6', name: '国务院总理', title: '国务院总理', dept: '国务院', isCore: true, kpiDomain: 'business' },
    ];
  }
  // rank 14: 总书记/国家主席主持政治局常委会
  return [
    { id: 'n1', name: '李常委', title: '政治局常委（国务院总理）', dept: '国务院', isCore: true, kpiDomain: 'gdp' },
    { id: 'n2', name: '王常委', title: '政治局常委（人大委员长）', dept: '全国人大', isCore: true, kpiDomain: 'livelihood' },
    { id: 'n3', name: '张常委', title: '政治局常委（纪委书记）', dept: '中央纪委', isCore: true, kpiDomain: 'ecology' },
    { id: 'n4', name: '刘常委', title: '政治局常委（政法委书记）', dept: '中央政法委', isCore: true, kpiDomain: 'business' },
    { id: 'n5', name: '赵常委', title: '政治局常委（宣传部长）', dept: '中央宣传部', isCore: true, kpiDomain: 'gdp' },
    { id: 'n6', name: '陈常委', title: '政治局常委（分管组织）', dept: '中央组织部', isCore: true, kpiDomain: 'livelihood' },
  ];
}

function getNationalMeetingTitle(rankLevel: number): string {
  if (rankLevel >= 14) return '中央政治局常委会议';
  if (rankLevel === 13) return '中央政治局常务工作会议';
  if (rankLevel === 12) return '国务院常务会议';
  return '月度工作会议';
}

const NATIONAL_KPI_OPTIONS: { type: KpiType; target: number; label: string }[] = [
  { type: 'gdp',        target: 8,  label: '经济发展 +8' },
  { type: 'livelihood', target: 8,  label: '民生改善 +8' },
  { type: 'ecology',    target: 8,  label: '生态治理 +8' },
  { type: 'business',   target: 8,  label: '营商优化 +8' },
];

/** 随机生成2-4条临时议题，班子AI投票 */
function generateTempAgendas(rankLevel: number, attendeeCount: number): TempAgenda[] {
  const shuffled = [...AGENDA_POOL].sort(() => Math.random() - 0.5);
  const count = Math.floor(Math.random() * 3) + 2; // 2-4条
  return shuffled.slice(0, count).map((item, i) => {
    const yesBase = Math.max(1, Math.floor(attendeeCount * 0.5));
    const yesCount = yesBase + Math.floor(Math.random() * Math.floor(attendeeCount * 0.3));
    const noCount = Math.max(0, attendeeCount - yesCount - 1);
    return {
      id: `agenda_${i}_${Date.now()}`,
      dept: item.dept,
      issue: item.issue,
      detail: item.detail,
      vote: null,
      yesCount,
      noCount,
      passed: null,
    };
  });
}

// ──────────────────────────────────────────────────────────────────

const KPI_CYCLE: KpiType[] = ['gdp', 'livelihood', 'ecology', 'business'];

const STATUS_COLOR: Record<string, string> = { pending: '#888', done: '#2a7a3b', failed: '#A62121' };
const STATUS_LABEL: Record<string, string> = { pending: '进行中', done: '已完成', failed: '未达标' };

/** 将百分比格式化为进度条 */
function ProgressBar({ value, total, color = '#2a7a3b' }: { value: number; total: number; color?: string }) {
  const pct = total === 0 ? 0 : Math.round((value / total) * 100);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ flex: 1, height: 5, backgroundColor: '#E0E0E0' }}>
        <View style={{ height: 5, width: `${pct}%`, backgroundColor: color }} />
      </View>
      <Text style={{ fontSize: 10, color, fontVariant: ['tabular-nums'], width: 34, textAlign: 'right' }}>
        {value}/{total}
      </Text>
    </View>
  );
}

function AttendeeRow({ sub, deptLabel, isLeader = false }: { sub: Subordinate; deptLabel: string; isLeader?: boolean }) {
  let posTag = '班子';
  let tagColor = '#7B5E2A';
  if (sub.deptPosition === 'head')   { posTag = '正职'; tagColor = '#A62121'; }
  else if (sub.deptPosition === 'deputy') { posTag = '副职'; tagColor = '#1D2D44'; }
  else if (isLeader) { posTag = '班子'; tagColor = '#7B5E2A'; }
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
      <View style={{ backgroundColor: tagColor, paddingHorizontal: 5, paddingVertical: 2 }}>
        <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{posTag}</Text>
      </View>
      <Text style={{ fontSize: 12, color: '#222', fontWeight: '600', flex: 1 }}>{sub.name}</Text>
      <Text style={{ fontSize: 10, color: '#888' }}>{deptLabel}</Text>
    </View>
  );
}

export default function MeetingPage() {
  const router = useRouter();
  const { save } = useGame();
  const [subordinates, setSubordinates] = useState<Subordinate[]>([]);
  const [band, setBand] = useState<LeadershipMember[]>([]);
  const [currentMeeting, setCurrentMeeting] = useState<MonthlyMeeting | null>(null);
  const [recentMeetings, setRecentMeetings] = useState<MonthlyMeeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [isHolding, setIsHolding] = useState(false);
  const [assignments, setAssignments] = useState<Record<string, KpiType>>({});
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [showAttendees, setShowAttendees] = useState(false);
  // 临时议题
  const [tempAgendas, setTempAgendas] = useState<TempAgenda[]>([]);
  const [customIssue, setCustomIssue] = useState('');
  const [agendaStep, setAgendaStep] = useState<'agenda' | 'kpi'>('agenda');

  const monthKey = save ? String(Math.floor(save.gameDays / 30)) : '0';

  const load = useCallback(async () => {
    if (!save) return;
    setLoading(true);
    try {
      const [subs, meeting, recent, b] = await Promise.all([
        getSubordinates(save.id),
        getMeetingByMonth(save.id, monthKey),
        getRecentMeetings(save.id, 6),
        getLeadershipBand(save.id),
      ]);
      setSubordinates(subs);
      setCurrentMeeting(meeting);
      setRecentMeetings(recent.filter(m => m.monthKey !== monthKey));
      setBand(b);
    } catch {
      // 保持上次数据
    } finally {
      setLoading(false);
    }
  }, [save, monthKey]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  // 是否国家级会议（国务院/政治局模式）
  const isNational = (save?.rankLevel ?? 1) >= 12;
  // 国家级：使用虚拟参会人员；地方级：使用下属数据
  const nationalAttendees = isNational ? generateNationalAttendees(save?.rankLevel ?? 12) : [];
  const meetingTitle = isNational ? getNationalMeetingTitle(save?.rankLevel ?? 12) : '月度工作会议';
  const activeKpiOptions = isNational ? NATIONAL_KPI_OPTIONS : KPI_OPTIONS;

  // 参会人员：正职 + 副职 + 领导班子（去重），地方级使用
  const headDeputy = subordinates.filter(s => s.isAppointed && (s.deptPosition === 'head' || s.deptPosition === 'deputy'));
  const bandSubIds = new Set(band.map(m => m.subId));
  const bandSubs   = subordinates.filter(s => bandSubIds.has(s.id) && !headDeputy.find(h => h.id === s.id));
  const attendees  = isNational ? [] : [...headDeputy, ...bandSubs];
  const totalAttendeeCount = isNational ? nationalAttendees.length : attendees.length;

  const handleHoldMeeting = () => {
    setIsHolding(true);
    setAssignments({});
    setMsg('');
    setAgendaStep('agenda');
    setCustomIssue('');
    setTempAgendas(generateTempAgendas(save?.rankLevel ?? 1, totalAttendeeCount));
  };

  /** 玩家表决某条议题 */
  const handleVote = (id: string, vote: 'yes' | 'no') => {
    setTempAgendas(prev => prev.map(a => {
      if (a.id !== id) return a;
      const totalYes = vote === 'yes' ? a.yesCount + 1 : a.yesCount;
      const totalVotes = a.yesCount + a.noCount + 1;
      return { ...a, vote, passed: totalYes > totalVotes / 2 };
    }));
  };

  /** 添加自定义临时议题 */
  const handleAddCustomAgenda = () => {
    const issue = customIssue.trim();
    if (!issue) return;
    const newItem: TempAgenda = {
      id: `custom_${Date.now()}`,
      dept: 'organization',
      issue,
      detail: '（领导提出的临时议题，由与会人员讨论表决）',
      vote: null,
      yesCount: Math.max(1, Math.floor(attendees.length * 0.6)),
      noCount: Math.max(0, Math.floor(attendees.length * 0.2)),
      passed: null,
    };
    setTempAgendas(prev => [...prev, newItem]);
    setCustomIssue('');
  };

  /** 议题环节完成，进入KPI分配环节 */
  const handleAgendaDone = () => setAgendaStep('kpi');

  const handleAssign = (subId: string, kpi: KpiType) => {
    setAssignments(prev => ({ ...prev, [subId]: kpi }));
  };

  // 一键全部分配
  const handleAutoAssign = () => {
    const auto: Record<string, KpiType> = {};
    if (isNational) {
      nationalAttendees.forEach((a, i) => { auto[a.id] = KPI_CYCLE[i % KPI_CYCLE.length]; });
    } else {
      attendees.forEach((s, i) => { auto[s.id] = KPI_CYCLE[i % KPI_CYCLE.length]; });
    }
    setAssignments(auto);
    setMsg(`✓ 已向全部 ${totalAttendeeCount} 名参会人员自动分派指标，可手动调整`);
  };

  const handleSubmit = async () => {
    if (!save) return;
    const keys = Object.keys(assignments);
    if (keys.length === 0) { setMsg('请至少为一名下属分派任务'); return; }
    setSubmitting(true);
    const targetVal = isNational ? 8 : 5;
    const tasks: MeetingTask[] = keys.map(subId => {
      const kpiType = assignments[subId];
      let personName = '未知';
      if (isNational) {
        personName = nationalAttendees.find(a => a.id === subId)?.name ?? subId;
      } else {
        personName = subordinates.find(s => s.id === subId)?.name ?? '未知';
      }
      return {
        subordinateId: subId,
        subordinateName: personName,
        kpiType,
        targetValue: targetVal,
        deadlineDay: save.gameDays + 30,
        status: 'pending',
        completedDay: null,
      };
    });
    const result = await createMeeting(save.id, save.userId, monthKey, save.gameDays, tasks);
    setSubmitting(false);
    if (result) {
      setCurrentMeeting(result); setIsHolding(false); setMsg('');
      const passedAgendas = tempAgendas.filter(a => a.passed === true).length;
      void archiveCalendarEntry('career_records', {
        save_id: save.id, user_id: save.userId,
        title: `${meetingTitle}纪要 · 第${monthKey + 1}月`,
        description: `审议议题 ${tempAgendas.length} 项（通过 ${passedAgendas} 项）· 分派KPI任务 ${tasks.length} 项 · 参会 ${totalAttendeeCount} 人`,
        game_day: save.gameDays,
      });
    } else { setMsg('发起失败，请重试'); }
  };

  if (!save) return null;
  const canHold = save.rankLevel >= 3;

  // 历史完成率
  const totalHistTasks = recentMeetings.reduce((s, m) => s + m.tasks.length, 0);
  const doneHistTasks  = recentMeetings.reduce((s, m) => s + m.tasks.filter(t => t.status === 'done').length, 0);
  const histRate = totalHistTasks > 0 ? Math.round((doneHistTasks / totalHistTasks) * 100) : null;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <ArchiveHeader
        eyebrow="EXECUTIVE MEETING"
        title={meetingTitle}
        subtitle={`${save.rankName} · ${save.cityName} · ${gameDaysToDate(save.gameDays)}`}
        code={`会档〔${String(Math.floor(save.gameDays / 30) + 1).padStart(2, '0')}〕${String(totalAttendeeCount).padStart(3, '0')}号`}
        level={isNational ? '机要' : '内部'}
        seal={isNational ? '常委议事' : '例会纪要'}
        watermark="议事"
        onBack={() => router.back()}
        right={histRate !== null ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>历史任务完成率</Text>
            <Text style={{ color: '#FFD700', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{histRate}%</Text>
          </View>
        ) : undefined}
      />

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#1D3B5E" />
        </View>
      ) : !canHold ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 }}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>🔒</Text>
          <Text style={{ fontSize: 14, color: '#888', textAlign: 'center' }}>需晋升至乡镇长（3级）以上方可发起月度工作会议</Text>
        </View>
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 14 }}>

          {/* ── 会议纪律与决议摘要 ── */}
          <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 3, height: 12, backgroundColor: C.gold }} />
                <Text style={{ fontSize: F.base, color: C.navy, fontWeight: F.bold, letterSpacing: 1 }}>会议纪律与决议摘要</Text>
              </View>
              <SealBadge label={currentMeeting ? '纪要已归档' : '待召开'} tone={currentMeeting ? 'success' : 'gold'} />
            </View>
            <DossierCode code={`纪〔${monthKey + 1}月〕· ${isNational ? '中央/国务院议事规则' : '地方政府例会规则'}`} level={isNational ? '机要' : '内部'} />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1, backgroundColor: C.navyPale, padding: 8 }}>
                <Text style={{ fontSize: F.xs, color: C.textMuted }}>本月议题</Text>
                <Text style={{ fontSize: F.lg, color: C.navy, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{tempAgendas.length} 项</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: C.successBg, padding: 8 }}>
                <Text style={{ fontSize: F.xs, color: C.textMuted }}>决议通过</Text>
                <Text style={{ fontSize: F.lg, color: C.success, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{tempAgendas.filter(a => a.passed === true).length} 项</Text>
              </View>
              <View style={{ flex: 1, backgroundColor: C.primaryBg, padding: 8 }}>
                <Text style={{ fontSize: F.xs, color: C.textMuted }}>任务指标</Text>
                <Text style={{ fontSize: F.lg, color: C.primary, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{currentMeeting?.tasks.length ?? Object.keys(assignments).length} 项</Text>
              </View>
            </View>
            <HairlineRule />
            <Text style={{ fontSize: F.sm, color: C.textSub, lineHeight: 16 }}>
              议事流程：先审议职能部门提报的临时议题并形成表决决议，再向参会人员分派月度KPI指标；会议结束后自动归档至政务日历「履历」时间轴，30天后统一结算。
            </Text>
            <View style={{ marginTop: 6 }}>
              <TickScale value={histRate ?? 0} color={C.navy} ticks={10} />
            </View>
          </View>

          {/* ── 参会人员名单 ── */}
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: isNational ? '#4a2c8a' : '#D1D1CF', padding: 14 }}>
            <Pressable onPress={() => setShowAttendees(v => !v)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ fontSize: 11, color: isNational ? '#4a2c8a' : '#888', letterSpacing: 2, fontWeight: isNational ? '700' : '400' }}>
                {isNational ? '与会领导' : '参会人员'}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {isNational ? (
                  <>
                    <View style={{ backgroundColor: '#4a2c8a', paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ color: '#fff', fontSize: 9 }}>常委 {nationalAttendees.filter(a => a.isCore).length}</Text>
                    </View>
                    <View style={{ backgroundColor: '#7B5E2A', paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ color: '#fff', fontSize: 9 }}>委员 {nationalAttendees.filter(a => !a.isCore).length}</Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={{ backgroundColor: '#A62121', paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ color: '#fff', fontSize: 9 }}>正 {headDeputy.filter(s => s.deptPosition === 'head').length}</Text>
                    </View>
                    <View style={{ backgroundColor: '#1D2D44', paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ color: '#fff', fontSize: 9 }}>副 {headDeputy.filter(s => s.deptPosition === 'deputy').length}</Text>
                    </View>
                    <View style={{ backgroundColor: '#7B5E2A', paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ color: '#fff', fontSize: 9 }}>班 {bandSubs.length}</Text>
                    </View>
                  </>
                )}
                <Text style={{ color: '#888', fontSize: 14 }}>{showAttendees ? '▲' : '▼'}</Text>
              </View>
            </Pressable>
            {showAttendees && (
              <View style={{ marginTop: 10, gap: 4 }}>
                {isNational ? nationalAttendees.map(a => (
                  <View key={a.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' }}>
                    <View style={{ backgroundColor: a.isCore ? '#4a2c8a' : '#7B5E2A', paddingHorizontal: 5, paddingVertical: 2 }}>
                      <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{a.isCore ? '常委' : '委员'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 12, color: '#222', fontWeight: '600' }}>{a.name}</Text>
                      <Text style={{ fontSize: 10, color: '#888' }}>{a.title} · {a.dept}</Text>
                    </View>
                  </View>
                )) : attendees.length === 0 ? (
                  <Text style={{ fontSize: 12, color: '#aaa', fontStyle: 'italic' }}>暂无在岗领导班子成员</Text>
                ) : (
                  attendees.map(s => (
                    <AttendeeRow key={s.id} sub={s} deptLabel={s.appointedRole ?? s.appointedDept ?? ''} isLeader={bandSubIds.has(s.id)} />
                  ))
                )}
              </View>
            )}
          </View>

          {/* ── 本月状态 ── */}
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 6 }}>本月会议状态</Text>
            <Text style={{ fontSize: 12, color: '#555', marginBottom: 10 }}>
              {gameDaysToDate(save.gameDays)}　第 {monthKey} 月
            </Text>

            {currentMeeting ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                  <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 10, paddingVertical: 3 }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>已召开</Text>
                  </View>
                  <Text style={{ fontSize: 11, color: '#888' }}>分派任务 {currentMeeting.tasks.length} 项</Text>
                  {/* 完成进度条 */}
                  <View style={{ flex: 1 }}>
                    <ProgressBar
                      value={currentMeeting.tasks.filter(t => t.status === 'done').length}
                      total={currentMeeting.tasks.length}
                    />
                  </View>
                </View>
                {currentMeeting.tasks.map((t, i) => (
                  <View key={i} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderColor: '#f0f0f0' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, color: '#222', fontWeight: '600' }}>{t.subordinateName}</Text>
                      <Text style={{ fontSize: 11, color: '#888' }}>
                        {KPI_LABELS[t.kpiType]} +{t.targetValue}点　截止{gameDaysToDate(t.deadlineDay)}
                      </Text>
                    </View>
                    <View style={{ borderWidth: 1, borderColor: STATUS_COLOR[t.status], paddingHorizontal: 8, paddingVertical: 3, marginLeft: 8 }}>
                      <Text style={{ fontSize: 11, color: STATUS_COLOR[t.status], fontWeight: '600' }}>{STATUS_LABEL[t.status]}</Text>
                    </View>
                  </View>
                ))}
              </>
            ) : isHolding ? (
              <View style={{ gap: 10 }}>

                {agendaStep === 'agenda' ? (
                  /* ── 第一步：临时议题环节 ── */
                  <View style={{ gap: 10 }}>
                    <View style={{ backgroundColor: '#1D2D44', paddingHorizontal: 12, paddingVertical: 8 }}>
                      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 1 }}>📋 临时议题审议</Text>
                      <Text style={{ color: '#a0b4cc', fontSize: 10, marginTop: 2 }}>各职能部门提报问题，逐一讨论表决</Text>
                    </View>

                    {tempAgendas.map((agenda) => {
                      const deptName = getDeptNameByRank(agenda.dept, save.rankLevel);
                      const totalVotes = agenda.yesCount + agenda.noCount + (agenda.vote ? 1 : 0);
                      return (
                        <View key={agenda.id} style={{
                          borderWidth: 1,
                          borderColor: agenda.passed === true ? '#2a7a3b' : agenda.passed === false ? '#A62121' : '#D1D1CF',
                          backgroundColor: agenda.passed === true ? '#f0faf2' : agenda.passed === false ? '#fff5f5' : '#fff',
                          padding: 12,
                        }}>
                          {/* 部门标签 + 议题标题 */}
                          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
                            <View style={{ backgroundColor: '#1D2D44', paddingHorizontal: 6, paddingVertical: 2, marginTop: 1 }}>
                              <Text style={{ color: '#fff', fontSize: 9 }}>{deptName}</Text>
                            </View>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: '#222', flex: 1, lineHeight: 18 }}>{agenda.issue}</Text>
                          </View>
                          {/* 议题详情 */}
                          <Text style={{ fontSize: 11, color: '#666', lineHeight: 17, marginBottom: 8, paddingLeft: 4, borderLeftWidth: 2, borderLeftColor: '#D1D1CF' }}>
                            {agenda.detail}
                          </Text>
                          {/* 班子投票情况 */}
                          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                            <Text style={{ fontSize: 10, color: '#888' }}>🙋 班子赞成 {agenda.yesCount} 票</Text>
                            <Text style={{ fontSize: 10, color: '#888' }}>✋ 反对 {agenda.noCount} 票</Text>
                          </View>
                          {/* 表决按钮 or 结果 */}
                          {agenda.vote === null ? (
                            <View style={{ flexDirection: 'row', gap: 8 }}>
                              <Pressable
                                onPress={() => handleVote(agenda.id, 'yes')}
                                style={{ flex: 1, backgroundColor: '#2a7a3b', paddingVertical: 8, alignItems: 'center' }}
                              >
                                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✅ 举手赞成</Text>
                              </Pressable>
                              <Pressable
                                onPress={() => handleVote(agenda.id, 'no')}
                                style={{ flex: 1, backgroundColor: '#A62121', paddingVertical: 8, alignItems: 'center' }}
                              >
                                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>❌ 投票反对</Text>
                              </Pressable>
                            </View>
                          ) : (
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <View style={{ backgroundColor: agenda.passed ? '#2a7a3b' : '#A62121', paddingHorizontal: 10, paddingVertical: 4 }}>
                                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
                                  {agenda.passed ? '✅ 决议通过' : '❌ 决议否决'}
                                </Text>
                              </View>
                              <Text style={{ fontSize: 10, color: '#888' }}>
                                赞成{(agenda.vote === 'yes' ? agenda.yesCount + 1 : agenda.yesCount)}/{totalVotes}票
                              </Text>
                            </View>
                          )}
                        </View>
                      );
                    })}

                    {/* 添加自定义临时议题 */}
                    <View style={{ borderWidth: 1, borderColor: '#D1D1CF', borderStyle: 'dashed', padding: 10, gap: 8 }}>
                      <Text style={{ fontSize: 11, color: '#888', letterSpacing: 1 }}>➕ 提出临时议题</Text>
                      <TextInput
                        value={customIssue}
                        onChangeText={setCustomIssue}
                        placeholder="输入议题标题（如：关于…的议案）"
                        placeholderTextColor="#bbb"
                        style={{ borderWidth: 1, borderColor: '#D1D1CF', padding: 8, fontSize: 12, color: '#222' }}
                      />
                      <Pressable
                        onPress={handleAddCustomAgenda}
                        style={{ backgroundColor: '#4a3a1e', paddingVertical: 8, alignItems: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>提交至会议议程</Text>
                      </Pressable>
                    </View>

                    {/* 进入下一步 */}
                    <Pressable onPress={handleAgendaDone} style={{ backgroundColor: '#1D2D44', paddingVertical: 12, alignItems: 'center' }}>
                      <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 1 }}>议题审议完毕 → 分派工作任务</Text>
                    </Pressable>
                    <Pressable onPress={() => setIsHolding(false)} style={{ paddingVertical: 8, alignItems: 'center' }}>
                      <Text style={{ color: '#888', fontSize: 12 }}>取消会议</Text>
                    </Pressable>
                  </View>
                ) : (
                  /* ── 第二步：任务分派环节 ── */
                  <View style={{ gap: 10 }}>
                {/* 一键分配 */}
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 12, color: isNational ? '#4a2c8a' : '#1D2D44', fontWeight: '700' }}>
                    {isNational ? '向与会领导下达工作任务' : '为下属分派KPI指标'}
                  </Text>
                  <Pressable
                    onPress={handleAutoAssign}
                    style={{ backgroundColor: '#1D2D44', paddingHorizontal: 12, paddingVertical: 6 }}
                  >
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>⚡ 一键分配</Text>
                  </Pressable>
                </View>

                {isNational ? (
                  nationalAttendees.map(person => (
                    <View key={person.id} style={{ borderWidth: 1, borderColor: assignments[person.id] ? '#4a2c8a' : '#D1D1CF', padding: 10, backgroundColor: assignments[person.id] ? '#f4f0fa' : '#fff' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                        <View style={{ backgroundColor: person.isCore ? '#4a2c8a' : '#7B5E2A', paddingHorizontal: 5, paddingVertical: 2 }}>
                          <Text style={{ color: '#fff', fontSize: 9 }}>{person.isCore ? '常委' : '委员'}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#222' }}>{person.name}</Text>
                          <Text style={{ fontSize: 10, color: '#888' }}>{person.title}</Text>
                        </View>
                        {assignments[person.id] && (
                          <View style={{ backgroundColor: '#4a2c8a', paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ color: '#fff', fontSize: 9 }}>已分配</Text>
                          </View>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {activeKpiOptions.map(opt => (
                          <Pressable
                            key={opt.type}
                            onPress={() => handleAssign(person.id, opt.type)}
                            style={{
                              borderWidth: 1,
                              borderColor: assignments[person.id] === opt.type ? '#4a2c8a' : '#ccc',
                              backgroundColor: assignments[person.id] === opt.type ? '#4a2c8a' : '#fff',
                              paddingHorizontal: 8, paddingVertical: 4,
                            }}
                          >
                            <Text style={{ fontSize: 11, color: assignments[person.id] === opt.type ? '#fff' : '#555' }}>{opt.label}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ))
                ) : attendees.length === 0 ? (
                  <Text style={{ fontSize: 12, color: '#aaa', fontStyle: 'italic' }}>暂无在岗人员，请先任命部门正职</Text>
                ) : (
                  attendees.map(sub => {
                    const isBandMember = bandSubIds.has(sub.id) && sub.deptPosition !== 'head' && sub.deptPosition !== 'deputy';
                    const posLabel = sub.deptPosition === 'head' ? '正职' : sub.deptPosition === 'deputy' ? '副职' : '班子';
                    const posColor = sub.deptPosition === 'head' ? '#A62121' : sub.deptPosition === 'deputy' ? '#1D2D44' : '#7B5E2A';
                    return (
                      <View key={sub.id} style={{ borderWidth: 1, borderColor: assignments[sub.id] ? '#1D2D44' : '#D1D1CF', padding: 10, backgroundColor: assignments[sub.id] ? '#f0f4fa' : '#fff' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                          <View style={{ backgroundColor: posColor, paddingHorizontal: 5, paddingVertical: 2 }}>
                            <Text style={{ color: '#fff', fontSize: 9 }}>{posLabel}</Text>
                          </View>
                          <Text style={{ fontSize: 13, fontWeight: '600', color: '#222' }}>{sub.name}</Text>
                          <Text style={{ fontSize: 10, color: '#888', flex: 1 }}>
                            {isBandMember ? '领导班子' : sub.appointedRole ?? sub.appointedDept ?? ''}
                          </Text>
                          {assignments[sub.id] && (
                            <View style={{ backgroundColor: '#1D2D44', paddingHorizontal: 6, paddingVertical: 2 }}>
                              <Text style={{ color: '#fff', fontSize: 9 }}>已分配</Text>
                            </View>
                          )}
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {activeKpiOptions.map(opt => (
                            <Pressable
                              key={opt.type}
                              onPress={() => handleAssign(sub.id, opt.type)}
                              style={{
                                borderWidth: 1,
                                borderColor: assignments[sub.id] === opt.type ? '#A62121' : '#ccc',
                                backgroundColor: assignments[sub.id] === opt.type ? '#A62121' : '#fff',
                                paddingHorizontal: 8, paddingVertical: 4,
                              }}
                            >
                              <Text style={{ fontSize: 11, color: assignments[sub.id] === opt.type ? '#fff' : '#555' }}>{opt.label}</Text>
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    );
                  })
                )}

                {msg ? <Text style={{ fontSize: 12, color: msg.startsWith('✓') ? '#2a7a3b' : '#A62121' }}>{msg}</Text> : null}
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                  <Pressable onPress={handleSubmit} disabled={submitting} style={{ flex: 1, backgroundColor: '#A62121', padding: 12, alignItems: 'center' }}>
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>{submitting ? '提交中…' : '下达任务'}</Text>
                  </Pressable>
                  <Pressable onPress={() => setAgendaStep('agenda')} style={{ flex: 1, backgroundColor: '#fff', borderWidth: 1, borderColor: '#888', padding: 12, alignItems: 'center' }}>
                    <Text style={{ color: '#555', fontSize: 13 }}>← 返回议题</Text>
                  </Pressable>
                </View>
                  </View>
                )}
              </View>
            ) : (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <View style={{ borderWidth: 1, borderColor: '#888', paddingHorizontal: 10, paddingVertical: 3 }}>
                    <Text style={{ color: '#888', fontSize: 11 }}>未召开</Text>
                  </View>
                </View>
                <Pressable onPress={handleHoldMeeting} style={{ backgroundColor: isNational ? '#2C1A5E' : '#1D2D44', padding: 13, alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13, letterSpacing: 1 }}>召开{meetingTitle}</Text>
                </Pressable>
              </>
            )}
          </View>

          {/* ── 往期记录 ── */}
          {recentMeetings.length > 0 && (
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2 }}>往期会议记录</Text>
                {histRate !== null && (
                  <View style={{ backgroundColor: histRate >= 70 ? '#2a7a3b' : histRate >= 40 ? '#e07a00' : '#A62121', paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>完成率 {histRate}%</Text>
                  </View>
                )}
              </View>
              {recentMeetings.map(m => {
                const done  = m.tasks.filter(t => t.status === 'done').length;
                const total = m.tasks.length;
                const rateColor = done === total ? '#2a7a3b' : done > 0 ? '#e07a00' : '#A62121';
                return (
                  <View key={m.id} style={{ paddingVertical: 8, borderTopWidth: 1, borderColor: '#f0f0f0' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                      <View>
                        <Text style={{ fontSize: 12, color: '#333' }}>第 {m.monthKey} 月会议</Text>
                        <Text style={{ fontSize: 11, color: '#888' }}>{gameDaysToDate(m.heldDay)}</Text>
                      </View>
                      <Text style={{ fontSize: 12, color: rateColor, fontWeight: '600' }}>
                        {done}/{total} 完成
                      </Text>
                    </View>
                    <ProgressBar value={done} total={total} color={rateColor} />
                  </View>
                );
              })}
            </View>
          )}

          {/* ── 说明 ── */}
          <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
            <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>规则说明</Text>
            <Text style={{ fontSize: 12, color: '#555', lineHeight: 20 }}>
              · 每月可发起一次月度工作会议{'\n'}
              · 第一步：审议职能部门提交的临时议题，可举手赞成或投票反对{'\n'}
              · 可手动提出额外临时议题，交与会人员表决{'\n'}
              · 第二步：为在岗领导班子分派KPI任务指标{'\n'}
              · 参会人员：各部门正职（红）、副职（深蓝）、领导班子（棕）{'\n'}
              · 「一键分配」将四类KPI轮转分配给各正职{'\n'}
              · 30天后系统自动结算，完成任务可获政绩奖励
            </Text>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

