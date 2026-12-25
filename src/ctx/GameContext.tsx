// 游戏状态Context管理
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ExchangeOfficer } from '@/db/gameApi';
import { supabase } from '@/client/supabase';
import { addNewCases, archiveCalendarEntry, calibrateLedgerBalance, recordFundChange, autoGrowSecretaryAbility, calcMonthlyTax, checkAndGrantAchievements, checkCorruptionReport, clearAchievementCache, completeBuildProjects, execDeptAutoActions, expireOverdueBossTasks, generateAnnualRankReport, generateExchangeOfficer, generateMonthlyEnterprises, generateMonthlyReports, generatePetitionEvent, getAnnualPromoEligible, getCareerRecords, getChildrenAvgScore, getOrCreateSave, getSubordinatePromotionCount, getSubordinates, getUnreadReports, growPopulation, hasChildMilestoneRewarded, markChildMilestoneRewarded, processFinanceMonth, resolveMeetingTasks, runAnnualSubAssessment, supplementSubordinates, triggerSubVisit, updateSave } from '@/db/gameApi';
import type { MonthlyReport, PlayerSave } from '@/types/game';
import { GAME_YEAR_DAYS, gameDaysToDate, getRandomMinistry, RANK_CONFIG } from '@/types/game';

export interface AnnualPromoCandidate {
  id: string; name: string; subLevel: number;
  ability: number; experience: number;
  appointedDept: string | null; deptPosition: string; reason: string;
}

export interface UpperInspectEvent {
  inspectorName: string;
  inspectorTitle: string;
  focus: 'gdp' | 'livelihood' | 'ecology' | 'business' | 'security' | 'overall';
  focusLabel: string;
  result: 'excellent' | 'good' | 'pass' | 'fail';
  resultLabel: string;
  meritDelta: number;
  favorDelta: number;
  comment: string;
}

// 婚姻危机事件
export interface MarriageCrisisEvent {
  spouseName: string;
}

// 道德危机（纪检调查）事件
export interface MoralCrisisEvent {
  level: 'warning' | 'investigate'; // warning=<30警告, investigate=<20纪检介入
}

// 派系冲突事件
export interface FactionConflictEvent {
  reformFaction: number;
  pragmaticFaction: number;
}

// 贪腐举报事件
export interface CorruptionReportEvent {
  subName: string;
}

// ── SaveContext：高频更新（每 tick 更新 save 数据） ──
interface SaveContextType {
  save: PlayerSave | null;
  isLoading: boolean;
  refreshSave: () => Promise<void>;
  updateGameSave: (updates: Parameters<typeof updateSave>[1]) => Promise<void>;
  spendFund: (cost: number, title: string, extra?: Parameters<typeof updateSave>[1], category?: 'current' | 'capital', budgetClass?: 'recurring' | 'special') => Promise<boolean>;
}

// ── GameControlContext：低频更新（定时器控制 + 所有事件弹窗） ──
interface GameControlContextType {
  timeGranularity: '天' | '周' | '月';
  isRunning: boolean;
  annualRankNotice: { pct: number; isExcellent: boolean } | null;
  clearAnnualRankNotice: () => void;
  unreadReports: MonthlyReport[];
  clearUnreadReports: () => void;
  personnelReviewPending: boolean;
  clearPersonnelReview: () => void;
  exchangeOfficer: ExchangeOfficer | null;
  clearExchangeOfficer: () => void;
  annualPromoCandidates: AnnualPromoCandidate[];
  clearAnnualPromoCandidates: () => void;
  upperInspectEvent: UpperInspectEvent | null;
  clearUpperInspectEvent: () => void;
  meetingTaskFeedback: string | null;
  clearMeetingTaskFeedback: () => void;
  moralCrisisEvent: MoralCrisisEvent | null;
  clearMoralCrisisEvent: () => void;
  marriageCrisisEvent: MarriageCrisisEvent | null;
  clearMarriageCrisisEvent: () => void;
  factionConflictEvent: FactionConflictEvent | null;
  clearFactionConflictEvent: () => void;
  corruptionReportEvent: CorruptionReportEvent | null;
  clearCorruptionReportEvent: () => void;
  isGameOver: boolean;
  clearGameOver: () => void;
  childMilestoneNotice: string | null;
  clearChildMilestoneNotice: () => void;
  newAchievementNotice: string | null;
  clearNewAchievementNotice: () => void;
  setTimeGranularity: (g: '天' | '周' | '月') => void;
  setIsRunning: (v: boolean) => void;
  advanceTime: () => Promise<void>;
}

// 合并类型（向下兼容 useGame()）
interface GameContextType extends SaveContextType, GameControlContextType {}

const SaveContext = createContext<SaveContextType>({
  save: null,
  isLoading: true,
  refreshSave: async () => {},
  updateGameSave: async () => {},
  spendFund: async () => false,
});

const GameControlContext = createContext<GameControlContextType>({
  timeGranularity: '月',
  isRunning: false,
  annualRankNotice: null,
  clearAnnualRankNotice: () => {},
  unreadReports: [],
  clearUnreadReports: () => {},
  personnelReviewPending: false,
  clearPersonnelReview: () => {},
  exchangeOfficer: null,
  clearExchangeOfficer: () => {},
  annualPromoCandidates: [],
  clearAnnualPromoCandidates: () => {},
  upperInspectEvent: null,
  clearUpperInspectEvent: () => {},
  meetingTaskFeedback: null,
  clearMeetingTaskFeedback: () => {},
  moralCrisisEvent: null,
  clearMoralCrisisEvent: () => {},
  marriageCrisisEvent: null,
  clearMarriageCrisisEvent: () => {},
  factionConflictEvent: null,
  clearFactionConflictEvent: () => {},
  corruptionReportEvent: null,
  clearCorruptionReportEvent: () => {},
  isGameOver: false,
  clearGameOver: () => {},
  childMilestoneNotice: null,
  clearChildMilestoneNotice: () => {},
  newAchievementNotice: null,
  clearNewAchievementNotice: () => {},
  setTimeGranularity: () => {},
  setIsRunning: () => {},
  advanceTime: async () => {},
});

