// 派系关系页面 - 派系格局、人脉网络、跨派系谈判、派系危机、上司关系、行动任务

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { RANK_CONFIG } from '@/types/game';

// ─── 常量 ──────────────────────────────────────────────────────────────────────
const TASK_COOLDOWN_DAYS = 30;
const NETWORK_COOLDOWN_DAYS = 45;
const NEGOTIATE_COOLDOWN_DAYS = 60;

// ─── 人脉网络数据 ──────────────────────────────────────────────────────────────
interface FactionFigure {
  id: string;
  name: string;
  title: string;
  faction: 'reform' | 'pragmatic';
  ability: string;        // 能力特长
  helpDesc: string;       // 借力描述
  helpMeritBonus: number; // 借力政绩加成
  helpCooldown: number;   // 借力冷却（天）
}

const FACTION_FIGURES: FactionFigure[] = [
  {
    id: 'rf_01', name: '沈建文', faction: 'reform',
    title: '市纪委副书记', ability: '廉政监督',
    helpDesc: '借助纪委威慑力，快速推进治理整改，获得上级背书', helpMeritBonus: 20, helpCooldown: 60,
  },
  {
    id: 'rf_02', name: '钟晓梅', faction: 'reform',
    title: '市委政研室主任', ability: '政策研究',
    helpDesc: '运用政策研究优势，为重点工作提供理论支撑和舆论引导', helpMeritBonus: 15, helpCooldown: 50,
  },
  {
    id: 'rf_03', name: '林国平', faction: 'reform',
    title: '发改委主任', ability: '项目审批',
    helpDesc: '借助其审批权限，加速重大项目立项落地', helpMeritBonus: 25, helpCooldown: 70,
  },
  {
    id: 'pg_01', name: '张炳才', faction: 'pragmatic',
    title: '市财政局局长', ability: '资金调配',
    helpDesc: '借助财政渠道，优先保障本辖区专项资金拨付', helpMeritBonus: 22, helpCooldown: 60,
  },
  {
    id: 'pg_02', name: '胡利明', faction: 'pragmatic',
    title: '市公安局局长', ability: '维稳处置',
    helpDesc: '借助公安处置经验，高效平息辖区突发治安事件', helpMeritBonus: 18, helpCooldown: 55,
  },
  {
    id: 'pg_03', name: '周建国', faction: 'pragmatic',
    title: '工业园区管委会主任', ability: '招商引资',
    helpDesc: '联合招商资源，引进高质量项目进驻本辖区', helpMeritBonus: 30, helpCooldown: 75,
  },
];

// ─── 跨派系谈判方案 ────────────────────────────────────────────────────────────
interface NegotiationOption {
  id: string;
  title: string;
  description: string;
  costReform: number;
  costPragmatic: number;
  meritReward: number;
  gdpChange: number;
  livelihoodChange: number;
  ecologyChange: number;
  businessChange: number;
  requireMinReform?: number;
  requireMinPragmatic?: number;
}

const NEGOTIATION_OPTIONS: NegotiationOption[] = [
  {
    id: 'n_01', title: '推动城区棚改落地',
    description: '协调改革派支持拆迁合法性、务实派保障补偿资金，合力推进棚改重点项目。',
    costReform: 15, costPragmatic: 15, meritReward: 40, gdpChange: 5, livelihoodChange: 8, ecologyChange: 0, businessChange: 5,
    requireMinReform: 30, requireMinPragmatic: 30,
  },
  {
    id: 'n_02', title: '招商引资联合背书',
    description: '由改革派提供政策支持，务实派提供资金保障，联合为重点项目引进提供双向背书。',
    costReform: 20, costPragmatic: 10, meritReward: 35, gdpChange: 10, livelihoodChange: 0, ecologyChange: 0, businessChange: 12,
    requireMinReform: 40,
  },
  {
    id: 'n_03', title: '民生工程联合推进',
    description: '改革派助力攻克制度障碍，务实派落实配套资金，共同推进民生领域重点工程。',
    costReform: 10, costPragmatic: 20, meritReward: 32, gdpChange: 0, livelihoodChange: 12, ecologyChange: 3, businessChange: 0,
    requireMinPragmatic: 40,
  },
  {
    id: 'n_04', title: '生态文明跨派共识',
    description: '搭建改革与务实两派的生态保护共识平台，推动重大生态修复专项工程落地。',
    costReform: 12, costPragmatic: 12, meritReward: 28, gdpChange: -3, livelihoodChange: 5, ecologyChange: 15, businessChange: -3,
    requireMinReform: 25, requireMinPragmatic: 25,
  },
];

// ─── 派系危机应对 ──────────────────────────────────────────────────────────────
interface CrisisOption {
  id: string;
  label: string;
  description: string;
  reformChange: number;
  pragmaticChange: number;
  meritChange: number;
  moralChange: number;
  risk: 'low' | 'medium' | 'high';
}

