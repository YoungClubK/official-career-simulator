// 施政行动页

import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { BenchmarkBar, DossierCode, HairlineRule, SealBadge, TickScale } from '@/components/DetailDecor';
import { useGame } from '@/ctx/GameContext';
import { C, F, SHADOW } from '@/lib/ds';
import { gameDaysToDate } from '@/types/game';

// ─── 类型 ──────────────────────────────────────────────────────────────────────
type ActionDomain = 'merit' | 'livelihood' | 'economy' | 'ecology' | 'security';

interface GovAction {
  id: string;
  domain: ActionDomain;
  name: string;
  description: string;
  cooldownDays: number;       // 冷却时间（天）
  costMerit: number;          // 消耗政绩
  meritReward: number;        // 获得政绩
  gdpChange: number;
  livelihoodChange: number;
  ecologyChange: number;
  businessChange: number;
  securityChange: number;
  prerequisiteId?: string;    // 前置行动ID
  rankMin?: number;           // 最低职级要求
}

interface ActionState {
  lastExecutedDay: number;    // 最后执行的游戏天
  executedCount: number;
}

// ─── 行动配置数据 ──────────────────────────────────────────────────────────────
const GOVERNANCE_ACTIONS: GovAction[] = [
  // ─── 政绩维度 ──────────────────────────────────────────────
  {
    id: 'merit_01',
    domain: 'merit',
    name: '专项调研走访',
    description: '组织深入基层的不打招呼实地调研，掌握真实民情，提升施政精准性。',
    cooldownDays: 30, costMerit: 0, meritReward: 12,
    gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0, securityChange: 0,
  },
  {
    id: 'merit_02',
    domain: 'merit',
    name: '政务公开专项行动',
    description: '推进重大决策信息公开，建立透明施政机制，提升政府公信力。',
    cooldownDays: 45, costMerit: 5, meritReward: 18,
    gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 3, securityChange: 0,
    prerequisiteId: 'merit_01',
  },
  {
    id: 'merit_03',
    domain: 'merit',
    name: '干部作风整治',
    description: '开展干部作风专项整治行动，查处懒政怠政行为，改进工作效能。',
    cooldownDays: 60, costMerit: 10, meritReward: 22,
    gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0, securityChange: 3,
    prerequisiteId: 'merit_02',
  },
  {
    id: 'merit_04',
    domain: 'merit',
    name: '提请上级调研考察',
    description: '邀请上级领导赴辖区调研，汇报重点工作，争取上级支持和资源。',
    cooldownDays: 90, costMerit: 15, meritReward: 35,
    gdpChange: 3, livelihoodChange: 3, ecologyChange: 0, businessChange: 3, securityChange: 0,
    prerequisiteId: 'merit_03',
    rankMin: 4,
  },
  {
    id: 'merit_05',
    domain: 'merit',
    name: '先进典型培育宣传',
    description: '挖掘辖区先进典型人物和事迹，借助媒体力量广泛宣传，扩大社会影响力。',
    cooldownDays: 50, costMerit: 8, meritReward: 20,
    gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 3, securityChange: 0,
  },
  // ─── 民生维度 ──────────────────────────────────────────────
  {
    id: 'livelihood_01',
    domain: 'livelihood',
    name: '困难群众救助行动',
    description: '组织走访困难家庭，落实精准帮扶，发放生活补贴，提升民生保障水平。',
    cooldownDays: 30, costMerit: 8, meritReward: 10,
    gdpChange: 0, livelihoodChange: 8, ecologyChange: 0, businessChange: 0, securityChange: 2,
  },
  {
    id: 'livelihood_02',
    domain: 'livelihood',
    name: '公共卫生专项整治',
    description: '开展辖区公共卫生环境综合整治，提升基本卫生条件和公共健康水平。',
    cooldownDays: 45, costMerit: 10, meritReward: 12,
    gdpChange: 0, livelihoodChange: 10, ecologyChange: 5, businessChange: 0, securityChange: 0,
  },
  {
    id: 'livelihood_03',
    domain: 'livelihood',
    name: '教育质量提升计划',
    description: '推出区域性教育质量提升计划，增加教师培训经费，改善教学硬件条件。',
    cooldownDays: 60, costMerit: 15, meritReward: 18,
    gdpChange: 0, livelihoodChange: 12, ecologyChange: 0, businessChange: 0, securityChange: 0,
    prerequisiteId: 'livelihood_01',
  },
  {
    id: 'livelihood_04',
    domain: 'livelihood',
    name: '养老服务体系建设',
    description: '推动辖区养老服务网络建设，完善居家养老和社区养老配套，应对老龄化挑战。',
    cooldownDays: 90, costMerit: 20, meritReward: 28,
    gdpChange: 0, livelihoodChange: 15, ecologyChange: 0, businessChange: 5, securityChange: 0,
    prerequisiteId: 'livelihood_03',
    rankMin: 5,
  },
  {
    id: 'livelihood_05',
    domain: 'livelihood',
    name: '就业帮扶专项行动',
    description: '开展失业人员和特殊群体就业帮扶，联系企业提供岗位，降低辖区失业率。',
    cooldownDays: 40, costMerit: 12, meritReward: 15,
    gdpChange: 3, livelihoodChange: 10, ecologyChange: 0, businessChange: 3, securityChange: 3,
  },
  // ─── 经济维度 ──────────────────────────────────────────────
  {
    id: 'economy_01',
    domain: 'economy',
    name: '营商环境优化行动',
    description: '精简行政审批流程，推行"最多跑一次"改革，大幅提升政务服务效率。',
    cooldownDays: 45, costMerit: 10, meritReward: 15,
    gdpChange: 3, livelihoodChange: 0, ecologyChange: 0, businessChange: 10, securityChange: 0,
  },
  {
    id: 'economy_02',
    domain: 'economy',
    name: '重点企业走访对接',
    description: '主要领导带队走访辖区重点企业，面对面收集诉求，帮助协调解决经营困难。',
    cooldownDays: 30, costMerit: 5, meritReward: 12,
    gdpChange: 5, livelihoodChange: 0, ecologyChange: 0, businessChange: 8, securityChange: 0,
  },
  {
    id: 'economy_03',
    domain: 'economy',
    name: '产业集群培育计划',
    description: '制定辖区特色产业集群培育方案，引导资源整合，打造区域产业竞争优势。',
    cooldownDays: 60, costMerit: 20, meritReward: 30,
    gdpChange: 10, livelihoodChange: 3, ecologyChange: -3, businessChange: 8, securityChange: 0,
    prerequisiteId: 'economy_01',
    rankMin: 4,
  },
  {
    id: 'economy_04',
    domain: 'economy',
    name: '对外招商引资行动',
    description: '组织辖区特色招商推介会，赴外地对接潜在投资方，引进优质项目落地。',
    cooldownDays: 50, costMerit: 15, meritReward: 25,
    gdpChange: 12, livelihoodChange: 2, ecologyChange: -2, businessChange: 10, securityChange: 0,
    prerequisiteId: 'economy_02',
  },
  {
    id: 'economy_05',
    domain: 'economy',
    name: '数字经济发展推进',
    description: '推动辖区企业数字化转型，发展数字产业，布局新兴产业增长点。',
    cooldownDays: 75, costMerit: 25, meritReward: 35,
    gdpChange: 15, livelihoodChange: 3, ecologyChange: 0, businessChange: 12, securityChange: 0,
    prerequisiteId: 'economy_03',
    rankMin: 6,
  },
  // ─── 生态维度 ──────────────────────────────────────────────
  {
    id: 'ecology_01',
    domain: 'ecology',
    name: '垃圾分类推进行动',
    description: '全面推行生活垃圾分类制度，建立分类投放、分类收集、分类处理体系。',
    cooldownDays: 30, costMerit: 8, meritReward: 10,
    gdpChange: 0, livelihoodChange: 3, ecologyChange: 8, businessChange: 0, securityChange: 0,
  },
  {
    id: 'ecology_02',
    domain: 'ecology',
    name: '违规排污专项执法',
    description: '开展企业违规排污专项执法检查，依法查处环境违法行为，维护生态红线。',
    cooldownDays: 40, costMerit: 10, meritReward: 15,
    gdpChange: -3, livelihoodChange: 5, ecologyChange: 12, businessChange: -3, securityChange: 0,
  },
  {
    id: 'ecology_03',
    domain: 'ecology',
    name: '绿化造林专项行动',
    description: '推进辖区城乡绿化造林，建设城市绿化带和生态廊道，改善区域生态格局。',
    cooldownDays: 60, costMerit: 15, meritReward: 20,
    gdpChange: 0, livelihoodChange: 5, ecologyChange: 15, businessChange: 3, securityChange: 0,
    prerequisiteId: 'ecology_01',
  },
  {
    id: 'ecology_04',
    domain: 'ecology',
    name: '河湖长制深化推进',
    description: '全面落实河湖长制，组织开展河道清淤、水质监测，持续改善水生态环境。',
    cooldownDays: 45, costMerit: 12, meritReward: 18,
    gdpChange: 0, livelihoodChange: 5, ecologyChange: 12, businessChange: 0, securityChange: 0,
  },
  {
    id: 'ecology_05',
    domain: 'ecology',
    name: '碳达峰行动方案制定',
    description: '制定并发布辖区碳达峰碳中和行动方案，推进能源结构调整和低碳发展。',
    cooldownDays: 90, costMerit: 20, meritReward: 30,
    gdpChange: 0, livelihoodChange: 3, ecologyChange: 20, businessChange: 5, securityChange: 0,
    prerequisiteId: 'ecology_03',
    rankMin: 7,
  },
  // ─── 治安维度 ──────────────────────────────────────────────
  {
    id: 'security_01',
    domain: 'security',
    name: '社区综合治理行动',
    description: '推进网格化社区管理，完善社区调解机制，将矛盾纠纷化解在基层。',
    cooldownDays: 30, costMerit: 8, meritReward: 10,
    gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0, securityChange: 10,
  },
  {
    id: 'security_02',
    domain: 'security',
    name: '重点场所安全检查',
    description: '组织对辖区学校、医院、商场等人员密集场所开展安全隐患排查。',
    cooldownDays: 30, costMerit: 5, meritReward: 8,
    gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0, securityChange: 8,
  },
  {
    id: 'security_03',
    domain: 'security',
    name: '扫黑除恶专项整治',
    description: '开展扫黑除恶专项整治行动，打击黑恶势力，净化社会治安环境。',
    cooldownDays: 60, costMerit: 15, meritReward: 22,
    gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 3, securityChange: 15,
    prerequisiteId: 'security_01',
  },
  {
    id: 'security_04',
    domain: 'security',
    name: '公共安全信息化建设',
    description: '推进"雪亮工程"等安防基础设施建设，提升智能化社会治理水平。',
    cooldownDays: 75, costMerit: 20, meritReward: 28,
    gdpChange: 0, livelihoodChange: 3, ecologyChange: 0, businessChange: 0, securityChange: 18,
    prerequisiteId: 'security_02',
    rankMin: 5,
  },
  {
    id: 'security_05',
    domain: 'security',
    name: '应急响应体系完善',
    description: '修订辖区突发事件应急预案，开展大规模演练，提高应急处置实战能力。',
    cooldownDays: 50, costMerit: 12, meritReward: 18,
    gdpChange: 0, livelihoodChange: 5, ecologyChange: 0, businessChange: 0, securityChange: 12,
    prerequisiteId: 'security_03',
  },
];