// 保留旧 GameContext（合并两个 context 供 useGame 使用）
const GameContext = createContext<GameContextType>({
  save: null,
  isLoading: true,
  timeGranularity: '月',
  isRunning: false,
  annualRankNotice: null,
  clearAnnualRankNotice: () => {},
  unreadReports: [],
  clearUnreadReports: () => {},
  personnelReviewPending: false,
  clearPersonnelReview: () => {},
  exchangeOfficer: null,
  clearExchangeOfficer: () => {},
  annualPromoCandidates: [],
  clearAnnualPromoCandidates: () => {},
  upperInspectEvent: null,
  clearUpperInspectEvent: () => {},
  meetingTaskFeedback: null,
  clearMeetingTaskFeedback: () => {},
  moralCrisisEvent: null,
  clearMoralCrisisEvent: () => {},
  marriageCrisisEvent: null,
  clearMarriageCrisisEvent: () => {},
  factionConflictEvent: null,
  clearFactionConflictEvent: () => {},
  corruptionReportEvent: null,
  clearCorruptionReportEvent: () => {},
  isGameOver: false,
  clearGameOver: () => {},
  childMilestoneNotice: null,
  clearChildMilestoneNotice: () => {},
  newAchievementNotice: null,
  clearNewAchievementNotice: () => {},
  setTimeGranularity: () => {},
  setIsRunning: () => {},
  advanceTime: async () => {},
  refreshSave: async () => {},
  updateGameSave: async () => {},
  spendFund: async () => false,
});