const CRISIS_OPTIONS: CrisisOption[] = [
  {
    id: 'c_01', label: '发起跨派系圆桌会议',
    description: '主动召集两派代表进行闭门圆桌会议，以项目成果为纽带弥合派系裂痕。',
    reformChange: -8, pragmaticChange: 8, meritChange: 10, moralChange: 5,
    risk: 'low',
  },
  {
    id: 'c_02', label: '直接向分管领导汇报危机',
    description: '绕过班子内耗，直接向上级分管领导汇报，请求上级介入调和两派矛盾。',
    reformChange: -5, pragmaticChange: 5, meritChange: 8, moralChange: 3,
    risk: 'low',
  },
  {
    id: 'c_03', label: '推动联合立功',
    description: '推动两派代表人物联合署名推进一项重点工作，以实质成绩化解派系对立。',
    reformChange: -12, pragmaticChange: 12, meritChange: 15, moralChange: 2,
    risk: 'medium',
  },
];

// ─── 任务数据 ──────────────────────────────────────────────────────────────────
const REFORM_TASKS = [
  { key: 'r1', label: '推进政务公开', desc: '支持政务信息透明化，建立公开查询平台，接受社会监督。', reformGain: 8, pragmaticLoss: 3, meritGain: 10, gdpChange: 3 },
  { key: 'r2', label: '深化机构改革', desc: '精简行政机构，合并相似职能部门，提高行政效率。', reformGain: 12, pragmaticLoss: 6, meritGain: 15, gdpChange: 5 },
  { key: 'r3', label: '引进绩效考核', desc: '对各级干部实施量化绩效考核，推进能上能下机制。', reformGain: 10, pragmaticLoss: 4, meritGain: 12, gdpChange: 2 },
];

const PRAGMATIC_TASKS = [
  { key: 'p1', label: '稳定现有体制', desc: '维护现有行政体制稳定运转，不轻易推进改革动荡。', pragmaticGain: 8, reformLoss: 3, meritGain: 8, gdpChange: 5 },
  { key: 'p2', label: '优先发展经济', desc: '将发展 GDP 作为首要任务，以实绩换取政治资本。', pragmaticGain: 10, reformLoss: 5, meritGain: 12, gdpChange: 10 },
  { key: 'p3', label: '注重社会稳定', desc: '把维护社会稳定放在首位，谨慎推进各项变革措施。', pragmaticGain: 9, reformLoss: 4, meritGain: 10, gdpChange: 3 },
];