const DOMAIN_CONFIG: Record<ActionDomain, { label: string; color: string; desc: string }> = {
  merit: { label: '政绩', color: '#1D2D44', desc: '提升个人政绩与上司好感' },
  livelihood: { label: '民生', color: '#2A7A3B', desc: '改善居民生活质量' },
  economy: { label: '经济', color: '#9B7340', desc: '促进经济发展与营商环境' },
  ecology: { label: '生态', color: '#2A7A3B', desc: '保护生态环境与绿色发展' },
  security: { label: '治安', color: '#A62121', desc: '维护社会稳定与公共安全' },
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

export default function GovernanceActionsScreen() {
  const router = useRouter();
  const { save, updateGameSave, spendFund } = useGame();

  const [selectedDomain, setSelectedDomain] = useState<ActionDomain>('merit');
  const [actionStates, setActionStates] = useState<Record<string, ActionState>>({});
  const [execHistory, setExecHistory] = useState<{ actionName: string; day: number; meritReward: number }[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmAction, setConfirmAction] = useState<GovAction | null>(null);
  const [justExecuted, setJustExecuted] = useState<GovAction | null>(null);
  const [showMeeting, setShowMeeting] = useState(false);
  const [meetingMsg, setMeetingMsg] = useState('');
  const [policyDrafting, setPolicyDrafting] = useState(false);
  const [policyMsg, setPolicyMsg] = useState('');
  const MEETING_CD_DAYS = 45;
  const [lastMeetingDay, setLastMeetingDay] = useState(0);

  // 累计统计
  const totalStats = {
    executed: execHistory.length,
    meritTotal: execHistory.reduce((s, h) => s + h.meritReward, 0),
  };

  useFocusEffect(
    useCallback(() => {
      setJustExecuted(null);
      setConfirmAction(null);
    }, [])
  );

  const gameDays = save?.gameDays ?? 0;
  const rankLevel = save?.rankLevel ?? 1;

  const getCooldownRemaining = (action: GovAction): number => {
    const state = actionStates[action.id];
    if (!state) return 0;
    const remaining = action.cooldownDays - (gameDays - state.lastExecutedDay);
    return Math.max(0, remaining);
  };

  const isLocked = (action: GovAction): boolean => {
    if ((action.rankMin ?? 1) > rankLevel) return true;
    if (action.prerequisiteId) {
      const preState = actionStates[action.prerequisiteId];
      return !preState || preState.executedCount === 0;
    }
    return false;
  };

  const canExecute = (action: GovAction): boolean => {
    if (isLocked(action)) return false;
    if (getCooldownRemaining(action) > 0) return false;
    if ((save?.meritPoints ?? 0) < action.costMerit) return false;
    return true;
  };

  const handleExecute = async (action: GovAction) => {
    if (!save || !canExecute(action)) return;
    await updateGameSave({
      meritPoints: Math.max(0, save.meritPoints - action.costMerit + action.meritReward),
      cityGdp: Math.max(0, Math.min(100, save.cityGdp + action.gdpChange)),
      cityLivelihood: Math.max(0, Math.min(100, save.cityLivelihood + action.livelihoodChange)),
      cityEcology: Math.max(0, Math.min(100, save.cityEcology + action.ecologyChange)),
      cityBusiness: Math.max(0, Math.min(100, save.cityBusiness + action.businessChange)),
    });
    setActionStates(prev => ({
      ...prev,
      [action.id]: {
        lastExecutedDay: gameDays,
        executedCount: (prev[action.id]?.executedCount ?? 0) + 1,
      },
    }));
    setExecHistory(prev => [{ actionName: action.name, day: gameDays, meritReward: action.meritReward }, ...prev]);
    setJustExecuted(action);
    setConfirmAction(null);
  };

  const domainActions = GOVERNANCE_ACTIONS.filter(a => a.domain === selectedDomain);

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <ArchiveHeader
        eyebrow="GOVERNANCE"
        title="施政行动"
        subtitle={`${save?.rankName ?? ''} · ${save?.cityName} · ${gameDaysToDate(gameDays)}`}
        code={`政行〔${Math.floor(2020 + gameDays / 360)}〕${String(totalStats.executed).padStart(3, '0')}号`}
        level="内部"
        seal="施政归档"
        watermark="政令"
        onBack={() => router.back()}
        right={
          <View style={{ flexDirection: 'row', gap: 5 }}>
            <Pressable onPress={() => setShowHistory(!showHistory)} style={{ backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 7, paddingVertical: 4, borderWidth: 1, borderColor: 'rgba(196,154,108,0.3)' }}>
              <Text style={{ color: '#D9E4F0', fontSize: 10 }}>{showHistory ? '行动列表' : '执行历史'}</Text>
            </Pressable>
            <Pressable onPress={() => setShowMeeting(v => !v)} style={{ backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 7, paddingVertical: 4, borderWidth: 1, borderColor: 'rgba(196,154,108,0.3)' }}>
              <Text style={{ color: '#FFE6BE', fontSize: 10 }}>🏛️联席会议</Text>
            </Pressable>
          </View>
        }
      />

      <ScrollView contentContainerStyle={{ padding: 16 }} showsVerticalScrollIndicator={false}>

        {/* 执行完成提示 */}
        {justExecuted && (
          <View style={{ backgroundColor: '#edf7f0', borderWidth: 1, borderColor: '#2A7A3B', borderLeftWidth: 4, padding: 12, marginBottom: 14 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#2A7A3B', marginBottom: 2 }}>✓ 行动执行成功</Text>
            <Text style={{ fontSize: 12, color: '#595959' }}>「{justExecuted.name}」已启动，政绩+{justExecuted.meritReward}，冷却中</Text>
          </View>
        )}

        {/* 累计统计面板 */}
        <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 16, ...SHADOW.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 11, color: C.navy, fontWeight: F.bold, letterSpacing: F.wider }}>施政效能摘要</Text>
            <SealBadge label={`${GOVERNANCE_ACTIONS.length} 项预案`} tone="gold" />
          </View>
          <DossierCode code={`政绩台账 · 第 ${gameDays} 天`} level="内部" />
          <View style={{ flexDirection: 'row', gap: 0, marginTop: 10 }}>
            {[
              { label: '总执行次数', value: `${totalStats.executed} 次`, color: C.navy },
              { label: '累计政绩奖励', value: `+${totalStats.meritTotal}`, color: C.success },
              { label: '可执行行动', value: `${GOVERNANCE_ACTIONS.filter(a => canExecute(a)).length} 个`, color: C.gold },
            ].map((stat, idx) => (
              <View key={idx} style={{ flex: 1, alignItems: 'center', borderRightWidth: idx < 2 ? 1 : 0, borderRightColor: C.divider }}>
                <Text style={{ fontSize: 16, fontWeight: F.bold, color: stat.color, fontVariant: ['tabular-nums'] }}>{stat.value}</Text>
                <Text style={{ fontSize: 10, color: C.textMuted, marginTop: 2 }}>{stat.label}</Text>
              </View>
            ))}
          </View>
          <HairlineRule />
          <BenchmarkBar
            value={GOVERNANCE_ACTIONS.filter(a => canExecute(a)).length}
            target={GOVERNANCE_ACTIONS.length}
            color={C.navy}
            label="行动解锁与可用率"
          />
          <View style={{ marginTop: 6 }}>
            <TickScale value={(totalStats.executed / Math.max(1, GOVERNANCE_ACTIONS.length)) * 100} color={C.gold} ticks={12} />
          </View>
        </View>

        {/* ===== 联席会议 & 政策文件面板 ===== */}
        {showMeeting && (
          <View style={{ marginBottom: 16 }}>
            {meetingMsg !== '' && (
              <View style={{ backgroundColor: '#1D2D44', padding: 10, marginBottom: 10 }}>
                <Text style={{ color: '#fff', fontSize: 12 }}>{meetingMsg}</Text>
              </View>
            )}
            {/* 联席会议 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', borderLeftWidth: 4, borderLeftColor: '#1D2D44', padding: 14, marginBottom: 10 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D2D44', marginBottom: 4, letterSpacing: 1 }}>🏛️ 部门联席会议</Text>
              <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 10 }}>
                召集各职能部门负责人联合会商，协调推进重点工作，一次性全面提升各项指标。
              </Text>
              <View style={{ backgroundColor: '#F4F4F0', padding: 10, marginBottom: 10 }}>
                {[
                  { l: 'GDP增长', v: '+8', c: '#2A7A3B' }, { l: '民生指数', v: '+8', c: '#2A7A3B' },
                  { l: '生态指数', v: '+5', c: '#2A7A3B' }, { l: '营商指数', v: '+5', c: '#2A7A3B' },
                  { l: '上司好感', v: '+3', c: '#1D2D44' }, { l: '资金消耗', v: '-60万', c: '#A62121' },
                  { l: '冷却时间', v: '45天', c: '#888' },
                ].map(row => (
                  <View key={row.l} style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
                    <Text style={{ fontSize: 11, color: '#595959' }}>{row.l}</Text>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: row.c }}>{row.v}</Text>
                  </View>
                ))}
              </View>
              {(() => {
                const cdLeft = Math.max(0, MEETING_CD_DAYS - ((save?.gameDays ?? 0) - lastMeetingDay));
                if (cdLeft > 0) {
                  return (
                    <View style={{ backgroundColor: '#f5f5f0', borderWidth: 1, borderColor: '#D9D9D9', padding: 10, alignItems: 'center' }}>
                      <Text style={{ fontSize: 12, color: '#888', fontWeight: '700' }}>⏳ 冷却中（{cdLeft}天后可再次召开）</Text>
                    </View>
                  );
                }
                return (
                  <Pressable
                    onPress={async () => {
                      if (!save || policyDrafting) return;
                      if (save.fundBalance < 60) { setMeetingMsg('💰 资金不足，联席会议需60万元'); return; }
                      setPolicyDrafting(true);
                      await spendFund(60, '联席会议经费', {
                        cityGdp: Math.min(100, save.cityGdp + 8),
                        cityLivelihood: Math.min(100, save.cityLivelihood + 8),
                        cityEcology: Math.min(100, save.cityEcology + 5),
                        cityBusiness: Math.min(100, save.cityBusiness + 5),
                        bossFavor: Math.min(100, save.bossFavor + 3),
                      });
                      setLastMeetingDay(save.gameDays);
                      setMeetingMsg('✅ 联席会议圆满举行！GDP+8，民生+8，生态+5，营商+5，上司好感+3');
                      setPolicyDrafting(false);
                    }}
                    disabled={policyDrafting}
                    style={{ backgroundColor: '#1D2D44', padding: 12, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>🏛️ 召开联席会议（-60万元）</Text>
                  </Pressable>
                );
              })()}
            </View>

            {/* 起草政策文件 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', borderLeftWidth: 4, borderLeftColor: '#9B7340', padding: 14 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D2D44', marginBottom: 4, letterSpacing: 1 }}>📜 起草政策文件</Text>
              <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 10 }}>
                组织专家团队起草重大政策文件，提交上级审批后形成制度性安排，政绩显著提升，对上司形象加分持续。
              </Text>
              {policyMsg !== '' && (
                <View style={{ backgroundColor: '#E8F5E9', borderWidth: 1, borderColor: '#2A7A3B', padding: 8, marginBottom: 8 }}>
                  <Text style={{ fontSize: 11, color: '#2A7A3B' }}>{policyMsg}</Text>
                </View>
              )}
              {[
                { label: '《优化营商环境实施方案》', merit: 25, fundCost: 10, biz: 8, desc: '精简审批流程，优化企业服务，提升市场活力。' },
                { label: '《城乡居民基本公共服务均等化方案》', merit: 20, fundCost: 8, lh: 6, desc: '补齐农村短板，推进城乡服务均等化。' },
                { label: '《生态文明建设五年规划》', merit: 22, fundCost: 9, eco: 7, desc: '系统谋划生态保护，明确阶段性目标与责任分工。' },
              ].map(policy => (
                <View key={policy.label} style={{ borderTopWidth: 1, borderTopColor: '#EDEBE6', paddingTop: 10, marginTop: 6 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D2D44', marginBottom: 2 }}>{policy.label}</Text>
                  <Text style={{ fontSize: 11, color: '#595959', marginBottom: 6 }}>{policy.desc}</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flexDirection: 'row', gap: 10 }}>
                      <Text style={{ fontSize: 11, color: '#9B7340', fontWeight: '600' }}>政绩+{policy.merit}</Text>
                      <Text style={{ fontSize: 11, color: '#A62121' }}>需{policy.fundCost}万</Text>
                      {policy.biz && <Text style={{ fontSize: 11, color: '#2A7A3B' }}>营商+{policy.biz}</Text>}
                      {policy.lh && <Text style={{ fontSize: 11, color: '#2A7A3B' }}>民生+{policy.lh}</Text>}
                      {policy.eco && <Text style={{ fontSize: 11, color: '#2A7A3B' }}>生态+{policy.eco}</Text>}
                    </View>
                    <Pressable
                      onPress={async () => {
                        if (!save || policyDrafting) return;
                        if (save.fundBalance < policy.fundCost) { setPolicyMsg(`💰 资金不足，需${policy.fundCost}万`); return; }
                        setPolicyDrafting(true);
                        const updates: Parameters<typeof updateGameSave>[0] = {
                          meritPoints: save.meritPoints + policy.merit,
                        };
                        if (policy.biz) updates.cityBusiness = Math.min(100, save.cityBusiness + policy.biz);
                        if (policy.lh) updates.cityLivelihood = Math.min(100, save.cityLivelihood + (policy.lh ?? 0));
                        if (policy.eco) updates.cityEcology = Math.min(100, save.cityEcology + (policy.eco ?? 0));
                        await spendFund(policy.fundCost, `政策起草 · ${policy.label}`, updates);
                        setPolicyMsg(`✅ ${policy.label} 已起草完成并报送，政绩+${policy.merit}`);
                        setPolicyDrafting(false);
                      }}
                      disabled={policyDrafting}
                      style={{ backgroundColor: '#9B7340', paddingHorizontal: 12, paddingVertical: 6 }}
                    >
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>起草报送</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {!showHistory && (
          <>
            {/* 维度选择标签 */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(Object.entries(DOMAIN_CONFIG) as [ActionDomain, typeof DOMAIN_CONFIG[ActionDomain]][]).map(([domain, cfg]) => (
                  <Pressable
                    key={domain}
                    onPress={() => { setSelectedDomain(domain); setJustExecuted(null); setConfirmAction(null); }}
                    style={{
                      backgroundColor: selectedDomain === domain ? cfg.color : '#fff',
                      borderWidth: 1,
                      borderColor: cfg.color,
                      paddingHorizontal: 14,
                      paddingVertical: 8,
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: selectedDomain === domain ? '#fff' : cfg.color }}>
                      {cfg.label}
                    </Text>
                    <Text style={{ fontSize: 10, color: selectedDomain === domain ? 'rgba(255,255,255,0.8)' : '#888888', marginTop: 2 }}>
                      {cfg.desc}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            {/* 行动列表 */}
            {domainActions.map(action => {
              const cooldown = getCooldownRemaining(action);
              const locked = isLocked(action);
              const canExec = canExecute(action);
              const state = actionStates[action.id];
              const cfg = DOMAIN_CONFIG[action.domain];

              return (
                <View
                  key={action.id}
                  style={{
                    backgroundColor: locked ? '#f9f9f7' : '#fff',
                    borderWidth: 1,
                    borderColor: locked ? '#D9D9D9' : (canExec ? cfg.color : '#D9D9D9'),
                    borderLeftWidth: 4,
                    borderLeftColor: locked ? '#D9D9D9' : cfg.color,
                    padding: 14,
                    marginBottom: 10,
                    opacity: locked ? 0.6 : 1,
                  }}
                >
                  {/* 行动标题行 */}
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '700', color: locked ? '#888888' : '#262626', marginBottom: 2 }}>
                        {action.name}
                      </Text>
                      <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18 }}>{action.description}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 3, marginLeft: 8 }}>
                      {locked && (
                        <View style={{ borderWidth: 1, borderColor: '#888888', paddingHorizontal: 6, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 10, color: '#888888' }}>🔒 未解锁</Text>
                        </View>
                      )}
                      {!locked && cooldown > 0 && (
                        <View style={{ borderWidth: 1, borderColor: '#9B7340', paddingHorizontal: 6, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 10, color: '#9B7340' }}>冷却 {cooldown}天</Text>
                        </View>
                      )}
                      {!locked && cooldown === 0 && canExec && (
                        <View style={{ backgroundColor: cfg.color, paddingHorizontal: 6, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 10, color: '#fff', fontWeight: '700' }}>可执行</Text>
                        </View>
                      )}
                    </View>
                  </View>

                  {/* 解锁条件 */}
                  {action.prerequisiteId && locked && (
                    <Text style={{ fontSize: 11, color: '#A62121', marginBottom: 6 }}>
                      ⚠ 需先执行「{GOVERNANCE_ACTIONS.find(a => a.id === action.prerequisiteId)?.name ?? action.prerequisiteId}」
                    </Text>
                  )}
                  {action.rankMin && action.rankMin > rankLevel && (
                    <Text style={{ fontSize: 11, color: '#A62121', marginBottom: 6 }}>
                      ⚠ 需达到 {action.rankMin} 级职级
                    </Text>
                  )}

                  {/* 参数行 */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                    <Text style={{ fontSize: 10, color: '#888888' }}>冷却{action.cooldownDays}天</Text>
                    <Text style={{ fontSize: 10, color: '#888888' }}>·</Text>
                    {action.costMerit > 0 && (
                      <Text style={{ fontSize: 10, color: '#A62121' }}>消耗政绩{action.costMerit}</Text>
                    )}
                    {action.costMerit === 0 && (
                      <Text style={{ fontSize: 10, color: '#2A7A3B' }}>无资源消耗</Text>
                    )}
                    {state && state.executedCount > 0 && (
                      <Text style={{ fontSize: 10, color: '#888' }}>· 已执行{state.executedCount}次</Text>
                    )}
                  </View>

                  {/* 效果预览 */}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginBottom: canExec ? 10 : 0 }}>
                    <ChangeTag value={action.meritReward} label="政绩" />
                    <ChangeTag value={action.gdpChange} label="GDP" />
                    <ChangeTag value={action.livelihoodChange} label="民生" />
                    <ChangeTag value={action.ecologyChange} label="生态" />
                    <ChangeTag value={action.businessChange} label="营商" />
                    <ChangeTag value={action.securityChange} label="治安" />
                  </View>

                  {/* 执行按钮 */}
                  {canExec && confirmAction?.id !== action.id && (
                    <Pressable
                      onPress={() => setConfirmAction(action)}
                      style={{ backgroundColor: cfg.color, paddingVertical: 8, alignItems: 'center', marginTop: 4 }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13, letterSpacing: 1 }}>执行此行动</Text>
                    </Pressable>
                  )}
                  {canExec && confirmAction?.id === action.id && (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                      <Pressable
                        onPress={() => handleExecute(action)}
                        style={{ flex: 1, backgroundColor: cfg.color, paddingVertical: 10, alignItems: 'center' }}
                      >
                        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>确认执行</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => setConfirmAction(null)}
                        style={{ flex: 1, borderWidth: 1, borderColor: '#D9D9D9', paddingVertical: 10, alignItems: 'center' }}
                      >
                        <Text style={{ color: '#595959', fontSize: 13 }}>取消</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}
          </>
        )}

        {/* 历史记录 */}
        {showHistory && (
          <>
            <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 10 }}>
              行动执行历史（共 {execHistory.length} 条）
            </Text>
            {execHistory.length === 0 ? (
              <View style={{ alignItems: 'center', marginTop: 60 }}>
                <Text style={{ fontSize: 14, color: '#888888' }}>暂无执行记录</Text>
              </View>
            ) : (
              execHistory.map((rec, idx) => (
                <View key={idx} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: '#262626', marginBottom: 2 }}>{rec.actionName}</Text>
                    <Text style={{ fontSize: 11, color: '#888888' }}>第 {rec.day} 天执行</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#2A7A3B' }}>+{rec.meritReward}</Text>
                    <Text style={{ fontSize: 10, color: '#888888' }}>政绩</Text>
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