export function GameProvider({ children }: { children: React.ReactNode }) {
  const [save, setSave] = useState<PlayerSave | null>(null);
  const [newAchievementNotice, setNewAchievementNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [timeGranularity, setTimeGranularity] = useState<'天' | '周' | '月'>('月');
  const [isRunning, setIsRunning] = useState(false);
  const [annualRankNotice, setAnnualRankNotice] = useState<{ pct: number; isExcellent: boolean } | null>(null);
  const [unreadReports, setUnreadReports] = useState<MonthlyReport[]>([]);
  const [personnelReviewPending, setPersonnelReviewPending] = useState(false);
  const [exchangeOfficer, setExchangeOfficer] = useState<ExchangeOfficer | null>(null);
  const [annualPromoCandidates, setAnnualPromoCandidates] = useState<AnnualPromoCandidate[]>([]);
  const [upperInspectEvent, setUpperInspectEvent] = useState<UpperInspectEvent | null>(null);
  const upperInspectRef = useRef<UpperInspectEvent | null>(null);
  useEffect(() => { upperInspectRef.current = upperInspectEvent; }, [upperInspectEvent]);
  const [meetingTaskFeedback, setMeetingTaskFeedback] = useState<string | null>(null);
  const exchangeOfficerRef = useRef<ExchangeOfficer | null>(null);
  useEffect(() => { exchangeOfficerRef.current = exchangeOfficer; }, [exchangeOfficer]);
  // 新增事件状态
  const [moralCrisisEvent, setMoralCrisisEvent] = useState<MoralCrisisEvent | null>(null);
  const [marriageCrisisEvent, setMarriageCrisisEvent] = useState<MarriageCrisisEvent | null>(null);
  const [factionConflictEvent, setFactionConflictEvent] = useState<FactionConflictEvent | null>(null);
  const [corruptionReportEvent, setCorruptionReportEvent] = useState<CorruptionReportEvent | null>(null);
  const [isGameOver, setIsGameOver] = useState(false);
  const [childMilestoneNotice, setChildMilestoneNotice] = useState<string | null>(null);
  // 防止同类弹窗重复触发的 ref
  const moralCrisisRef = useRef<MoralCrisisEvent | null>(null);
  useEffect(() => { moralCrisisRef.current = moralCrisisEvent; }, [moralCrisisEvent]);
  const marriageCrisisRef = useRef<MarriageCrisisEvent | null>(null);
  useEffect(() => { marriageCrisisRef.current = marriageCrisisEvent; }, [marriageCrisisEvent]);
  const factionConflictRef = useRef<FactionConflictEvent | null>(null);
  useEffect(() => { factionConflictRef.current = factionConflictEvent; }, [factionConflictEvent]);
  const corruptionReportRef = useRef<CorruptionReportEvent | null>(null);
  useEffect(() => { corruptionReportRef.current = corruptionReportEvent; }, [corruptionReportEvent]);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const saveRef = useRef<PlayerSave | null>(null);
  // 防止并发推进
  const isAdvancingRef = useRef(false);
  const granularityRef = useRef<'天' | '周' | '月'>('月');

  useEffect(() => { saveRef.current = save; }, [save]);
  useEffect(() => { granularityRef.current = timeGranularity; }, [timeGranularity]);

  /** 生成上级来访考察事件 */
  const generateUpperInspect = useCallback((current: PlayerSave): UpperInspectEvent => {
    const INSPECTOR_POOL = [
      { name: '王建国', title: '省纪委巡察组组长' },
      { name: '李明远', title: '省委组织部副部长' },
      { name: '张宏伟', title: '省政府督查室主任' },
      { name: '刘志远', title: '市委书记' },
      { name: '陈国华', title: '省委常委' },
      { name: '赵一凡', title: '国务院督察专员' },
    ];
    const FOCUS_OPTIONS: UpperInspectEvent['focus'][] = ['gdp', 'livelihood', 'ecology', 'business', 'security', 'overall'];
    const FOCUS_LABELS: Record<UpperInspectEvent['focus'], string> = {
      gdp: 'GDP发展', livelihood: '民生保障', ecology: '生态文明',
      business: '营商环境', security: '社会治安', overall: '综合治理',
    };
    const inspector = INSPECTOR_POOL[Math.floor(Math.random() * INSPECTOR_POOL.length)];
    const focus = FOCUS_OPTIONS[Math.floor(Math.random() * FOCUS_OPTIONS.length)];
    // 根据对应指标判断考察结果
    const scores: Record<UpperInspectEvent['focus'], number> = {
      gdp: current.cityGdp, livelihood: current.cityLivelihood, ecology: current.cityEcology,
      business: current.cityBusiness, security: current.securityIndex,
      overall: (current.cityGdp + current.cityLivelihood + current.cityEcology + current.cityBusiness + current.securityIndex) / 5,
    };
    const score = scores[focus];
    let result: UpperInspectEvent['result'];
    let resultLabel: string;
    let meritDelta: number;
    let favorDelta: number;
    let comment: string;
    if (score >= 80) {
      result = 'excellent'; resultLabel = '考察优秀';
      meritDelta = 15; favorDelta = 8;
      comment = `考察组认为您在${FOCUS_LABELS[focus]}方面工作成效突出，值得全市推广借鉴，建议上报表彰。`;
    } else if (score >= 65) {
      result = 'good'; resultLabel = '考察良好';
      meritDelta = 8; favorDelta = 3;
      comment = `考察组对您在${FOCUS_LABELS[focus]}方面的工作给予积极评价，指出仍有进一步提升空间。`;
    } else if (score >= 45) {
      result = 'pass'; resultLabel = '考察合格';
      meritDelta = 0; favorDelta = -2;
      comment = `考察组指出${FOCUS_LABELS[focus]}工作有待改进，要求限期整改并上报整改方案。`;
    } else {
      result = 'fail'; resultLabel = '考察不达标';
      meritDelta = -10; favorDelta = -8;
      comment = `考察组对${FOCUS_LABELS[focus]}工作给予严肃批评，指出存在明显短板，已向省委发出预警通报。`;
    }
    return { inspectorName: inspector.name, inspectorTitle: inspector.title, focus, focusLabel: FOCUS_LABELS[focus], result, resultLabel, meritDelta, favorDelta, comment };
  }, []);

  const refreshSave = useCallback(async () => {
    setIsLoading(true);
    const data = await getOrCreateSave();
    setSave(data);
    setIsLoading(false);
  }, []);

  useEffect(() => { refreshSave(); }, [refreshSave]);

  const updateGameSave = useCallback(async (updates: Parameters<typeof updateSave>[1]) => {
    if (!saveRef.current) return;
    // 乐观更新：立即更新本地状态，无需等待数据库响应
    const optimistic = { ...saveRef.current, ...updates } as PlayerSave;
    setSave(optimistic);
    const updated = await updateSave(saveRef.current.id, updates);
    if (updated) { saveRef.current = updated; setSave(updated); }
  }, []);

  /** 施政收支统一入口：更新权威余额并同步写入资金流水台账 */
  const spendFund = useCallback(async (
    cost: number,
    title: string,
    extra?: Parameters<typeof updateSave>[1],
    category: 'current' | 'capital' = 'capital',
    budgetClass: 'recurring' | 'special' = 'special',
  ): Promise<boolean> => {
    const cur = saveRef.current;
    if (!cur || cost <= 0 || (cur.fundBalance ?? 0) < cost) return false;
    const target = Math.round(((cur.fundBalance ?? 0) - cost) * 10) / 10;
    await updateGameSave({ ...extra, fundBalance: target });
    try {
      await supabase.from('city_finance').update({ fund_balance: target }).eq('save_id', cur.id);
      await recordFundChange(cur.id, cur.gameDays, -cost, title, 'expense', category, budgetClass);
    } catch (e) {
      console.warn('[ledger] recordFundChange failed', e);
    }
    return true;
  }, [updateGameSave]);

  // 自动检测并授予成就（月度/关键操作后触发），新解锁时弹出荣誉提示
  const grantAchievements = useCallback(async (target: PlayerSave) => {
    try {
      clearAchievementCache(target.id);
      const [careerRecords, childResult, subPromoCount] = await Promise.all([
        getCareerRecords(target.id),
        getChildrenAvgScore(target.id),
        getSubordinatePromotionCount(target.id),
      ]);
      const extra = {
        careerRecords,
        eventCount: careerRecords.reduce((sum, r) => sum + (r.eventCount ?? 0), 0) + (target.eventsThisYear ?? 0),
        promotionCount: subPromoCount,
        childCount: childResult.childCount,
        totalMerit: careerRecords.reduce((sum, r) => sum + (r.meritTotal ?? 0), 0) + (target.meritPoints ?? 0),
      };
      const fresh = await checkAndGrantAchievements(target.id, target.userId, target, extra);
      if (fresh.length > 0) {
        setNewAchievementNotice(fresh.map(a => `${a.title}`).join('、'));
      }
    } catch {
      // 成就检测失败不阻塞主流程
    }
  }, []);

  // 每天增量计算（纯数值运算，避免展开整个 save 对象）
  const computeDailyDelta = useCallback((current: PlayerSave) => {
    const baseRate = current.rankLevel * 0.5;
    const moralEfficiency = current.moralValue < 30 ? 0.7 : 1.0;
    const gdpDelta      = ((Math.random() - 0.48) * 0.3 + baseRate * 0.05) * moralEfficiency;
    const livelDelta    = ((Math.random() - 0.48) * 0.3 + (current.securityIndex - 50) * 0.02) * moralEfficiency;
    const ecoDelta      = (Math.random() - 0.50) * 0.2;
    const bizDelta      = ((Math.random() - 0.48) * 0.3 + baseRate * 0.03) * moralEfficiency;
    const meritDelta    = (0.20 + baseRate * 0.025) * moralEfficiency;
    // 治安指数每日微小波动：以当前值为锚，稍偏正（+0.02偏移），道德低效率下表现差
    const securityDelta = ((Math.random() - 0.48) * 0.2) * moralEfficiency;
    const clamp = (v: number) => Math.max(0, Math.min(100, v));
    return {
      cityGdp:        clamp(current.cityGdp + gdpDelta),
      cityLivelihood: clamp(current.cityLivelihood + livelDelta),
      cityEcology:    clamp(current.cityEcology + ecoDelta),
      cityBusiness:   clamp(current.cityBusiness + bizDelta),
      meritPoints:    current.meritPoints + meritDelta,
      securityIndex:  clamp(current.securityIndex + securityDelta),
    };
  }, []);

  // 年度排名计算（模拟：基于四项指标与随机对手比较）
  const computeAnnualRank = useCallback((s: PlayerSave): { pct: number; isExcellent: boolean } => {
    const myScore = (s.cityGdp + s.cityLivelihood + s.cityEcology + s.cityBusiness) / 4;
    // 模拟20个同级竞争者
    let beaten = 0;
    for (let i = 0; i < 20; i++) {
      const rival = 40 + Math.random() * 40;
      if (myScore > rival) beaten++;
    }
    const pct = Math.round((beaten / 20) * 100);
    return { pct, isExcellent: pct >= 80 };
  }, []);

  const advanceTime = useCallback(async () => {
    if (isAdvancingRef.current) return;
    const current = saveRef.current;
    if (!current) return;
    // 角色创建未完成时不推进时间
    if (current.needsCharacterCreation) return;

    isAdvancingRef.current = true;
    try {
    const gran = granularityRef.current;
    const daysToAdvance = gran === '天' ? 1 : gran === '周' ? 7 : 30;

    let cumGdp = current.cityGdp;
    let cumLivel = current.cityLivelihood;
    let cumEco = current.cityEcology;
    let cumBiz = current.cityBusiness;
    let cumMerit = current.meritPoints;
    let cumSecurity = current.securityIndex;
    let newGameDays = current.gameDays;
    let newTenureDays = current.tenureDays;

    // 循环只传必要字段，避免每次展开完整 save 对象（30 次/月 tick）
    const loopSnap = {
      rankLevel: current.rankLevel,
      moralValue: current.moralValue,
      securityIndex: current.securityIndex,
    } as PlayerSave;

    for (let i = 0; i < daysToAdvance; i++) {
      loopSnap.cityGdp        = cumGdp;
      loopSnap.cityLivelihood = cumLivel;
      loopSnap.cityEcology    = cumEco;
      loopSnap.cityBusiness   = cumBiz;
      loopSnap.meritPoints    = cumMerit;
      loopSnap.securityIndex  = cumSecurity;
      const delta = computeDailyDelta(loopSnap);
      cumGdp      = delta.cityGdp;
      cumLivel    = delta.cityLivelihood;
      cumEco      = delta.cityEcology;
      cumBiz      = delta.cityBusiness;
      cumMerit    = delta.meritPoints;
      cumSecurity = delta.securityIndex;
      newGameDays++;
      newTenureDays++;
    }

    const newTenureYears = Math.floor(newTenureDays / GAME_YEAR_DAYS);

    const avgIndex = (cumGdp + cumLivel + cumEco + cumBiz) / 4;
    let assessmentGrade: PlayerSave['assessmentGrade'] = '合格';
    if (avgIndex >= 75) assessmentGrade = '优秀';
    else if (avgIndex >= 60) assessmentGrade = '良好';
    else if (avgIndex < 35) assessmentGrade = '不合格';

    // 年度排名：跨越360天整数倍则触发
    const prevYear = Math.floor(current.gameDays / GAME_YEAR_DAYS);
    const newYear = Math.floor(newGameDays / GAME_YEAR_DAYS);
    let newLastRankDay = current.lastRankDay;
    let newAnnualRankPct = current.annualRankPct;
    let newIsExcellentRank = current.isExcellentRank;
    let newEventsThisYear = current.eventsThisYear;

    if (newYear > prevYear) {
      const rank = computeAnnualRank({ ...current, cityGdp: cumGdp, cityLivelihood: cumLivel, cityEcology: cumEco, cityBusiness: cumBiz });
      newLastRankDay = newGameDays;
      newAnnualRankPct = rank.pct;
      newIsExcellentRank = rank.isExcellent;
      newEventsThisYear = 0; // 新年重置事件计数
      setAnnualRankNotice(rank);
    }

    // 突发事件：每年不超过6次，按月概率触发
    // 新手期（前30天）触发概率降低50%，帮助玩家平稳上手
    const isNewbiePhase = newGameDays < 30;
    const baseProbability = daysToAdvance >= 30 ? 0.55 : daysToAdvance >= 7 ? 0.25 : 0.05;
    const eventProbability = isNewbiePhase ? baseProbability * 0.5 : baseProbability;
    const canTriggerEvent = newEventsThisYear < 6 && !current.isEventPending;
    const shouldTriggerEvent = canTriggerEvent && Math.random() < eventProbability;
    if (shouldTriggerEvent) newEventsThisYear++;

    // 计算晋升条件：优秀排名缩短任期要求
    const rankConfig = RANK_CONFIG[current.rankLevel];
    const effectiveTenureRequired = newIsExcellentRank
      ? Math.ceil(rankConfig.requiredTenureYears / 2)
      : rankConfig.requiredTenureYears;

    const promotionAvailable =
      current.rankLevel < 15 &&
      newTenureYears >= effectiveTenureRequired &&
      cumMerit >= rankConfig.requiredMerit &&
      (assessmentGrade === '优秀' || assessmentGrade === '良好') &&
      current.moralValue >= 40 &&
      current.bossFavor >= 50 &&
      current.boss2Favor >= 40 &&
      current.boss3Favor >= 40;

    if (daysToAdvance >= 30) {
      await addNewCases(current.id, current.userId, newGameDays);
    }

    // 完成到期建设项目
    const doneProjects = await completeBuildProjects(current.id, newGameDays);
    let bonusMerit = 0;
    let bonusGdp = cumGdp;
    let bonusLivel = cumLivel;
    let bonusEco = cumEco;
    let bonusBiz = cumBiz;
    for (const proj of doneProjects) {
      bonusMerit += proj.meritReward;
      if (proj.effectType === 'gdp') bonusGdp = Math.min(100, bonusGdp + proj.effectValue);
      if (proj.effectType === 'livelihood') bonusLivel = Math.min(100, bonusLivel + proj.effectValue);
      if (proj.effectType === 'ecology') bonusEco = Math.min(100, bonusEco + proj.effectValue);
      if (proj.effectType === 'business') bonusBiz = Math.min(100, bonusBiz + proj.effectValue);
    }

    // 年龄更新
    const ageFromDays = Math.floor(newGameDays / GAME_YEAR_DAYS);
    const newPlayerAge = (current.playerAge - Math.floor(current.gameDays / GAME_YEAR_DAYS)) + ageFromDays;

    const updated = await updateSave(current.id, {
      gameDays: newGameDays,
      tenureDays: newTenureDays,
      tenureYears: newTenureYears,
      playerAge: newPlayerAge,
      cityGdp: Math.round(bonusGdp * 10) / 10,
      cityLivelihood: Math.round(bonusLivel * 10) / 10,
      cityEcology: Math.round(bonusEco * 10) / 10,
      cityBusiness: Math.round(bonusBiz * 10) / 10,
      securityIndex: Math.round(cumSecurity * 10) / 10,
      meritPoints: Math.round((cumMerit + bonusMerit) * 10) / 10,
      assessmentGrade,
      isPromotionAvailable: promotionAvailable,
      isEventPending: shouldTriggerEvent || current.isEventPending,
      eventsThisYear: newEventsThisYear,
      lastRankDay: newLastRankDay,
      annualRankPct: newAnnualRankPct,
      isExcellentRank: newIsExcellentRank,
    });
    if (updated) { saveRef.current = updated; setSave(updated); }

    // 补充下属（如晋升后下属不足）
    if (updated && updated.rankLevel !== current.rankLevel) {
      const subs = await getSubordinates(updated.id);
      await supplementSubordinates(updated.id, updated.userId, updated.rankLevel, subs.length);
    }

    // 月度工作报告：每月30天触发
    const prevMonth = Math.floor(current.gameDays / 30);
    const newMonth = Math.floor(newGameDays / 30);
    if (newMonth > prevMonth && updated) {
      // ── 月度并行第一波：7个互相独立的DB操作一次并发，消除串行等待 ──
      const [reports, allSubs, monthlyTax, autoResult, meetingResult, overdueCount, financeResult] = await Promise.all([
        generateMonthlyReports(updated.id, updated.userId, newGameDays),
        getSubordinates(updated.id),
        calcMonthlyTax(updated.id),
        execDeptAutoActions(updated.id),
        resolveMeetingTasks(updated.id, newGameDays),
        expireOverdueBossTasks(updated.id, newGameDays),
        processFinanceMonth(updated.id, newGameDays),
      ]);

      // 月报政绩奖励：将各部门月报的 meritReward 累加到月度政绩中
      const reportMeritBonus = reports.reduce((sum, r) => sum + (r.meritReward ?? 0), 0);
      if (reports.length > 0) {
        // getUnreadReports 依赖 generateMonthlyReports 写库结果，顺序执行
        const fresh = await getUnreadReports(updated.id);
        setUnreadReports(fresh);
      }

      // 招商局月度引进企业（依赖 allSubs 结果，在第一波后执行）
      const investHead = allSubs.find(s => s.appointedDept === 'invest' && s.deptPosition === 'head');
      if (investHead) {
        await generateMonthlyEnterprises(updated.id, updated.userId, newGameDays, investHead.ability);
      }

      // 月度会议任务结算反馈
      if (meetingResult.meritBonus > 0 || meetingResult.failedSubIds.length > 0) {
        const parts: string[] = [];
        if (meetingResult.meritBonus > 0) parts.push(`📋 本月任务结算：+${meetingResult.meritBonus} 政绩`);
        if (meetingResult.failedSubIds.length > 0) parts.push(`⚠️ ${meetingResult.failedSubIds.length} 名干部未完成任务`);
        setMeetingTaskFeedback(parts.join('　'));
      }

      // 上级来访考察：每月15%概率（新手期降至7.5%），且当前无挂起考察事件
      const inspectProb = (updated.gameDays ?? 0) < 30 ? 0.075 : 0.15;
      let inspectEvent: ReturnType<typeof generateUpperInspect> | null = null;
      if (!upperInspectRef.current && Math.random() < inspectProb) {
        inspectEvent = generateUpperInspect(updated);
      }

      // 国务院部委轮换（级别12）：每365天轮换一次部委，政绩不清零继续积累
      let ministryRotate: { cityName: string; lastMinistryRotateDay: number } | null = null;
      if (updated.rankLevel === 12) {
        const lastRotate = updated.lastMinistryRotateDay ?? 0;
        if (lastRotate === 0 || newGameDays - lastRotate >= 365) {
          const newMinistry = getRandomMinistry();
          ministryRotate = { cityName: newMinistry.name, lastMinistryRotateDay: newGameDays };
          // 注意：轮换时刻意不重置 meritPoints，政绩持续积累直到晋升
        }
      }

      // 每180天触发干部交流任职事件
      const lastExchange = updated.lastExchangeDay ?? 0;
      if (newGameDays - lastExchange >= 180 && !exchangeOfficerRef.current) {
        const officer = generateExchangeOfficer();
        setExchangeOfficer(officer);
        await updateSave(updated.id, { lastExchangeDay: newGameDays });
      }

      // 信访办 / 人口增长 / 秘书成长（不阻塞主流程，fire-and-forget）
      void Promise.all([
        Math.random() < 0.30 ? generatePetitionEvent(updated.id, updated.userId, newGameDays) : Promise.resolve(),
        growPopulation(updated.id),
        autoGrowSecretaryAbility(updated.id),
      ]);

      // ── 上司任务超时惩罚（GDD 10.3）── 已在第一波并行中完成
      // 超期任务标记 failed，每条扣 15 政绩 + 好感度 -5
      const overdueTaskMeritPenalty = overdueCount * 15;
      const overdueTaskFavorPenalty = overdueCount * 5;

      // ── 配偶关系值自然衰减（GDD 4.6.1）──
      // 已婚状态每月 -2，最低 0；离婚状态不再衰减
      const base = updated;
      let newSpouseRelation = base.spouseRelationValue ?? 50;
      let newFamilyHappiness = base.familyHappiness;
      let spouseCrisisPending = false;
      if (base.marriageStatus === 'married') {
        newSpouseRelation = Math.max(0, newSpouseRelation - 2);
        if (newSpouseRelation <= 0 && !marriageCrisisRef.current) {
          spouseCrisisPending = true;
        }
      }

      // ── 家庭幸福度重算（GDD 4.6.3）──
      // 公式：配偶关系值 × 0.6 + 子女平均分 × 0.4（无子女则纯配偶）
      const { avgScore: childAvg, milestones: newMilestones } =
        base.marriageStatus === 'married'
          ? await getChildrenAvgScore(base.id)
          : { avgScore: 50, milestones: [] as { name: string; type: 'study' | 'moral' }[] };

      if (base.marriageStatus === 'married') {
        newFamilyHappiness = Math.round(newSpouseRelation * 0.6 + childAvg * 0.4);
      } else {
        // 未婚/离婚：幸福度缓慢向 50 回归
        newFamilyHappiness = Math.round(base.familyHappiness + (50 - base.familyHappiness) * 0.05);
      }
      newFamilyHappiness = Math.max(0, Math.min(100, newFamilyHappiness));

      // ── 子女里程碑政绩奖励（GDD 4.6.2，一次性）──
      let milestoneMeritBonus = 0;
      const milestoneTexts: string[] = [];
      for (const m of newMilestones) {
        if (!hasChildMilestoneRewarded(base.id, m.name, m.type)) {
          markChildMilestoneRewarded(base.id, m.name, m.type);
          if (m.type === 'study') {
            milestoneMeritBonus += 30;
            milestoneTexts.push(`🎓 ${m.name} 学业达到优秀，获得「重点高校」奖励 +30 政绩`);
          } else {
            milestoneMeritBonus += 20;
            milestoneTexts.push(`🌟 ${m.name} 品德高尚，获得「品学兼优」称号 +20 政绩`);
          }
        }
      }
      if (milestoneTexts.length > 0) {
        setChildMilestoneNotice(milestoneTexts.join('\n'));
      }

      // ── 家庭幸福度 → 道德值影响（GDD 4.6.3）──
      // 幸福度<20 每月 -1，幸福度>80 每月 +0.5
      let happinessMoralDelta = 0;
      if (newFamilyHappiness < 20) happinessMoralDelta = -1;
      else if (newFamilyHappiness > 80) happinessMoralDelta = 0.5;

      // ── 派系冲突检测（GDD 4.5.2）──
      // |改革派 - 务实派| > 60 且当前无挂起派系冲突弹窗
      let factionMeritPenalty = 0;
      let factionReformDelta = 0;
      let factionPragmaticDelta = 0;
      const factionDiff = Math.abs(base.reformFaction - base.pragmaticFaction);
      if (factionDiff > 60 && !factionConflictRef.current) {
        factionMeritPenalty = 20;
        factionReformDelta = -10;
        factionPragmaticDelta = -10;
        setFactionConflictEvent({ reformFaction: base.reformFaction, pragmaticFaction: base.pragmaticFaction });
      }

      // ── 贪腐举报检测（GDD 9.1）──
      // 忠诚/廉洁过低下属 10% 概率触发
      let corruptionMoralPenalty = 0;
      let corruptionMeritPenalty = 0;
      if (!corruptionReportRef.current) {
        const reportedSub = await checkCorruptionReport(base.id);
        if (reportedSub) {
          corruptionMoralPenalty = 5;
          corruptionMeritPenalty = 15;
          setCorruptionReportEvent({ subName: reportedSub });
        }
      }

      // ── 合并月度所有更新，单次写库 + 单次 setSave ──
      const meetingMeritBonus = meetingResult.meritBonus;

      // 道德值综合变化（家庭影响 + 贪腐举报）
      const moralDelta = happinessMoralDelta - corruptionMoralPenalty;
      const newMoralValue = Math.max(0, Math.min(100, Math.round((base.moralValue + moralDelta) * 10) / 10));

      // 政绩综合变化（含月报奖励 + 金融到期奖励 - 贷款逾期罚款）
      const baseMeritWithInspect = inspectEvent
        ? base.meritPoints + autoResult.meritPoints + inspectEvent.meritDelta + meetingMeritBonus + reportMeritBonus
        : base.meritPoints + autoResult.meritPoints + meetingMeritBonus + reportMeritBonus;
      const finalMeritPoints = Math.max(0, Math.round(
        (baseMeritWithInspect + milestoneMeritBonus + financeResult.meritBonus
          - overdueTaskMeritPenalty - factionMeritPenalty - corruptionMeritPenalty - financeResult.penaltyMerit) * 10
      ) / 10);

      // processFinanceMonth 已扣除月供并返回权威余额，此处只需叠加税收和部门收益
      // 城市四项指数还需叠加投资到期效益
      const monthlyUpdates: Parameters<typeof updateSave>[1] = {
        lastMonthDay: newGameDays,
        fundBalance: Math.round((financeResult.fundBalanceAfter + monthlyTax + autoResult.fundBalance) * 10) / 10,
        taxRevenue: Math.round(base.taxRevenue + monthlyTax + autoResult.taxRevenue),
        cityGdp:        Math.min(100, Math.max(0, base.cityGdp        + autoResult.cityGdp        + financeResult.gdpBonus)),
        cityLivelihood: Math.min(100, Math.max(0, base.cityLivelihood + autoResult.cityLivelihood + financeResult.liveBonus)),
        cityEcology:    Math.min(100, Math.max(0, base.cityEcology    + autoResult.cityEcology    + financeResult.ecoBonus)),
        cityBusiness:   Math.min(100, Math.max(0, base.cityBusiness   + autoResult.cityBusiness   + financeResult.bizBonus)),
        securityIndex:  Math.min(100, Math.max(0, base.securityIndex  + autoResult.securityIndex)),
        // 公安局每月自动恢复警力（有公安局长时通过 autoResult.policeForce 恢复）
        // 同时底线恢复：每月至少恢复 10 警力，避免无公安局长时完全枯竭
        policeForce: Math.min(100, Math.max(0, (base.policeForce ?? 100) + Math.max(10, autoResult.policeForce))),
        meritPoints:    finalMeritPoints,
        bossFavor: inspectEvent
          ? Math.min(100, Math.max(0, base.bossFavor + autoResult.bossFavor + inspectEvent.favorDelta - overdueTaskFavorPenalty))
          : Math.min(100, Math.max(0, base.bossFavor + autoResult.bossFavor - overdueTaskFavorPenalty)),
        moralValue: newMoralValue,
        spouseRelationValue: newSpouseRelation,
        familyHappiness: newFamilyHappiness,
        reformFaction:    Math.max(0, Math.min(100, base.reformFaction + factionReformDelta)),
        pragmaticFaction: Math.max(0, Math.min(100, base.pragmaticFaction + factionPragmaticDelta)),
        ...(ministryRotate ? { cityName: ministryRotate.cityName, lastMinistryRotateDay: ministryRotate.lastMinistryRotateDay } : {}),
      };
      // 真实历史采样：追加月度治理快照（保留最近 36 期，供趋势图使用）
      const gdpNow = monthlyUpdates.cityGdp ?? base.cityGdp;
      const livNow = monthlyUpdates.cityLivelihood ?? base.cityLivelihood;
      const ecoNow = monthlyUpdates.cityEcology ?? base.cityEcology;
      const bizNow = monthlyUpdates.cityBusiness ?? base.cityBusiness;
      const satisfactionNow = Math.round(gdpNow * 0.3 + livNow * 0.35 + ecoNow * 0.2 + bizNow * 0.15);
      const history = [...(base.governanceHistory ?? [])];
      if (history.length === 0 || history[history.length - 1].day !== newGameDays) {
        history.push({ day: newGameDays, gdp: gdpNow, livelihood: livNow, ecology: ecoNow, business: bizNow, satisfaction: satisfactionNow });
        monthlyUpdates.governanceHistory = history.slice(-36);
      }

      const withMonthly = await updateSave(updated.id, monthlyUpdates);
      if (withMonthly) { saveRef.current = withMonthly; setSave(withMonthly); }
      // 月度收入与部门自动收支分账留痕：税收、部门自动收支属经常性预算，
      // 与专项施政支出分开对账；balanceAfter 取本次结算后的权威余额。
      const settledBalance = Math.round((financeResult.fundBalanceAfter + monthlyTax + autoResult.fundBalance) * 10) / 10;
      const taxRounded = Math.round(monthlyTax * 10) / 10;
      const autoRounded = Math.round(autoResult.fundBalance * 10) / 10;
      if (Math.abs(taxRounded) >= 0.05) {
        await recordFundChange(
          updated.id, newGameDays, taxRounded,
          `月度结算 · 企业税收 +${taxRounded.toFixed(1)} 万`,
          'revenue', 'current',
        );
      }
      if (Math.abs(autoRounded) >= 0.05) {
        await recordFundChange(
          updated.id, newGameDays, autoRounded,
          `月度结算 · 部门自动收支 ${autoRounded >= 0 ? '+' : ''}${autoRounded.toFixed(1)} 万`,
          autoRounded >= 0 ? 'revenue' : 'expense',
          'current',
        );
      }
      // 月末流水余额可能因结算顺序略滞后，统一校准最新一笔流水的记账后余额
      await calibrateLedgerBalance(updated.id, settledBalance);
      if (withMonthly) void grantAchievements(withMonthly);
      if (inspectEvent) setUpperInspectEvent(inspectEvent);

      // 月度施政实绩归档 → 政务日历「履历」时间轴
      void archiveCalendarEntry('career_records', {
        save_id: updated.id,
        user_id: updated.userId,
        title: `${gameDaysToDate(newGameDays)} 月度施政纪要`,
        description: `政绩 ${finalMeritPoints >= updated.meritPoints ? '+' : ''}${Math.round(finalMeritPoints - updated.meritPoints)} · 城市均分 ${Math.round((gdpNow + livNow + ecoNow + bizNow) / 4)} · 考核 ${assessmentGrade}`,
        game_day: newGameDays,
      });

      // ── 事件弹窗触发（写库后，基于最新值）──
      if (spouseCrisisPending) {
        const spouseMember = base.playerName ? base.playerName : '配偶';
        setMarriageCrisisEvent({ spouseName: spouseMember });
      }

      // 道德值危机检测（GDD 10.1 & 13.6.1）
      if (newMoralValue <= 0) {
        // 游戏结束
        setIsGameOver(true);
        setIsRunning(false);
      } else if (newMoralValue < 20 && !moralCrisisRef.current) {
        setMoralCrisisEvent({ level: 'investigate' });
      } else if (newMoralValue < 30 && !moralCrisisRef.current) {
        setMoralCrisisEvent({ level: 'warning' });
      }
    }

    // 年度并行处理：报表生成 + 人事评审 + 下属晋升候选 + 下属考核 + 年初拜访
    if (newYear > prevYear && updated) {
      const savedForYear = updated;
      // 年度政绩考核归档 → 政务日历「履历」时间轴
      void archiveCalendarEntry('career_records', {
        save_id: savedForYear.id,
        user_id: savedForYear.userId,
        title: `第 ${newYear} 年度考核评定`,
        description: `考核等级 ${assessmentGrade} · 年度排名前 ${Math.round(savedForYear.annualRankPct)}% · 政绩 ${Math.round(savedForYear.meritPoints)} · 任期 ${newTenureYears} 年`,
        game_day: newGameDays,
      });
      // 人事局年底评审提醒
      if (savedForYear.lastPersonnelYear < newYear) {
        setPersonnelReviewPending(true);
        // 写回 DB，防止每年重复触发
        await updateSave(savedForYear.id, { lastPersonnelYear: newYear });
      }

      // 并行执行互不依赖的年度任务
      const [allSubsForReport, eligible] = await Promise.all([
        getSubordinates(savedForYear.id),
        getAnnualPromoEligible(savedForYear.id, newGameDays, savedForYear.rankLevel),
        runAnnualSubAssessment(savedForYear.id, newGameDays),
      ]);

      // 年度晋升候选弹窗
      if (eligible.length > 0) setAnnualPromoCandidates(eligible);

      // 年度排行报表
      const totalStaff = allSubsForReport.filter(s => s.isAppointed).length;
      const annualReport = await generateAnnualRankReport(
        savedForYear.id, savedForYear.userId, newGameDays,
        {
          cityGdp: savedForYear.cityGdp,
          cityLivelihood: savedForYear.cityLivelihood,
          cityEcology: savedForYear.cityEcology,
          cityBusiness: savedForYear.cityBusiness,
          meritPoints: savedForYear.meritPoints,
          taxRevenue: savedForYear.taxRevenue,
          enterpriseCount: 0,
          totalStaff,
          eventsThisYear: current.eventsThisYear,
          annualRankPct: savedForYear.annualRankPct,
          isExcellentRank: savedForYear.annualRankPct >= 80,
        }
      );
      if (annualReport) {
        const fresh = await getUnreadReports(savedForYear.id);
        setUnreadReports(fresh);
      }
      void grantAchievements(savedForYear);

      // 下属随机拜访（30%概率）
      if (!current.subVisitPending && Math.random() < 0.30) {
        const visit = await triggerSubVisit(savedForYear.id);
        if (visit) {
          const withVisit = await updateSave(savedForYear.id, {
            subVisitPending: true,
            subVisitSubId: visit.subId,
            subVisitSubName: visit.subName,
          });
          if (withVisit) { saveRef.current = withVisit; setSave(withVisit); }
        }
      }
    }

    } finally {
      isAdvancingRef.current = false;
    }
  }, [computeDailyDelta, computeAnnualRank, updateGameSave, generateUpperInspect, grantAchievements]);

  // 自动推进定时器
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        void advanceTime();
      }, 800);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isRunning, advanceTime]);

  // ── useMemo 隔离两个 context value，save 变化不再触发事件订阅者更新 ──
  const saveValue = useMemo<SaveContextType>(
    () => ({ save, isLoading, refreshSave, updateGameSave, spendFund }),
    [save, isLoading, refreshSave, updateGameSave, spendFund],
  );

  const clearAnnualRankNoticeCb    = useCallback(() => setAnnualRankNotice(null), []);
  const clearUnreadReportsCb       = useCallback(() => setUnreadReports([]), []);
  const clearPersonnelReviewCb     = useCallback(() => setPersonnelReviewPending(false), []);
  const clearExchangeOfficerCb     = useCallback(() => setExchangeOfficer(null), []);
  const clearAnnualPromoCb         = useCallback(() => setAnnualPromoCandidates([]), []);
  const clearUpperInspectCb        = useCallback(() => setUpperInspectEvent(null), []);
  const clearMeetingFeedbackCb     = useCallback(() => setMeetingTaskFeedback(null), []);
  const clearMoralCrisisCb         = useCallback(() => setMoralCrisisEvent(null), []);
  const clearMarriageCrisisCb      = useCallback(() => setMarriageCrisisEvent(null), []);
  const clearFactionConflictCb     = useCallback(() => setFactionConflictEvent(null), []);
  const clearCorruptionReportCb    = useCallback(() => setCorruptionReportEvent(null), []);
  const clearGameOverCb            = useCallback(() => setIsGameOver(false), []);
  const clearChildMilestoneCb      = useCallback(() => setChildMilestoneNotice(null), []);
  const clearNewAchievementCb      = useCallback(() => setNewAchievementNotice(null), []);

  const controlValue = useMemo<GameControlContextType>(
    () => ({
      timeGranularity, isRunning, setTimeGranularity, setIsRunning, advanceTime,
      annualRankNotice,       clearAnnualRankNotice:    clearAnnualRankNoticeCb,
      unreadReports,          clearUnreadReports:        clearUnreadReportsCb,
      personnelReviewPending, clearPersonnelReview:      clearPersonnelReviewCb,
      exchangeOfficer,        clearExchangeOfficer:      clearExchangeOfficerCb,
      annualPromoCandidates,  clearAnnualPromoCandidates: clearAnnualPromoCb,
      upperInspectEvent,      clearUpperInspectEvent:    clearUpperInspectCb,
      meetingTaskFeedback,    clearMeetingTaskFeedback:  clearMeetingFeedbackCb,
      moralCrisisEvent,       clearMoralCrisisEvent:     clearMoralCrisisCb,
      marriageCrisisEvent,    clearMarriageCrisisEvent:  clearMarriageCrisisCb,
      factionConflictEvent,   clearFactionConflictEvent: clearFactionConflictCb,
      corruptionReportEvent,  clearCorruptionReportEvent: clearCorruptionReportCb,
      isGameOver,             clearGameOver:             clearGameOverCb,
      childMilestoneNotice,   clearChildMilestoneNotice: clearChildMilestoneCb,
      newAchievementNotice,   clearNewAchievementNotice: clearNewAchievementCb,
    }),
    // 仅在事件状态变化时重建，save 不在依赖里
    [
      timeGranularity, isRunning, advanceTime, setTimeGranularity, setIsRunning,
      annualRankNotice, clearAnnualRankNoticeCb,
      unreadReports, clearUnreadReportsCb,
      personnelReviewPending, clearPersonnelReviewCb,
      exchangeOfficer, clearExchangeOfficerCb,
      annualPromoCandidates, clearAnnualPromoCb,
      upperInspectEvent, clearUpperInspectCb,
      meetingTaskFeedback, clearMeetingFeedbackCb,
      moralCrisisEvent, clearMoralCrisisCb,
      marriageCrisisEvent, clearMarriageCrisisCb,
      factionConflictEvent, clearFactionConflictCb,
      corruptionReportEvent, clearCorruptionReportCb,
      isGameOver, clearGameOverCb,
      childMilestoneNotice, clearChildMilestoneCb,
      newAchievementNotice, clearNewAchievementCb,
    ],
  );

  // 向下兼容：合并值供 useGame() 使用
  const mergedValue = useMemo<GameContextType>(
    () => ({ ...saveValue, ...controlValue }),
    [saveValue, controlValue],
  );

  return (
    <SaveContext.Provider value={saveValue}>
      <GameControlContext.Provider value={controlValue}>
        <GameContext.Provider value={mergedValue}>
          {children}
        </GameContext.Provider>
      </GameControlContext.Provider>
    </SaveContext.Provider>
  );
}

// 向下兼容：保留 useGame()，消费合并后的 GameContext
export const useGame = () => useContext(GameContext);

// 性能优化专用：只需 save 数据的组件订阅此 hook，不受事件弹窗更新影响
export const useSave = () => useContext(SaveContext);

// 性能优化专用：只需控制/事件状态的组件订阅此 hook，不受 save tick 更新影响
export const useGameControl = () => useContext(GameControlContext);
