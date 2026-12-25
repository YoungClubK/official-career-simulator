import type { RelativePathString } from 'expo-router';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { HairlineRule, SealBadge, StatusPulse, TickScale } from '@/components/DetailDecor';
import { ExecutiveBrief } from '@/components/ExecutiveBrief';
import FloatLabel from '@/components/FloatLabel';
import MiniRadarChart from '@/components/MiniRadarChart';
import MiniSparkline from '@/components/MiniSparkline';
import { MetricTrend } from '@/components/MetricTrend';
import { NavCard, SectionHeader } from '@/components/NavCard';
import { StatBar } from '@/components/StatBar';
import TipModal from '@/components/TipModal';
import TooltipBubble from '@/components/TooltipBubble';
import TutorialOverlay from '@/components/TutorialOverlay';
import type { AnnualPromoCandidate, UpperInspectEvent } from '@/ctx/GameContext';
import { useGame } from '@/ctx/GameContext';
import { useTutorial } from '@/ctx/TutorialContext';
import { getAllReports, getBossTasks, getPoliceCases, markReportsRead, promoteSubordinate, resolveSubVisit } from '@/db/gameApi';
import { C, F, R, SHADOW } from '@/lib/ds';
import { clearLocalSave, exportLocalSave, getLocalSaveSummary, importLocalSave } from '@/lib/localDb';
import { useFloatLabels } from '@/lib/useFloatLabels';
import type { DeptKey } from '@/types/game';
import { CONCURRENT_POST_CONFIG, estimateNationalGdp, formatMoney, GAME_YEAR_DAYS, gameDaysToDate, getAvailableConcurrentPosts, getAvatarBgColor, getAvatarEmoji, getDeptNameByRank, MINISTRY_POOL, RANK_CONFIG, SUB_LEVEL_NAMES } from '@/types/game';

const GRADE_COLOR: Record<string, string> = {
  '优秀': '#2A7A3B',
  '良好': '#1D2D44',
  '合格': '#888',
  '不合格': '#A62121',
};