// ─── 小组件 ───────────────────────────────────────────────────────────────────
function FavorBar({ value, label }: { value: number; label: string }) {
  const barColor = value >= 60 ? '#2A7A3B' : value >= 25 ? '#B36800' : '#A62121';
  return (
    <View style={{ marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
        <Text style={{ fontSize: 10, color: '#595959' }}>{label}</Text>
        <Text style={{ fontSize: 10, color: barColor, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
      </View>
      <View style={{ height: 4, backgroundColor: '#EDEBE6' }}>
        <View style={{ height: 4, width: `${value}%` as `${number}%`, backgroundColor: barColor }} />
      </View>
    </View>
  );
}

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
export default function FactionsScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();

  // 全局冷却记录
  const [lastTaskDay, setLastTaskDay] = useState<Record<string, number>>({});
  // 人脉好感度（0-100）
  const [figureFavor, setFigureFavor] = useState<Record<string, number>>({
    rf_01: 20, rf_02: 20, rf_03: 20, pg_01: 20, pg_02: 20, pg_03: 20,
  });
  // 谈判历史记录
  const [negotiationHistory, setNegotiationHistory] = useState<{ title: string; day: number; meritReward: number }[]>([]);
  // 危机处置历史
  const [crisisHistory, setCrisisHistory] = useState<{ label: string; day: number }[]>([]);

  const [feedback, setFeedback] = useState('');
  const [feedbackOk, setFeedbackOk] = useState(true);
  // 当前选项卡
  type Tab = 'overview' | 'network' | 'negotiate' | 'tasks';
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  useFocusEffect(
    useCallback(() => {
      setFeedback('');
    }, [])
  );

  if (!save) return null;
  const rankConfig = RANK_CONFIG[save.rankLevel];

  const showFeedback = (msg: string, ok = true) => {
    setFeedback(msg);
    setFeedbackOk(ok);
    setTimeout(() => setFeedback(''), 3000);
  };

  const isOnCooldown = (key: string) => {
    const last = lastTaskDay[key] ?? 0;
    return save.gameDays - last < TASK_COOLDOWN_DAYS;
  };
  const cooldownLeft = (key: string, days = TASK_COOLDOWN_DAYS) => {
    const last = lastTaskDay[key] ?? 0;
    return Math.max(0, days - (save.gameDays - last));
  };

  // ── 行动任务 ──
  const handleReformTask = async (task: typeof REFORM_TASKS[0]) => {
    if (isOnCooldown(task.key)) {
      showFeedback(`冷却中，还需 ${cooldownLeft(task.key)} 天`, false); return;
    }
    await updateGameSave({
      reformFaction: Math.min(100, save.reformFaction + task.reformGain),
      pragmaticFaction: Math.max(0, save.pragmaticFaction - task.pragmaticLoss),
      meritPoints: save.meritPoints + task.meritGain,
      cityGdp: Math.min(100, save.cityGdp + task.gdpChange),
    });
    setLastTaskDay(prev => ({ ...prev, [task.key]: save.gameDays }));
    showFeedback(`✓ ${task.label}：改革+${task.reformGain}，务实-${task.pragmaticLoss}，政绩+${task.meritGain}`);
  };

  const handlePragmaticTask = async (task: typeof PRAGMATIC_TASKS[0]) => {
    if (isOnCooldown(task.key)) {
      showFeedback(`冷却中，还需 ${cooldownLeft(task.key)} 天`, false); return;
    }
    await updateGameSave({
      pragmaticFaction: Math.min(100, save.pragmaticFaction + task.pragmaticGain),
      reformFaction: Math.max(0, save.reformFaction - task.reformLoss),
      meritPoints: save.meritPoints + task.meritGain,
      cityGdp: Math.min(100, save.cityGdp + task.gdpChange),
    });
    setLastTaskDay(prev => ({ ...prev, [task.key]: save.gameDays }));
    showFeedback(`✓ ${task.label}：务实+${task.pragmaticGain}，改革-${task.reformLoss}，政绩+${task.meritGain}`);
  };

  // ── 上司关系 ──
  const handlePleaseBoss = async () => {
    if (cooldownLeft('boss') > 0) { showFeedback(`冷却中，还需 ${cooldownLeft('boss')} 天`, false); return; }
    await updateGameSave({ bossFavor: Math.min(100, save.bossFavor + 8), meritPoints: save.meritPoints + 5 });
    setLastTaskDay(prev => ({ ...prev, boss: save.gameDays }));
    showFeedback('✓ 汇报工作：直属上司好感 +8，政绩 +5');
  };
  const handlePleaseBoss2 = async () => {
    if (cooldownLeft('boss2') > 0) { showFeedback(`冷却中，还需 ${cooldownLeft('boss2')} 天`, false); return; }
    await updateGameSave({ boss2Favor: Math.min(100, save.boss2Favor + 5), meritPoints: save.meritPoints + 3 });
    setLastTaskDay(prev => ({ ...prev, boss2: save.gameDays }));
    showFeedback('✓ 专题汇报：二级上司好感 +5，政绩 +3');
  };
  const handlePleaseBoss3 = async () => {
    if (cooldownLeft('boss3') > 0) { showFeedback(`冷却中，还需 ${cooldownLeft('boss3')} 天`, false); return; }
    await updateGameSave({ boss3Favor: Math.min(100, save.boss3Favor + 3), meritPoints: save.meritPoints + 2 });
    setLastTaskDay(prev => ({ ...prev, boss3: save.gameDays }));
    showFeedback('✓ 述职汇报：三级上司好感 +3，政绩 +2');
  };

  // ── 人脉建立 ──
  const handleBuildRelation = async (fig: FactionFigure) => {
    const key = `net_${fig.id}`;
    if (cooldownLeft(key, NETWORK_COOLDOWN_DAYS) > 0) {
      showFeedback(`与 ${fig.name} 关系冷却中，还需 ${cooldownLeft(key, NETWORK_COOLDOWN_DAYS)} 天`, false); return;
    }
    const isFactionMatch = (fig.faction === 'reform' && save.reformFaction > save.pragmaticFaction) ||
      (fig.faction === 'pragmatic' && save.pragmaticFaction > save.reformFaction);
    const favorGain = isFactionMatch ? 10 : 6;
    setFigureFavor(prev => ({ ...prev, [fig.id]: Math.min(100, (prev[fig.id] ?? 20) + favorGain) }));
    setLastTaskDay(prev => ({ ...prev, [key]: save.gameDays }));
    showFeedback(`✓ 与 ${fig.name} 建立联系，关系+${favorGain}`);
  };

  // ── 借力行动 ──
  const handleLeverageFigure = async (fig: FactionFigure) => {
    const key = `lev_${fig.id}`;
    const favor = figureFavor[fig.id] ?? 20;
    if (favor < 50) { showFeedback(`与 ${fig.name} 关系不足50，无法借力`, false); return; }
    if (cooldownLeft(key, fig.helpCooldown) > 0) {
      showFeedback(`借力 ${fig.name} 冷却中，还需 ${cooldownLeft(key, fig.helpCooldown)} 天`, false); return;
    }
    await updateGameSave({ meritPoints: save.meritPoints + fig.helpMeritBonus });
    setLastTaskDay(prev => ({ ...prev, [key]: save.gameDays }));
    showFeedback(`✓ 借力 ${fig.name}，政绩+${fig.helpMeritBonus}`);
  };

  // ── 跨派系谈判 ──
  const handleNegotiate = async (opt: NegotiationOption) => {
    const key = `neg_${opt.id}`;
    if (cooldownLeft(key, NEGOTIATE_COOLDOWN_DAYS) > 0) {
      showFeedback(`该谈判方案冷却中，还需 ${cooldownLeft(key, NEGOTIATE_COOLDOWN_DAYS)} 天`, false); return;
    }
    if (save.reformFaction < (opt.requireMinReform ?? 0)) {
      showFeedback(`改革派声望不足 ${opt.requireMinReform}，无法启动`, false); return;
    }
    if (save.pragmaticFaction < (opt.requireMinPragmatic ?? 0)) {
      showFeedback(`务实派声望不足 ${opt.requireMinPragmatic}，无法启动`, false); return;
    }
    await updateGameSave({
      reformFaction: Math.max(0, save.reformFaction - opt.costReform),
      pragmaticFaction: Math.max(0, save.pragmaticFaction - opt.costPragmatic),
      meritPoints: save.meritPoints + opt.meritReward,
      cityGdp: Math.max(0, Math.min(100, save.cityGdp + opt.gdpChange)),
      cityLivelihood: Math.max(0, Math.min(100, save.cityLivelihood + opt.livelihoodChange)),
      cityEcology: Math.max(0, Math.min(100, save.cityEcology + opt.ecologyChange)),
      cityBusiness: Math.max(0, Math.min(100, save.cityBusiness + opt.businessChange)),
    });
    setNegotiationHistory(prev => [{ title: opt.title, day: save.gameDays, meritReward: opt.meritReward }, ...prev]);
    setLastTaskDay(prev => ({ ...prev, [key]: save.gameDays }));
    showFeedback(`✓ 跨派谈判「${opt.title}」成功，政绩+${opt.meritReward}`);
  };

  // ── 派系危机处理 ──
  const handleCrisis = async (opt: CrisisOption) => {
    const key = `crisis_${opt.id}`;
    if (cooldownLeft(key, 45) > 0) {
      showFeedback(`该措施冷却中，还需 ${cooldownLeft(key, 45)} 天`, false); return;
    }
    await updateGameSave({
      reformFaction: Math.max(0, Math.min(100, save.reformFaction + opt.reformChange)),
      pragmaticFaction: Math.max(0, Math.min(100, save.pragmaticFaction + opt.pragmaticChange)),
      meritPoints: save.meritPoints + opt.meritChange,
      moralValue: Math.max(0, Math.min(100, save.moralValue + opt.moralChange)),
    });
    setCrisisHistory(prev => [{ label: opt.label, day: save.gameDays }, ...prev]);
    setLastTaskDay(prev => ({ ...prev, [key]: save.gameDays }));
    showFeedback(`✓ 执行「${opt.label}」，危机逐步化解`);
  };

  // 派系格局
  const reformBalance = save.reformFaction - save.pragmaticFaction;
  let balanceLabel = '两派平衡';
  if (reformBalance > 30) balanceLabel = '改革派主导';
  else if (reformBalance > 10) balanceLabel = '改革派偏强';
  else if (reformBalance < -30) balanceLabel = '务实派主导';
  else if (reformBalance < -10) balanceLabel = '务实派偏强';

  const promotionRisk = Math.abs(reformBalance) > 30;
  const crisisActive = Math.abs(reformBalance) > 55;

  const TABS: { id: Tab; label: string }[] = [
    { id: 'overview', label: '派系格局' },
    { id: 'network', label: '人脉网络' },
    { id: 'negotiate', label: '跨派谈判' },
    { id: 'tasks', label: '行动任务' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D3B5E" />

      {/* 标题栏 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 0, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
            <Text style={{ color: '#D9D9D9', fontSize: 22 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>FACTIONS</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>派系关系</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10 }}>{save.rankName}</Text>
            {crisisActive && (
              <View style={{ backgroundColor: '#A62121', paddingHorizontal: 6, paddingVertical: 2, marginTop: 3 }}>
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>⚠ 派系危机</Text>
              </View>
            )}
          </View>
        </View>
        {/* Tab导航 */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', paddingBottom: 0 }}>
            {TABS.map(tab => (
              <Pressable key={tab.id} onPress={() => setActiveTab(tab.id)} style={{ paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: activeTab === tab.id ? '#fff' : 'transparent' }}>
                <Text style={{ color: activeTab === tab.id ? '#fff' : '#7a9aaa', fontSize: 13, fontWeight: activeTab === tab.id ? '700' : '400' }}>
                  {tab.id === 'negotiate' && (crisisActive ? '⚠ ' : '') }{tab.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* 反馈条 */}
      {feedback ? (
        <View style={{ backgroundColor: feedbackOk ? '#e8f5e9' : '#ffebee', borderBottomWidth: 1, borderBottomColor: feedbackOk ? '#c8e6c9' : '#ffcdd2', padding: 10 }}>
          <Text style={{ color: feedbackOk ? '#2A7A3B' : '#A62121', fontSize: 12, fontWeight: '600' }}>{feedback}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }} showsVerticalScrollIndicator={false}>

        {/* ─── 派系格局 Tab ─── */}
        {activeTab === 'overview' && (
          <>
            {/* 派系总览 */}
            <View style={{ backgroundColor: '#1D2D44', padding: 14 }}>
              <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2, marginBottom: 10 }}>派系格局</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
                <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', padding: 12, alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{save.reformFaction}</Text>
                  <Text style={{ color: '#a0b4cc', fontSize: 11, fontWeight: '600', marginTop: 4 }}>改革派</Text>
                  <Text style={{ color: '#7a9aaa', fontSize: 9, marginTop: 2, textAlign: 'center', lineHeight: 13 }}>推进体制改革{'\n'}注重廉洁高效</Text>
                </View>
                <View style={{ justifyContent: 'center', alignItems: 'center', width: 44 }}>
                  <View style={{ borderWidth: 1, borderColor: '#a0b4cc', paddingHorizontal: 4, paddingVertical: 4 }}>
                    <Text style={{ color: '#fff', fontSize: 8, fontWeight: '700', textAlign: 'center' }}>{balanceLabel}</Text>
                  </View>
                </View>
                <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', padding: 12, alignItems: 'center' }}>
                  <Text style={{ color: '#D9D9D9', fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{save.pragmaticFaction}</Text>
                  <Text style={{ color: '#a0b4cc', fontSize: 11, fontWeight: '600', marginTop: 4 }}>务实派</Text>
                  <Text style={{ color: '#7a9aaa', fontSize: 9, marginTop: 2, textAlign: 'center', lineHeight: 13 }}>追求稳定发展{'\n'}注重实际效果</Text>
                </View>
              </View>
              <View style={{ height: 8, backgroundColor: 'rgba(255,255,255,0.1)', marginBottom: 6, flexDirection: 'row', overflow: 'hidden' }}>
                <View style={{ height: 8, flex: save.reformFaction, backgroundColor: '#1D2D44' }} />
                <View style={{ height: 8, flex: save.pragmaticFaction, backgroundColor: '#888888' }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: '#a0b4cc', fontSize: 9 }}>改革派 {save.reformFaction}</Text>
                <Text style={{ color: '#a0b4cc', fontSize: 9 }}>务实派 {save.pragmaticFaction}</Text>
              </View>
              {promotionRisk && (
                <View style={{ backgroundColor: 'rgba(200,40,41,0.2)', borderWidth: 1, borderColor: '#A62121', padding: 8, marginTop: 10 }}>
                  <Text style={{ color: '#ef9a9a', fontSize: 10, lineHeight: 15 }}>
                    ⚠ 派系差值超过30，{reformBalance > 0 ? '务实' : '改革'}派可能阻碍晋升。建议前往「跨派谈判」页平衡两派。
                  </Text>
                </View>
              )}
              {crisisActive && (
                <View style={{ backgroundColor: 'rgba(200,40,41,0.35)', borderWidth: 2, borderColor: '#A62121', padding: 10, marginTop: 8 }}>
                  <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', marginBottom: 4 }}>⚠ 派系危机警报！</Text>
                  <Text style={{ color: '#ef9a9a', fontSize: 10, lineHeight: 15 }}>派系差值超过55，内部矛盾已严重激化，若不及时处理将严重影响施政效率和晋升进程。请立即前往「跨派谈判」启动危机化解措施。</Text>
                </View>
              )}
            </View>

            {/* 上司关系概览 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>上司关系</Text>
              {/* 直属上司 */}
              <View style={{ borderLeftWidth: 3, borderLeftColor: '#1D2D44', paddingLeft: 10, marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 }}>
                  <View>
                    <Text style={{ fontSize: 9, color: '#888', letterSpacing: 1 }}>直属上司 · {rankConfig.bossTitle}</Text>
                    <Text style={{ fontSize: 15, fontWeight: '700', color: '#262626', marginTop: 2 }}>{save.bossName || rankConfig.bossTitle}</Text>
                  </View>
                  <Text style={{ fontSize: 20, fontWeight: '700', color: save.bossFavor >= 60 ? '#2A7A3B' : save.bossFavor >= 25 ? '#B36800' : '#A62121', fontVariant: ['tabular-nums'] }}>{save.bossFavor}</Text>
                </View>
                <FavorBar value={save.bossFavor} label="好感度" />
                <Pressable onPress={handlePleaseBoss} style={{ borderWidth: 1, borderColor: cooldownLeft('boss') > 0 ? '#D9D9D9' : '#1D2D44', paddingVertical: 8, alignItems: 'center', backgroundColor: cooldownLeft('boss') > 0 ? '#F5F5F5' : '#fff' }}>
                  <Text style={{ fontSize: 12, color: cooldownLeft('boss') > 0 ? '#888888' : '#1D2D44', fontWeight: '600' }}>
                    {cooldownLeft('boss') > 0 ? `主动汇报（冷却 ${cooldownLeft('boss')} 天）` : '主动汇报工作（好感+8，政绩+5）'}
                  </Text>
                </Pressable>
              </View>
              {save.boss2Name ? (
                <View style={{ borderLeftWidth: 3, borderLeftColor: '#595959', paddingLeft: 10, marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 }}>
                    <View>
                      <Text style={{ fontSize: 9, color: '#888', letterSpacing: 1 }}>二级上司 · {rankConfig.bossTitle2}</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#262626', marginTop: 2 }}>{save.boss2Name}</Text>
                    </View>
                    <Text style={{ fontSize: 16, fontWeight: '700', color: save.boss2Favor >= 60 ? '#2A7A3B' : save.boss2Favor >= 25 ? '#B36800' : '#A62121', fontVariant: ['tabular-nums'] }}>{save.boss2Favor}</Text>
                  </View>
                  <FavorBar value={save.boss2Favor} label="好感度" />
                  <Pressable onPress={handlePleaseBoss2} style={{ borderWidth: 1, borderColor: cooldownLeft('boss2') > 0 ? '#D9D9D9' : '#595959', paddingVertical: 7, alignItems: 'center', backgroundColor: cooldownLeft('boss2') > 0 ? '#F5F5F5' : '#fff' }}>
                    <Text style={{ fontSize: 11, color: cooldownLeft('boss2') > 0 ? '#888888' : '#595959', fontWeight: '600' }}>
                      {cooldownLeft('boss2') > 0 ? `专题汇报（冷却 ${cooldownLeft('boss2')} 天）` : '专题汇报工作（好感+5，政绩+3）'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
              {save.boss3Name ? (
                <View style={{ borderLeftWidth: 3, borderLeftColor: '#78909C', paddingLeft: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 6 }}>
                    <View>
                      <Text style={{ fontSize: 9, color: '#888', letterSpacing: 1 }}>三级上司 · {rankConfig.bossTitle3}</Text>
                      <Text style={{ fontSize: 13, fontWeight: '700', color: '#595959', marginTop: 2 }}>{save.boss3Name}</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: save.boss3Favor >= 60 ? '#2A7A3B' : save.boss3Favor >= 25 ? '#B36800' : '#A62121', fontVariant: ['tabular-nums'] }}>{save.boss3Favor}</Text>
                  </View>
                  <FavorBar value={save.boss3Favor} label="好感度" />
                  <Pressable onPress={handlePleaseBoss3} style={{ borderWidth: 1, borderColor: cooldownLeft('boss3') > 0 ? '#D9D9D9' : '#78909C', paddingVertical: 7, alignItems: 'center', backgroundColor: cooldownLeft('boss3') > 0 ? '#F5F5F5' : '#fff' }}>
                    <Text style={{ fontSize: 11, color: cooldownLeft('boss3') > 0 ? '#888888' : '#78909C', fontWeight: '600' }}>
                      {cooldownLeft('boss3') > 0 ? `述职汇报（冷却 ${cooldownLeft('boss3')} 天）` : '述职汇报（好感+3，政绩+2）'}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>

            {/* 规则说明 */}
            <View style={{ backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 12 }}>
              <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700', marginBottom: 6 }}>派系规则说明</Text>
              <Text style={{ fontSize: 10, color: '#595959', lineHeight: 16 }}>
                · 两派声望差值超过 30，劣势派系可能阻碍晋升审批{'\n'}
                · 派系差值超过55将触发派系危机，施政效率大幅下降{'\n'}
                · 每项行动有 {TASK_COOLDOWN_DAYS} 天冷却，建议轮换执行{'\n'}
                · 人脉网络中的关键人物好感≥50可借力获得政绩奖励{'\n'}
                · 跨派系谈判需消耗两派声望，但可获得高额政绩
              </Text>
            </View>
          </>
        )}

        {/* ─── 人脉网络 Tab ─── */}
        {activeTab === 'network' && (
          <>
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, marginBottom: 6 }}>
              <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18 }}>
                发展派系关键人物关系，解锁借力机制。关系值≥50后可发动借力行动，直接获取政绩奖励并加速重点工作推进。
              </Text>
            </View>

            {(['reform', 'pragmatic'] as const).map(faction => (
              <View key={faction} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', borderTopWidth: 3, borderTopColor: faction === 'reform' ? '#1D2D44' : '#888888', padding: 14, marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                  <View style={{ width: 4, height: 16, backgroundColor: faction === 'reform' ? '#1D2D44' : '#888888' }} />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: faction === 'reform' ? '#1D2D44' : '#595959', letterSpacing: 2 }}>
                    {faction === 'reform' ? '改革派人脉' : '务实派人脉'}
                  </Text>
                </View>
                {FACTION_FIGURES.filter(f => f.faction === faction).map(fig => {
                  const favor = figureFavor[fig.id] ?? 20;
                  const netKey = `net_${fig.id}`;
                  const levKey = `lev_${fig.id}`;
                  const netCd = cooldownLeft(netKey, NETWORK_COOLDOWN_DAYS);
                  const levCd = cooldownLeft(levKey, fig.helpCooldown);
                  const canLeverage = favor >= 50 && levCd === 0;
                  const favColor = favor >= 60 ? '#2A7A3B' : favor >= 50 ? '#1D2D44' : favor >= 30 ? '#B36800' : '#888';
                  return (
                    <View key={fig.id} style={{ borderWidth: 1, borderColor: '#EDEBE6', padding: 12, marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#262626' }}>{fig.name}</Text>
                          <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{fig.title} · {fig.ability}</Text>
                        </View>
                        <View style={{ alignItems: 'center' }}>
                          <Text style={{ fontSize: 22, fontWeight: '700', color: favColor, fontVariant: ['tabular-nums'] }}>{favor}</Text>
                          <Text style={{ fontSize: 9, color: '#888888' }}>关系值</Text>
                        </View>
                      </View>
                      {/* 关系进度条 */}
                      <View style={{ height: 4, backgroundColor: '#EDEBE6', marginBottom: 4 }}>
                        <View style={{ height: 4, width: `${favor}%` as `${number}%`, backgroundColor: favColor }} />
                      </View>
                      {favor >= 50 && (
                        <Text style={{ fontSize: 11, color: '#1D2D44', marginBottom: 8, lineHeight: 16 }}>
                          ★ 借力：{fig.helpDesc}
                        </Text>
                      )}
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable
                          onPress={() => handleBuildRelation(fig)}
                          style={{ flex: 1, borderWidth: 1, borderColor: netCd > 0 ? '#D9D9D9' : (faction === 'reform' ? '#1D2D44' : '#888888'), paddingVertical: 7, alignItems: 'center', backgroundColor: netCd > 0 ? '#f9f9f9' : '#fff' }}
                        >
                          <Text style={{ fontSize: 11, color: netCd > 0 ? '#888888' : (faction === 'reform' ? '#1D2D44' : '#595959'), fontWeight: '600' }}>
                            {netCd > 0 ? `建立联系（冷却${netCd}天）` : '建立联系'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleLeverageFigure(fig)}
                          disabled={!canLeverage && levCd > 0}
                          style={{ flex: 1, paddingVertical: 7, alignItems: 'center', backgroundColor: !canLeverage ? '#EDEBE6' : '#C49A6C' }}
                        >
                          <Text style={{ fontSize: 11, color: !canLeverage ? '#888888' : '#fff', fontWeight: '700' }}>
                            {favor < 50 ? `借力（需50）` : levCd > 0 ? `借力（冷却${levCd}天）` : `借力+${fig.helpMeritBonus}`}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
          </>
        )}

        {/* ─── 跨派谈判 Tab ─── */}
        {activeTab === 'negotiate' && (
          <>
            {/* 派系危机处理（条件渲染） */}
            {crisisActive && (
              <View style={{ backgroundColor: '#fff', borderWidth: 2, borderColor: '#A62121', borderTopWidth: 4, padding: 14, marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <View style={{ backgroundColor: '#A62121', paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>派系危机</Text>
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#A62121' }}>内部矛盾激化，需立即处置</Text>
                </View>
                <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 12 }}>
                  派系差值 {Math.abs(reformBalance)}，已触发危机阈值。施政效率下降，部分工作推进受阻。采取以下措施可逐步化解危机。
                </Text>
                {CRISIS_OPTIONS.map(opt => {
                  const key = `crisis_${opt.id}`;
                  const cd = cooldownLeft(key, 45);
                  const riskColor = opt.risk === 'low' ? '#2A7A3B' : opt.risk === 'medium' ? '#9B7340' : '#A62121';
                  return (
                    <View key={opt.id} style={{ borderWidth: 1, borderColor: riskColor, padding: 12, marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#262626', flex: 1 }}>{opt.label}</Text>
                        <View style={{ borderWidth: 1, borderColor: riskColor, paddingHorizontal: 6, paddingVertical: 1, marginLeft: 8 }}>
                          <Text style={{ fontSize: 10, color: riskColor }}>
                            {opt.risk === 'low' ? '稳健' : opt.risk === 'medium' ? '适中' : '激进'}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 8 }}>{opt.description}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
                        <ChangeTag value={opt.reformChange} label="改革" />
                        <ChangeTag value={opt.pragmaticChange} label="务实" />
                        <ChangeTag value={opt.meritChange} label="政绩" />
                        <ChangeTag value={opt.moralChange} label="道德" />
                      </View>
                      <Pressable
                        onPress={() => handleCrisis(opt)}
                        style={{ backgroundColor: cd > 0 ? '#EDEBE6' : riskColor, paddingVertical: 8, alignItems: 'center' }}
                      >
                        <Text style={{ color: cd > 0 ? '#888888' : '#fff', fontWeight: '700', fontSize: 12 }}>
                          {cd > 0 ? `冷却中（${cd}天）` : '立即执行'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
                {crisisHistory.length > 0 && (
                  <View style={{ marginTop: 4 }}>
                    <Text style={{ fontSize: 10, color: '#888888', marginBottom: 4 }}>危机处置记录：</Text>
                    {crisisHistory.slice(0, 3).map((h, i) => (
                      <Text key={i} style={{ fontSize: 10, color: '#888' }}>· {h.label}（第{h.day}天）</Text>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* 谈判说明 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, marginBottom: 10 }}>
              <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18 }}>
                消耗两派声望，撮合跨派系合作，换取高额政绩奖励和城市指标提升。谈判成功后冷却60天。
              </Text>
            </View>

            {NEGOTIATION_OPTIONS.map(opt => {
              const key = `neg_${opt.id}`;
              const cd = cooldownLeft(key, NEGOTIATE_COOLDOWN_DAYS);
              const hasReformReq = save.reformFaction < (opt.requireMinReform ?? 0);
              const hasPragmaticReq = save.pragmaticFaction < (opt.requireMinPragmatic ?? 0);
              const blocked = hasReformReq || hasPragmaticReq || cd > 0;
              return (
                <View key={opt.id} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: blocked ? '#D9D9D9' : '#C49A6C', borderTopWidth: 3, borderTopColor: blocked ? '#D9D9D9' : '#C49A6C', padding: 14, marginBottom: 10, opacity: blocked ? 0.75 : 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#262626', marginBottom: 6 }}>{opt.title}</Text>
                  <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 10 }}>{opt.description}</Text>
                  {/* 消耗说明 */}
                  <View style={{ backgroundColor: '#fdf8ec', borderWidth: 1, borderColor: '#e8d89a', padding: 8, marginBottom: 10 }}>
                    <Text style={{ fontSize: 10, color: '#8B6914', fontWeight: '700', marginBottom: 4 }}>消耗资源</Text>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <Text style={{ fontSize: 11, color: '#1D2D44' }}>改革派声望 -{opt.costReform}</Text>
                      <Text style={{ fontSize: 11, color: '#595959' }}>务实派声望 -{opt.costPragmatic}</Text>
                    </View>
                    {opt.requireMinReform && (
                      <Text style={{ fontSize: 10, color: hasReformReq ? '#A62121' : '#888', marginTop: 4 }}>
                        需改革派≥{opt.requireMinReform}（当前{save.reformFaction}）{hasReformReq ? ' ✗' : ' ✓'}
                      </Text>
                    )}
                    {opt.requireMinPragmatic && (
                      <Text style={{ fontSize: 10, color: hasPragmaticReq ? '#A62121' : '#888', marginTop: 2 }}>
                        需务实派≥{opt.requireMinPragmatic}（当前{save.pragmaticFaction}）{hasPragmaticReq ? ' ✗' : ' ✓'}
                      </Text>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
                    <ChangeTag value={opt.meritReward} label="政绩" />
                    <ChangeTag value={opt.gdpChange} label="GDP" />
                    <ChangeTag value={opt.livelihoodChange} label="民生" />
                    <ChangeTag value={opt.ecologyChange} label="生态" />
                    <ChangeTag value={opt.businessChange} label="营商" />
                  </View>
                  <Pressable
                    onPress={() => handleNegotiate(opt)}
                    style={{ backgroundColor: blocked ? '#EDEBE6' : '#C49A6C', paddingVertical: 10, alignItems: 'center' }}
                  >
                    <Text style={{ color: blocked ? '#888888' : '#fff', fontWeight: '700', fontSize: 13 }}>
                      {cd > 0 ? `谈判冷却中（${cd}天）` : hasReformReq || hasPragmaticReq ? '条件不满足' : '启动跨派谈判'}
                    </Text>
                  </Pressable>
                </View>
              );
            })}

            {/* 谈判历史 */}
            {negotiationHistory.length > 0 && (
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12 }}>
                <Text style={{ fontSize: 11, color: '#888', fontWeight: '700', letterSpacing: 1, marginBottom: 8 }}>谈判历史</Text>
                {negotiationHistory.map((h, i) => (
                  <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 5, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: '#EDEBE6' }}>
                    <Text style={{ fontSize: 12, color: '#595959' }}>{h.title}</Text>
                    <Text style={{ fontSize: 11, color: '#2A7A3B' }}>+{h.meritReward} 政绩 · 第{h.day}天</Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}

        {/* ─── 行动任务 Tab ─── */}
        {activeTab === 'tasks' && (
          <>
            {/* 改革派任务 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 }}>
                <View style={{ width: 4, height: 16, backgroundColor: '#1D2D44' }} />
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>改革派主张</Text>
                <Text style={{ fontSize: 9, color: '#888', marginLeft: 4 }}>每项冷却{TASK_COOLDOWN_DAYS}天</Text>
              </View>
              {REFORM_TASKS.map(task => {
                const cd = isOnCooldown(task.key);
                return (
                  <View key={task.key} style={{ borderWidth: 1, borderColor: cd ? '#EDEBE6' : '#E0E4EA', padding: 12, marginBottom: 8, opacity: cd ? 0.65 : 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#262626', flex: 1 }}>{task.label}</Text>
                      {cd && <View style={{ backgroundColor: '#EDEBE6', paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ fontSize: 9, color: '#888' }}>冷却{cooldownLeft(task.key)}天</Text></View>}
                    </View>
                    <Text style={{ fontSize: 11, color: '#595959', lineHeight: 16, marginBottom: 8 }}>{task.desc}</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '600' }}>改革+{task.reformGain}</Text>
                        <Text style={{ fontSize: 10, color: '#A62121' }}>务实-{task.pragmaticLoss}</Text>
                        <Text style={{ fontSize: 10, color: '#2A7A3B' }}>政绩+{task.meritGain}</Text>
                      </View>
                      <Pressable onPress={() => handleReformTask(task)} style={{ backgroundColor: cd ? '#D9D9D9' : '#1D2D44', paddingHorizontal: 14, paddingVertical: 6 }}>
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{cd ? '冷却中' : '支持'}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
            {/* 务实派任务 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 8 }}>
                <View style={{ width: 4, height: 16, backgroundColor: '#888888' }} />
                <Text style={{ fontSize: 11, color: '#595959', fontWeight: '700', letterSpacing: 2 }}>务实派主张</Text>
                <Text style={{ fontSize: 9, color: '#888', marginLeft: 4 }}>每项冷却{TASK_COOLDOWN_DAYS}天</Text>
              </View>
              {PRAGMATIC_TASKS.map(task => {
                const cd = isOnCooldown(task.key);
                return (
                  <View key={task.key} style={{ borderWidth: 1, borderColor: cd ? '#EDEBE6' : '#E8E8E8', padding: 12, marginBottom: 8, opacity: cd ? 0.65 : 1 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 4 }}>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: '#262626', flex: 1 }}>{task.label}</Text>
                      {cd && <View style={{ backgroundColor: '#EDEBE6', paddingHorizontal: 6, paddingVertical: 2 }}><Text style={{ fontSize: 9, color: '#888' }}>冷却{cooldownLeft(task.key)}天</Text></View>}
                    </View>
                    <Text style={{ fontSize: 11, color: '#595959', lineHeight: 16, marginBottom: 8 }}>{task.desc}</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Text style={{ fontSize: 10, color: '#888888', fontWeight: '600' }}>务实+{task.pragmaticGain}</Text>
                        <Text style={{ fontSize: 10, color: '#A62121' }}>改革-{task.reformLoss}</Text>
                        <Text style={{ fontSize: 10, color: '#2A7A3B' }}>政绩+{task.meritGain}</Text>
                      </View>
                      <Pressable onPress={() => handlePragmaticTask(task)} style={{ backgroundColor: cd ? '#D9D9D9' : '#888888', paddingHorizontal: 14, paddingVertical: 6 }}>
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{cd ? '冷却中' : '支持'}</Text>
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}
