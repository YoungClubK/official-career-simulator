// 晋升结算页面 - 支持14级职位体系与随机换城市
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useGame } from '@/ctx/GameContext';
import { RANK_CONFIG, getRandomCityForRank, GAME_YEAR_DAYS } from '@/types/game';
import { initBossTasks, getFollowCandidates, refreshSubordinatesForNewPost, saveCareerRecord } from '@/db/gameApi';

// 进度条组件
function MeritBar({ current, required }: { current: number; required: number }) {
  const pct = Math.min(100, Math.round((current / Math.max(1, required)) * 100));
  const color = pct >= 100 ? '#2a7a3b' : pct >= 60 ? '#e67e22' : '#A62121';
  return (
    <View style={{ marginTop: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
        <Text style={{ fontSize: 10, color: '#888' }}>政绩进度</Text>
        <Text style={{ fontSize: 10, color, fontWeight: '700' }}>{current.toFixed(0)} / {required}</Text>
      </View>
      <View style={{ height: 6, backgroundColor: '#EDEBE6', borderRadius: 3 }}>
        <View style={{ width: `${pct}%`, height: 6, backgroundColor: color, borderRadius: 3 }} />
      </View>
      {pct < 100 && (
        <Text style={{ fontSize: 10, color: '#aaa', marginTop: 2 }}>
          还需 {Math.max(0, required - current).toFixed(0)} 政绩
        </Text>
      )}
    </View>
  );
}

// 各级直属上司姓名池
const BOSS_NAMES_BY_LEVEL: Record<number, string[]> = {
  1: ['王书记', '李书记', '张书记'],
  2: ['刘镇长', '陈镇长', '赵镇长'],
  3: ['孙县委书记', '钱县委书记', '王县委书记'],
  4: ['李县长', '赵县长', '周县长'],
  5: ['吴市委书记', '郑市委书记', '王市委书记'],
  6: ['张市委书记', '刘市委书记', '陈市委书记'],
  7: ['赵市长', '周市长', '钱市长'],
  8: ['孙省委书记', '李省委书记', '王省委书记'],
  9: ['张省委书记', '刘省委书记', '赵省委书记'],
  10: ['王省长', '李省长', '刘省长'],
  11: ['陈组织部长', '张组织部长', '王组织部长'],
  12: ['李总理', '王总理', '赵总理'],
  13: ['刘总理', '孙总理', '周总理'],
  14: ['中央政治局常委会', '党代会选举产生', '全国人大批准'],
  15: ['党章与人民', '党代会全体代表', '中央政治局'],
};

// 上司2/上司3姓名池（通用）
const BOSS2_NAMES: string[] = ['陈副手', '张副手', '刘协调', '王主任', '赵组织', '周纪委', '吴专委', '郑委员'];
const BOSS3_NAMES: string[] = ['钱书记', '孙组织', '李顾问', '胡秘书长', '许主任', '谢副长', '吕监委', '冯指导'];

function getRandomBoss(level: number): string {
  const pool = BOSS_NAMES_BY_LEVEL[level] ?? ['上级领导'];
  return pool[Math.floor(Math.random() * pool.length)];
}
function getRandomBoss2(): string { return BOSS2_NAMES[Math.floor(Math.random() * BOSS2_NAMES.length)]; }
function getRandomBoss3(): string { return BOSS3_NAMES[Math.floor(Math.random() * BOSS3_NAMES.length)]; }

export default function PromotionScreen() {
  const router = useRouter();
  const { save, updateGameSave, refreshSave } = useGame();
  const [confirmed, setConfirmed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [newCityName, setNewCityName] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  // 下属申请跟随弹窗状态
  const [followCandidates, setFollowCandidates] = useState<{ id: string; name: string; loyalty: number; appointedRole: string | null }[]>([]);
  const [followDecisions, setFollowDecisions] = useState<Record<string, boolean>>({});
  const [showFollowModal, setShowFollowModal] = useState(false);
  const [pendingCity, setPendingCity] = useState('');

  if (!save) return null;

  const currentRankConfig = RANK_CONFIG[save.rankLevel];
  const nextRankLevel = Math.min(15, save.rankLevel + 1);
  const nextRankConfig = RANK_CONFIG[nextRankLevel];
  const willChangeCity = nextRankConfig.randomCity;

  // 历史晋升次数（当前级别 - 1 即为已晋升次数）
  const promotionCount = save.rankLevel - 1;

  // ── 晋升总理需要领导人名单投票支持率 ≥ 65% ──
  const isPremierPromotion = save.rankLevel === 13;
  // ── 晋升总书记/国家主席需要党代会选举支持率 ≥ 75% ──
  const isChairmanPromotion = save.rankLevel === 14;
  const currentVoteSupport = save.voteSupport ?? 0;
  const PREMIER_VOTE_THRESHOLD = 65;
  const CHAIRMAN_VOTE_THRESHOLD = 75;
  // 投票冷却：每次发起投票后需间隔半年（GAME_YEAR_DAYS/2 天）才可重新发起
  const VOTE_COOLDOWN_DAYS = Math.ceil(GAME_YEAR_DAYS / 2);
  const lastVoteDay = save.lastVoteDay ?? 0;
  const voteCooldownRemaining = lastVoteDay > 0
    ? Math.max(0, VOTE_COOLDOWN_DAYS - (save.gameDays - lastVoteDay))
    : 0;
  const canLaunchVote = !isProcessing && voteCooldownRemaining === 0;

  const voteReady =
    (!isPremierPromotion || currentVoteSupport >= PREMIER_VOTE_THRESHOLD) &&
    (!isChairmanPromotion || currentVoteSupport >= CHAIRMAN_VOTE_THRESHOLD);

  const canPromote = save.isPromotionAvailable && save.rankLevel < 15 && voteReady;

  // 发起投票（总理投票 or 党代会选举，基于好感+派系+政绩计算支持率）
  const handleLaunchVote = async () => {
    if (!canLaunchVote) return;
    setIsProcessing(true);
    try {
      // 支持率计算：上司好感综合50% + 政绩达标30% + 派系均衡20%
      const favorScore = ((save.bossFavor + save.boss2Favor + save.boss3Favor) / 3 / 100) * 50;
      const meritScore = Math.min(30, (save.meritPoints / (currentRankConfig.requiredMerit || 1)) * 30);
      const factionBalance = Math.max(0, 20 - Math.abs(save.reformFaction - save.pragmaticFaction) * 0.4);
      const rawSupport = favorScore + meritScore + factionBalance;
      // 党代会选举扰动更小（±5），总理投票扰动 ±8
      const noiseRange = isChairmanPromotion ? 10 : 16;
      const noise = (Math.random() - 0.5) * noiseRange;
      const finalSupport = Math.min(99, Math.max(10, Math.round(rawSupport + noise)));
      await updateGameSave({ voteSupport: finalSupport, lastVoteDay: save.gameDays });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmPromotion = async () => {
    if (!canPromote || isProcessing) return;
    setIsProcessing(true);
    try {
      const assignedCity = willChangeCity
        ? getRandomCityForRank(nextRankLevel)
        : save.cityName;

      setNewCityName(assignedCity);

      const newBossName = getRandomBoss(nextRankLevel);

      // ── ① 先保存当前任期履历记录（晋升前）──
      if (save.userId) {
        const cityScore = Math.round(
          (save.cityGdp + save.cityLivelihood + save.cityEcology + save.cityBusiness) / 4
        );
        await saveCareerRecord(save.id, save.userId, {
          rankLevel: save.rankLevel,
          rankName: save.rankName,
          cityName: save.cityName,
          startedDay: save.lastRankDay > 0 ? save.lastRankDay : 1,
          endedDay: save.gameDays,
          meritTotal: Math.round(save.meritPoints),
          cityScore,
          eventCount: save.eventsThisYear,
        });
      }

      await updateGameSave({
        rankLevel: nextRankLevel,
        rankName: nextRankConfig.name,
        playerPosition: nextRankConfig.name,
        cityName: assignedCity,
        maxTenureYears: nextRankConfig.maxTenureYears,
        requiredMerit: nextRankConfig.requiredMerit,
        requiredTenureYears: nextRankConfig.requiredTenureYears,
        tenureYears: 0,
        tenureDays: 0,
        isPromotionAvailable: false,
        meritPoints: 0,
        bossName: newBossName,
        bossFavor: 50,
        boss2Name: getRandomBoss2(),
        boss2Favor: 50,
        boss3Name: getRandomBoss3(),
        boss3Favor: 50,
        cityGdp: 50,
        cityLivelihood: 50,
        cityEcology: 50,
        cityBusiness: 50,
        // 重置投票支持率，防止旧投票结果残留影响下一级别晋升
        voteSupport: 0,
        lastVoteDay: 0,
        // 记录本次晋升发生的游戏天（下一任期的起始天）
        lastRankDay: save.gameDays,
      });

      if (save.userId) {
        await initBossTasks(save.id, save.userId);
      }

      // 获取愿意跟随的下属候选人（忠诚≥70）
      const candidates = await getFollowCandidates(save.id);
      if (candidates.length > 0) {
        const decisions: Record<string, boolean> = {};
        candidates.forEach(c => { decisions[c.id] = false; });
        setFollowCandidates(candidates);
        setFollowDecisions(decisions);
        setPendingCity(assignedCity);
        setShowFollowModal(true);
      } else {
        // 无下属申请跟随，直接刷新队伍
        await refreshSubordinatesForNewPost(save.id, save.userId, nextRankLevel, assignedCity, []);
        await refreshSave();
        setConfirmed(true);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  /** 确认跟随弹窗后执行队伍刷新 */
  const handleFollowConfirm = async () => {
    const accepted = Object.entries(followDecisions).filter(([, v]) => v).map(([k]) => k);
    setShowFollowModal(false);
    setIsProcessing(true);
    try {
      await refreshSubordinatesForNewPost(save.id, save.userId, nextRankLevel, pendingCity, accepted);
      await refreshSave();
      setConfirmed(true);
    } finally {
      setIsProcessing(false);
    }
  };

  const effectiveTenureReq = save.isExcellentRank
    ? Math.ceil(currentRankConfig.requiredTenureYears / 2)
    : currentRankConfig.requiredTenureYears;

  const factors = [
    {
      label: '任职年限',
      met: save.tenureYears >= effectiveTenureReq,
      desc: `${save.tenureYears}年 / 要求${effectiveTenureReq}年${save.isExcellentRank ? '（优秀减半）' : ''}`,
    },
    {
      label: '政绩积累',
      met: save.meritPoints >= currentRankConfig.requiredMerit,
      desc: `${save.meritPoints.toFixed(0)} / ${currentRankConfig.requiredMerit}`,
    },
    {
      label: '考评等级',
      met: save.assessmentGrade === '优秀' || save.assessmentGrade === '良好',
      desc: save.assessmentGrade,
    },
    {
      label: '道德操守',
      met: save.moralValue >= 40,
      desc: `道德值 ${save.moralValue}${save.moralValue < 40 ? ' (需≥40)' : ''}`,
    },
    {
      label: '直属上司好感',
      met: save.bossFavor >= 50,
      desc: `好感度 ${save.bossFavor}`,
    },
    {
      label: '二级上司好感',
      met: save.boss2Favor >= 40,
      desc: `${save.boss2Name} ${save.boss2Favor}${save.boss2Favor < 40 ? ' (需≥40)' : ''}`,
    },
    {
      label: '三级上司好感',
      met: save.boss3Favor >= 40,
      desc: `${save.boss3Name} ${save.boss3Favor}${save.boss3Favor < 40 ? ' (需≥40)' : ''}`,
    },
    {
      label: '派系平衡',
      met: Math.abs(save.reformFaction - save.pragmaticFaction) <= 40,
      desc: `改革${save.reformFaction} / 务实${save.pragmaticFaction}`,
    },
    // 晋升总理特殊条件：领导人名单投票支持率 ≥ 65%
    ...(isPremierPromotion ? [{
      label: '领导人名单投票',
      met: currentVoteSupport >= PREMIER_VOTE_THRESHOLD,
      desc: currentVoteSupport > 0
        ? `当前支持率 ${currentVoteSupport}%${currentVoteSupport >= PREMIER_VOTE_THRESHOLD ? ' ✓' : `（需≥${PREMIER_VOTE_THRESHOLD}%）`}`
        : '尚未发起投票',
    }] : []),
    // 晋升总书记/主席特殊条件：党代会选举支持率 ≥ 75%
    ...(isChairmanPromotion ? [{
      label: '党代会选举投票',
      met: currentVoteSupport >= CHAIRMAN_VOTE_THRESHOLD,
      desc: currentVoteSupport > 0
        ? `当前支持率 ${currentVoteSupport}%${currentVoteSupport >= CHAIRMAN_VOTE_THRESHOLD ? ' ✓' : `（需≥${CHAIRMAN_VOTE_THRESHOLD}%）`}`
        : '尚未发起党代会选举',
    }] : []),
  ];

  // 晋升路径（全15级）
  const RANK_LEVELS = Object.entries(RANK_CONFIG).map(([k, v]) => ({ level: Number(k), name: v.name }));

  // 下一级城市类型说明
  const nextCityTypeLabel: Record<number, string> = {
    1: '乡镇政府', 2: '乡镇政府', 3: '乡镇政府',
    4: '县级市政府', 5: '县级市政府', 6: '县级市委',
    7: '地级市政府', 8: '地级市政府', 9: '地级市委',
    10: '省级政府', 11: '省级党委', 12: '中央国务院',
    13: '中央国务院', 14: '国务院总理', 15: '中共中央·国家最高领导核心',
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#C82829" />

      <View style={{ backgroundColor: '#A62121', paddingTop: 52, paddingBottom: 16, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
          <Text style={{ color: '#ffcdd2', fontSize: 22 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#ffcdd2', fontSize: 10, letterSpacing: 2 }}>组织部</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>晋升申请</Text>
          <Text style={{ color: '#ffcdd2', fontSize: 9, marginTop: 1 }}>{save.rankName} · {save.cityName}</Text>
        </View>
        {promotionCount > 0 && (
          <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 4 }}>
            <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>已晋升 {promotionCount} 次</Text>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }} showsVerticalScrollIndicator={false}>

        {confirmed ? (
          /* 晋升成功界面 */
          <View style={{ alignItems: 'center', paddingVertical: 32 }}>
            <View style={{ width: 120, height: 120, borderRadius: 60, borderWidth: 4, borderColor: '#A62121', alignItems: 'center', justifyContent: 'center', marginBottom: 24 }}>
              <Text style={{ fontSize: 28, color: '#A62121', fontWeight: '700' }}>晋升</Text>
              <Text style={{ fontSize: 14, color: '#A62121', fontWeight: '600' }}>令</Text>
            </View>

            <Text style={{ fontSize: 22, fontWeight: '700', color: '#222', letterSpacing: 2, marginBottom: 8 }}>恭喜晋升！</Text>
            <Text style={{ fontSize: 17, color: '#A62121', fontWeight: '700', marginBottom: 4 }}>{nextRankConfig.name}</Text>

            {willChangeCity ? (
              <View style={{ backgroundColor: '#fff3cd', borderWidth: 1, borderColor: '#A62121', paddingHorizontal: 16, paddingVertical: 8, marginBottom: 8 }}>
                <Text style={{ color: '#A62121', fontSize: 13, fontWeight: '600', textAlign: 'center' }}>
                  📍 调任 → {newCityName || save.cityName}
                </Text>
              </View>
            ) : (
              <Text style={{ fontSize: 12, color: '#888', marginBottom: 8 }}>管辖地区：{save.cityName}</Text>
            )}

            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, width: '100%', marginBottom: 20 }}>
              <Text style={{ fontSize: 12, color: '#555', lineHeight: 20, textAlign: 'center' }}>
                您已成功晋升至{nextRankConfig.name}，{'\n'}
                {nextRankConfig.department}，{'\n'}
                任期重新计算，政绩积累清零，请继续努力再创佳绩！
              </Text>
            </View>

            <Pressable
              onPress={() => router.replace('/(app)/home')}
              style={{ backgroundColor: '#A62121', paddingHorizontal: 40, paddingVertical: 14, width: '100%', alignItems: 'center' }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, letterSpacing: 2 }}>开始新任期</Text>
            </Pressable>
          </View>
        ) : (
          <>
            {/* 仕途进度 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>仕途晋升路径</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  {RANK_LEVELS.map((r, idx) => {
                    const isCurrent = r.level === save.rankLevel;
                    const isPast = r.level < save.rankLevel;
                    const isNext = r.level === nextRankLevel;
                    return (
                      <View key={r.level} style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={{
                          paddingHorizontal: 8, paddingVertical: 5, alignItems: 'center',
                          backgroundColor: isCurrent ? '#A62121' : isPast ? '#1D2D44' : isNext ? '#fff3cd' : '#F4F4F0',
                          borderWidth: isNext ? 1 : 0, borderColor: '#A62121',
                        }}>
                          <Text style={{ fontSize: 8, color: isCurrent || isPast ? '#fff' : isNext ? '#A62121' : '#aaa', fontWeight: '600' }}>
                            {r.name}
                          </Text>
                        </View>
                        {idx < RANK_LEVELS.length - 1 && (
                          <Text style={{ color: '#CCC', fontSize: 10, marginHorizontal: 2 }}>›</Text>
                        )}
                      </View>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {/* 政绩缺口进度条 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 8 }}>政绩达标状态</Text>
              <MeritBar current={save.meritPoints} required={currentRankConfig.requiredMerit} />
            </View>

            {/* 晋升资格审核 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>晋升资格审核</Text>
              {factors.map((factor, idx) => (
                <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: idx < factors.length - 1 ? 1 : 0, borderBottomColor: '#F0EEEA' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: factor.met ? '#2a7a3b' : '#D9D9D9', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{factor.met ? '✓' : '×'}</Text>
                    </View>
                    <Text style={{ fontSize: 13, color: '#222', fontWeight: '600' }}>{factor.label}</Text>
                  </View>
                  <Text style={{ fontSize: 11, color: factor.met ? '#2a7a3b' : '#A62121', maxWidth: 160, textAlign: 'right' }}>{factor.desc}</Text>
                </View>
              ))}
            </View>

            {/* 晋升详情 + 预览 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>晋升详情</Text>
                <Pressable onPress={() => setShowPreview(v => !v)}
                  style={{ borderWidth: 1, borderColor: '#A62121', paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ fontSize: 10, color: '#A62121', fontWeight: '600' }}>
                    {showPreview ? '收起预览' : '晋升预览'}
                  </Text>
                </Pressable>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <View style={{ flex: 1, padding: 12, borderWidth: 1, borderColor: '#D9D9D9', alignItems: 'center' }}>
                  <Text style={{ fontSize: 9, color: '#888', marginBottom: 4 }}>当前职级</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#888', textAlign: 'center' }}>{save.rankName}</Text>
                  <Text style={{ fontSize: 9, color: '#aaa', marginTop: 3 }}>{save.cityName}</Text>
                </View>
                <Text style={{ fontSize: 20, color: '#A62121', fontWeight: '700' }}>›</Text>
                <View style={{ flex: 1, padding: 12, borderWidth: 2, borderColor: '#A62121', alignItems: 'center' }}>
                  <Text style={{ fontSize: 9, color: '#A62121', marginBottom: 4 }}>晋升至</Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#A62121', textAlign: 'center' }}>{nextRankConfig.name}</Text>
                  <Text style={{ fontSize: 9, color: '#A62121', marginTop: 3 }}>
                    {willChangeCity ? '🎲 随机调任新城市' : save.cityName}
                  </Text>
                </View>
              </View>

              {/* 晋升预览面板 */}
              {showPreview && (
                <View style={{ backgroundColor: '#FFF8F8', borderWidth: 1, borderColor: '#FFCDD2', padding: 12, marginTop: 4, gap: 6 }}>
                  <Text style={{ fontSize: 11, color: '#A62121', fontWeight: '700', letterSpacing: 1, marginBottom: 4 }}>▎下一级预览</Text>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#555' }}>职级名称</Text>
                    <Text style={{ fontSize: 11, color: '#222', fontWeight: '600' }}>{nextRankConfig.name}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#555' }}>所属机构</Text>
                    <Text style={{ fontSize: 11, color: '#222', fontWeight: '600' }}>{nextCityTypeLabel[nextRankLevel] ?? '未知'}</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#555' }}>调任情况</Text>
                    <Text style={{ fontSize: 11, color: willChangeCity ? '#A62121' : '#2a7a3b', fontWeight: '600' }}>
                      {willChangeCity ? '随机调任新城市' : '留任原地'}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#555' }}>新任期年限</Text>
                    <Text style={{ fontSize: 11, color: '#222', fontWeight: '600' }}>{nextRankConfig.maxTenureYears} 年</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#555' }}>所需政绩</Text>
                    <Text style={{ fontSize: 11, color: '#222', fontWeight: '600' }}>{nextRankConfig.requiredMerit} 分</Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 11, color: '#555' }}>所需任期</Text>
                    <Text style={{ fontSize: 11, color: '#222', fontWeight: '600' }}>{nextRankConfig.requiredTenureYears} 年</Text>
                  </View>
                  <View style={{ backgroundColor: '#FFF3CD', padding: 8, marginTop: 4 }}>
                    <Text style={{ fontSize: 10, color: '#7d4e00', lineHeight: 16 }}>
                      {willChangeCity
                        ? '晋升后将调任新城市，城市指数重置为50，上司关系将随机刷新。'
                        : '晋升后任期重新计算，上司关系将随机刷新，需重新积累政绩。'}
                    </Text>
                  </View>
                </View>
              )}

              {!showPreview && (
                <View style={{ backgroundColor: '#F4F4F0', borderWidth: 1, borderColor: '#EDEBE6', padding: 10 }}>
                  <Text style={{ fontSize: 11, color: '#555', lineHeight: 18 }}>
                    {willChangeCity
                      ? '⚠️ 晋升至此级别将随机调任至新城市，城市指数重置为50，任期重新计算。'
                      : '晋升后任期将重新计算，上司关系将重置，需继续积累政绩。'}
                  </Text>
                </View>
              )}
            </View>

            {/* 晋升历史记录 */}
            {promotionCount > 0 && (
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 10 }}>晋升历史</Text>
                {Array.from({ length: promotionCount }, (_, i) => {
                  const fromLevel = i + 1;
                  const toLevel = i + 2;
                  const fromConfig = RANK_CONFIG[fromLevel];
                  const toConfig = RANK_CONFIG[toLevel];
                  return (
                    <View key={i} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: i < promotionCount - 1 ? 1 : 0, borderBottomColor: '#F0EEEA', gap: 8 }}>
                      <View style={{ width: 20, height: 20, backgroundColor: '#1D2D44', alignItems: 'center', justifyContent: 'center' }}>
                        <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>✓</Text>
                      </View>
                      <Text style={{ flex: 1, fontSize: 12, color: '#555' }}>
                        {fromConfig?.name ?? `${fromLevel}级`} → {toConfig?.name ?? `${toLevel}级`}
                      </Text>
                      <Text style={{ fontSize: 10, color: '#aaa' }}>第{i + 1}次晋升</Text>
                    </View>
                  );
                })}
              </View>
            )}

            {/* 晋升总理 — 领导人名单投票支持率模块 */}
            {isPremierPromotion && (
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: currentVoteSupport >= PREMIER_VOTE_THRESHOLD ? '#2a7a3b' : '#A62121', padding: 14, gap: 10 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>🗳️ 领导人名单投票（晋升总理专项）</Text>
                <Text style={{ fontSize: 11, color: '#666', lineHeight: 17 }}>
                  晋升国务院总理须经全国人民代表大会领导人名单投票，支持率达{PREMIER_VOTE_THRESHOLD}%以上方可通过。支持率受上司好感度、派系平衡、政绩综合影响。
                </Text>
                {/* 支持率进度条 */}
                {currentVoteSupport > 0 && (
                  <View style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 10, color: '#888' }}>当前支持率</Text>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: currentVoteSupport >= PREMIER_VOTE_THRESHOLD ? '#2a7a3b' : '#A62121' }}>
                        {currentVoteSupport}% / 需 {PREMIER_VOTE_THRESHOLD}%
                      </Text>
                    </View>
                    <View style={{ height: 8, backgroundColor: '#E0E0E0', borderRadius: 4 }}>
                      <View style={{ width: `${Math.min(100, currentVoteSupport)}%`, height: 8, backgroundColor: currentVoteSupport >= PREMIER_VOTE_THRESHOLD ? '#2a7a3b' : '#A62121', borderRadius: 4 }} />
                    </View>
                    {currentVoteSupport >= PREMIER_VOTE_THRESHOLD && (
                      <Text style={{ fontSize: 10, color: '#2a7a3b', fontWeight: '600' }}>✅ 投票通过！支持率达标，可申请晋升</Text>
                    )}
                    {currentVoteSupport < PREMIER_VOTE_THRESHOLD && (
                      <Text style={{ fontSize: 10, color: '#A62121' }}>支持率不足，需提升上司好感度及政绩后重新发起投票</Text>
                    )}
                  </View>
                )}
                <Pressable
                  onPress={handleLaunchVote}
                  disabled={!canLaunchVote}
                  style={{ backgroundColor: !canLaunchVote ? '#aaa' : '#1D2D44', paddingVertical: 11, alignItems: 'center' }}
                >
                  {isProcessing ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <ActivityIndicator size="small" color="#fff" />
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>投票统计中…</Text>
                    </View>
                  ) : voteCooldownRemaining > 0 ? (
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                      冷却中，还需 {voteCooldownRemaining} 天可重新发起
                    </Text>
                  ) : (
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                      {currentVoteSupport > 0 ? '🔄 重新发起投票' : '🗳️ 发起领导人名单投票'}
                    </Text>
                  )}
                </Pressable>
              </View>
            )}

            {/* 晋升总书记/主席 — 党代会选举支持率模块 */}
            {isChairmanPromotion && (
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: currentVoteSupport >= CHAIRMAN_VOTE_THRESHOLD ? '#2a7a3b' : '#8B1A1A', padding: 14, gap: 10 }}>
                <Text style={{ fontSize: 11, color: '#8B1A1A', fontWeight: '700', letterSpacing: 2 }}>🏯 党代会选举（晋升总书记/主席专项）</Text>
                <Text style={{ fontSize: 11, color: '#666', lineHeight: 17 }}>
                  晋升总书记/国家主席须经中共党代会全体代表投票选举，支持率须达{CHAIRMAN_VOTE_THRESHOLD}%以上。选举结果受政治局常委好感、派系格局及历史功绩综合影响。
                </Text>
                {/* 选举支持率进度条 */}
                {currentVoteSupport > 0 && (
                  <View style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 10, color: '#888' }}>党代会支持率</Text>
                      <Text style={{ fontSize: 10, fontWeight: '700', color: currentVoteSupport >= CHAIRMAN_VOTE_THRESHOLD ? '#2a7a3b' : '#8B1A1A' }}>
                        {currentVoteSupport}% / 需 {CHAIRMAN_VOTE_THRESHOLD}%
                      </Text>
                    </View>
                    <View style={{ height: 8, backgroundColor: '#E0E0E0', borderRadius: 4 }}>
                      <View style={{ width: `${Math.min(100, currentVoteSupport)}%`, height: 8, backgroundColor: currentVoteSupport >= CHAIRMAN_VOTE_THRESHOLD ? '#2a7a3b' : '#8B1A1A', borderRadius: 4 }} />
                    </View>
                    {currentVoteSupport >= CHAIRMAN_VOTE_THRESHOLD && (
                      <Text style={{ fontSize: 10, color: '#2a7a3b', fontWeight: '600' }}>✅ 党代会选举通过！支持率达标，可就任最高领导职务</Text>
                    )}
                    {currentVoteSupport < CHAIRMAN_VOTE_THRESHOLD && (
                      <Text style={{ fontSize: 10, color: '#8B1A1A' }}>支持率不足，需巩固党内支持、提升政绩后重新发起选举</Text>
                    )}
                  </View>
                )}
                <Pressable
                  onPress={handleLaunchVote}
                  disabled={!canLaunchVote}
                  style={{ backgroundColor: !canLaunchVote ? '#aaa' : '#8B1A1A', paddingVertical: 11, alignItems: 'center' }}
                >
                  {isProcessing ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <ActivityIndicator size="small" color="#fff" />
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>选举统计中…</Text>
                    </View>
                  ) : voteCooldownRemaining > 0 ? (
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                      冷却中，还需 {voteCooldownRemaining} 天可重新发起
                    </Text>
                  ) : (
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                      {currentVoteSupport > 0 ? '🔄 重新发起党代会选举' : '🏯 发起党代会全体选举'}
                    </Text>
                  )}
                </Pressable>
              </View>
            )}

            {/* 操作按钮 */}
            {canPromote ? (
              <Pressable
                onPress={handleConfirmPromotion}
                disabled={isProcessing}
                style={{ backgroundColor: isProcessing ? '#aaa' : '#A62121', paddingVertical: 16, alignItems: 'center' }}
              >
                {isProcessing ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <ActivityIndicator size="small" color="#fff" />
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>正在办理调令…</Text>
                  </View>
                ) : (
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16, letterSpacing: 2 }}>确认晋升</Text>
                )}
              </Pressable>
            ) : (
              <View style={{ backgroundColor: '#EDEBE6', paddingVertical: 16, alignItems: 'center' }}>
                <Text style={{ color: '#888', fontWeight: '700', fontSize: 14, letterSpacing: 1 }}>
                  {isChairmanPromotion && currentVoteSupport < CHAIRMAN_VOTE_THRESHOLD
                    ? (currentVoteSupport > 0 ? `党代会支持率 ${currentVoteSupport}%，未达 ${CHAIRMAN_VOTE_THRESHOLD}%` : '需先发起党代会全体选举')
                    : isPremierPromotion && currentVoteSupport < PREMIER_VOTE_THRESHOLD
                      ? (currentVoteSupport > 0 ? `投票支持率 ${currentVoteSupport}%，未达 ${PREMIER_VOTE_THRESHOLD}%` : '需先发起领导人名单投票')
                      : '条件未满足，暂无法晋升'}
                </Text>
                <Text style={{ color: '#aaa', fontSize: 11, marginTop: 6 }}>继续推进时间，积累政绩和任职年限</Text>
              </View>
            )}

            <Pressable
              onPress={() => router.back()}
              style={{ borderWidth: 1, borderColor: '#CCC', paddingVertical: 12, alignItems: 'center', backgroundColor: '#fff', marginBottom: 8 }}
            >
              <Text style={{ color: '#555', fontSize: 14 }}>返回</Text>
            </Pressable>
          </>
        )}
      </ScrollView>

      {/* ── 下属跟随申请弹窗 ── */}
      {showFollowModal && (
        <View style={{
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', alignItems: 'center', padding: 24,
        }}>
          <View style={{ backgroundColor: '#fff', width: '100%', borderWidth: 2, borderColor: '#A62121' }}>
            {/* 弹窗标题 */}
            <View style={{ backgroundColor: '#A62121', paddingVertical: 12, paddingHorizontal: 16 }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15, letterSpacing: 1 }}>📋 下属申请随同调任</Text>
              <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, marginTop: 2 }}>
                以下下属忠诚度较高，申请随您调任至 {pendingCity}
              </Text>
            </View>

            <View style={{ padding: 16, gap: 10 }}>
              {followCandidates.map(c => (
                <View key={c.id} style={{
                  flexDirection: 'row', alignItems: 'center', gap: 10,
                  borderWidth: 1, borderColor: followDecisions[c.id] ? '#A62121' : '#D9D9D9',
                  backgroundColor: followDecisions[c.id] ? '#FFF5F5' : '#FAFAFA',
                  padding: 12,
                }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#222' }}>{c.name}</Text>
                    <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
                      {c.appointedRole ?? '下属'} · 忠诚度 {c.loyalty}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setFollowDecisions(prev => ({ ...prev, [c.id]: !prev[c.id] }))}
                    style={{
                      borderWidth: 1,
                      borderColor: followDecisions[c.id] ? '#A62121' : '#999',
                      paddingHorizontal: 14, paddingVertical: 7,
                      backgroundColor: followDecisions[c.id] ? '#A62121' : '#fff',
                    }}
                  >
                    <Text style={{ color: followDecisions[c.id] ? '#fff' : '#555', fontSize: 12, fontWeight: '600' }}>
                      {followDecisions[c.id] ? '✓ 同意' : '同意'}
                    </Text>
                  </Pressable>
                </View>
              ))}

              <Text style={{ fontSize: 11, color: '#888', lineHeight: 17, marginTop: 4 }}>
                * 同意跟随的下属将随您一同调任，不同意者将留任原地或另行分配。
              </Text>

              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Pressable
                  onPress={() => {
                    const none: Record<string, boolean> = {};
                    followCandidates.forEach(c => { none[c.id] = false; });
                    setFollowDecisions(none);
                    void handleFollowConfirm();
                  }}
                  style={{ flex: 1, borderWidth: 1, borderColor: '#999', paddingVertical: 12, alignItems: 'center', backgroundColor: '#fff' }}
                >
                  <Text style={{ color: '#555', fontSize: 13, fontWeight: '600' }}>全部婉拒</Text>
                </Pressable>
                <Pressable
                  onPress={handleFollowConfirm}
                  style={{ flex: 2, backgroundColor: '#A62121', paddingVertical: 12, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700', letterSpacing: 1 }}>确认并完成晋升</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