export default function HomeScreen() {
  const router = useRouter();
  const {
    save, isLoading, timeGranularity, isRunning,
    setTimeGranularity, setIsRunning, advanceTime, refreshSave,
    annualRankNotice, clearAnnualRankNotice,
    unreadReports, clearUnreadReports,
    exchangeOfficer, annualPromoCandidates, clearAnnualPromoCandidates,
    upperInspectEvent, clearUpperInspectEvent,
    meetingTaskFeedback, clearMeetingTaskFeedback,
    moralCrisisEvent, clearMoralCrisisEvent,
    marriageCrisisEvent, clearMarriageCrisisEvent,
    factionConflictEvent, clearFactionConflictEvent,
    corruptionReportEvent, clearCorruptionReportEvent,
    isGameOver, clearGameOver,
    childMilestoneNotice, clearChildMilestoneNotice,
    newAchievementNotice, clearNewAchievementNotice,
  } = useGame();

  // ── 新手引导 ──
  const { initTutorial, completeStep, showTipIfFirst } = useTutorial();

  // ── 数值浮层 ──
  const { labels: floatLabels, emitFloat, removeFloat } = useFloatLabels();

  // 记录上一次政绩值，推进后计算差值用于浮层
  const prevMeritRef = useRef<number | null>(null);
  const [pendingTaskCount, setPendingTaskCount] = useState(0);
  const [pendingCaseCount, setPendingCaseCount] = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  // 存档备份弹窗
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [backupJson, setBackupJson] = useState('');
  const [backupMessage, setBackupMessage] = useState('');
  const [backupError, setBackupError] = useState('');
  // 下属拜访弹窗
  const [visitModal, setVisitModal] = useState(false);
  // 月度报告弹窗
  const [showReportModal, setShowReportModal] = useState(false);
  // 年度下属晋升弹窗
  const [promoSelected, setPromoSelected] = useState<Set<string>>(new Set());
  const [promoProcessing, setPromoProcessing] = useState(false);
  const [promoResult, setPromoResult] = useState<string>('');

  // useFocusEffect：每次进入页面（含 tab 切换、返回）都刷新存档和 badge 数据
  useFocusEffect(
    useCallback(() => {
      refreshSave();
      if (!save) return;
      // badge 数量在每次聚焦时重新拉取，避免 tab 切换后数值停滞
      getBossTasks(save.id).then(tasks => {
        setPendingTaskCount(tasks.filter(t => t.status === 'active').length);
      });
      getPoliceCases(save.id).then(cases => {
        setPendingCaseCount(cases.filter(c => c.status === 'pending').length);
      });
      if (save.subVisitPending) {
        setVisitModal(true);
      }
    }, [refreshSave, save?.id, save?.subVisitPending])
  );

  useEffect(() => {
    if (!save) return;
    // 初始化新手引导进度（save ID 变化时执行一次即可）
    if (save.userId) {
      void initTutorial(save.id, save.userId);
    }
  }, [save?.id]);

  const handleOpenBackup = () => {
    const summary = getLocalSaveSummary();
    setBackupJson('');
    setBackupError('');
    setBackupMessage(`当前存档：${summary.playerName} · 第 ${summary.gameDays} 天 · ${summary.rowCount} 条记录 · ${(summary.bytes / 1024).toFixed(1)} KB`);
    setShowBackupModal(true);
  };

  const handleExportSave = () => {
    const json = exportLocalSave();
    setBackupJson(json);
    setBackupError('');
    setBackupMessage(`已生成备份（${(json.length / 1024).toFixed(1)} KB），可全选复制下方文本保存。`);
  };

  const handleImportSave = async () => {
    const result = importLocalSave(backupJson);
    if (!result.ok) {
      setBackupError(result.error || '导入失败');
      return;
    }
    setBackupError('');
    setIsRunning(false);
    await refreshSave();
    setShowBackupModal(false);
  };

  const handleDeleteSave = async () => {
    setIsRunning(false);
    // 本地存档：清空全部数据后重新加载，进入角色创建
    clearLocalSave();
    await refreshSave();
    setShowDeleteConfirm(false);
    router.replace('/(app)/character-create');
  };

  const handleVisitResponse = async (accept: boolean) => {
    if (!save) return;
    await resolveSubVisit(save.id, save.subVisitSubId ?? '', accept);
    setVisitModal(false);
    await refreshSave();
  };

  /** 年度晋升弹窗：批量晋升选中下属（Promise.all 并行，消除串行 N+1） */
  const handleAnnualPromoConfirm = async () => {
    if (!save || promoSelected.size === 0) return;
    setPromoProcessing(true);
    const results = await Promise.all(
      Array.from(promoSelected).map(async id => {
        const candidate = annualPromoCandidates.find(c => c.id === id);
        if (!candidate) return false;
        const deptName = candidate.appointedDept
          ? getDeptNameByRank(candidate.appointedDept as DeptKey, save.rankLevel)
          : '综合部门';
        return promoteSubordinate(save.id, id, candidate.subLevel, save.gameDays, candidate.deptPosition, deptName);
      })
    );
    const count = results.filter(Boolean).length;
    setPromoResult(`✅ 已批准 ${count} 名干部晋升，组织部将完成调令手续`);
    setPromoProcessing(false);
    setPromoSelected(new Set());
    // 延迟关闭让玩家看到结果
    setTimeout(() => {
      setPromoResult('');
      clearAnnualPromoCandidates();
    }, 2500);
  };

  const redirectedRef = useRef(false);
  useEffect(() => {
    if (save?.needsCharacterCreation && !redirectedRef.current) {
      redirectedRef.current = true;
      router.replace('/(app)/character-create');
    }
  }, [save, router]);

  // 监听 meritPoints 变化，手动推进后显示政绩浮层
  useEffect(() => {
    if (!save) return;
    const prev = prevMeritRef.current;
    if (prev === null) return;
    const delta = save.meritPoints - prev;
    if (Math.abs(delta) >= 0.5) {
      const sign = delta > 0 ? '+' : '';
      const color = delta > 0 ? '#2A7A3B' : '#A62121';
      emitFloat(`政绩 ${sign}${Math.round(delta)}`, color);
    }
    prevMeritRef.current = null;
  }, [save?.meritPoints]);

  // 首次进入主界面，延迟触发「时间推进」教学提示（新手期）
  useEffect(() => {
    if (!save) return;
    if (save.gameDays < 30) {
      const timer = setTimeout(() => {
        void showTipIfFirst('dept');
      }, 1800);
      return () => clearTimeout(timer);
    }
  }, [save?.id]);

  // ── 所有衍生值用 useMemo，必须在任何 early return 之前调用（Rules of Hooks）──
  // save 为 null 时用安全默认值，guards 之后渲染时 save 已保证非空
  const rankLevel  = save?.rankLevel ?? 1;
  const rankConfig = useMemo(() => RANK_CONFIG[rankLevel], [rankLevel]);

  const effectiveTenureRequired = useMemo(
    () => save?.isExcellentRank
      ? Math.ceil(rankConfig.requiredTenureYears / 2)
      : rankConfig.requiredTenureYears,
    [save?.isExcellentRank, rankConfig.requiredTenureYears],
  );

  const tenureProgress = useMemo(
    () => Math.min(100, ((save?.tenureYears ?? 0) / Math.max(1, effectiveTenureRequired)) * 100),
    [save?.tenureYears, effectiveTenureRequired],
  );

  const meritProgress = useMemo(
    () => Math.min(100, ((save?.meritPoints ?? 0) / Math.max(1, rankConfig.requiredMerit)) * 100),
    [save?.meritPoints, rankConfig.requiredMerit],
  );

  const avatarEmoji = useMemo(
    () => getAvatarEmoji(save?.avatarId ?? 0, save?.playerGender ?? '男'),
    [save?.avatarId, save?.playerGender],
  );

  const avatarBg = useMemo(
    () => getAvatarBgColor(save?.avatarId ?? 0, (save?.reformFaction ?? 0) >= (save?.pragmaticFaction ?? 0) ? 'reform' : 'pragmatic'),
    [save?.avatarId, save?.reformFaction, save?.pragmaticFaction],
  );

  const dynamicOrg = useMemo(() => {
    const cityName = save?.cityName ?? '';
    const city = cityName.replace(/省$|市$/, '');
    switch (rankLevel) {
      case 1: case 2: case 3: return `${cityName}人民政府`;
      case 4: case 5: return `${city}人民政府`;
      case 6: return `华夏人民共和国共产党${city}委员会`;
      case 7: case 8: return `${city}人民政府`;
      case 9: return `华夏人民共和国共产党${city}委员会`;
      case 10: return `${city}人民政府`;
      default: return rankConfig.department;
    }
  }, [rankLevel, save?.cityName, rankConfig.department]);

  const jurisdiction = useMemo((): { label: string; type: string; typeColor: string } => {
    const rl       = rankLevel;
    const cityName = save?.cityName ?? '';
    if (rl <= 3)   return { label: cityName, type: '乡镇',       typeColor: '#4a7c59' };
    if (rl <= 6)   return { label: cityName, type: '县（区）',   typeColor: '#1D2D44' };
    if (rl <= 9)   return { label: cityName, type: '地级市',     typeColor: '#7B3F00' };
    if (rl <= 11)  return { label: cityName, type: '省级行政区', typeColor: '#6B0F1A' };
    if (rl === 12) return { label: '全国（国务院分管领域）', type: '国家级', typeColor: '#1D2D44' };
    return { label: '全国（国务院）', type: '国家级', typeColor: '#1D2D44' };
  }, [rankLevel, save?.cityName]);

  // ── 施政绩效KPI（12级+用分管领域KPI替代城市KPI）──
  const isMinistryLevel = rankLevel >= 12;

  const ministryKpis = useMemo(() => {
    if (!isMinistryLevel) return null;
    const cityName = save?.cityName ?? '';
    const found = MINISTRY_POOL.find(m => m.name === cityName);
    const focus = found?.focus ?? 'GDP经济';
    const KPI_LABELS: Record<string, [string, string, string, string]> = {
      'GDP经济':  ['经济发展指数', '财税收入指数', '重大项目推进', '区域协调发展'],
      '民生保障': ['民生保障指数', '教育医疗水平', '社会保障覆盖', '就业促进效果'],
      '生态文明': ['生态保护指数', '环境治理成效', '资源节约利用', '绿色发展水平'],
      '营商环境': ['营商便利指数', '市场准入水平', '企业扶持成效', '外资引进指数'],
      '社会治安': ['社会治安指数', '网络安全水平', '执法规范程度', '综合协作效能'],
      '外交事务': ['双边关系指数', '多边合作水平', '国际形象建设', '涉外事务处置'],
      '国家安全': ['国家安全指数', '情报研判水平', '战略威慑能力', '综合国防效能'],
    };
    const [l0, l1, l2, l3] = KPI_LABELS[focus] ?? KPI_LABELS['GDP经济'];
    return {
      focus,
      kpis: [
        { label: l0, value: save?.cityGdp ?? 0 },
        { label: l1, value: save?.cityLivelihood ?? 0 },
        { label: l2, value: save?.cityEcology ?? 0 },
        { label: l3, value: save?.cityBusiness ?? 0 },
      ],
    };
  }, [isMinistryLevel, save?.cityName, save?.cityGdp, save?.cityLivelihood, save?.cityEcology, save?.cityBusiness]);

  // ── 城市趋势数据：优先读取真实月度采样历史，未积累时以当前值补齐 ──
  const cityTrendData = useMemo(() => {
    const hist = save?.governanceHistory ?? [];
    const base = save?.cityGdp ?? 50;
    if (hist.length >= 2) {
      const pts = hist.slice(-6).map(h => h.gdp);
      pts[pts.length - 1] = base;
      return pts;
    }
    return Array.from({ length: 4 }, (_, i) => i === 3 ? base : (hist[0]?.gdp ?? base));
  }, [save?.cityGdp, save?.governanceHistory]);

  // ── 今日待办数量（任务+事件）──
  const todoBadgeCount = (pendingTaskCount > 0 ? pendingTaskCount : 0) + (save?.isEventPending ? 1 : 0);

  // ── 突发事件抖动动画 ──
  const shakeX = useSharedValue(0);
  useEffect(() => {
    if (save?.isEventPending) {
      shakeX.value = withRepeat(
        withSequence(
          withTiming(-4, { duration: 60, easing: Easing.linear }),
          withTiming(4, { duration: 60, easing: Easing.linear }),
          withTiming(-3, { duration: 60, easing: Easing.linear }),
          withTiming(3, { duration: 60, easing: Easing.linear }),
          withTiming(0, { duration: 60, easing: Easing.linear }),
        ),
        -1,
        false,
      );
    } else {
      shakeX.value = withTiming(0, { duration: 100 });
    }
  }, [save?.isEventPending, shakeX]);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shakeX.value }] }));
  // ── 颜色辅助 ─────────────────────────────────────────────
  const statValColor = (v: number) =>
    v >= 60 ? '#52C879' : v >= 25 ? '#F5C97A' : '#E8756A';

  if (isLoading || !save) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F0' }}>
        <ActivityIndicator size="large" color="#A62121" />
        <Text style={{ marginTop: 12, color: '#595959', fontSize: 13 }}>正在加载存档...</Text>
      </View>
    );
  }

  if (save.needsCharacterCreation) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F0' }}>
        <ActivityIndicator size="large" color="#A62121" />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      {/* 档案页眉 · 骑缝装订与文号细节 */}
      <ArchiveHeader
        eyebrow="COMMAND DESK"
        title="执政驾驶舱"
        subtitle={`${save.rankName} · ${save.cityName} · ${gameDaysToDate(save.gameDays)}`}
        code={`政驾〔${Math.floor(2020 + save.gameDays / 360)}〕${String(save.gameDays).padStart(3, '0')}号`}
        level="机要"
        seal="执政实录"
        watermark="公仆"
        right={
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>可用资金</Text>
            <Text style={{ color: '#F0F4FA', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>
              {Math.floor(save.fundBalance ?? 0).toLocaleString()} 万
            </Text>
          </View>
        }
      />

      {/* ━━━━━━━━━━━━━ 驾驶舱顶栏 ━━━━━━━━━━━━━ */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16 }}>

        {/* 行1：身份卡 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            {/* 头像 */}
            <View style={{
              width: 42, height: 42, borderRadius: 21,
              backgroundColor: avatarBg,
              alignItems: 'center', justifyContent: 'center',
              borderWidth: 2, borderColor: 'rgba(196,154,108,0.5)',
            }}>
              <Text style={{ fontSize: 20 }}>{avatarEmoji}</Text>
            </View>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={{ color: '#F0F4FA', fontSize: 16, fontWeight: '800' }}>{save.playerName}</Text>
                {!!save.playerPosition && (
                  <View style={{
                    backgroundColor: 'rgba(196,154,108,0.18)',
                    paddingHorizontal: 6, paddingVertical: 1,
                    borderRadius: 2, borderWidth: 1, borderColor: 'rgba(196,154,108,0.4)',
                  }}>
                    <Text style={{ fontSize: 9, color: '#C49A6C', fontWeight: '700' }}>{save.playerPosition}</Text>
                  </View>
                )}
              </View>
              <Text style={{ color: '#546A82', fontSize: 10, marginTop: 2 }}>{save.rankName} · {save.cityName}</Text>
            </View>
          </View>

          {/* 右侧：日期 + 待办角标 */}
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <Text style={{ color: '#546A82', fontSize: 10, fontVariant: ['tabular-nums'] }}>{gameDaysToDate(save.gameDays)}</Text>
            {todoBadgeCount > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3,
                backgroundColor: 'rgba(166,33,33,0.18)', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2 }}>
                <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#E8756A' }} />
                <Text style={{ color: '#E8756A', fontSize: 9, fontWeight: '700' }}>{todoBadgeCount}项待办</Text>
              </View>
            )}
          </View>
        </View>

        {/* 行2：4核心数值横排 */}
        <View style={{
          flexDirection: 'row', alignItems: 'flex-end',
          paddingBottom: 10,
          borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.07)',
        }}>
          {[
            { label: '政绩', value: Math.floor(save.meritPoints).toString(), color: '#C49A6C' },
            { label: '资金', value: formatMoney(save.fundBalance), color: '#FFFFFF' },
            { label: '道德', value: save.moralValue.toString(), color: statValColor(save.moralValue) },
            { label: '上司', value: save.bossFavor.toString(),  color: statValColor(save.bossFavor)  },
          ].map((item, i, arr) => (
            <View key={item.label} style={{
              flex: 1, alignItems: 'center',
              borderRightWidth: i < arr.length - 1 ? 1 : 0,
              borderRightColor: 'rgba(255,255,255,0.07)',
            }}>
              <Text style={{ color: '#3D5166', fontSize: 9, letterSpacing: 0.8, marginBottom: 3 }}>{item.label}</Text>
              <Text style={{ color: item.color, fontSize: 15, fontWeight: '800', fontVariant: ['tabular-nums'] }}>{item.value}</Text>
            </View>
          ))}
          {/* 城市趋势折线图 */}
          <View style={{ paddingLeft: 10, alignItems: 'center' }}>
            <Text style={{ color: '#3D5166', fontSize: 9, letterSpacing: 0.8, marginBottom: 3 }}>城市趋势</Text>
            <MiniSparkline data={cityTrendData} width={52} height={22} />
          </View>
        </View>

        {/* 行3：进度条双栏 */}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
          {[
            { label: `任期 ${save.tenureYears}/${effectiveTenureRequired}年`, pct: tenureProgress, doneColor: '#52C879', activeColor: '#2982DA' },
            { label: `政绩 ${save.meritPoints.toFixed(0)}/${rankConfig.requiredMerit}`, pct: meritProgress, doneColor: '#52C879', activeColor: '#C49A6C' },
          ].map(bar => (
            <View key={bar.label} style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ color: '#3D5166', fontSize: 9 }}>{bar.label}</Text>
                {bar.pct >= 100 && <Text style={{ color: '#52C879', fontSize: 9, fontWeight: '700' }}>✓</Text>}
              </View>
              <View style={{ height: 3, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 1 }}>
                <View style={{ height: 3, width: `${Math.min(bar.pct, 100)}%` as `${number}%`,
                  backgroundColor: bar.pct >= 100 ? bar.doneColor : bar.activeColor, borderRadius: 1 }} />
              </View>
            </View>
          ))}
        </View>

        {/* 行4：政务态势细粒度条 — 刻度尺 + 印章 + 脉冲状态 */}
        <View style={{
          flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10,
          paddingTop: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.07)',
        }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#546A82', fontSize: 8, letterSpacing: 0.8, marginBottom: 3 }}>考核态势 · 道德 / 上司</Text>
            <TickScale value={save.moralValue} color="#52C879" ticks={8} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#546A82', fontSize: 8, letterSpacing: 0.8, marginBottom: 3 }}>组织信任 · 上司好感</Text>
            <TickScale value={save.bossFavor} color="#C49A6C" ticks={8} />
          </View>
          <View style={{ alignItems: 'flex-end', gap: 3 }}>
            {save.isEventPending
              ? <StatusPulse color="#E8756A" label="有待办" size={5} />
              : <StatusPulse color="#52C879" label="政务平稳" size={5} />}
            <SealBadge label={save.rankLevel >= 10 ? '高级干部' : '在任'} tone="gold" size="sm" />
          </View>
        </View>
      </View>
      {/* ━━━━━━━━━━━━━ END 驾驶舱 ━━━━━━━━━━━━━ */}

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ padding: 12, gap: 8, paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 突发事件警示条（带抖动动画）── */}
        {save.isEventPending && (
          <Animated.View style={[shakeStyle]}>
            <Pressable
              onPress={() => router.push('/(app)/events')}
              style={{
                backgroundColor: '#18080A',
                borderWidth: 1.5, borderColor: '#A62121',
                borderRadius: 4,
                padding: 12,
                flexDirection: 'row', alignItems: 'center', gap: 10,
              }}
            >
              <View style={{ width: 4, alignSelf: 'stretch', backgroundColor: '#A62121', borderRadius: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#E8756A', fontWeight: '800', fontSize: 13, letterSpacing: 0.5 }}>⚠️ 突发事件待处置</Text>
                <Text style={{ color: '#886060', fontSize: 11, marginTop: 2 }}>辖区内发生突发情况，需立即介入处理</Text>
              </View>
              <View style={{ backgroundColor: '#A62121', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 3 }}>
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>立即处置 ›</Text>
              </View>
            </Pressable>
          </Animated.View>
        )}

        {/* ── 全国GDP横幅（副总理以上）── */}
        {save.rankLevel >= 13 && (
          <View style={{
            backgroundColor: '#0F1E30', flexDirection: 'row', alignItems: 'center',
            paddingHorizontal: 14, paddingVertical: 10, gap: 10, borderRadius: 3,
          }}>
            <Text style={{ fontSize: 16 }}>🌏</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: 'rgba(160,180,204,0.65)', fontSize: 9, letterSpacing: 2 }}>国家统计局 · 年度数据</Text>
              <Text style={{ color: '#FFD700', fontWeight: '700', fontSize: 13, marginTop: 1 }}>
                全国GDP总收入：{formatMoney(estimateNationalGdp(save.rankLevel, save.cityGdp) * 10000)}
              </Text>
            </View>
            <View style={{ backgroundColor: 'rgba(255,215,0,0.12)', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 2 }}>
              <Text style={{ color: '#FFD700', fontSize: 10, fontWeight: '700' }}>经济指数 {save.cityGdp}</Text>
            </View>
          </View>
        )}

        {/* ── 晋升提醒 ── */}
        {save.rankLevel >= 15 ? (
          <View style={{ backgroundColor: '#4A1275', padding: 12, borderRadius: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13, letterSpacing: 1 }}>
              👑 已登顶最高权位，游戏圆满通关！
            </Text>
          </View>
        ) : save.isPromotionAvailable ? (
          <Pressable
            onPress={() => router.push('/(app)/promotion')}
            style={{
              backgroundColor: '#A62121',
              padding: 12, borderRadius: 3,
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13, letterSpacing: 0.8 }}>
              🏅 晋升条件已满足，点击申请晋升 ›
            </Text>
          </Pressable>
        ) : null}

        {/* ── 年度排名通知 ── */}
        {annualRankNotice && (
          <Pressable
            onPress={clearAnnualRankNotice}
            style={{
              backgroundColor: annualRankNotice.isExcellent ? '#EDF7F0' : '#EEF2F7',
              borderWidth: 1,
              borderColor: annualRankNotice.isExcellent ? '#2A7A3B' : '#D9D9D9',
              padding: 12, borderRadius: 3,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: annualRankNotice.isExcellent ? '#2A7A3B' : '#1D2D44', fontWeight: '700', fontSize: 13 }}>
                {annualRankNotice.isExcellent ? '🏆 年度考核：优秀！' : '📊 年度排名出炉'}
              </Text>
              <Text style={{ fontSize: 10, color: '#8C8C8C' }}>点击关闭 ×</Text>
            </View>
            <Text style={{ fontSize: 12, color: '#595959', marginTop: 4, lineHeight: 17 }}>
              综合排名超越 {annualRankNotice.pct}% 的同级城市
              {annualRankNotice.isExcellent ? '，晋升任期要求缩短一半！' : ''}
            </Text>
          </Pressable>
        )}

        {/* ── 招募提醒 ── */}
        {(save.lastRecruitQuarter ?? 0) < Math.floor(save.gameDays / 90) && Math.floor(save.gameDays / 90) > 0 && (
          <Pressable
            onPress={() => router.push('/(app)/recruit')}
            style={{
              backgroundColor: '#FFFBEF',
              borderWidth: 1, borderColor: '#C49A6C',
              padding: 12, borderRadius: 3,
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            }}
          >
            <Text style={{ color: '#B36800', fontWeight: '700', fontSize: 13 }}>📢 本期可招募新干部，点击前往 ›</Text>
          </Pressable>
        )}

        {/* ── 月度工作报告提醒 ── */}
        {unreadReports.length > 0 && (
          <Pressable
            onPress={() => setShowReportModal(true)}
            style={{
              backgroundColor: '#EBF3FF',
              borderWidth: 1, borderColor: '#2196F3',
              padding: 12, borderRadius: 3,
            }}
          >
            <Text style={{ color: '#1565C0', fontWeight: '700', fontSize: 13 }}>📋 有 {unreadReports.length} 份月度工作报告待查阅 ›</Text>
          </Pressable>
        )}

        {/* ── 干部交流任职提醒 ── */}
        {exchangeOfficer && (
          <Pressable
            onPress={() => router.push('/(app)/exchange-officer' as RelativePathString)}
            style={{
              backgroundColor: '#FFF3E8',
              borderWidth: 1, borderColor: '#E65100',
              padding: 12, borderRadius: 3,
              flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
            }}
          >
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#BF360C', fontWeight: '700', fontSize: 13 }}>🏛️ 干部交流任职通知</Text>
              <Text style={{ color: '#E65100', fontSize: 11, marginTop: 2 }}>
                {exchangeOfficer.fromCity} · {exchangeOfficer.name} 申请来您处交流任职，点击处理 ›
              </Text>
            </View>
            <View style={{ backgroundColor: '#E65100', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 2 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>待处理</Text>
            </View>
          </Pressable>
        )}

        {/* 个人信息面板（精简版，头像已移至顶栏）*/}
        <View style={{ backgroundColor: '#fff', borderRadius: 6, borderWidth: 1, borderColor: '#E8E8E4', overflow: 'hidden' }}>
          {/* 标题行 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0EC' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 3, height: 12, backgroundColor: '#1D2D44', borderRadius: 1 }} />
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1.5 }}>干部档案</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {save.isExcellentRank && (
                <View style={{ backgroundColor: '#e8f5e9', borderWidth: 1, borderColor: '#2A7A3B', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2 }}>
                  <Text style={{ fontSize: 9, color: '#2A7A3B', fontWeight: '700' }}>优秀·任期减半</Text>
                </View>
              )}
              <View style={{ borderWidth: 1, borderColor: GRADE_COLOR[save.assessmentGrade] ?? '#888', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 2 }}>
                <Text style={{ fontSize: 10, color: GRADE_COLOR[save.assessmentGrade] ?? '#888', fontWeight: '700' }}>
                  考核 {save.assessmentGrade}
                </Text>
              </View>
            </View>
          </View>
          <View style={{ padding: 14 }}>
            {/* 基本信息行 */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 }}>
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ fontSize: 11, color: '#888' }}>{save.playerGender} · {save.playerAge}岁 · {save.school}</Text>
                <Text style={{ fontSize: 12, color: '#1D2D44' }}>📍 {dynamicOrg}</Text>
              </View>
            </View>
            {/* 进度条 */}
            <View style={{ gap: 2 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 11, color: '#4A4A4A' }}>任职年限</Text>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontVariant: ['tabular-nums'], fontWeight: '700' }}>
                  {save.tenureYears}年 / 需{effectiveTenureRequired}年
                  {save.tenureYears >= effectiveTenureRequired ? '  ✓' : ''}
                </Text>
              </View>
              <View style={{ height: 5, backgroundColor: '#EBEBEB', borderRadius: 2, marginBottom: 10 }}>
                <View style={{ height: 5, width: `${tenureProgress}%`, backgroundColor: tenureProgress >= 100 ? '#2A7A3B' : '#1D2D44', borderRadius: 2 }} />
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 11, color: '#4A4A4A' }}>政绩积累</Text>
                <Text style={{ fontSize: 11, color: '#A62121', fontVariant: ['tabular-nums'], fontWeight: '700' }}>
                  {save.meritPoints.toFixed(0)} / {rankConfig.requiredMerit}
                  {meritProgress >= 100 ? '  ✓' : ''}
                </Text>
              </View>
              <View style={{ height: 5, backgroundColor: '#EBEBEB', borderRadius: 2 }}>
                <View style={{ height: 5, width: `${meritProgress}%`, backgroundColor: meritProgress >= 100 ? '#2A7A3B' : '#A62121', borderRadius: 2 }} />
              </View>
            </View>
          </View>
        </View>

        {/* 城市数据看板 */}
        <View style={{ backgroundColor: '#1D2535', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.06)' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ backgroundColor: jurisdiction.typeColor, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 2 }}>
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{jurisdiction.type}</Text>
              </View>
              <Text style={{ fontSize: 11, color: '#C8D8E8', fontWeight: '700', letterSpacing: 1.2 }}>
                {isMinistryLevel ? '施政绩效' : '城市运营'}
              </Text>
            </View>
            {(() => {
              const cityScore = Math.round((save.cityGdp + save.cityLivelihood + save.cityEcology + save.cityBusiness) / 4);
              const scoreColor = cityScore >= 70 ? '#52C879' : cityScore >= 40 ? '#F5C97A' : '#E8756A';
              const weakest = Math.min(save.cityGdp, save.cityLivelihood, save.cityEcology, save.cityBusiness);
              return (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  {weakest < 40 && (
                    <View style={{ borderWidth: 1, borderColor: '#E8756A', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 2, backgroundColor: 'rgba(232,117,106,0.12)' }}>
                      <Text style={{ color: '#E8756A', fontSize: 9, fontWeight: '700' }}>短板 {weakest}</Text>
                    </View>
                  )}
                  <View style={{ borderWidth: 1, borderColor: scoreColor, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 2 }}>
                    <Text style={{ color: scoreColor, fontSize: 10, fontWeight: '700' }}>综合 {cityScore}</Text>
                  </View>
                  <StatusPulse color={scoreColor} label={cityScore >= 60 ? '口碑尚可' : '口碑承压'} size={4} />
                </View>
              );
            })()}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 10, gap: 4 }}>
            {isMinistryLevel ? (
              <View style={{ flex: 1 }}>
                <View style={{ backgroundColor: 'rgba(41,130,218,0.1)', borderRadius: 3, borderLeftWidth: 3, borderLeftColor: '#2982DA', paddingHorizontal: 10, paddingVertical: 6, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text style={{ fontSize: 9, color: '#546A82' }}>分管领域</Text>
                  <Text style={{ fontSize: 12, color: '#C8D8E8', fontWeight: '700' }}>{ministryKpis?.focus}</Text>
                </View>
                {ministryKpis?.kpis.map(kpi => (
                  <StatBar key={kpi.label} label={kpi.label} value={kpi.value} color="#2982DA" />
                ))}
              </View>
            ) : (
              <>
                {/* 左：雷达图 */}
                <MiniRadarChart
                  items={[
                    { label: 'GDP',  value: save.cityGdp },
                    { label: '营商', value: save.cityBusiness },
                    { label: '生态', value: save.cityEcology },
                    { label: '民生', value: save.cityLivelihood },
                  ]}
                  size={120}
                  fillColor="rgba(41,130,218,0.20)"
                  strokeColor="#2982DA"
                />
                {/* 右：数值列表 + 趋势 */}
                <View style={{ flex: 1, paddingLeft: 8, gap: 8 }}>
                  {([
                    { label: 'GDP经济',  value: save.cityGdp,        key: 'gdp' },
                    { label: '民生满意', value: save.cityLivelihood, key: 'livelihood' },
                    { label: '生态环境', value: save.cityEcology,     key: 'ecology' },
                    { label: '营商环境', value: save.cityBusiness,    key: 'business' },
                  ] as const).map(item => {
                    const c = item.value >= 70 ? '#52C879' : item.value >= 40 ? '#F5C97A' : '#E8756A';
                    const pct = Math.round(item.value);
                    const hist = save.governanceHistory ?? [];
                    const field = item.key;
                    const trend = hist.length >= 2
                      ? [...hist.slice(-5).map(h => h[field]), item.value]
                      : [hist[0]?.[field] ?? item.value, item.value];
                    return (
                      <View key={item.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ flex: 1 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
                            <Text style={{ fontSize: 10, color: '#7A9AB8' }}>{item.label}</Text>
                            <Text style={{ fontSize: 10, color: c, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{pct}</Text>
                          </View>
                          <View style={{ height: 3, backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 1 }}>
                            <View style={{ height: 3, width: `${pct}%`, backgroundColor: c, borderRadius: 1 }} />
                          </View>
                        </View>
                        <MiniSparkline data={trend} width={52} height={18} upColor={c} downColor={c} fillOpacity={0.25} />
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </View>
          {/* 真实月度采样走势（城市综合指数） */}
          {(save.governanceHistory ?? []).length >= 2 && (() => {
            const hist = (save.governanceHistory ?? []).slice(-6);
            const series = hist.map(h => Math.round((h.gdp + h.livelihood + h.ecology + h.business) / 4));
            const delta = series[series.length - 1] - series[0];
            const lineColor = delta >= 0 ? '#52C879' : '#E8756A';
            return (
              <View style={{ paddingHorizontal: 14, paddingBottom: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Text style={{ fontSize: 9, color: '#7A9AB8', letterSpacing: 0.8 }}>城市综合走势 · 真实月度采样</Text>
                  <Text style={{ fontSize: 9, color: lineColor, fontWeight: '700' }}>{delta >= 0 ? '▲ +' : '▼ '}{delta}</Text>
                </View>
                <MetricTrend data={series} labels={hist.map(h => `D${h.day}`)} color={lineColor} width={320} height={38} dark />
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
                  <Text style={{ fontSize: 9, color: '#546A82' }}>首期 {series[0]} → 本期 {series[series.length - 1]}</Text>
                  <Pressable onPress={() => router.push('/(app)/satisfaction')} hitSlop={6}>
                    <Text style={{ fontSize: 9, color: '#7AB8E8', fontWeight: '700' }}>民情详情 ›</Text>
                  </Pressable>
                </View>
              </View>
            );
          })()}
          {/* 档案分隔线 + 市民口碑摘要 */}
          <HairlineRule color="rgba(255,255,255,0.12)" />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 9, color: '#546A82', letterSpacing: 0.8 }}>市民口碑</Text>
              <Text style={{ fontSize: 10, color: '#C8D8E8', fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {(() => {
                  const idx = Math.round(save.cityGdp * 0.3 + save.cityLivelihood * 0.35 + save.cityEcology * 0.2 + save.cityBusiness * 0.15);
                  return idx;
                })()}
              </Text>
              <Text style={{ fontSize: 9, color: '#546A82' }}>/100</Text>
            </View>
            <Pressable onPress={() => router.push('/(app)/satisfaction')} hitSlop={6}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={{ fontSize: 10, color: '#7AB8E8', fontWeight: '700' }}>详情 ›</Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* ── 政务速览（综合评估 + 决策摘要）── */}
        <ExecutiveBrief
          rankLevel={save.rankLevel}
          rankName={save.rankName}
          cityName={save.cityName}
          gameDays={save.gameDays}
          meritPoints={save.meritPoints}
          requiredMerit={rankConfig.requiredMerit}
          tenureYears={save.tenureYears}
          requiredTenure={effectiveTenureRequired}
          fundBalance={save.fundBalance}
          cityGdp={save.cityGdp}
          cityLivelihood={save.cityLivelihood}
          cityEcology={save.cityEcology}
          cityBusiness={save.cityBusiness}
          pendingTasks={pendingTaskCount}
          pendingCases={pendingCaseCount}
          eventPending={save.isEventPending}
          unreadReports={unreadReports.length}
          isExcellentRank={save.isExcellentRank}
          onNavigate={(route) => router.push(route as RelativePathString)}
        />

        {/* 时间控制面板（精简版）*/}
        <View style={{ backgroundColor: '#fff', borderRadius: 6, borderWidth: 1, borderColor: '#E8E8E4', overflow: 'hidden' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0EC' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 3, height: 12, backgroundColor: '#1D2D44', borderRadius: 1 }} />
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 1.5 }}>时间推进</Text>
              <TooltipBubble text="选择时间粒度后点击「手动推进」推进一步，或开启「自动」让时间自动流逝。政绩、城市指数等每次推进后自动更新。" />
            </View>
            <Text style={{ fontSize: 10, color: '#888', fontVariant: ['tabular-nums'] }}>{gameDaysToDate(save.gameDays)}</Text>
          </View>
          <View style={{ paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', gap: 8 }}>
            {/* 粒度选择 */}
            {(['天', '周', '月'] as const).map(g => (
              <Pressable
                key={g}
                onPress={() => setTimeGranularity(g)}
                style={{
                  flex: 1, paddingVertical: 9, alignItems: 'center', borderRadius: 3,
                  borderWidth: 1,
                  borderColor: timeGranularity === g ? '#1D2D44' : '#E0E0DC',
                  backgroundColor: timeGranularity === g ? '#1D2D44' : '#F7F7F4',
                }}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: timeGranularity === g ? '#fff' : '#666' }}>
                  按{g}
                </Text>
              </Pressable>
            ))}
            {/* 分隔 */}
            <View style={{ width: 1, backgroundColor: '#EBEBEB' }} />
            {/* 推进按钮区 */}
            <View style={{ flex: 2, position: 'relative' }}>
              {floatLabels.map(l => (
                <FloatLabel key={l.id} value={l.value} color={l.color} onDone={() => removeFloat(l.id)} />
              ))}
              <Pressable
                onPress={async () => {
                  prevMeritRef.current = save.meritPoints;
                  await advanceTime();
                  void completeStep('step_advance_time');
                }}
                style={{ flex: 1, paddingVertical: 9, alignItems: 'center', backgroundColor: '#1D2D44', borderRadius: 3 }}
              >
                <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 1 }}>手动推进</Text>
              </Pressable>
            </View>
            <Pressable
              onPress={() => setIsRunning(!isRunning)}
              style={{
                flex: 1.4, paddingVertical: 9, alignItems: 'center', borderRadius: 3,
                backgroundColor: isRunning ? '#A62121' : '#F7F7F4',
                borderWidth: 1, borderColor: isRunning ? '#7D1818' : '#E0E0DC',
              }}
            >
              <Text style={{ fontWeight: '800', fontSize: 13, color: isRunning ? '#fff' : '#666' }}>
                {isRunning ? '⏸ 暂停' : '▶ 自动'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 功能入口 — 分组卡片 */}
        <View style={{ backgroundColor: '#fff', borderRadius: 6, borderWidth: 1, borderColor: '#E8E8E4', padding: 14, gap: 14 }}>

          {/* ══ 日常政务 ══ */}
          <SectionHeader label="日常政务" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
            <NavCard label="上司任务" icon="📋" badge={pendingTaskCount} onPress={() => router.push('/(app)/tasks')} accent />
            {save.rankLevel < 12 && (
              <NavCard label="突发事件" icon="⚠️" badge={save.isEventPending ? 1 : 0} onPress={() => router.push('/(app)/events')} accent />
            )}
            <NavCard label="信访处置" icon="📩" onPress={() => router.push('/(app)/petition-center')} />
            <NavCard label="施政行动" icon="🏗️" onPress={() => router.push('/(app)/governance-actions')} />
            {save.rankLevel < 12 ? (
              <NavCard label="月度会议" icon="📝" locked={save.rankLevel < 3} unlockLevel={3} onPress={() => router.push('/(app)/meeting')} />
            ) : (
              <NavCard label="国务院会议" icon="🏛️" onPress={() => router.push('/(app)/meeting')} />
            )}
            {save.rankLevel < 12 ? (
              <NavCard label="工作报告" icon="📑" badge={unreadReports.length} onPress={() => router.push('/(app)/monthly-report')} />
            ) : (
              <NavCard label="述职报告" icon="📑" badge={unreadReports.length} onPress={() => router.push('/(app)/monthly-report')} />
            )}
            <NavCard label="专属秘书" icon="🤵" locked={save.rankLevel < 5} unlockLevel={5} onPress={() => router.push('/(app)/secretary')} />
          </View>

          {/* ══ 干部管理 ══ */}
          <SectionHeader label="干部管理" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
            <NavCard label={save.rankLevel >= 14 ? '管辖部门' : '下属管理'} icon="👥" onPress={() => router.push('/(app)/subordinates')} />
            <NavCard label="职能管理" icon="🏛️" badge={pendingCaseCount} onPress={() => router.push('/(app)/departments')} />
            {save.rankLevel < 12 ? (
              <NavCard
                label="招募干部" icon="🎓"
                badge={(save.lastRecruitQuarter ?? 0) < Math.floor(save.gameDays / 90) && Math.floor(save.gameDays / 90) > 0 ? 1 : 0}
                onPress={() => router.push('/(app)/recruit')}
              />
            ) : (
              <NavCard label="组织部分配" icon="🏢" onPress={() => router.push('/(app)/subordinates')} />
            )}
            {save.rankLevel >= 8 && save.rankLevel < 12 && (
              <NavCard label="交流干部" icon="🔄" badge={exchangeOfficer ? 1 : 0} onPress={() => router.push('/(app)/exchange-officer')} />
            )}
            <NavCard label="领导班子" icon="🫂" locked={save.rankLevel < 3} unlockLevel={3} onPress={() => router.push('/(app)/leadership')} />
            <NavCard label="民意舆情" icon="📣" onPress={() => router.push('/(app)/public-opinion')} />
            <NavCard label="专项整治" icon="🚔" onPress={() => router.push('/(app)/special-campaign')} />
          </View>

          {/* ══ 城市建设（<12级）══ */}
          {save.rankLevel < 12 && (
            <>
              <SectionHeader label="城市建设" />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
                <NavCard label="管辖区域" icon="🗺️" locked={save.rankLevel < 2} unlockLevel={2} onPress={() => router.push('/(app)/governing-areas')} />
                <NavCard label="城市建设" icon="🏙️" locked={save.rankLevel < 2} unlockLevel={2} onPress={() => router.push('/(app)/construction')} />
                <NavCard label="民生详情" icon="🏘️" onPress={() => router.push('/(app)/livelihood')} />
                <NavCard label="城市财政" icon="📊" onPress={() => router.push('/(app)/fiscal')} />
                <NavCard label="城市金融" icon="🏦" locked={save.rankLevel < 4} unlockLevel={4} onPress={() => router.push('/(app)/finance')} />
              </View>
            </>
          )}

          {/* ══ 政治生态 ══ */}
          <SectionHeader label="政治生态" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
            <NavCard label="派系关系" icon="⚖️" onPress={() => router.push('/(app)/factions')} />
            <NavCard label="反腐行动" icon="🔍" onPress={() => router.push('/(app)/anti-corruption')} />
            <NavCard label="民意调查" icon="📊" onPress={() => router.push('/(app)/public-survey')} />
            <NavCard label="政策研究" icon="📜" onPress={() => router.push('/(app)/policy-research')} />
          </View>

          {/* ══ 高层特权（8级+）══ */}
          {save.rankLevel >= 8 && (
            <>
              <SectionHeader label="高层特权" accent />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
                <NavCard label="领导人名单" icon="📜" onPress={() => router.push('/(app)/national-leaders')} accent />
                {save.rankLevel >= 10 && (
                  <NavCard label="军事力量" icon="⚔️" onPress={() => router.push('/(app)/military')} accent />
                )}
                {save.rankLevel >= 12 && (
                  <NavCard label="部委治国" icon="🏛️" onPress={() => router.push('/(app)/ministry')} accent />
                )}
                {save.rankLevel >= 12 && (
                  save.rankLevel >= 14 ? (
                    <NavCard label="总理办公室" icon="⭐" onPress={() => router.push('/(app)/premier-office')} accent />
                  ) : save.rankLevel >= 13 ? (
                    <NavCard label="副总理职权" icon="⭐" onPress={() => router.push('/(app)/vice-premier')} accent />
                  ) : (
                    <NavCard label="副总理" icon="⭐" locked unlockLevel={13} onPress={() => {}} />
                  )
                )}
                {save.rankLevel >= 13 && (
                  <NavCard label="科技委" icon="🔬" onPress={() => router.push('/(app)/science-tech')} accent />
                )}
                {save.rankLevel >= 13 && (
                  <NavCard label="纪检委" icon="⚖️" onPress={() => router.push('/(app)/discipline-inspection')} accent />
                )}
                {save.rankLevel >= 15 ? (
                  <NavCard label="国家中枢" icon="🏯" onPress={() => router.push('/(app)/national-center')} accent />
                ) : save.rankLevel >= 13 ? (
                  <NavCard label="国家中枢" icon="🏯" locked unlockLevel={15} onPress={() => {}} />
                ) : null}
              </View>
            </>
          )}

          {/* ══ 个人发展 ══ */}
          <SectionHeader label="个人发展" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
            <NavCard label="晋升申请" icon="🏅" badge={save.isPromotionAvailable ? 1 : 0} onPress={() => router.push('/(app)/promotion')} accent />
            <NavCard label="调研视察" icon="🔭" onPress={() => router.push('/(app)/field-research')} />
            <NavCard label="干部培训" icon="🎓" onPress={() => router.push('/(app)/training-center')} />
            <NavCard label="仕途履历" icon="📋" onPress={() => router.push('/(app)/career-history')} />
            <NavCard label="政绩丰碑" icon="🏛️" onPress={() => router.push('/(app)/monument')} />
            <NavCard label="家庭生活" icon="🏠" onPress={() => router.push('/(app)/family')} />
            {/* 职务兼职：4级起解锁（市人大代表 minRank=4） */}
            <NavCard label="职务兼职" icon="🎖️" badge={(save.concurrentPosts ?? []).length} locked={save.rankLevel < 4} unlockLevel={4} onPress={() => router.push('/(app)/concurrent-posts')} />
          </View>

          {/* ══ 更多功能（折叠低频）══ */}
          <SectionHeader label="更多功能" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -6 }}>
            <NavCard label="年度排行" icon="📈" onPress={() => router.push('/(app)/annual-report')} />
            <NavCard label="政务日历" icon="🗓️" badge={todoBadgeCount} onPress={() => router.push('/(app)/calendar')} />
            <NavCard label="存档备份" icon="💾" onPress={handleOpenBackup} />
            <NavCard label="成就徽章墙" icon="🏅" onPress={() => router.push('/(app)/achievements')} />
            <NavCard label="市民满意度" icon="😊" onPress={() => router.push('/(app)/satisfaction')} />
            <NavCard
              label="游戏百科" icon="📖"
              badge={save.gameDays < 30 ? 1 : 0}
              onPress={async () => { await showTipIfFirst('wiki'); router.push('/(app)/wiki'); }}
            />
            <NavCard label="更新说明" icon="📣" onPress={() => router.push('/(app)/changelog')} />
            <NavCard label="删除存档" icon="🗑️" onPress={() => setShowDeleteConfirm(true)} />
          </View>

          {/* 兼职摘要条 */}
          {(save.concurrentPosts ?? []).length > 0 && (() => {
            const myPosts = CONCURRENT_POST_CONFIG.filter(p => (save.concurrentPosts ?? []).includes(p.key));
            return (
              <View style={{ backgroundColor: '#FFF8EE', borderWidth: 1, borderColor: '#FFCC80', borderLeftWidth: 3, borderLeftColor: '#C49A6C', padding: 10, borderRadius: 3, gap: 4 }}>
                <Text style={{ fontSize: 10, color: '#7A3000', fontWeight: '700', marginBottom: 3 }}>当前兼职职务</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {myPosts.map(p => (
                    <View key={p.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#fff', borderWidth: 1, borderColor: '#FFCC80', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 2 }}>
                      <Text style={{ fontSize: 12 }}>{p.icon}</Text>
                      <Text style={{ fontSize: 11, color: '#5D3A00', fontWeight: '600' }}>{p.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            );
          })()}
        </View>

        {/* 人脉网络：上级关系 + 派系声望合并 */}
        <View style={{ backgroundColor: '#1D2535', borderRadius: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', padding: 14, marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 3, height: 12, backgroundColor: '#2982DA', borderRadius: 1 }} />
              <Text style={{ fontSize: 11, color: '#C8D8E8', fontWeight: '700', letterSpacing: 1.2 }}>人脉网络</Text>
            </View>
            {pendingTaskCount > 0 && (
              <Pressable onPress={() => router.push('/(app)/tasks')} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View style={{ backgroundColor: '#A62121', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{pendingTaskCount}项待完成</Text>
                </View>
                <Text style={{ color: '#A62121', fontSize: 11 }}>›</Text>
              </Pressable>
            )}
          </View>

          {/* ── 上级关系区 ── */}
          {[
            { title: '直属上司', name: save.bossName || RANK_CONFIG[save.rankLevel]?.bossTitle || '—', favor: save.bossFavor },
            ...(save.boss2Name ? [{ title: RANK_CONFIG[save.rankLevel]?.bossTitle2 || '二级上司', name: save.boss2Name, favor: save.boss2Favor }] : []),
            ...(save.boss3Name ? [{ title: RANK_CONFIG[save.rankLevel]?.bossTitle3 || '三级上司', name: save.boss3Name, favor: save.boss3Favor }] : []),
          ].map((boss, idx) => {
            const fc = boss.favor >= 60 ? '#52C879' : boss.favor >= 25 ? '#F5C97A' : '#E8756A';
            return (
              <View key={idx} style={{ marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 4 }}>
                  <View>
                    <Text style={{ fontSize: 9, color: '#546A82', letterSpacing: 0.8 }}>{boss.title}</Text>
                    <Text style={{ fontSize: 13, color: '#E8F0FB', fontWeight: '700', marginTop: 1 }}>{boss.name}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 9, color: '#546A82' }}>好感度</Text>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: fc, fontVariant: ['tabular-nums'] }}>{boss.favor}</Text>
                  </View>
                </View>
                <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 2 }}>
                  <View style={{ height: 4, width: `${boss.favor}%`, backgroundColor: fc, borderRadius: 2 }} />
                </View>
              </View>
            );
          })}

          {/* ── 分隔线 ── */}
          <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.06)', marginVertical: 10 }} />

          {/* ── 派系声望区 ── */}
          <Text style={{ fontSize: 9, color: '#546A82', letterSpacing: 1, marginBottom: 8 }}>派系声望</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 10, color: '#7A9AB8' }}>🔵 改革派</Text>
                <Text style={{ fontSize: 10, color: '#2982DA', fontWeight: '700', fontVariant: ['tabular-nums'] }}>{save.reformFaction}</Text>
              </View>
              <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 2 }}>
                <View style={{ height: 4, width: `${save.reformFaction}%`, backgroundColor: '#2982DA', borderRadius: 2 }} />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Text style={{ fontSize: 10, color: '#7A9AB8' }}>⚪ 务实派</Text>
                <Text style={{ fontSize: 10, color: '#9AA8B8', fontWeight: '700', fontVariant: ['tabular-nums'] }}>{save.pragmaticFaction}</Text>
              </View>
              <View style={{ height: 4, backgroundColor: 'rgba(255,255,255,0.07)', borderRadius: 2 }}>
                <View style={{ height: 4, width: `${save.pragmaticFaction}%`, backgroundColor: '#6B7A8A', borderRadius: 2 }} />
              </View>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* 存档备份弹窗（导出 / 导入） */}
      {showBackupModal && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: '#fff', padding: 20, width: '92%', maxHeight: '82%', borderRadius: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ fontSize: 17, fontWeight: '800', color: '#1D2D44' }}>💾 存档备份</Text>
              <SealBadge label="本地数据" tone="gold" />
            </View>
            <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 10 }}>{backupMessage}</Text>
            <HairlineRule />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 10 }}>
              <Pressable
                onPress={handleExportSave}
                style={{ flex: 1, paddingVertical: 10, backgroundColor: '#1D2D44', alignItems: 'center', borderRadius: 4 }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>生成备份文本</Text>
              </Pressable>
              <Pressable
                onPress={() => setBackupJson('')}
                style={{ flex: 1, paddingVertical: 10, borderWidth: 1, borderColor: '#CCC', alignItems: 'center', borderRadius: 4 }}
              >
                <Text style={{ color: '#666', fontSize: 13, fontWeight: '600' }}>清空输入框</Text>
              </Pressable>
            </View>
            <Text style={{ fontSize: 11, color: '#8C8C8C', marginBottom: 5 }}>备份内容（全选复制保存，或用备份文本覆盖当前存档）：</Text>
            <TextInput
              value={backupJson}
              onChangeText={setBackupJson}
              multiline
              numberOfLines={6}
              placeholder="点击「生成备份文本」导出，或在此粘贴此前保存的备份 JSON"
              placeholderTextColor="#BFBFB3"
              style={{
                borderWidth: 1, borderColor: '#E0E0DA', borderRadius: 4,
                padding: 10, fontSize: 10, color: '#262626',
                minHeight: 110, maxHeight: 180, textAlignVertical: 'top',
                backgroundColor: '#FAFAFA', fontFamily: 'monospace',
              }}
            />
            {!!backupError && (
              <Text style={{ color: '#A62121', fontSize: 12, marginTop: 6 }}>⚠️ {backupError}</Text>
            )}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              <Pressable
                onPress={() => setShowBackupModal(false)}
                style={{ flex: 1, paddingVertical: 11, borderWidth: 1, borderColor: '#CCC', alignItems: 'center', borderRadius: 4 }}
              >
                <Text style={{ color: '#666', fontSize: 14, fontWeight: '600' }}>关闭</Text>
              </Pressable>
              <Pressable
                onPress={handleImportSave}
                disabled={!backupJson.trim()}
                style={{ flex: 1, paddingVertical: 11, backgroundColor: backupJson.trim() ? '#2A7A3B' : '#CCC', alignItems: 'center', borderRadius: 4 }}
              >
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>导入覆盖</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* 删除存档确认弹窗 */}
      {showDeleteConfirm && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', padding: 24, width: '82%' }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#A62121', marginBottom: 8 }}>⚠️ 删除存档</Text>
            <Text style={{ fontSize: 13, color: '#555', lineHeight: 20, marginBottom: 20 }}>
              此操作将永久删除当前存档及所有游戏数据，无法恢复。确认删除？
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => setShowDeleteConfirm(false)}
                style={{ flex: 1, paddingVertical: 11, borderWidth: 1, borderColor: '#CCC', alignItems: 'center' }}
              >
                <Text style={{ color: '#666', fontSize: 14, fontWeight: '600' }}>取消</Text>
              </Pressable>
              <Pressable
                onPress={handleDeleteSave}
                style={{ flex: 1, paddingVertical: 11, backgroundColor: '#A62121', alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                  确认删除
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* 下属拜访弹窗 */}
      {visitModal && save.subVisitSubName && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', padding: 22, width: '82%' }}>
            <Text style={{ fontSize: 18, textAlign: 'center', marginBottom: 8 }}>🤝</Text>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#1D2D44', marginBottom: 6, textAlign: 'center' }}>
              下属来访
            </Text>
            <Text style={{ fontSize: 13, color: '#555', lineHeight: 20, marginBottom: 18, textAlign: 'center' }}>
              {save.subVisitSubName} 前来拜访，希望加深与您的关系。是否接待？
            </Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => handleVisitResponse(false)}
                style={{ flex: 1, paddingVertical: 10, borderWidth: 1, borderColor: '#CCC', alignItems: 'center' }}
              >
                <Text style={{ color: '#888', fontSize: 13 }}>婉拒</Text>
              </Pressable>
              <Pressable
                onPress={() => handleVisitResponse(true)}
                style={{ flex: 1, paddingVertical: 10, backgroundColor: '#1D2D44', alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>热情接待（+忠诚）</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* 月度工作报告弹窗 */}
      {showReportModal && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '90%', maxHeight: '75%' }}>
            <View style={{ backgroundColor: '#1D2D44', padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>📋 月度工作报告</Text>
              <Pressable onPress={async () => {
                if (save) {
                  const monthKey = Math.floor(save.gameDays / 30);
                  await markReportsRead(save.id, monthKey);
                  clearUnreadReports();
                }
                setShowReportModal(false);
              }}>
                <Text style={{ color: '#a0b4cc', fontSize: 22 }}>×</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }}>
              {unreadReports.length === 0 ? (
                <Text style={{ color: '#888', textAlign: 'center', padding: 20 }}>暂无新报告</Text>
              ) : unreadReports.map(r => (
                <View key={r.id} style={{ borderWidth: 1, borderColor: '#D9D9D9', padding: 12 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', marginBottom: 4 }}>{r.title}</Text>
                  <Text style={{ fontSize: 11, color: '#555', lineHeight: 18, marginBottom: 8 }}>{r.content}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {r.gdpChange > 0 && <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 10, color: '#2A7A3B' }}>GDP +{r.gdpChange.toFixed(1)}</Text></View>}
                    {r.livelihoodChange > 0 && <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 10, color: '#2A7A3B' }}>民生 +{r.livelihoodChange.toFixed(1)}</Text></View>}
                    {r.ecologyChange > 0 && <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 10, color: '#2A7A3B' }}>生态 +{r.ecologyChange.toFixed(1)}</Text></View>}
                    {r.businessChange > 0 && <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 10, color: '#2A7A3B' }}>营商 +{r.businessChange.toFixed(1)}</Text></View>}
                    <View style={{ backgroundColor: '#FFF9E6', paddingHorizontal: 8, paddingVertical: 3 }}><Text style={{ fontSize: 10, color: '#7A5C00' }}>政绩 +{r.meritReward}</Text></View>
                  </View>
                </View>
              ))}
            </ScrollView>
            <Pressable
              onPress={async () => {
                if (save) {
                  const monthKey = Math.floor(save.gameDays / 30);
                  await markReportsRead(save.id, monthKey);
                  clearUnreadReports();
                }
                setShowReportModal(false);
                router.push('/(app)/monthly-report');
              }}
              style={{ backgroundColor: '#1D2D44', paddingVertical: 12, alignItems: 'center' }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>查看全部报告 ›</Text>
            </Pressable>
          </View>
        </View>
      )}
      {/* 年度下属晋升弹窗 */}
      {annualPromoCandidates.length > 0 && !promoResult && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '92%', maxHeight: '80%' }}>
            {/* 标题栏 */}
            <View style={{ backgroundColor: '#1D2D44', padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>年初人事工作</Text>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>📋 干部晋升审批</Text>
              </View>
              <View style={{ backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 8, paddingVertical: 3 }}>
                <Text style={{ color: '#fff', fontSize: 10 }}>共 {annualPromoCandidates.length} 人符合条件</Text>
              </View>
            </View>
            {/* 说明 */}
            <View style={{ backgroundColor: '#FFF9E6', borderBottomWidth: 1, borderBottomColor: '#E0D0A0', paddingHorizontal: 14, paddingVertical: 8 }}>
              <Text style={{ fontSize: 11, color: '#7A5C00', lineHeight: 17 }}>
                以下干部已达到晋升年限或KPI考核优秀，请审批其晋升申请。可多选或全选。
              </Text>
            </View>
            {/* 全选按钮 */}
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
              <Pressable
                onPress={() => {
                  if (promoSelected.size === annualPromoCandidates.length) {
                    setPromoSelected(new Set());
                  } else {
                    setPromoSelected(new Set(annualPromoCandidates.map(c => c.id)));
                  }
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
              >
                <View style={{ width: 18, height: 18, borderWidth: 1.5, borderColor: '#1D2D44', backgroundColor: promoSelected.size === annualPromoCandidates.length ? '#1D2D44' : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                  {promoSelected.size === annualPromoCandidates.length && <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>✓</Text>}
                </View>
                <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '600' }}>全选（{annualPromoCandidates.length}人）</Text>
              </Pressable>
            </View>
            {/* 候选人列表 */}
            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ padding: 14, gap: 8 }}>
              {annualPromoCandidates.map((c: AnnualPromoCandidate) => {
                const isSelected = promoSelected.has(c.id);
                const deptLabel = c.appointedDept ? getDeptNameByRank(c.appointedDept as DeptKey, save.rankLevel) : '待分配';
                const currentLevelName = SUB_LEVEL_NAMES[c.subLevel] ?? `${c.subLevel}级`;
                const nextLevelName = SUB_LEVEL_NAMES[Math.min(12, c.subLevel + 1)] ?? `${c.subLevel + 1}级`;
                return (
                  <Pressable
                    key={c.id}
                    onPress={() => {
                      setPromoSelected(prev => {
                        const next = new Set(prev);
                        if (next.has(c.id)) next.delete(c.id);
                        else next.add(c.id);
                        return next;
                      });
                    }}
                    style={{ borderWidth: 1.5, borderColor: isSelected ? '#A62121' : '#D1D1CF', backgroundColor: isSelected ? '#fff5f5' : '#fff', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}
                  >
                    {/* 复选框 */}
                    <View style={{ width: 20, height: 20, borderWidth: 1.5, borderColor: isSelected ? '#A62121' : '#ccc', backgroundColor: isSelected ? '#A62121' : '#fff', alignItems: 'center', justifyContent: 'center' }}>
                      {isSelected && <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>✓</Text>}
                    </View>
                    {/* 信息 */}
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#222' }}>{c.name}</Text>
                        <View style={{ backgroundColor: '#1D2D44', paddingHorizontal: 5, paddingVertical: 1 }}>
                          <Text style={{ color: '#fff', fontSize: 9 }}>{deptLabel}</Text>
                        </View>
                      </View>
                      <Text style={{ fontSize: 11, color: '#888' }}>
                        {currentLevelName} → <Text style={{ color: '#A62121', fontWeight: '600' }}>{nextLevelName}</Text>
                      </Text>
                      <Text style={{ fontSize: 10, color: '#7B5E2A', marginTop: 2 }}>✦ {c.reason}</Text>
                    </View>
                    {/* 能力值 */}
                    <View style={{ alignItems: 'flex-end', gap: 2 }}>
                      <Text style={{ fontSize: 10, color: '#555' }}>能力 {c.ability}</Text>
                      <Text style={{ fontSize: 10, color: '#555' }}>经验 {c.experience}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            {/* 底部按钮 */}
            <View style={{ padding: 14, gap: 8, borderTopWidth: 1, borderTopColor: '#F0F0F0' }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Pressable
                  onPress={handleAnnualPromoConfirm}
                  disabled={promoProcessing || promoSelected.size === 0}
                  style={{ flex: 2, backgroundColor: promoSelected.size === 0 ? '#ccc' : '#A62121', paddingVertical: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                    {promoProcessing ? '处理中…' : `批准晋升（${promoSelected.size}人）`}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => { setPromoSelected(new Set()); clearAnnualPromoCandidates(); }}
                  style={{ flex: 1, paddingVertical: 12, borderWidth: 1, borderColor: '#888', alignItems: 'center' }}
                >
                  <Text style={{ color: '#555', fontSize: 13 }}>暂不处理</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}
      {/* 年度晋升结果提示 */}
      {!!promoResult && (
        <View style={{ position: 'absolute', bottom: 32, left: 20, right: 20, backgroundColor: '#2A7A3B', padding: 14, alignItems: 'center', borderRadius: 4 }}>
          <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>{promoResult}</Text>
        </View>
      )}

      {/* 月度会议任务结算通知条 */}
      {!!meetingTaskFeedback && (
        <Pressable
          onPress={clearMeetingTaskFeedback}
          style={{ position: 'absolute', bottom: 32, left: 16, right: 16, backgroundColor: '#1D2D44', padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 4 }}
        >
          <Text style={{ color: '#fff', fontSize: 12, flex: 1, lineHeight: 18 }}>{meetingTaskFeedback}</Text>
          <Text style={{ color: '#a0b4cc', fontSize: 16 }}>×</Text>
        </Pressable>
      )}

      {/* 上级来访考察弹窗 */}
      {upperInspectEvent && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '90%' }}>
            {/* 标题 */}
            <View style={{
              backgroundColor: upperInspectEvent.result === 'excellent' ? '#1a4a2e' :
                upperInspectEvent.result === 'good' ? '#1D2D44' :
                upperInspectEvent.result === 'pass' ? '#7B5E2A' : '#7a1a1a',
              padding: 14,
            }}>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, letterSpacing: 2 }}>上级单位 · 来访考察</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, marginTop: 2 }}>
                {upperInspectEvent.result === 'excellent' ? '🏅' :
                  upperInspectEvent.result === 'good' ? '📋' :
                  upperInspectEvent.result === 'pass' ? '⚠️' : '🚨'} {upperInspectEvent.resultLabel}
              </Text>
            </View>
            {/* 考察官信息 */}
            <View style={{ padding: 14, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: '#F0F0F0' }}>
                <View style={{ width: 44, height: 44, backgroundColor: '#1D2D44', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: '#fff', fontSize: 22 }}>👔</Text>
                </View>
                <View>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: '#1D2D44' }}>{upperInspectEvent.inspectorName}</Text>
                  <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{upperInspectEvent.inspectorTitle}</Text>
                </View>
                <View style={{ marginLeft: 'auto' }}>
                  <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 8, paddingVertical: 3 }}>
                    <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '600' }}>考察重点：{upperInspectEvent.focusLabel}</Text>
                  </View>
                </View>
              </View>
              {/* 考察意见 */}
              <Text style={{ fontSize: 13, color: '#444', lineHeight: 20, paddingLeft: 4, borderLeftWidth: 2, borderLeftColor: upperInspectEvent.result === 'fail' ? '#A62121' : '#1D2D44' }}>
                {upperInspectEvent.comment}
              </Text>
              {/* 奖惩结果 */}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1, backgroundColor: upperInspectEvent.meritDelta >= 0 ? '#e8f5e9' : '#fff5f5', padding: 10, alignItems: 'center', borderWidth: 1, borderColor: upperInspectEvent.meritDelta >= 0 ? '#c8e6c9' : '#ffcdd2' }}>
                  <Text style={{ fontSize: 10, color: '#888' }}>政绩变动</Text>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: upperInspectEvent.meritDelta >= 0 ? '#2A7A3B' : '#A62121', marginTop: 2 }}>
                    {upperInspectEvent.meritDelta >= 0 ? '+' : ''}{upperInspectEvent.meritDelta}
                  </Text>
                </View>
                <View style={{ flex: 1, backgroundColor: upperInspectEvent.favorDelta >= 0 ? '#e8f5e9' : '#fff5f5', padding: 10, alignItems: 'center', borderWidth: 1, borderColor: upperInspectEvent.favorDelta >= 0 ? '#c8e6c9' : '#ffcdd2' }}>
                  <Text style={{ fontSize: 10, color: '#888' }}>上司好感</Text>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: upperInspectEvent.favorDelta >= 0 ? '#2A7A3B' : '#A62121', marginTop: 2 }}>
                    {upperInspectEvent.favorDelta >= 0 ? '+' : ''}{upperInspectEvent.favorDelta}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => clearUpperInspectEvent()}
                style={{ backgroundColor: '#1D2D44', paddingVertical: 12, alignItems: 'center', marginTop: 4 }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>收悉考察结果</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* ── 道德危机弹窗（纪检警告 / 纪检调查）── */}
      {moralCrisisEvent && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '90%', overflow: 'hidden' }}>
            <View style={{ backgroundColor: moralCrisisEvent.level === 'investigate' ? '#7a1a1a' : '#7B5E2A', padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, letterSpacing: 2 }}>纪律监察 · 预警通报</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, marginTop: 2 }}>
                {moralCrisisEvent.level === 'investigate' ? '🚨 纪检委立案调查' : '⚠️ 道德品行警示'}
              </Text>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              <Text style={{ fontSize: 13, color: '#444', lineHeight: 20, borderLeftWidth: 2, borderLeftColor: '#A62121', paddingLeft: 8 }}>
                {moralCrisisEvent.level === 'investigate'
                  ? '经群众举报，上级纪检委已对您展开正式调查。如不及时改正，将面临免职处分。请立即整顿工作作风，提升道德操守。'
                  : '您的道德声誉持续下滑，已引发上级关注。工作效率受到明显影响。请警惕，及时参与廉政学习，重树形象。'}
              </Text>
              <View style={{ backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#ffcdd2', padding: 10 }}>
                <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '600', textAlign: 'center' }}>
                  {moralCrisisEvent.level === 'investigate'
                    ? '当前道德值已低于 20 · 再降至 0 将被免职'
                    : '当前道德值低于 30 · 工作效率已降低至 70%'}
                </Text>
              </View>
              <Pressable
                onPress={() => clearMoralCrisisEvent()}
                style={{ backgroundColor: '#A62121', paddingVertical: 12, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>知晓，立即整改</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* ── 婚姻危机弹窗 ── */}
      {marriageCrisisEvent && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '90%', overflow: 'hidden' }}>
            <View style={{ backgroundColor: '#7B2A4A', padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, letterSpacing: 2 }}>家庭危机 · 婚姻预警</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, marginTop: 2 }}>💔 婚姻关系陷入危机</Text>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              <Text style={{ fontSize: 13, color: '#444', lineHeight: 20, borderLeftWidth: 2, borderLeftColor: '#7B2A4A', paddingLeft: 8 }}>
                因长期忙于政务，忽略家庭，配偶对您的信任与情感已降至冰点。家庭关系严重恶化，可能引发离婚危机。请尽快与家人沟通，约会修复感情。
              </Text>
              <View style={{ backgroundColor: '#fdf2f5', borderWidth: 1, borderColor: '#f5c6d3', padding: 10 }}>
                <Text style={{ fontSize: 12, color: '#7B2A4A', fontWeight: '600', textAlign: 'center' }}>
                  配偶关系值已降至 0 · 家庭幸福度持续影响道德值
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => { clearMarriageCrisisEvent(); router.push('/(app)/family'); }}
                  style={{ flex: 1, backgroundColor: '#7B2A4A', paddingVertical: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>前往家庭页修复</Text>
                </Pressable>
                <Pressable
                  onPress={() => clearMarriageCrisisEvent()}
                  style={{ flex: 1, backgroundColor: '#eee', paddingVertical: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#555', fontWeight: '600', fontSize: 13 }}>暂时忽视</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* ── 派系冲突事件弹窗 ── */}
      {factionConflictEvent && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '90%', overflow: 'hidden' }}>
            <View style={{ backgroundColor: '#4A2A7B', padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, letterSpacing: 2 }}>政治局势 · 派系冲突</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, marginTop: 2 }}>⚡ 派系严重失衡</Text>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <View style={{ flex: 1, backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#B0C8F0', padding: 10, alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, color: '#555' }}>改革派</Text>
                  <Text style={{ fontSize: 20, fontWeight: '700', color: '#1D2D44', marginTop: 2 }}>{factionConflictEvent.reformFaction}</Text>
                </View>
                <View style={{ flex: 1, backgroundColor: '#FFF3E0', borderWidth: 1, borderColor: '#FFD088', padding: 10, alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, color: '#555' }}>务实派</Text>
                  <Text style={{ fontSize: 20, fontWeight: '700', color: '#7B5E2A', marginTop: 2 }}>{factionConflictEvent.pragmaticFaction}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 13, color: '#444', lineHeight: 20, borderLeftWidth: 2, borderLeftColor: '#4A2A7B', paddingLeft: 8 }}>
                改革派与务实派声望差距过大，派系矛盾激化，内部冲突爆发。上级注意到您治下的政治生态失调，两派声望均受打击。
              </Text>
              <View style={{ backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#ffcdd2', padding: 10 }}>
                <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '600', textAlign: 'center' }}>
                  两派声望均 -10 · 政绩 -20
                </Text>
              </View>
              <Pressable
                onPress={() => clearFactionConflictEvent()}
                style={{ backgroundColor: '#4A2A7B', paddingVertical: 12, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>明白，平衡派系关系</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* ── 贪腐举报事件弹窗 ── */}
      {corruptionReportEvent && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '90%', overflow: 'hidden' }}>
            <View style={{ backgroundColor: '#7a1a1a', padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, letterSpacing: 2 }}>廉政监察 · 贪腐举报</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, marginTop: 2 }}>🔍 下属贪腐被举报</Text>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              <View style={{ backgroundColor: '#fff8f0', borderWidth: 1, borderColor: '#ffcc80', padding: 12, alignItems: 'center' }}>
                <Text style={{ fontSize: 18, marginBottom: 4 }}>👤</Text>
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#333' }}>{corruptionReportEvent.subName}</Text>
                <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>忠诚/廉洁过低，遭群众实名举报</Text>
              </View>
              <Text style={{ fontSize: 13, color: '#444', lineHeight: 20, borderLeftWidth: 2, borderLeftColor: '#A62121', paddingLeft: 8 }}>
                您下辖干部 {corruptionReportEvent.subName} 因廉政问题被群众实名举报，纪检部门已介入调查。此事件损害了您的政治形象与道德声誉。
              </Text>
              <View style={{ backgroundColor: '#fff5f5', borderWidth: 1, borderColor: '#ffcdd2', padding: 10 }}>
                <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '600', textAlign: 'center' }}>
                  道德值 -5 · 政绩 -15
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => { clearCorruptionReportEvent(); router.push('/(app)/subordinates'); }}
                  style={{ flex: 1, backgroundColor: '#7a1a1a', paddingVertical: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>处置干部</Text>
                </Pressable>
                <Pressable
                  onPress={() => clearCorruptionReportEvent()}
                  style={{ flex: 1, backgroundColor: '#eee', paddingVertical: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#555', fontWeight: '600', fontSize: 13 }}>暂不处理</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* ── 子女里程碑通知 ── */}
      {childMilestoneNotice && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', width: '88%', overflow: 'hidden' }}>
            <View style={{ backgroundColor: '#2A7A3B', padding: 14 }}>
              <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, letterSpacing: 2 }}>家庭喜报 · 子女成就</Text>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, marginTop: 2 }}>🎉 子女里程碑达成！</Text>
            </View>
            <View style={{ padding: 16, gap: 12 }}>
              {childMilestoneNotice.split('\n').map((line, i) => (
                <Text key={i} style={{ fontSize: 13, color: '#2A7A3B', lineHeight: 20, fontWeight: '600' }}>{line}</Text>
              ))}
              <Pressable
                onPress={() => clearChildMilestoneNotice()}
                style={{ backgroundColor: '#2A7A3B', paddingVertical: 12, alignItems: 'center', marginTop: 4 }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>为孩子感到自豪！</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* ── 新成就解锁弹窗（档案授勋式）── */}
      {newAchievementNotice && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: C.card, width: '88%', borderRadius: R.md, overflow: 'hidden', borderWidth: 1, borderColor: C.gold, ...SHADOW.lg }}>
            <View style={{ backgroundColor: C.navy, paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 2, borderBottomColor: C.gold }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ color: '#9FB5CC', fontSize: F.xs, letterSpacing: 2 }}>荣誉档案 · 授勋通知</Text>
                <SealBadge label="新解锁" tone="gold" />
              </View>
              <Text style={{ color: '#F0F4FA', fontSize: F.h3, fontWeight: F.black, marginTop: 6 }}>🎖️ 成就达成</Text>
            </View>
            <View style={{ padding: 16, gap: 10 }}>
              <Text style={{ fontSize: F.lg, fontWeight: F.bold, color: C.gold, lineHeight: 22 }}>{newAchievementNotice}</Text>
              <HairlineRule />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable
                  onPress={() => { clearNewAchievementNotice(); router.push('/(app)/achievements'); }}
                  style={{ flex: 1, backgroundColor: C.navy, paddingVertical: 11, borderRadius: R.xs, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontSize: F.base, fontWeight: F.bold }}>荣誉档案 ›</Text>
                </Pressable>
                <Pressable
                  onPress={() => clearNewAchievementNotice()}
                  style={{ flex: 1, borderWidth: 1, borderColor: C.border, paddingVertical: 11, borderRadius: R.xs, alignItems: 'center' }}
                >
                  <Text style={{ color: C.textSub, fontSize: F.base, fontWeight: F.medium }}>收下嘉奖</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* ── 游戏结束弹窗（道德值归零，被免职）── */}
      {isGameOver && (
        <View style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.85)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#111', width: '90%', overflow: 'hidden', borderWidth: 1, borderColor: '#333' }}>
            <View style={{ backgroundColor: '#1a0000', padding: 20, alignItems: 'center' }}>
              <Text style={{ fontSize: 48, marginBottom: 8 }}>⚖️</Text>
              <Text style={{ color: '#FF4444', fontWeight: '700', fontSize: 22, letterSpacing: 1 }}>仕途终结</Text>
              <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 4, letterSpacing: 2 }}>GAME OVER</Text>
            </View>
            <View style={{ padding: 20, gap: 14 }}>
              <Text style={{ fontSize: 14, color: '#ccc', lineHeight: 22, textAlign: 'center' }}>
                因道德操守严重败坏，您已被上级纪检委正式立案调查并宣布免职。{'\n'}
                这段政途就此画上句号。
              </Text>
              <View style={{ backgroundColor: '#1a0000', borderWidth: 1, borderColor: '#400', padding: 12 }}>
                <Text style={{ color: '#FF4444', fontSize: 12, textAlign: 'center', fontWeight: '600' }}>
                  道德值 = 0 · 被组织正式免职
                </Text>
              </View>
              {save && (
                <View style={{ backgroundColor: '#1a1a1a', padding: 12, gap: 6 }}>
                  <Text style={{ color: '#888', fontSize: 11 }}>
                    最终职位：{save.cityName} {RANK_CONFIG[save.rankLevel]?.name ?? '未知'}
                  </Text>
                  <Text style={{ color: '#888', fontSize: 11 }}>
                    在职天数：{save.gameDays} 天 · 政绩总计：{Math.round(save.meritPoints)}
                  </Text>
                </View>
              )}
              <Pressable
                onPress={async () => {
                  clearGameOver();
                  setIsRunning(false);
                  clearLocalSave();
                  await refreshSave();
                  router.replace('/(app)/character-create');
                }}
                style={{ backgroundColor: '#A62121', paddingVertical: 14, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, letterSpacing: 1 }}>接受处分，结束游戏</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* 新手引导浮层 */}
      <TutorialOverlay />

      {/* 教学提示弹窗 */}
      <TipModal />
    </View>
  );
}

