// 游戏数据库操作API
import { supabase } from '@/client/supabase';
import type { BossTask, CityFinance, DeptKey, EventRecord, FamilyMember, InvestmentRecord, LeadershipMember, LoanRecord, MeetingTask, MonthlyMeeting, MonthlyReport, PetitionEvent, PlayerSave, PoliceCase, RecruitCandidate, Secretary, Subordinate } from '@/types/game';
import { DEFAULT_CITY_BY_LEVEL, DEPT_CONFIG, GAME_YEAR_DAYS, getDeptDeputyTitle, getDeptHeadTitle, INVEST_TEMPLATES, RANK_CONFIG, SUB_TRAITS } from '@/types/game';

// ============ 防抖写入层：将高频 updateSave 调用合并为低频批量提交 ============
// 每次 advanceTime tick 可能触发 2-3 次 updateSave，合并后只产生 1 次网络请求
const DEBOUNCE_MS = 600; // 低于定时器间隔 800ms，确保每 tick 只写一次
type UpdatesMap = Record<string, unknown>;
const pendingUpdates = new Map<string, UpdatesMap>();
const debounceTimers = new Map<string, ReturnType<typeof setTimeout>>();
// 每个 saveId 对应最近一次回调（用于将最终结果同步回调用方）
const pendingResolvers = new Map<string, Array<(v: PlayerSave | null) => void>>();

function flushSaveNow(saveId: string): Promise<PlayerSave | null> {
  return new Promise((resolve) => {
    // 将本次 resolve 加入队列
    if (!pendingResolvers.has(saveId)) pendingResolvers.set(saveId, []);
    pendingResolvers.get(saveId)!.push(resolve);

    // 清除旧计时器，重新计时
    const old = debounceTimers.get(saveId);
    if (old) clearTimeout(old);

    const timer = setTimeout(async () => {
      debounceTimers.delete(saveId);
      const updates = pendingUpdates.get(saveId);
      pendingUpdates.delete(saveId);
      const resolvers = pendingResolvers.get(saveId) ?? [];
      pendingResolvers.delete(saveId);

      if (!updates || Object.keys(updates).length === 0) {
        resolvers.forEach(r => r(null));
        return;
      }
      const { data, error } = await supabase
        .from('player_saves')
        .update({ ...updates, updated_at: new Date().toISOString() })
        .eq('id', saveId)
        .select('*')
        .single();
      const result = (error || !data) ? null : rowToPlayerSave(data as Record<string, unknown>);
      resolvers.forEach(r => r(result));
    }, DEBOUNCE_MS);

    debounceTimers.set(saveId, timer);
  });
}

// 立即强制刷新（用于晋升、结束游戏等关键操作）
export function flushPendingSave(saveId: string): void {
  const old = debounceTimers.get(saveId);
  if (old) { clearTimeout(old); debounceTimers.delete(saveId); }
  const updates = pendingUpdates.get(saveId);
  pendingUpdates.delete(saveId);
  const resolvers = pendingResolvers.get(saveId) ?? [];
  pendingResolvers.delete(saveId);
  if (!updates || Object.keys(updates).length === 0) { resolvers.forEach(r => r(null)); return; }
  void supabase
    .from('player_saves')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', saveId)
    .select('*')
    .single()
    .then(({ data, error }) => {
      const result = (error || !data) ? null : rowToPlayerSave(data as Record<string, unknown>);
      resolvers.forEach(r => r(result));
    });
}
// ============ / 防抖写入层 ============

// 转换数据库行到PlayerSave
function rowToPlayerSave(row: Record<string, unknown>): PlayerSave {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    playerName: row.player_name as string,
    playerGender: (row.player_gender as string) ?? '男',
    playerAge: (row.player_age as number) ?? 22,
    playerBirthDay: (row.player_birth_day as number) ?? 0,
    avatarId: (row.avatar_id as number) ?? 0,
    school: (row.school as string) ?? '普通本科',
    needsCharacterCreation: (row.needs_character_creation as boolean) ?? true,
    rankLevel: row.rank_level as number,
    rankName: row.rank_name as string,
    meritPoints: row.merit_points as number,
    moralValue: row.moral_value as number,
    assessmentGrade: row.assessment_grade as PlayerSave['assessmentGrade'],
    tenureYears: row.tenure_years as number,
    tenureDays: row.tenure_days as number,
    maxTenureYears: row.max_tenure_years as number,
    gameDays: row.game_days as number,
    cityName: row.city_name as string,
    cityGdp: row.city_gdp as number,
    cityLivelihood: row.city_livelihood as number,
    cityEcology: row.city_ecology as number,
    cityBusiness: row.city_business as number,
    policeForce: row.police_force as number,
    securityIndex: row.security_index as number,
    policeChiefName: row.police_chief_name as string | null,
    reformFaction: row.reform_faction as number,
    pragmaticFaction: row.pragmatic_faction as number,
    bossName: row.boss_name as string,
    bossFavor: row.boss_favor as number,
    requiredMerit: row.required_merit as number,
    requiredTenureYears: row.required_tenure_years as number,
    isPromotionAvailable: row.is_promotion_available as boolean,
    isEventPending: row.is_event_pending as boolean,
    familyHappiness: (row.family_happiness as number) ?? 50,
    marriageStatus: (row.marriage_status as PlayerSave['marriageStatus']) ?? 'single',
    eventsThisYear: (row.events_this_year as number) ?? 0,
    lastRankDay: (row.last_rank_day as number) ?? 0,
    annualRankPct: (row.annual_rank_pct as number) ?? 50,
    isExcellentRank: (row.is_excellent_rank as boolean) ?? false,
    cityPopulation: (row.city_population as number) ?? 50000,
    residentIncome: (row.resident_income as number) ?? 50,
    eduLevel: (row.edu_level as number) ?? 50,
    healthcareRate: (row.healthcare_rate as number) ?? 50,
    housingRate: (row.housing_rate as number) ?? 50,
    fundBalance: (row.fund_balance as number) ?? 0,
    boss2Name: (row.boss2_name as string) ?? '',
    boss2Favor: (row.boss2_favor as number) ?? 50,
    boss3Name: (row.boss3_name as string) ?? '',
    boss3Favor: (row.boss3_favor as number) ?? 50,
    lastRecruitYear: (row.last_recruit_year as number) ?? 0,
    lastRecruitQuarter: (row.last_recruit_quarter as number) ?? 0,
    cityTaxRate: (row.city_tax_rate as number) ?? 0.12,
    cityTaxIncome: (row.city_tax_income as number) ?? 0,
    taxRevenue: (row.tax_revenue as number) ?? 0,
    lastMonthDay: (row.last_month_day as number) ?? 0,
    kpiGdpTarget: (row.kpi_gdp_target as number) ?? 0,
    kpiLivelihoodTarget: (row.kpi_livelihood_target as number) ?? 0,
    kpiEcologyTarget: (row.kpi_ecology_target as number) ?? 0,
    kpiBusinessTarget: (row.kpi_business_target as number) ?? 0,
    kpiYear: (row.kpi_year as number) ?? 0,
    subVisitPending: (row.sub_visit_pending as boolean) ?? false,
    subVisitSubId: (row.sub_visit_sub_id as string) ?? null,
    subVisitSubName: (row.sub_visit_sub_name as string) ?? null,
    lastPersonnelYear: (row.last_personnel_year as number) ?? 0,
    deptReportDay: (row.dept_report_day as number) ?? 0,
    lastExchangeDay: (row.last_exchange_day as number) ?? 0,
    lastMinistryRotateDay: (row.last_ministry_rotate_day as number) ?? 0,
    spouseRelationValue: (row.spouse_relation_value as number) ?? 50,
    marriageDay: (row.marriage_day as number) ?? 0,
    playerPosition: (row.player_position as string) ?? (row.rank_name as string) ?? '',
    concurrentPosts: (row.concurrent_posts as string[]) ?? [],
    voteSupport: (row.vote_support as number) ?? 0,
    lastVoteDay: (row.last_vote_day as number) ?? 0,
    nationalGdp: (row.national_gdp as number) ?? 1200000,
    sciTechInvestTotal: (row.sci_tech_invest_total as number) ?? 0,
    sciTechResearchDir: (row.sci_tech_research_dir as string) ?? '',
    sciTechProgress: (row.sci_tech_progress as number) ?? 0,
    sciTechLastActDay: (row.sci_tech_last_act_day as number) ?? 0,
    disciplineLastActDay: (row.discipline_last_act_day as number) ?? 0,
    hearingLastDay: (row.hearing_last_day as number) ?? 0,
    kpiRankingYear: (row.kpi_ranking_year as number) ?? 0,
    kpiRankingResult: (row.kpi_ranking_result as string) ?? '',
    lastAnnualPromoteYear: (row.last_annual_promote_year as number) ?? 0,
    researchCooldowns: (row.research_cooldowns as Record<string, number>) ?? {},
    trainingCooldowns: (row.training_cooldowns as Record<string, number>) ?? {},
    vpActionDays: (row.vp_action_days as Record<string, number>) ?? {},
    centralActionDays: (row.central_action_days as Record<string, number>) ?? {},
    antiCorruptionCases: (row.anti_corruption_cases as import('@/types/game').AntiCorruptionCaseState[]) ?? [],
    surveyProjects: (row.survey_projects as import('@/types/game').SurveyProjectState[]) ?? [],
    policyProjects: (row.policy_projects as import('@/types/game').PolicyProjectState[]) ?? [],
    governanceHistory: (() => {
      const hist = row.governance_history as import('@/types/game').GovernanceHistoryPoint[] | undefined;
      if (Array.isArray(hist) && hist.length > 0) return hist;
      // 旧存档兼容：按当前城市指数补一个基线点，避免走势缺失
      const gdp = (row.city_gdp as number) ?? 50;
      const livelihood = (row.city_livelihood as number) ?? 50;
      const ecology = (row.city_ecology as number) ?? 50;
      const business = (row.city_business as number) ?? 50;
      return [{
        day: (row.game_days as number) ?? 0, gdp, livelihood, ecology, business,
        satisfaction: Math.round(gdp * 0.3 + livelihood * 0.35 + ecology * 0.2 + business * 0.15),
      }];
    })(),
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function rowToSubordinate(row: Record<string, unknown>): Subordinate {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    name: row.name as string,
    position: row.position as string,
    role: row.role as string,
    avatarId: (row.avatar_id as number) ?? 0,
    gender: (row.gender as string) ?? '男',
    ability: row.ability as number,
    loyalty: row.loyalty as number,
    integrity: row.integrity as number,
    experience: row.experience as number,
    faction: ((row.faction as string) ?? 'reform') as import('@/types/game').Faction,
    subLevel: (row.sub_level as number) ?? 1,
    isAppointed: row.is_appointed as boolean,
    appointedRole: row.appointed_role as string | null,
    appointedDept: row.appointed_dept as DeptKey | null,
    deptPosition: ((row.dept_position as string) ?? 'head') as 'head' | 'deputy',
    transferredCity: (row.transferred_city as string) ?? null,
    lastAssessedDay: row.last_assessed_day as number,
    createdAt: row.created_at as string,
  };
}

function rowToBossTask(row: Record<string, unknown>): BossTask {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    title: row.title as string,
    description: row.description as string,
    taskType: row.task_type as string,
    targetValue: row.target_value as number,
    currentValue: row.current_value as number,
    rewardMerit: row.reward_merit as number,
    rewardFavor: row.reward_favor as number,
    status: row.status as BossTask['status'],
    deadlineDays: row.deadline_days as number,
    createdDay: row.created_day as number,
    bossLevel: (row.boss_level as number) ?? 1,
    isPostponed: (row.is_postponed as boolean) ?? false,
    createdAt: row.created_at as string,
  };
}

function rowToPoliceCase(row: Record<string, unknown>): PoliceCase {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    title: row.title as string,
    description: row.description as string,
    caseType: row.case_type as PoliceCase['caseType'],
    difficulty: row.difficulty as number,
    requiredPolice: row.required_police as number,
    rewardMerit: row.reward_merit as number,
    securityChange: row.security_change as number,
    status: row.status as PoliceCase['status'],
    createdDay: row.created_day as number,
    solvedDay: row.solved_day as number | null,
    createdAt: row.created_at as string,
  };
}

// ============ 存档操作 ============

export async function getOrCreateSave(): Promise<PlayerSave | null> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return null;

  const { data, error } = await supabase
    .from('player_saves')
    .select('*')
    .eq('user_id', user.user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return null;
  if (data) {
    // 本地单用户存档：清理重复残留行，始终以最新一条为唯一存档
    const { data: allSaves } = await supabase.from('player_saves').select('id').eq('user_id', user.user.id);
    const duplicates = ((allSaves ?? []) as Record<string, unknown>[])
      .map(r => r.id as string)
      .filter(id => id !== data.id);
    if (duplicates.length > 0) {
      await Promise.all(duplicates.map(id => deleteSave(id)));
    }
    return rowToPlayerSave(data as Record<string, unknown>);
  }

  // 创建新存档（needsCharacterCreation = true，等待角色创建）
  const config = RANK_CONFIG[1];
  const cityName = DEFAULT_CITY_BY_LEVEL[1];
  const { data: newSave, error: createError } = await supabase
    .from('player_saves')
    .insert({
      user_id: user.user.id,
      player_name: '新官员',
      player_gender: '男',
      player_age: 22,
      player_birth_day: 0,
      avatar_id: 0,
      school: '普通本科',
      needs_character_creation: true,
      rank_level: 1,
      rank_name: config.name,
      player_position: config.name,
      merit_points: 0,
      moral_value: 80,
      assessment_grade: '合格',
      tenure_years: 0,
      tenure_days: 0,
      max_tenure_years: config.maxTenureYears,
      game_days: 0,
      city_name: cityName,
      city_gdp: 50,
      city_livelihood: 50,
      city_ecology: 50,
      city_business: 50,
      police_force: 100,
      security_index: 50,
      police_chief_name: null,
      reform_faction: 50,
      pragmatic_faction: 50,
      boss_name: config.bossTitle,
      boss_favor: 50,
      boss2_name: config.bossTitle2,
      boss2_favor: 50,
      boss3_name: config.bossTitle3,
      boss3_favor: 50,
      required_merit: config.requiredMerit,
      required_tenure_years: config.requiredTenureYears,
      is_promotion_available: false,
      is_event_pending: false,
      family_happiness: 50,
      marriage_status: 'single',
      fund_balance: 500,
      city_tax_rate: 0.12,
      city_tax_income: 0,
      governance_history: [{
        day: 0, gdp: 50, livelihood: 50, ecology: 50, business: 50,
        satisfaction: Math.round(50 * 0.3 + 50 * 0.35 + 50 * 0.2 + 50 * 0.15),
      }],
    })
    .select('*')
    .single();

  if (createError || !newSave) return null;

  // 初始化下属
  await initSubordinates(newSave.id, user.user.id);
  // 初始化任务
  await initBossTasks(newSave.id, user.user.id);
  // 初始化案件
  await initPoliceCases(newSave.id, user.user.id, 0);

  return rowToPlayerSave(newSave as Record<string, unknown>);
}

export async function completeCharacterCreation(saveId: string, opts: {
  playerName: string;
  playerGender: string;
  playerAge: number;
  avatarId: number;
  school: string;
}): Promise<PlayerSave | null> {
  const abilityBonus = opts.school === '985院校' ? 10 : opts.school === '211院校' ? 5 : opts.school === '大专院校' ? -5 : 0;
  const { data, error } = await supabase
    .from('player_saves')
    .update({
      player_name: opts.playerName,
      player_gender: opts.playerGender,
      player_age: opts.playerAge,
      player_birth_day: 0,
      avatar_id: opts.avatarId,
      school: opts.school,
      needs_character_creation: false,
      moral_value: Math.min(100, 80 + Math.floor(abilityBonus / 2)),
      updated_at: new Date().toISOString(),
    })
    .eq('id', saveId)
    .select('*')
    .single();
  if (error || !data) return null;
  return rowToPlayerSave(data as Record<string, unknown>);
}

export async function updateSave(saveId: string, updates: Partial<{
  meritPoints: number;
  moralValue: number;
  assessmentGrade: string;
  tenureYears: number;
  tenureDays: number;
  gameDays: number;
  cityGdp: number;
  cityLivelihood: number;
  cityEcology: number;
  cityBusiness: number;
  policeForce: number;
  securityIndex: number;
  policeChiefName: string | null;
  reformFaction: number;
  pragmaticFaction: number;
  bossFavor: number;
  isPromotionAvailable: boolean;
  isEventPending: boolean;
  rankLevel: number;
  rankName: string;
  cityName: string;
  maxTenureYears: number;
  requiredMerit: number;
  requiredTenureYears: number;
  bossName: string;
  playerName: string;
  familyHappiness: number;
  marriageStatus: string;
  playerAge: number;
  eventsThisYear: number;
  lastRankDay: number;
  annualRankPct: number;
  isExcellentRank: boolean;
  cityPopulation: number;
  residentIncome: number;
  eduLevel: number;
  healthcareRate: number;
  housingRate: number;
  fundBalance: number;
  boss2Name: string;
  boss2Favor: number;
  boss3Name: string;
  boss3Favor: number;
  lastRecruitYear: number;
  lastRecruitQuarter: number;
  cityTaxRate: number;
  cityTaxIncome: number;
  taxRevenue: number;
  lastMonthDay: number;
  kpiGdpTarget: number;
  kpiLivelihoodTarget: number;
  kpiEcologyTarget: number;
  kpiBusinessTarget: number;
  kpiYear: number;
  subVisitPending: boolean;
  subVisitSubId: string | null;
  subVisitSubName: string | null;
  lastPersonnelYear: number;
  deptReportDay: number;
  lastExchangeDay: number;
  lastMinistryRotateDay: number;
  spouseRelationValue: number;
  marriageDay: number;
  playerPosition: string;
  concurrentPosts: string[];
  voteSupport: number;
  lastVoteDay: number;
  nationalGdp: number;
  sciTechInvestTotal: number;
  sciTechResearchDir: string;
  sciTechProgress: number;
  sciTechLastActDay: number;
  disciplineLastActDay: number;
  hearingLastDay: number;
  kpiRankingYear: number;
  kpiRankingResult: string;
  lastAnnualPromoteYear: number;
  researchCooldowns: Record<string, number>;
  trainingCooldowns: Record<string, number>;
  vpActionDays: Record<string, number>;
  centralActionDays: Record<string, number>;
  antiCorruptionCases: import('@/types/game').AntiCorruptionCaseState[];
  surveyProjects: import('@/types/game').SurveyProjectState[];
  policyProjects: import('@/types/game').PolicyProjectState[];
  governanceHistory: import('@/types/game').GovernanceHistoryPoint[];
}>): Promise<PlayerSave | null> {
  const dbUpdates: Record<string, unknown> = { updated_at: new Date().toISOString() };

  if (updates.meritPoints !== undefined) dbUpdates.merit_points = Math.round(updates.meritPoints);
  if (updates.moralValue !== undefined) dbUpdates.moral_value = Math.round(updates.moralValue);
  if (updates.assessmentGrade !== undefined) dbUpdates.assessment_grade = updates.assessmentGrade;
  if (updates.tenureYears !== undefined) dbUpdates.tenure_years = Math.round(updates.tenureYears);
  if (updates.tenureDays !== undefined) dbUpdates.tenure_days = Math.round(updates.tenureDays);
  if (updates.gameDays !== undefined) dbUpdates.game_days = Math.round(updates.gameDays);
  if (updates.cityGdp !== undefined) dbUpdates.city_gdp = Math.round(updates.cityGdp);
  if (updates.cityLivelihood !== undefined) dbUpdates.city_livelihood = Math.round(updates.cityLivelihood);
  if (updates.cityEcology !== undefined) dbUpdates.city_ecology = Math.round(updates.cityEcology);
  if (updates.cityBusiness !== undefined) dbUpdates.city_business = Math.round(updates.cityBusiness);
  if (updates.policeForce !== undefined) dbUpdates.police_force = Math.round(updates.policeForce);
  if (updates.securityIndex !== undefined) dbUpdates.security_index = Math.round(updates.securityIndex);
  if (updates.policeChiefName !== undefined) dbUpdates.police_chief_name = updates.policeChiefName;
  if (updates.reformFaction !== undefined) dbUpdates.reform_faction = Math.round(updates.reformFaction);
  if (updates.pragmaticFaction !== undefined) dbUpdates.pragmatic_faction = Math.round(updates.pragmaticFaction);
  if (updates.bossFavor !== undefined) dbUpdates.boss_favor = Math.round(updates.bossFavor);
  if (updates.isPromotionAvailable !== undefined) dbUpdates.is_promotion_available = updates.isPromotionAvailable;
  if (updates.isEventPending !== undefined) dbUpdates.is_event_pending = updates.isEventPending;
  if (updates.rankLevel !== undefined) dbUpdates.rank_level = updates.rankLevel;
  if (updates.rankName !== undefined) dbUpdates.rank_name = updates.rankName;
  if (updates.cityName !== undefined) dbUpdates.city_name = updates.cityName;
  if (updates.maxTenureYears !== undefined) dbUpdates.max_tenure_years = updates.maxTenureYears;
  if (updates.requiredMerit !== undefined) dbUpdates.required_merit = updates.requiredMerit;
  if (updates.requiredTenureYears !== undefined) dbUpdates.required_tenure_years = updates.requiredTenureYears;
  if (updates.bossName !== undefined) dbUpdates.boss_name = updates.bossName;
  if (updates.playerName !== undefined) dbUpdates.player_name = updates.playerName;
  if (updates.familyHappiness !== undefined) dbUpdates.family_happiness = updates.familyHappiness;
  if (updates.marriageStatus !== undefined) dbUpdates.marriage_status = updates.marriageStatus;
  if (updates.playerAge !== undefined) dbUpdates.player_age = updates.playerAge;
  if (updates.eventsThisYear !== undefined) dbUpdates.events_this_year = updates.eventsThisYear;
  if (updates.lastRankDay !== undefined) dbUpdates.last_rank_day = updates.lastRankDay;
  if (updates.annualRankPct !== undefined) dbUpdates.annual_rank_pct = updates.annualRankPct;
  if (updates.isExcellentRank !== undefined) dbUpdates.is_excellent_rank = updates.isExcellentRank;
  if (updates.cityPopulation !== undefined) dbUpdates.city_population = updates.cityPopulation;
  if (updates.residentIncome !== undefined) dbUpdates.resident_income = updates.residentIncome;
  if (updates.eduLevel !== undefined) dbUpdates.edu_level = updates.eduLevel;
  if (updates.healthcareRate !== undefined) dbUpdates.healthcare_rate = updates.healthcareRate;
  if (updates.housingRate !== undefined) dbUpdates.housing_rate = updates.housingRate;
  if (updates.fundBalance !== undefined) dbUpdates.fund_balance = updates.fundBalance;
  if (updates.boss2Name !== undefined) dbUpdates.boss2_name = updates.boss2Name;
  if (updates.boss2Favor !== undefined) dbUpdates.boss2_favor = Math.round(updates.boss2Favor);
  if (updates.boss3Name !== undefined) dbUpdates.boss3_name = updates.boss3Name;
  if (updates.boss3Favor !== undefined) dbUpdates.boss3_favor = Math.round(updates.boss3Favor);
  if (updates.lastRecruitYear !== undefined) dbUpdates.last_recruit_year = updates.lastRecruitYear;
  if (updates.lastRecruitQuarter !== undefined) dbUpdates.last_recruit_quarter = updates.lastRecruitQuarter;
  if (updates.cityTaxRate !== undefined) dbUpdates.city_tax_rate = updates.cityTaxRate;
  if (updates.cityTaxIncome !== undefined) dbUpdates.city_tax_income = updates.cityTaxIncome;
  if (updates.taxRevenue !== undefined) dbUpdates.tax_revenue = updates.taxRevenue;
  if (updates.lastMonthDay !== undefined) dbUpdates.last_month_day = updates.lastMonthDay;
  if (updates.kpiGdpTarget !== undefined) dbUpdates.kpi_gdp_target = updates.kpiGdpTarget;
  if (updates.kpiLivelihoodTarget !== undefined) dbUpdates.kpi_livelihood_target = updates.kpiLivelihoodTarget;
  if (updates.kpiEcologyTarget !== undefined) dbUpdates.kpi_ecology_target = updates.kpiEcologyTarget;
  if (updates.kpiBusinessTarget !== undefined) dbUpdates.kpi_business_target = updates.kpiBusinessTarget;
  if (updates.kpiYear !== undefined) dbUpdates.kpi_year = updates.kpiYear;
  if (updates.subVisitPending !== undefined) dbUpdates.sub_visit_pending = updates.subVisitPending;
  if (updates.subVisitSubId !== undefined) dbUpdates.sub_visit_sub_id = updates.subVisitSubId;
  if (updates.subVisitSubName !== undefined) dbUpdates.sub_visit_sub_name = updates.subVisitSubName;
  if (updates.lastPersonnelYear !== undefined) dbUpdates.last_personnel_year = updates.lastPersonnelYear;
  if (updates.deptReportDay !== undefined) dbUpdates.dept_report_day = updates.deptReportDay;
  if (updates.lastExchangeDay !== undefined) dbUpdates.last_exchange_day = updates.lastExchangeDay;
  if (updates.lastMinistryRotateDay !== undefined) dbUpdates.last_ministry_rotate_day = updates.lastMinistryRotateDay;
  if (updates.spouseRelationValue !== undefined) dbUpdates.spouse_relation_value = updates.spouseRelationValue;
  if (updates.marriageDay !== undefined) dbUpdates.marriage_day = updates.marriageDay;
  if (updates.playerPosition !== undefined) dbUpdates.player_position = updates.playerPosition;
  if (updates.concurrentPosts !== undefined) dbUpdates.concurrent_posts = updates.concurrentPosts;
  if (updates.voteSupport !== undefined) dbUpdates.vote_support = Math.round(updates.voteSupport);
  if (updates.lastVoteDay !== undefined) dbUpdates.last_vote_day = updates.lastVoteDay;
  if (updates.nationalGdp !== undefined) dbUpdates.national_gdp = Math.round(updates.nationalGdp);
  if (updates.sciTechInvestTotal !== undefined) dbUpdates.sci_tech_invest_total = Math.round(updates.sciTechInvestTotal);
  if (updates.sciTechResearchDir !== undefined) dbUpdates.sci_tech_research_dir = updates.sciTechResearchDir;
  if (updates.sciTechProgress !== undefined) dbUpdates.sci_tech_progress = Math.round(updates.sciTechProgress);
  if (updates.sciTechLastActDay !== undefined) dbUpdates.sci_tech_last_act_day = updates.sciTechLastActDay;
  if (updates.disciplineLastActDay !== undefined) dbUpdates.discipline_last_act_day = updates.disciplineLastActDay;
  if (updates.hearingLastDay !== undefined) dbUpdates.hearing_last_day = updates.hearingLastDay;
  if (updates.kpiRankingYear !== undefined) dbUpdates.kpi_ranking_year = updates.kpiRankingYear;
  if (updates.kpiRankingResult !== undefined) dbUpdates.kpi_ranking_result = updates.kpiRankingResult;
  if (updates.lastAnnualPromoteYear !== undefined) dbUpdates.last_annual_promote_year = updates.lastAnnualPromoteYear;
  if (updates.researchCooldowns !== undefined) dbUpdates.research_cooldowns = updates.researchCooldowns;
  if (updates.trainingCooldowns !== undefined) dbUpdates.training_cooldowns = updates.trainingCooldowns;
  if (updates.vpActionDays !== undefined) dbUpdates.vp_action_days = updates.vpActionDays;
  if (updates.centralActionDays !== undefined) dbUpdates.central_action_days = updates.centralActionDays;
  if (updates.antiCorruptionCases !== undefined) dbUpdates.anti_corruption_cases = updates.antiCorruptionCases;
  if (updates.surveyProjects !== undefined) dbUpdates.survey_projects = updates.surveyProjects;
  if (updates.policyProjects !== undefined) dbUpdates.policy_projects = updates.policyProjects;
  if (updates.governanceHistory !== undefined) dbUpdates.governance_history = updates.governanceHistory;

  // 将本次 dbUpdates 合并进待写队列（同键取最新值），通过防抖层批量提交
  const existing = pendingUpdates.get(saveId) ?? {};
  pendingUpdates.set(saveId, { ...existing, ...dbUpdates });
  return flushSaveNow(saveId);
}

// ============ 下属操作 ============

const SUBORDINATE_NAMES_MALE = ['张伟', '王磊', '李强', '刘洋', '赵磊', '孙辉', '吴刚', '郑博', '韩杰', '冯刚', '陈勇', '周毅'];
const SUBORDINATE_NAMES_FEMALE = ['王芳', '陈敏', '周娟', '冯霞', '李静', '张丽', '刘云', '赵雪', '孙梅', '吴萍'];
const POSITIONS = ['副科长', '科员', '主任科员', '副主任', '主任', '办公室主任', '专员'];

export async function initSubordinates(saveId: string, userId: string) {
  // 12个部门每个分配正职+副职，共24人 + 2名待命下属
  const DEPT_KEYS: DeptKey[] = ['police', 'ndrc', 'finance', 'urban', 'education', 'health', 'ecology', 'market', 'agriculture', 'personnel', 'invest', 'tax'];
  const FACTIONS: import('@/types/game').Faction[] = ['reform', 'pragmatic', 'neutral'];
  const subs = [];

  const makeSub = (deptKey: DeptKey | null, isAppointed: boolean, deptPosition: 'head' | 'deputy') => {
    const isFemale = Math.random() < 0.35;
    const gender = isFemale ? '女' : '男';
    const namePool = isFemale ? SUBORDINATE_NAMES_FEMALE : SUBORDINATE_NAMES_MALE;
    const name = namePool[Math.floor(Math.random() * namePool.length)];
    const cfg = deptKey ? DEPT_CONFIG[deptKey] : null;
    const roleLabel = cfg ? (deptPosition === 'head' ? cfg.headTitle : cfg.deputyTitle) : null;
    const faction = FACTIONS[Math.floor(Math.random() * FACTIONS.length)];
    return {
      save_id: saveId,
      user_id: userId,
      name,
      gender,
      position: POSITIONS[Math.floor(Math.random() * POSITIONS.length)],
      role: 'regular',
      avatar_id: Math.floor(Math.random() * 8),
      ability: 45 + Math.floor(Math.random() * 30),
      loyalty: 50 + Math.floor(Math.random() * 30),
      integrity: 50 + Math.floor(Math.random() * 30),
      experience: 30 + Math.floor(Math.random() * 30),
      faction,
      sub_level: 1,
      is_appointed: isAppointed,
      appointed_role: roleLabel,
      appointed_dept: deptKey,
      dept_position: deptPosition,
      transferred_city: null,
      last_assessed_day: 0,
    };
  };

  // 12 正职
  for (const dk of DEPT_KEYS) subs.push(makeSub(dk, true, 'head'));
  // 12 副职
  for (const dk of DEPT_KEYS) subs.push(makeSub(dk, true, 'deputy'));
  // 额外2名待命下属
  subs.push(makeSub(null, false, 'head'));
  subs.push(makeSub(null, false, 'head'));

  await supabase.from('subordinates').insert(subs);
}

export async function getSubordinates(saveId: string): Promise<Subordinate[]> {
  const { data, error } = await supabase
    .from('subordinates')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: true });

  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToSubordinate);
}

/**
 * 按玩家当前职级过滤下属：
 * rankLevel R 的玩家只能管理 subLevel 在 [R-3, R-1] 范围内的直属下属
 * （例如国务院部长12级只看9-11级下属，省委书记11级只看8-10级）
 */
export async function getSubordinatesByRank(saveId: string, rankLevel: number): Promise<Subordinate[]> {
  const minSub = Math.max(1, rankLevel - 3);
  const maxSub = Math.max(1, rankLevel - 1);
  const { data, error } = await supabase
    .from('subordinates')
    .select('*')
    .eq('save_id', saveId)
    .gte('sub_level', minSub)
    .lte('sub_level', maxSub)
    .order('sub_level', { ascending: false });

  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToSubordinate);
}

/** 获取某存档下所有下属（不过滤职级，供KPI排名等全量场景使用） */
export async function getAllSubordinates(saveId: string): Promise<Subordinate[]> {
  const { data, error } = await supabase
    .from('subordinates')
    .select('*')
    .eq('save_id', saveId)
    .is('transferred_city', null)
    .order('sub_level', { ascending: false })
    .limit(200);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToSubordinate);
}

export async function appointSubordinate(
  subId: string,
  role: string | null,
  roleLabel: string | null,
  deptKey: DeptKey | null,
  deptPosition: 'head' | 'deputy' | 'staff' = 'head',
): Promise<boolean> {
  const { data: before } = await supabase.from('subordinates').select('*').eq('id', subId).maybeSingle();
  const { error } = await supabase
    .from('subordinates')
    .update({ is_appointed: !!role, appointed_role: roleLabel, appointed_dept: deptKey, dept_position: deptPosition })
    .eq('id', subId);
  return !error;
}

export async function transferSubordinate(subId: string, targetCity: string): Promise<boolean> {
  const { error } = await supabase
    .from('subordinates')
    .update({ transferred_city: targetCity, is_appointed: false, appointed_role: null, appointed_dept: null })
    .eq('id', subId);
  return !error;
}

/** 把下属任免同步记入个人履历，保持人事档案完整 */
export async function recordSubAppointment(
  sub: { id: string; saveId: string; name: string; appointedRole: string | null; appointedDept: DeptKey | null; position: string },
  gameDays: number,
  action: 'appoint' | 'remove',
): Promise<void> {
  if (sub.appointedRole) await closeSubResume(sub.id, gameDays);
  if (action === 'appoint') {
    await addSubResume(
      sub.saveId, sub.id, sub.position,
      sub.appointedDept ? (DEPT_CONFIG[sub.appointedDept]?.name ?? sub.appointedDept) : '机关',
      gameDays, '任命',
    );
  }
}

/** 获取所有已调任的历史下属 */
export async function getTransferredSubordinates(saveId: string): Promise<Subordinate[]> {
  const { data, error } = await supabase
    .from('subordinates')
    .select('*')
    .eq('save_id', saveId)
    .not('transferred_city', 'is', null)
    .order('sub_level', { ascending: false });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToSubordinate);
}

/** 召回历史调任下属到当前队伍（清除 transferred_city） */
export async function recallSubordinate(subId: string): Promise<boolean> {
  const { error } = await supabase
    .from('subordinates')
    .update({ transferred_city: null, is_appointed: false, appointed_role: null, appointed_dept: null })
    .eq('id', subId);
  return !error;
}

export async function assessSubordinate(subId: string, currentDay: number, abilityDelta: number, loyaltyDelta: number, integrityDelta: number, expDelta: number): Promise<boolean> {
  const { data } = await supabase.from('subordinates').select('ability, loyalty, integrity, experience').eq('id', subId).single();
  if (!data) return false;
  const row = data as Record<string, unknown>;
  const { error } = await supabase.from('subordinates').update({
    ability: Math.max(0, Math.min(100, (row.ability as number) + abilityDelta)),
    loyalty: Math.max(0, Math.min(100, (row.loyalty as number) + loyaltyDelta)),
    integrity: Math.max(0, Math.min(100, (row.integrity as number) + integrityDelta)),
    experience: Math.max(0, Math.min(100, (row.experience as number) + expDelta)),
    last_assessed_day: currentDay,
  }).eq('id', subId);
  return !error;
}

// 批量更新下属任意数字属性（培训班等功能使用）
export async function updateSubordinateAttrs(subId: string, attrs: Record<string, number>): Promise<boolean> {
  const { error } = await supabase.from('subordinates').update(attrs).eq('id', subId);
  return !error;
}

// ============ 任务操作 ============

const TASK_TEMPLATES = [
  { title: '提升GDP指数', description: '上级要求本年度GDP指数提升至60以上，以彰显经济发展成效。', taskType: 'city', targetValue: 60, rewardMerit: 30, rewardFavor: 15 },
  { title: '改善民生满意度', description: '民意调查显示民生指数偏低，需要切实举措改善百姓生活。', taskType: 'city', targetValue: 60, rewardMerit: 25, rewardFavor: 12 },
  { title: '治安整治行动', description: '上级指示开展专项整治，要求治安指数达到65以上。', taskType: 'security', targetValue: 65, rewardMerit: 20, rewardFavor: 10 },
  { title: '政绩考核达标', description: '年度政绩考核在即，需积累足够政绩值以获得良好评级。', taskType: 'merit', targetValue: 50, rewardMerit: 35, rewardFavor: 18 },
  { title: '营商环境优化', description: '省级调研组将来访，要求优化营商环境，提升至65以上。', taskType: 'city', targetValue: 65, rewardMerit: 28, rewardFavor: 14 },
];

export async function initBossTasks(saveId: string, userId: string) {
  // 三级上司各分配1~2个任务，boss_level 1/2/3
  // 新手期保护：初始任务截止日期额外延长30天，帮助新玩家从容上手
  const NEWBIE_GRACE_DAYS = 30;
  const templates = [
    { ...TASK_TEMPLATES[0], bossLevel: 1, deadlineMult: 1 },
    { ...TASK_TEMPLATES[1], bossLevel: 1, deadlineMult: 1 },
    { ...TASK_TEMPLATES[2], bossLevel: 2, deadlineMult: 2 },
    { ...TASK_TEMPLATES[3], bossLevel: 3, deadlineMult: 2 },
  ];
  const tasks = templates.map((t) => ({
    save_id: saveId,
    user_id: userId,
    title: t.title,
    description: t.description,
    task_type: t.taskType,
    target_value: t.targetValue,
    current_value: 0,
    reward_merit: t.rewardMerit,
    reward_favor: t.rewardFavor,
    status: 'active',
    deadline_days: GAME_YEAR_DAYS * t.deadlineMult + NEWBIE_GRACE_DAYS,
    created_day: 0,
    boss_level: t.bossLevel,
    is_postponed: false,
  }));
  await supabase.from('boss_tasks').insert(tasks);
}

export async function getBossTasks(saveId: string): Promise<BossTask[]> {
  const { data, error } = await supabase
    .from('boss_tasks')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: true });

  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToBossTask);
}

export async function completeTask(taskId: string): Promise<boolean> {
  const { error } = await supabase.from('boss_tasks').update({ status: 'completed' }).eq('id', taskId);
  return !error;
}

// 申请减负：延期30天，标记已申请
export async function postponeTask(taskId: string, extraDays: number): Promise<boolean> {
  const { data: row } = await supabase.from('boss_tasks').select('deadline_days').eq('id', taskId).single();
  if (!row) return false;
  const newDeadline = (row.deadline_days as number) + extraDays;
  const { error } = await supabase.from('boss_tasks').update({
    deadline_days: newDeadline,
    is_postponed: true,
  }).eq('id', taskId);
  return !error;
}

export async function addNewTask(saveId: string, userId: string, gameDays: number): Promise<void> {
  const tpl = TASK_TEMPLATES[Math.floor(Math.random() * TASK_TEMPLATES.length)];
  const bossLevel = Math.ceil(Math.random() * 3);
  await supabase.from('boss_tasks').insert({
    save_id: saveId,
    user_id: userId,
    title: tpl.title,
    description: tpl.description,
    task_type: tpl.taskType,
    target_value: tpl.targetValue,
    current_value: 0,
    reward_merit: tpl.rewardMerit,
    reward_favor: tpl.rewardFavor,
    status: 'active',
    deadline_days: gameDays + GAME_YEAR_DAYS,
    created_day: gameDays,
    boss_level: bossLevel,
    is_postponed: false,
  });
}

// ============ 案件操作 ============

const CASE_TEMPLATES = [
  { title: '连环入室盗窃案', description: '城区多处居民楼发生入室盗窃，嫌疑人惯用相同手法，有组织作案迹象。居民恐慌，媒体关注。', caseType: 'criminal' as const, difficulty: 40, requiredPolice: 15, rewardMerit: 12, securityChange: 8 },
  { title: '涉黄赌场端掉', description: '线报显示辖区某地下室长期经营赌场，参与人员众多，涉案金额较大。', caseType: 'criminal' as const, difficulty: 50, requiredPolice: 20, rewardMerit: 15, securityChange: 10 },
  { title: '官员腐败举报查处', description: '纪委转来群众举报，某科级干部涉嫌收受贿赂，需配合调查。', caseType: 'corruption' as const, difficulty: 60, requiredPolice: 10, rewardMerit: 20, securityChange: 5 },
  { title: '贩毒团伙打击', description: '情报部门掌握一处中转毒品的窝点线索，需要组织精干力量实施抓捕。', caseType: 'drug' as const, difficulty: 70, requiredPolice: 30, rewardMerit: 25, securityChange: 15 },
  { title: '电信诈骗团伙侦破', description: '多名群众报案称遭受网络电信诈骗，受骗金额巨大，犯罪团伙藏匿于辖区。', caseType: 'fraud' as const, difficulty: 55, requiredPolice: 20, rewardMerit: 18, securityChange: 12 },
  { title: '寻衅滋事团伙处置', description: '辖区内一帮社会闲散人员多次寻衅滋事，严重影响社会秩序。', caseType: 'criminal' as const, difficulty: 35, requiredPolice: 12, rewardMerit: 10, securityChange: 7 },
];

export async function initPoliceCases(saveId: string, userId: string, gameDays: number) {
  const cases = CASE_TEMPLATES.slice(0, 4).map(c => ({
    save_id: saveId,
    user_id: userId,
    title: c.title,
    description: c.description,
    case_type: c.caseType,
    difficulty: c.difficulty,
    required_police: c.requiredPolice,
    reward_merit: c.rewardMerit,
    security_change: c.securityChange,
    status: 'pending',
    created_day: gameDays,
  }));
  await supabase.from('police_cases').insert(cases);
}

export async function getPoliceCases(saveId: string): Promise<PoliceCase[]> {
  const { data, error } = await supabase
    .from('police_cases')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToPoliceCase);
}

export async function solveCase(caseId: string, gameDays: number): Promise<boolean> {
  const { error } = await supabase
    .from('police_cases')
    .update({ status: 'solved', solved_day: gameDays })
    .eq('id', caseId);
  return !error;
}

export async function addNewCases(saveId: string, userId: string, gameDays: number): Promise<void> {
  const indices = Array.from({ length: CASE_TEMPLATES.length }, (_, i) => i)
    .sort(() => Math.random() - 0.5)
    .slice(0, 2);

  const cases = indices.map(i => ({
    save_id: saveId,
    user_id: userId,
    title: CASE_TEMPLATES[i].title,
    description: CASE_TEMPLATES[i].description,
    case_type: CASE_TEMPLATES[i].caseType,
    difficulty: CASE_TEMPLATES[i].difficulty,
    required_police: CASE_TEMPLATES[i].requiredPolice,
    reward_merit: CASE_TEMPLATES[i].rewardMerit,
    security_change: CASE_TEMPLATES[i].securityChange,
    status: 'pending',
    created_day: gameDays,
  }));
  await supabase.from('police_cases').insert(cases);
}

// ============ 政务日历归档（事件 / 信访 / 履历）============

/** 统一归档入口：把处置结果写入对应归档表，供政务日历时间轴读取 */
export async function archiveCalendarEntry(
  table: 'event_records' | 'petition_events' | 'career_records',
  row: Record<string, unknown>,
): Promise<boolean> {
  const { error } = await supabase.from(table).insert(row);
  return !error;
}

// ============ 事件记录 ============

export async function saveEventRecord(record: Omit<EventRecord, 'id' | 'createdAt'>): Promise<boolean> {
  const { error } = await supabase.from('event_records').insert({
    save_id: record.saveId,
    user_id: record.userId,
    event_type: record.eventType,
    title: record.title,
    description: record.description,
    choice_index: record.choiceIndex,
    choice_text: record.choiceText,
    merit_change: record.meritChange,
    moral_change: record.moralChange,
    gdp_change: record.gdpChange,
    livelihood_change: record.livelihoodChange,
    ecology_change: record.ecologyChange,
    business_change: record.businessChange,
    game_day: record.gameDay,
  });
  return !error;
}

// ============ 家庭成员操作 ============

function rowToFamilyMember(row: Record<string, unknown>): FamilyMember {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    memberType: row.member_type as FamilyMember['memberType'],
    name: row.name as string,
    gender: (row.gender as string) ?? '男',
    birthDay: (row.birth_day as number) ?? 0,
    personality: (row.personality as string) ?? '温和',
    job: (row.job as string) ?? '教师',
    studyScore: (row.study_score as number) ?? 50,
    healthScore: (row.health_score as number) ?? 80,
    moralScore: (row.moral_score as number) ?? 80,
    isAdult: (row.is_adult as boolean) ?? false,
    adultPath: row.adult_path as string | null,
    createdAt: row.created_at as string,
  };
}

export async function getFamilyMembers(saveId: string): Promise<FamilyMember[]> {
  const { data, error } = await supabase
    .from('family_members')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToFamilyMember);
}

const SPOUSE_PERSONALITIES = ['温和', '贤惠', '开朗', '理性', '独立', '体贴', '直爽', '睿智'];
const SPOUSE_JOBS_FEMALE = ['教师', '医生', '工程师', '公务员', '企业职员', '律师', '会计师', '护士'];
const SPOUSE_JOBS_MALE = ['教师', '医生', '工程师', '公务员', '企业管理', '律师', '警察', '教授'];

export async function addSpouse(saveId: string, userId: string, name: string, gender: string, gameDays: number): Promise<FamilyMember | null> {
  const personality = SPOUSE_PERSONALITIES[Math.floor(Math.random() * SPOUSE_PERSONALITIES.length)];
  const jobPool = gender === '女' ? SPOUSE_JOBS_FEMALE : SPOUSE_JOBS_MALE;
  const job = jobPool[Math.floor(Math.random() * jobPool.length)];
  const { data, error } = await supabase
    .from('family_members')
    .insert({
      save_id: saveId,
      user_id: userId,
      member_type: 'spouse',
      name,
      gender,
      birth_day: gameDays - GAME_YEAR_DAYS * (20 + Math.floor(Math.random() * 8)),
      personality,
      job,
      study_score: 50,
      health_score: 85,
      moral_score: 80,
      is_adult: true,
    })
    .select('*')
    .single();
  if (error || !data) return null;
  return rowToFamilyMember(data as Record<string, unknown>);
}

const CHILD_NAMES_MALE = ['子轩', '浩然', '明睿', '文博', '宇航', '泽宇', '志远', '嘉豪'];
const CHILD_NAMES_FEMALE = ['思雨', '雨欣', '晓彤', '梦琪', '若曦', '佳颖', '静怡', '雪儿'];

export async function addChild(saveId: string, userId: string, gender: string, gameDays: number, familyName: string): Promise<FamilyMember | null> {
  const namePool = gender === '女' ? CHILD_NAMES_FEMALE : CHILD_NAMES_MALE;
  const childName = familyName + namePool[Math.floor(Math.random() * namePool.length)];
  const { data, error } = await supabase
    .from('family_members')
    .insert({
      save_id: saveId,
      user_id: userId,
      member_type: 'child',
      name: childName,
      gender,
      birth_day: gameDays,
      personality: SPOUSE_PERSONALITIES[Math.floor(Math.random() * SPOUSE_PERSONALITIES.length)],
      job: '学生',
      study_score: 50,
      health_score: 90,
      moral_score: 80,
      is_adult: false,
    })
    .select('*')
    .single();
  if (error || !data) return null;
  return rowToFamilyMember(data as Record<string, unknown>);
}

export async function updateFamilyMember(memberId: string, updates: Partial<{
  studyScore: number;
  healthScore: number;
  moralScore: number;
  isAdult: boolean;
  adultPath: string;
  job: string;
}>): Promise<boolean> {
  const dbUp: Record<string, unknown> = {};
  if (updates.studyScore !== undefined) dbUp.study_score = updates.studyScore;
  if (updates.healthScore !== undefined) dbUp.health_score = updates.healthScore;
  if (updates.moralScore !== undefined) dbUp.moral_score = updates.moralScore;
  if (updates.isAdult !== undefined) dbUp.is_adult = updates.isAdult;
  if (updates.adultPath !== undefined) dbUp.adult_path = updates.adultPath;
  if (updates.job !== undefined) dbUp.job = updates.job;
  const { error } = await supabase.from('family_members').update(dbUp).eq('id', memberId);
  return !error;
}

// ============ 建设项目 ============
function rowToBuildProject(row: Record<string, unknown>): import('@/types/game').BuildProject {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    name: row.name as string,
    category: row.category as import('@/types/game').BuildCategory,
    costMerit: row.cost_merit as number,
    durationDays: row.duration_days as number,
    startDay: row.start_day as number,
    finishDay: row.finish_day as number,
    status: row.status as 'building' | 'done',
    effectType: row.effect_type as import('@/types/game').EffectType,
    effectValue: row.effect_value as number,
    meritReward: row.merit_reward as number,
    createdAt: row.created_at as string,
  };
}

export async function getBuildProjects(saveId: string): Promise<import('@/types/game').BuildProject[]> {
  const { data, error } = await supabase
    .from('construction_projects')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: false });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToBuildProject);
}

export async function startBuildProject(
  saveId: string, userId: string, gameDays: number,
  tpl: import('@/types/game').BuildProjectTemplate
): Promise<import('@/types/game').BuildProject | null> {
  const { data, error } = await supabase
    .from('construction_projects')
    .insert({
      save_id: saveId,
      user_id: userId,
      name: tpl.name,
      category: tpl.category,
      cost_merit: tpl.costMerit,
      duration_days: tpl.durationDays,
      start_day: gameDays,
      finish_day: gameDays + tpl.durationDays,
      status: 'building',
      effect_type: tpl.effectType,
      effect_value: tpl.effectValue,
      merit_reward: tpl.meritReward,
    })
    .select('*')
    .single();
  if (error || !data) return null;
  return rowToBuildProject(data as Record<string, unknown>);
}

export async function completeBuildProjects(saveId: string, gameDays: number): Promise<import('@/types/game').BuildProject[]> {
  // 查找到期项目
  const { data, error } = await supabase
    .from('construction_projects')
    .select('*')
    .eq('save_id', saveId)
    .eq('status', 'building')
    .lte('finish_day', gameDays);
  if (error || !data || data.length === 0) return [];
  const projects = (data as Record<string, unknown>[]).map(rowToBuildProject);
  const ids = projects.map(p => p.id);
  await supabase.from('construction_projects').update({ status: 'done' }).in('id', ids);
  return projects;
}

// ============ 管辖区域 ============
function rowToArea(row: Record<string, unknown>): import('@/types/game').GoverningArea {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    areaName: row.area_name as string,
    areaType: row.area_type as 'town' | 'district',
    devIndex: row.dev_index as number,
    favorIndex: row.favor_index as number,
    lastVisitedDay: row.last_visited_day as number,
    lastInvestedDay: row.last_invested_day as number,
    createdAt: row.created_at as string,
  };
}

export async function getGoverningAreas(saveId: string): Promise<import('@/types/game').GoverningArea[]> {
  const { data, error } = await supabase
    .from('governing_areas')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: true });
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(rowToArea);
}

export async function initGoverningAreas(
  saveId: string, userId: string,
  areas: { name: string; type: 'village' | 'town' | 'district' | 'city_level' }[]
): Promise<boolean> {
  // 先清空旧区域
  await supabase.from('governing_areas').delete().eq('save_id', saveId);
  if (areas.length === 0) return true;
  const rows = areas.map(a => ({
    save_id: saveId,
    user_id: userId,
    area_name: a.name,
    area_type: a.type,
    dev_index: 40 + Math.floor(Math.random() * 30),
    favor_index: 40 + Math.floor(Math.random() * 30),
    last_visited_day: 0,
    last_invested_day: 0,
  }));
  const { error } = await supabase.from('governing_areas').insert(rows);
  return !error;
}

export async function investArea(areaId: string, devDelta: number): Promise<boolean> {
  const { data } = await supabase.from('governing_areas').select('dev_index').eq('id', areaId).single();
  if (!data) return false;
  const newVal = Math.min(100, (data as Record<string, number>).dev_index + devDelta);
  const { error } = await supabase.from('governing_areas').update({ dev_index: newVal, last_invested_day: 0 }).eq('id', areaId);
  return !error;
}

export async function visitArea(areaId: string, visitDay: number, favorDelta: number): Promise<boolean> {
  const { data } = await supabase.from('governing_areas').select('favor_index').eq('id', areaId).single();
  if (!data) return false;
  const newFavor = Math.min(100, (data as Record<string, number>).favor_index + favorDelta);
  const { error } = await supabase.from('governing_areas').update({ favor_index: newFavor, last_visited_day: visitDay }).eq('id', areaId);
  return !error;
}

export async function updateAreaDevIndex(areaId: string, gameDays: number): Promise<void> {
  await supabase.from('governing_areas').update({ last_invested_day: gameDays }).eq('id', areaId);
}

// ============ 补充下属至职级上限 ============
export async function supplementSubordinates(
  saveId: string, userId: string, rankLevel: number, currentCount: number
): Promise<number> {
  const { SUBORDINATE_LIMIT } = await import('@/types/game');
  const limit = SUBORDINATE_LIMIT[rankLevel] ?? 5;
  const needed = limit - currentCount;
  if (needed <= 0) return 0;

  const NAMES_MALE = ['张伟', '王磊', '李强', '刘洋', '赵磊', '孙辉', '吴刚', '郑博', '韩杰', '冯刚', '陈勇', '周毅', '林峰', '黄浩', '马超'];
  const NAMES_FEMALE = ['王芳', '陈敏', '周娟', '冯霞', '李静', '张丽', '刘云', '赵雪', '孙梅', '吴萍', '林慧', '黄婷', '马晓'];
  const POSITIONS = ['副科长', '科员', '主任科员', '副主任', '主任', '办公室主任', '专员', '副处长', '处长'];

  const rows = Array.from({ length: needed }, () => {
    const isMale = Math.random() > 0.45;
    const names = isMale ? NAMES_MALE : NAMES_FEMALE;
    const name = names[Math.floor(Math.random() * names.length)];
    return {
      save_id: saveId,
      user_id: userId,
      name,
      position: POSITIONS[Math.floor(Math.random() * POSITIONS.length)],
      role: '普通干部',
      avatar_id: Math.floor(Math.random() * 6),
      gender: isMale ? '男' : '女',
      ability: 40 + Math.floor(Math.random() * 30),
      loyalty: 40 + Math.floor(Math.random() * 30),
      integrity: 50 + Math.floor(Math.random() * 30),
      experience: 10 + Math.floor(Math.random() * 30),
      is_appointed: false,
      appointed_role: null,
      appointed_dept: null,
      dept_position: 'head',
      transferred_city: null,
      last_assessed_day: 0,
    };
  });

  await supabase.from('subordinates').insert(rows);
  return needed;
}

// ============ 招募候选人 ============
function rowToRecruit(row: Record<string, unknown>): RecruitCandidate {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    yearKey: row.year_key as number,
    name: row.name as string,
    gender: (row.gender as string) ?? '男',
    avatarId: (row.avatar_id as number) ?? 0,
    ability: row.ability as number,
    loyalty: row.loyalty as number,
    integrity: row.integrity as number,
    experience: row.experience as number,
    trait: (row.trait as string) ?? '',
    rankOrder: (row.rank_order as number) ?? null,
    status: (row.status as RecruitCandidate['status']) ?? 'pending',
    createdAt: row.created_at as string,
  };
}

const RECRUIT_NAMES_MALE = ['刘海', '陈磊', '王建国', '赵兴', '孙鹏', '李博', '张浩', '周翔', '吴杰', '郑刚', '钱志远', '冯磊'];
const RECRUIT_NAMES_FEMALE = ['刘慧', '陈雪', '王晓燕', '赵婷', '孙丽', '李萍', '张婧', '周雅', '吴敏', '郑静'];

export async function getOrCreateRecruitCandidates(
  saveId: string, userId: string, yearKey: number
): Promise<RecruitCandidate[]> {
  // 查询当年候选人
  const { data: existing } = await supabase
    .from('recruit_candidates')
    .select('*')
    .eq('save_id', saveId)
    .eq('year_key', yearKey)
    .order('created_at', { ascending: true });
  if (existing && existing.length > 0) return (existing as Record<string, unknown>[]).map(rowToRecruit);

  // 生成10名候选人
  const rows = Array.from({ length: 10 }, () => {
    const isMale = Math.random() > 0.4;
    const names = isMale ? RECRUIT_NAMES_MALE : RECRUIT_NAMES_FEMALE;
    const name = names[Math.floor(Math.random() * names.length)];
    const trait = SUB_TRAITS[Math.floor(Math.random() * SUB_TRAITS.length)];
    return {
      save_id: saveId,
      user_id: userId,
      year_key: yearKey,
      name,
      gender: isMale ? '男' : '女',
      avatar_id: Math.floor(Math.random() * 8),
      ability: 45 + Math.floor(Math.random() * 40),
      loyalty: 50 + Math.floor(Math.random() * 35),
      integrity: 50 + Math.floor(Math.random() * 35),
      experience: 15 + Math.floor(Math.random() * 35),
      trait,
      rank_order: null,
      status: 'pending',
    };
  });
  const { data: created } = await supabase.from('recruit_candidates').insert(rows).select('*');
  if (!created) return [];
  return (created as Record<string, unknown>[]).map(rowToRecruit);
}

export async function selectRecruit(candidateId: string, rankOrder: number): Promise<boolean> {
  const { error } = await supabase
    .from('recruit_candidates')
    .update({ status: 'selected', rank_order: rankOrder })
    .eq('id', candidateId);
  return !error;
}

export async function dismissRecruit(candidateId: string): Promise<boolean> {
  const { error } = await supabase
    .from('recruit_candidates')
    .update({ status: 'dismissed', rank_order: null })
    .eq('id', candidateId);
  return !error;
}

// 确认招募：将选中的候选人加入下属列表，最多3名，并更新季度招募记录
export async function confirmRecruits(saveId: string, userId: string, yearKey: number): Promise<number> {
  const { data } = await supabase
    .from('recruit_candidates')
    .select('*')
    .eq('save_id', saveId)
    .eq('year_key', yearKey)
    .eq('status', 'selected')
    .order('rank_order', { ascending: true })
    .limit(3);
  if (!data || data.length === 0) return 0;

  const rows = (data as Record<string, unknown>[]).map(r => ({
    save_id: saveId,
    user_id: userId,
    name: r.name,
    position: '新录用干部',
    role: '新干部',
    avatar_id: r.avatar_id,
    gender: r.gender,
    ability: r.ability,
    loyalty: r.loyalty,
    integrity: r.integrity,
    experience: r.experience,
    is_appointed: false,
    appointed_role: null,
    appointed_dept: null,
    dept_position: 'deputy',
    transferred_city: null,
    last_assessed_day: 0,
  }));
  await supabase.from('subordinates').insert(rows);
  // 标记本季度已完成招募
  await supabase
    .from('recruit_candidates')
    .update({ status: 'dismissed' })
    .eq('save_id', saveId)
    .eq('year_key', yearKey);
  // 更新 player_saves.last_recruit_quarter
  await supabase
    .from('player_saves')
    .update({ last_recruit_quarter: yearKey })
    .eq('id', saveId);
  return rows.length;
}

// ============ 下属拜访 ============
// 随机触发：选一个高忠诚度下属拜访
export async function triggerSubVisit(saveId: string): Promise<{ subId: string; subName: string } | null> {
  const { data } = await supabase
    .from('subordinates')
    .select('id, name, loyalty')
    .eq('save_id', saveId)
    .gte('loyalty', 60)
    .order('loyalty', { ascending: false })
    .limit(10);
  if (!data || data.length === 0) return null;
  const pool = data as { id: string; name: string; loyalty: number }[];
  const picked = pool[Math.floor(Math.random() * Math.min(pool.length, 5))];
  return { subId: picked.id, subName: picked.name };
}

// 响应拜访：增加忠诚度+好感度
export async function resolveSubVisit(
  saveId: string, subId: string, accept: boolean
): Promise<void> {
  if (accept) {
    const { data } = await supabase.from('subordinates').select('loyalty').eq('id', subId).maybeSingle();
    if (data) {
      const row = data as { loyalty: number };
      await supabase.from('subordinates').update({
        loyalty: Math.min(100, row.loyalty + 8),
      }).eq('id', subId);
    }
  }
  await supabase.from('player_saves').update({
    sub_visit_pending: false,
    sub_visit_sub_id: null,
    sub_visit_sub_name: null,
  }).eq('id', saveId);
}

// ============ 年度考核（按能力高低分级不合格率）============
// 能力<70 → 20%不合格；能力>=70 → 5%不合格；调任下属不参与
export async function runAnnualSubAssessment(saveId: string, currentDay: number): Promise<{
  failed: string[]; passed: string[];
}> {
  const { data } = await supabase
    .from('subordinates')
    .select('id, name, ability, integrity, experience')
    .eq('save_id', saveId)
    .is('transferred_city', null);
  if (!data) return { failed: [], passed: [] };

  const rows = data as { id: string; name: string; ability: number; integrity: number; experience: number }[];
  const failed: string[] = [];
  const passed: string[] = [];

  for (const sub of rows) {
    // 不合格概率：能力低70% → 20%；能力高 → 5%
    const failRate = sub.ability < 70 ? 0.20 : 0.05;
    const isFail = Math.random() < failRate;
    if (isFail) {
      failed.push(sub.name);
      // 不合格：能力-5，经验-3
      await supabase.from('subordinates').update({
        ability: Math.max(0, sub.ability - 5),
        experience: Math.max(0, sub.experience - 3),
        last_assessed_day: currentDay,
      }).eq('id', sub.id);
    } else {
      passed.push(sub.name);
      // 合格：经验+3
      await supabase.from('subordinates').update({
        experience: Math.min(100, sub.experience + 3),
        last_assessed_day: currentDay,
      }).eq('id', sub.id);
    }
  }
  return { failed, passed };
}

// ============ 删除存档 ============
export async function deleteSave(saveId: string): Promise<boolean> {
  // 全表清理：清理所有以 save_id 关联的业务表，避免重复建档时残留孤儿数据
  const TABLES = [
    'subordinates', 'boss_tasks', 'police_cases', 'event_records',
    'family_members', 'construction_projects', 'build_projects', 'governing_areas',
    'recruit_candidates', 'welfare_actions', 'city_finance', 'secretary',
    'monthly_meetings', 'monthly_reports', 'leadership_band', 'subordinate_resumes',
    'enterprises', 'petition_events', 'career_records', 'player_achievements',
    'tutorial_progress', 'events',
  ];
  await Promise.all([
    ...TABLES.map(t => supabase.from(t).delete().eq('save_id', saveId)),
    supabase.from('player_saves').delete().eq('id', saveId),
  ]);
  return true;
}
function rowToMeeting(row: Record<string, unknown>): MonthlyMeeting {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    monthKey: row.month_key as string,
    heldDay: row.held_day as number,
    tasks: (row.tasks as MeetingTask[]) ?? [],
    createdAt: row.created_at as string,
  };
}

export async function getMeetingByMonth(saveId: string, monthKey: string): Promise<MonthlyMeeting | null> {
  const { data } = await supabase
    .from('monthly_meetings')
    .select('*')
    .eq('save_id', saveId)
    .eq('month_key', monthKey)
    .maybeSingle();
  if (!data) return null;
  return rowToMeeting(data as Record<string, unknown>);
}

export async function createMeeting(saveId: string, userId: string, monthKey: string, heldDay: number, tasks: MeetingTask[]): Promise<MonthlyMeeting | null> {
  const { data, error } = await supabase
    .from('monthly_meetings')
    .insert({ save_id: saveId, user_id: userId, month_key: monthKey, held_day: heldDay, tasks })
    .select('*')
    .single();
  if (error || !data) return null;
  return rowToMeeting(data as Record<string, unknown>);
}

export async function getRecentMeetings(saveId: string, limit = 6): Promise<MonthlyMeeting[]> {
  const { data } = await supabase
    .from('monthly_meetings')
    .select('*')
    .eq('save_id', saveId)
    .order('held_day', { ascending: false })
    .limit(limit);
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(rowToMeeting);
}

// 检查会议KPI任务完成情况（推进时间时调用）
export async function resolveMeetingTasks(saveId: string, gameDays: number): Promise<{ meritBonus: number; failedSubIds: string[] }> {
  const { data } = await supabase
    .from('monthly_meetings')
    .select('*')
    .eq('save_id', saveId);
  if (!data || data.length === 0) return { meritBonus: 0, failedSubIds: [] };

  let meritBonus = 0;
  const failedSubIds: string[] = [];

  for (const row of data as Record<string, unknown>[]) {
    const meeting = rowToMeeting(row);
    let changed = false;
    const updatedTasks = meeting.tasks.map(t => {
      if (t.status !== 'pending') return t;
      if (gameDays >= t.deadlineDay) {
        // 简单模拟：60%概率完成
        const done = Math.random() < 0.6;
        changed = true;
        if (done) {
          meritBonus += t.targetValue * 2;
          return { ...t, status: 'done' as const, completedDay: gameDays };
        } else {
          failedSubIds.push(t.subordinateId);
          return { ...t, status: 'failed' as const, completedDay: null };
        }
      }
      return t;
    });
    if (changed) {
      await supabase.from('monthly_meetings').update({ tasks: updatedTasks }).eq('id', meeting.id);
    }
  }
  return { meritBonus, failedSubIds };
}

// ============ 秘书 ============
function rowToSecretary(row: Record<string, unknown>): Secretary {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    name: row.name as string,
    avatarId: (row.avatar_id as number) ?? 1,
    ability: (row.ability as number) ?? 60,
    lastDocworkDay: (row.last_docwork_day as number) ?? 0,
    dailySchedule: row.daily_schedule as string | null,
    createdAt: row.created_at as string,
  };
}

export async function getOrCreateSecretary(saveId: string, userId: string): Promise<Secretary | null> {
  const { data: existing } = await supabase
    .from('secretary')
    .select('*')
    .eq('save_id', saveId)
    .maybeSingle();
  if (existing) return rowToSecretary(existing as Record<string, unknown>);

  const SEC_NAMES_MALE = ['李文涛', '王建国', '张明远', '陈志远', '刘宏伟'];
  const SEC_NAMES_FEMALE = ['王晓霞', '李雅琴', '张文静', '陈晓燕', '刘佳慧'];
  const isMale = Math.random() > 0.5;
  const names = isMale ? SEC_NAMES_MALE : SEC_NAMES_FEMALE;
  const name = names[Math.floor(Math.random() * names.length)];

  const { data, error } = await supabase
    .from('secretary')
    .insert({ save_id: saveId, user_id: userId, name, avatar_id: Math.floor(Math.random() * 4), ability: 55 + Math.floor(Math.random() * 20) })
    .select('*')
    .single();
  if (error || !data) return null;
  return rowToSecretary(data as Record<string, unknown>);
}

export async function doDocwork(secretaryId: string, gameDays: number): Promise<{ meritGain: number } | null> {
  const { data } = await supabase.from('secretary').select('ability,last_docwork_day').eq('id', secretaryId).maybeSingle();
  if (!data) return null;
  const row = data as Record<string, unknown>;
  const ability = (row.ability as number) ?? 60;
  if (ability < 20) return null; // 能力不足
  const gain = 5 + Math.floor(ability / 20);
  const newAbility = Math.max(10, ability - 10); // 整理公文消耗能力值
  await supabase.from('secretary').update({ ability: newAbility, last_docwork_day: gameDays }).eq('id', secretaryId);
  return { meritGain: gain };
}

export async function updateSecretarySchedule(secretaryId: string, schedule: string): Promise<boolean> {
  const { error } = await supabase.from('secretary').update({ daily_schedule: schedule }).eq('id', secretaryId);
  return !error;
}

export async function restoreSecretaryAbility(secretaryId: string): Promise<void> {
  const { data } = await supabase.from('secretary').select('ability').eq('id', secretaryId).maybeSingle();
  if (!data) return;
  const ability = (data as Record<string, unknown>).ability as number;
  if (ability < 100) {
    await supabase.from('secretary').update({ ability: Math.min(100, ability + 5) }).eq('id', secretaryId);
  }
}

// ============ 城市金融 ============
function rowToFinance(row: Record<string, unknown>): CityFinance {
  const investments = ((row.investments as InvestmentRecord[]) ?? []).map(inv => ({
    ...inv,
    // 旧存档兼容：补上利润与预期城市效益字段
    profit: typeof inv.profit === 'number' ? inv.profit : 0,
    effectValue: typeof inv.effectValue === 'number' ? inv.effectValue : 0,
  }));
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    fundBalance: (row.fund_balance as number) ?? 0,
    debtTotal: (row.debt_total as number) ?? 0,
    loans: (row.loans as LoanRecord[]) ?? [],
    investments,
    investGroupEstDay: row.invest_group_est_day as number | null,
    ledger: (row.ledger as import('@/types/game').FundLedgerEntry[]) ?? [],
    originBalance: typeof row.origin_balance === 'number' ? row.origin_balance : 0,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

/** 台账写锁：串行化读-改-写，避免并发首笔记账覆盖期初结转 */
let ledgerWriteChain: Promise<void> = Promise.resolve();

/** 资金台账记账：保留最近 120 条，首笔自动补记期初结转（金额 0，仅作归档标识） */
export async function appendLedger(
  saveId: string,
  entry: Omit<import('@/types/game').FundLedgerEntry, 'id' | 'createdAt'>,
): Promise<void> {
  await ledgerWriteChain.then(async () => {
    const { data: row } = await supabase.from('city_finance').select('ledger,origin_balance').eq('save_id', saveId).maybeSingle();
    const financeRow = row as Record<string, unknown> | null;
    const prev = (financeRow?.ledger as import('@/types/game').FundLedgerEntry[]) ?? [];
    const origin = (financeRow?.origin_balance as number | undefined) ?? 0;
    const opening: import('@/types/game').FundLedgerEntry = {
      id: 'ledger_open', day: 0, type: 'revenue', title: '期初财政结转',
      amount: 0, balanceAfter: origin, budgetClass: 'recurring',
      category: 'current', createdAt: new Date().toISOString(),
    };
    const normalized = prev.length ? prev : [opening];
    const next: import('@/types/game').FundLedgerEntry[] = [
      { ...entry, id: `ledger_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, createdAt: new Date().toISOString() },
      ...normalized,
    ].slice(0, 120);
    await supabase.from('city_finance').update({ ledger: next, updated_at: new Date().toISOString() }).eq('save_id', saveId);
  });
}

/** 月末结算后校准最新流水的记账后余额，确保台账与权威资金余额一致 */
export async function calibrateLedgerBalance(saveId: string, authoritativeBalance: number): Promise<void> {
  const { data: row } = await supabase.from('city_finance').select('ledger').eq('save_id', saveId).maybeSingle();
  const ledger = ((row as Record<string, unknown> | null)?.ledger as import('@/types/game').FundLedgerEntry[]) ?? [];
  if (ledger.length === 0) return;
  const balance = Math.round(authoritativeBalance * 10) / 10;
  if (Math.abs(ledger[0].balanceAfter - balance) < 0.05) return;
  ledger[0] = { ...ledger[0], balanceAfter: balance };
  await supabase.from('city_finance').update({ ledger, updated_at: new Date().toISOString() }).eq('save_id', saveId);
}

/** 定位当前活跃存档（最新一条 player_saves），避免旧存档残留时流水写错账户 */
async function getActiveSaveId(): Promise<string | null> {
  const { data } = await supabase.from('player_saves').select('id').eq('user_id', 'local-player').order('created_at', { ascending: false }).limit(1).maybeSingle();
  return ((data as Record<string, unknown> | null)?.id as string) ?? null;
}

/** 统一施政收支记账入口：所有通过 updateSave 变更 fundBalance 的操作调用，
 *  以权威余额写入流水（同步后 balanceAfter 与 player_saves 一致）。 */
export async function recordFundChange(
  saveId: string,
  gameDays: number,
  delta: number,
  title: string,
  type: 'expense' | 'revenue' = delta >= 0 ? 'revenue' : 'expense',
  category: 'current' | 'capital' = 'capital',
  budgetClass?: 'recurring' | 'special',
): Promise<void> {
  const rounded = Math.round(delta * 10) / 10;
  if (Math.abs(rounded) < 0.05) return;
  const activeId = (await getActiveSaveId()) ?? saveId;
  // 等待防抖写入落库，确保余额为本次变动后的权威值
  await flushPendingSave(activeId);
  const { data: row } = await supabase.from('player_saves').select('fund_balance').eq('id', activeId).maybeSingle();
  const balanceAfter = ((row as Record<string, unknown> | null)?.fund_balance as number | undefined) ?? 0;
  await getOrCreateFinance(activeId, '');
  await appendLedger(activeId, {
    day: gameDays, type, category, title,
    amount: rounded, balanceAfter: Math.round(balanceAfter * 10) / 10,
    ...(budgetClass ? { budgetClass } : {}),
  });
}

export async function getOrCreateFinance(saveId: string, userId: string): Promise<CityFinance | null> {
  // player_saves.fund_balance 是唯一权威资金余额，金融账本只记录贷款/投资明细
  const { data: saveRow } = await supabase
    .from('player_saves')
    .select('fund_balance')
    .eq('id', saveId)
    .maybeSingle();
  const authoritativeBalance = ((saveRow as Record<string, unknown> | null)?.fund_balance as number | undefined) ?? 0;

  const { data: existing } = await supabase
    .from('city_finance')
    .select('*')
    .eq('save_id', saveId)
    .maybeSingle();
  if (existing) {
    const finance = rowToFinance(existing as Record<string, unknown>);
    const activeDebt = finance.loans.filter(l => l.status === 'active').reduce((sum, l) => sum + l.amount, 0);
    if (Math.abs(finance.fundBalance - authoritativeBalance) > 0.01 || Math.abs(finance.debtTotal - activeDebt) > 0.01) {
      const debtTotal = activeDebt;
      const { data: synced } = await supabase.from('city_finance')
        .update({ fund_balance: authoritativeBalance, debt_total: debtTotal })
        .eq('save_id', saveId)
        .select('*')
        .maybeSingle();
      if (synced) return rowToFinance(synced as Record<string, unknown>);
    }
    return finance;
  }

  const { data, error } = await supabase
    .from('city_finance')
    .insert({ save_id: saveId, user_id: userId, fund_balance: authoritativeBalance, debt_total: 0, loans: [], investments: [], origin_balance: authoritativeBalance, ledger: [] })
    .select('*')
    .single();
  if (error || !data) return null;
  return rowToFinance(data as Record<string, unknown>);
}

export async function applyLoan(saveId: string, loan: LoanRecord): Promise<boolean> {
  const finance = await getOrCreateFinance(saveId, '');
  if (!finance) return false;
  const { data: row } = await supabase.from('city_finance').select('*').eq('save_id', saveId).maybeSingle();
  if (!row) return false;
  const current = rowToFinance(row as Record<string, unknown>);
  const newLoans = [...current.loans, loan];
  const newBalance = current.fundBalance + loan.amount;
  const newDebt = current.loans.filter(l => l.status === 'active').reduce((sum, l) => sum + l.amount, 0) + loan.amount;
  // 仅写金融明细，资金余额由调用方通过 updateGameSave 写入 player_saves（唯一权威来源）
  const { error } = await supabase.from('city_finance').update({ loans: newLoans, fund_balance: newBalance, debt_total: newDebt, updated_at: new Date().toISOString() }).eq('save_id', saveId);
  if (!error) {
    await appendLedger(saveId, {
      day: loan.startDay, type: 'loan', category: 'current', title: `银行贷款 · 政策性贷款 +${loan.amount} 万`,
      amount: loan.amount, balanceAfter: newBalance,
    });
  }
  return !error;
}

/** 提前还贷：按当前权威余额扣款，结清后更新债务与还款计划 */
export async function repayLoan(saveId: string, loanId: string, gameDays: number): Promise<{ ok: boolean; amount: number; balanceAfter: number; error?: string }> {
  const { data: row } = await supabase.from('city_finance').select('*').eq('save_id', saveId).maybeSingle();
  if (!row) return { ok: false, amount: 0, balanceAfter: 0, error: '金融账本不存在' };
  const finance = rowToFinance(row as Record<string, unknown>);
  const loan = finance.loans.find(l => l.id === loanId && l.status === 'active');
  if (!loan) return { ok: false, amount: 0, balanceAfter: finance.fundBalance, error: '该贷款已结清或不存在' };

  const { data: saveRow } = await supabase.from('player_saves').select('fund_balance').eq('id', saveId).maybeSingle();
  const authoritative = ((saveRow as Record<string, unknown> | null)?.fund_balance as number | undefined) ?? finance.fundBalance;
  if (authoritative < loan.amount) {
    return { ok: false, amount: loan.amount, balanceAfter: authoritative, error: `资金不足，需 ${loan.amount} 万元结清本金` };
  }
  const balanceAfter = Math.round((authoritative - loan.amount) * 10) / 10;
  const loans = finance.loans.map(l => l.id === loanId ? { ...l, status: 'paid' as const } : l);
  const debtTotal = loans.filter(l => l.status === 'active').reduce((sum, l) => sum + l.amount, 0);
  await supabase.from('city_finance').update({ loans, debt_total: debtTotal, fund_balance: balanceAfter, updated_at: new Date().toISOString() }).eq('save_id', saveId);
  await supabase.from('player_saves').update({ fund_balance: balanceAfter }).eq('id', saveId);
  await appendLedger(saveId, {
    day: gameDays, type: 'repay', category: 'current', title: `提前结清贷款 · -${loan.amount} 万`,
    amount: -loan.amount, balanceAfter,
  });
  return { ok: true, amount: loan.amount, balanceAfter };
}

export async function startInvestment(saveId: string, inv: InvestmentRecord): Promise<boolean> {
  const { data: row } = await supabase.from('city_finance').select('*').eq('save_id', saveId).maybeSingle();
  if (!row) return false;
  const current = rowToFinance(row as Record<string, unknown>);
  const { data: saveRow } = await supabase.from('player_saves').select('fund_balance').eq('id', saveId).maybeSingle();
  const authoritative = ((saveRow as Record<string, unknown> | null)?.fund_balance as number | undefined) ?? current.fundBalance;
  if (authoritative < inv.amount || current.fundBalance < inv.amount) return false;
  const newInvs = [...current.investments, inv];
  const newBalance = Math.round((authoritative - inv.amount) * 10) / 10;
  const { error } = await supabase.from('city_finance').update({ investments: newInvs, fund_balance: newBalance, updated_at: new Date().toISOString() }).eq('save_id', saveId);
  await supabase.from('player_saves').update({ fund_balance: newBalance }).eq('id', saveId);
  if (!error) {
    await appendLedger(saveId, {
      day: inv.startDay, type: 'invest', category: 'capital', title: `投资拨付 · ${inv.name}`,
      amount: -inv.amount, balanceAfter: newBalance,
    });
  }
  return !error;
}

export async function establishInvestGroup(saveId: string, gameDays: number): Promise<boolean> {
  const { error } = await supabase.from('city_finance').update({ invest_group_est_day: gameDays, updated_at: new Date().toISOString() }).eq('save_id', saveId);
  return !error;
}

// 每月处理贷款还款和到期投资（时间推进时调用）
export async function processFinanceMonth(saveId: string, gameDays: number): Promise<{ meritBonus: number; gdpBonus: number; bizBonus: number; liveBonus: number; ecoBonus: number; penaltyMerit: number; fundBalanceAfter: number }> {
  const result = { meritBonus: 0, gdpBonus: 0, bizBonus: 0, liveBonus: 0, ecoBonus: 0, penaltyMerit: 0, fundBalanceAfter: 0 };
  const activeId = (await getActiveSaveId()) ?? saveId;
  const { data: row } = await supabase.from('city_finance').select('*').eq('save_id', activeId).maybeSingle();
  if (!row) return result;
  const finance = rowToFinance(row as Record<string, unknown>);

  // 以 player_saves.fund_balance 为唯一权威余额，避免与部门/行动收支脱节
  const { data: saveRow } = await supabase.from('player_saves').select('fund_balance').eq('id', activeId).maybeSingle();
  let newBalance = ((saveRow as Record<string, unknown> | null)?.fund_balance as number | undefined) ?? finance.fundBalance;
  const updatedLoans = finance.loans.map(l => {
    if (l.status !== 'active') return l;
    if (gameDays >= l.dueDay) {
      if (newBalance >= l.monthlyPay) {
        newBalance -= l.monthlyPay;
        return { ...l, status: 'paid' as const };
      } else {
        result.penaltyMerit += 20; // 逾期罚款
        return l;
      }
    }
    // 正常月供
    if (newBalance >= l.monthlyPay) {
      newBalance -= l.monthlyPay;
    } else {
      result.penaltyMerit += 5;
    }
    return l;
  });
  const newDebt = updatedLoans.filter(l => l.status === 'active').reduce((sum, l) => sum + l.amount, 0);

  const repaidThisMonth = finance.loans.reduce((sum, l) => {
    const after = updatedLoans.find(x => x.id === l.id);
    return sum + (l.status === 'active' && after?.status === 'active' ? l.monthlyPay : 0);
  }, 0);

  let investmentProfit = 0;
  const updatedInvs = finance.investments.map(inv => {
    if (inv.status !== 'running') return inv;
    // 在途投资按自然月计提收益（年化利润 / 12 计入权威资金）
    const tpl = INVEST_TEMPLATES.find(t => t.name === inv.name);
    const annualRate = tpl?.profitRate ?? 0.1;
    const monthlyProfit = Math.round((inv.amount * annualRate / 12) * 10) / 10;
    if (gameDays >= inv.endDay) {
      result.meritBonus += 30;
      if (inv.effectType === 'gdp') result.gdpBonus += inv.effectValue;
      if (inv.effectType === 'business') result.bizBonus += inv.effectValue;
      if (inv.effectType === 'livelihood') result.liveBonus += inv.effectValue;
      if (inv.effectType === 'ecology') result.ecoBonus += inv.effectValue;
      const maturityProfit = monthlyProfit * Math.max(1, Math.ceil((inv.endDay - inv.startDay) / 30));
      investmentProfit += maturityProfit;
      return { ...inv, status: 'done' as const, profit: Math.round(maturityProfit * 10) / 10 };
    }
    investmentProfit += monthlyProfit;
    return { ...inv, profit: Math.round(((inv.profit ?? 0) + monthlyProfit) * 10) / 10 };
  });
  const beforeProfitBalance = newBalance;
  newBalance = Math.round((newBalance + investmentProfit) * 10) / 10;

  await supabase.from('city_finance').update({
    fund_balance: newBalance, debt_total: newDebt,
    loans: updatedLoans, investments: updatedInvs,
    updated_at: new Date().toISOString(),
  }).eq('save_id', activeId);
  // 同步 player_saves 资金余额（月供已在权威余额上扣除，月度结算叠加税收时以此为准）
  await supabase.from('player_saves').update({ fund_balance: newBalance }).eq('id', activeId);
  if (repaidThisMonth > 0) {
    await appendLedger(activeId, {
      day: gameDays, type: 'repay', category: 'current', title: `月度贷款还本付息 · -${repaidThisMonth.toFixed(1)} 万`,
      amount: -Math.round(repaidThisMonth * 10) / 10, balanceAfter: beforeProfitBalance,
    });
  }
  if (investmentProfit > 0) {
    await appendLedger(activeId, {
      day: gameDays, type: 'profit', category: 'capital', title: `投资月度收益 · +${investmentProfit.toFixed(1)} 万`,
      amount: Math.round(investmentProfit * 10) / 10, balanceAfter: newBalance,
    });
  }
  // 返回扣款与投资收益后的权威余额，供月度结算避免重复以 base.fundBalance 覆盖
  result.fundBalanceAfter = newBalance;
  return result;
}

// ============ 民生操作 ============
export async function doWelfareAction(
  saveId: string, userId: string,
  actionType: 'welfare' | 'education' | 'healthcare' | 'housing',
  costMerit: number, effectValue: number, gameDays: number,
  costFund = 0
): Promise<boolean> {
  const { error } = await supabase.from('welfare_actions').insert({
    save_id: saveId, user_id: userId,
    action_type: actionType, cost_merit: costMerit,
    effect_value: effectValue, done_day: gameDays,
    cost_fund: costFund,
  });
  return !error;
}

export interface WelfareRecord {
  id: string;
  actionType: string;
  costMerit: number;
  costFund: number;
  effectValue: number;
  doneDay: number;
}

export async function getWelfareHistory(saveId: string, limit = 5): Promise<WelfareRecord[]> {
  const { data, error } = await supabase
    .from('welfare_actions')
    .select('*')
    .eq('save_id', saveId)
    .order('done_day', { ascending: false })
    .limit(limit);
  if (error || !data) return [];
  return (data as Record<string, unknown>[]).map(r => ({
    id: r.id as string,
    actionType: r.action_type as string,
    costMerit: r.cost_merit as number,
    costFund: (r.cost_fund as number) ?? 0,
    effectValue: r.effect_value as number,
    doneDay: r.done_day as number,
  }));
}

// ============ 季度招募（每季度91天触发）============
export async function getOrCreateQuarterCandidates(
  saveId: string, userId: string, quarterKey: number
): Promise<RecruitCandidate[]> {
  const { data: existing } = await supabase
    .from('recruit_candidates')
    .select('*')
    .eq('save_id', saveId)
    .eq('year_key', quarterKey)
    .order('created_at', { ascending: true });
  if (existing && existing.length > 0) return (existing as Record<string, unknown>[]).map(rowToRecruit);

  const rows = Array.from({ length: 10 }, () => {
    const isMale = Math.random() > 0.4;
    const names = isMale ? RECRUIT_NAMES_MALE : RECRUIT_NAMES_FEMALE;
    const name = names[Math.floor(Math.random() * names.length)];
    const trait = SUB_TRAITS[Math.floor(Math.random() * SUB_TRAITS.length)];
    return {
      save_id: saveId, user_id: userId, year_key: quarterKey,
      name, gender: isMale ? '男' : '女',
      avatar_id: Math.floor(Math.random() * 8),
      ability: 45 + Math.floor(Math.random() * 40),
      loyalty: 50 + Math.floor(Math.random() * 35),
      integrity: 50 + Math.floor(Math.random() * 35),
      experience: 15 + Math.floor(Math.random() * 35),
      trait, rank_order: null, status: 'pending',
    };
  });
  const { data: created } = await supabase.from('recruit_candidates').insert(rows).select('*');
  if (!created) return [];
  return (created as Record<string, unknown>[]).map(rowToRecruit);
}

// ============ 月度工作报告 ============
function rowToMonthlyReport(row: Record<string, unknown>): MonthlyReport {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    monthKey: row.month_key as number,
    yearKey: row.year_key as number,
    deptKey: row.dept_key as string,
    title: row.title as string,
    content: row.content as string,
    gdpChange: (row.gdp_change as number) ?? 0,
    livelihoodChange: (row.livelihood_change as number) ?? 0,
    ecologyChange: (row.ecology_change as number) ?? 0,
    businessChange: (row.business_change as number) ?? 0,
    meritReward: (row.merit_reward as number) ?? 0,
    isRead: (row.is_read as boolean) ?? false,
    createdAt: row.created_at as string,
  };
}

const DEPT_REPORT_TEMPLATES: Record<string, { titles: string[]; contents: string[][] }> = {
  police: {
    titles: ['公安局月度工作报告', '治安专项整治通报', '打击违法犯罪工作简报'],
    contents: [
      ['本月共破获刑事案件{n}起', '治安案件处置{m}起', '开展扫黄打非专项行动，查处违法人员{k}名'],
      ['本月实施街面巡逻{h}次，有效震慑犯罪', '新设社区警务站{s}个', '治安满意度提升{p}个百分点'],
    ],
  },
  ndrc: {
    titles: ['发改委月度工作报告', '招商引资工作简报', '重大项目推进通报'],
    contents: [
      ['本月新签约投资项目{n}个，合同金额{m}亿元', '推进重点项目{k}个，完成投资{h}亿元'],
      ['本月举办招商推介会{s}次，吸引意向投资{p}亿元'],
    ],
  },
  ecology: {
    titles: ['生态环保局月度工作报告', '环保专项整治通报', '生态环境执法简报'],
    contents: [
      ['本月开展企业环保检查{n}次，责令整改{m}家', '处以环保罚款共{k}万元'],
      ['本月关停不达标污染企业{s}家，生态指数提升{p}个百分点'],
    ],
  },
  market: {
    titles: ['市场监管局月度简报', '招商政策落实通报', '营商环境优化工作报告'],
    contents: [
      ['本月新增市场主体{n}家，注销{m}家', '办理营业执照{k}件，平均办理时限{h}个工作日'],
      ['本月开展食品安全检查{s}次，处罚违规商户{p}家'],
    ],
  },
  education: {
    titles: ['教育局月度工作报告', '师资队伍建设通报', '教育质量提升简报'],
    contents: [
      ['本月完成教师培训{n}人次，新引进优秀教师{m}名'],
      ['本月中小学在校生总数{k}人，出勤率达{h}%'],
    ],
  },
  health: {
    titles: ['卫健委月度工作报告', '基层医疗服务通报', '公共卫生工作简报'],
    contents: [
      ['本月完成居民健康档案建档{n}人次，开展义诊活动{m}场'],
      ['本月卫生监督抽检{k}次，无重大食品安全事故'],
    ],
  },
  finance: {
    titles: ['财政局月度工作报告', '预算执行情况通报', '政府债务管理简报'],
    contents: [
      ['本月税收入库{n}万元，财政支出{m}万元，收支结余{k}万元'],
      ['本月完成专项债资金拨付{h}万元'],
    ],
  },
  urban: {
    titles: ['住建局月度工作报告', '城市建设推进通报', '住房保障工作简报'],
    contents: [
      ['本月新开工建设项目{n}个，竣工验收{m}个'],
      ['本月保障性住房申请受理{k}户，完成审核{h}户'],
    ],
  },
  agriculture: {
    titles: ['农业农村局月度工作报告', '乡村振兴工作通报', '农业生产情况简报'],
    contents: [
      ['本月农业生产总值{n}万元，同比增长{m}%'],
      ['本月开展农技培训{k}场次，参训农民{h}人'],
    ],
  },
};

function generateReportContent(deptKey: string): { title: string; content: string; gdpChange: number; livelihoodChange: number; ecologyChange: number; businessChange: number; meritReward: number } {
  const tpl = DEPT_REPORT_TEMPLATES[deptKey] ?? DEPT_REPORT_TEMPLATES['finance'];
  const title = tpl.titles[Math.floor(Math.random() * tpl.titles.length)];
  const block = tpl.contents[Math.floor(Math.random() * tpl.contents.length)];
  const content = block.map(line =>
    line
      .replace('{n}', String(5 + Math.floor(Math.random() * 20)))
      .replace('{m}', String(3 + Math.floor(Math.random() * 15)))
      .replace('{k}', String(2 + Math.floor(Math.random() * 10)))
      .replace('{h}', String(10 + Math.floor(Math.random() * 20)))
      .replace('{s}', String(1 + Math.floor(Math.random() * 5)))
      .replace('{p}', String(1 + Math.floor(Math.random() * 8)))
  ).join('；') + '。';

  const deptEffects: Record<string, Partial<{ gdpChange: number; livelihoodChange: number; ecologyChange: number; businessChange: number }>> = {
    police: { livelihoodChange: 0.5 },
    ndrc: { gdpChange: 0.8 },
    ecology: { ecologyChange: 0.8 },
    market: { businessChange: 0.6 },
    education: { livelihoodChange: 0.5 },
    health: { livelihoodChange: 0.4 },
    finance: { gdpChange: 0.3 },
    urban: { gdpChange: 0.4, livelihoodChange: 0.3 },
    agriculture: { gdpChange: 0.3, livelihoodChange: 0.3 },
  };
  const fx = deptEffects[deptKey] ?? {};
  return {
    title, content,
    gdpChange: fx.gdpChange ?? 0,
    livelihoodChange: fx.livelihoodChange ?? 0,
    ecologyChange: fx.ecologyChange ?? 0,
    businessChange: fx.businessChange ?? 0,
    meritReward: 8 + Math.floor(Math.random() * 12),
  };
}

export async function generateMonthlyReports(
  saveId: string, userId: string, gameDays: number
): Promise<MonthlyReport[]> {
  const monthKey = Math.floor(gameDays / 30);
  const yearKey = Math.floor(gameDays / GAME_YEAR_DAYS);
  const { data: subs } = await supabase
    .from('subordinates')
    .select('appointed_dept, dept_position, is_appointed')
    .eq('save_id', saveId)
    .eq('is_appointed', true);

  const activeDepts = Array.from(new Set<string>(((subs ?? []) as any[]).map((s: any) => s.appointed_dept as string).filter(Boolean)));
  if (activeDepts.length === 0) return [];

  // 查是否已生成本月报告
  const { data: existing } = await supabase
    .from('monthly_reports')
    .select('id')
    .eq('save_id', saveId)
    .eq('month_key', monthKey);
  if (existing && existing.length > 0) return [];

  const rows = activeDepts.map((dk: string) => {
    const gen = generateReportContent(dk);
    return {
      save_id: saveId, user_id: userId,
      month_key: monthKey, year_key: yearKey,
      dept_key: dk, title: gen.title, content: gen.content,
      gdp_change: gen.gdpChange, livelihood_change: gen.livelihoodChange,
      ecology_change: gen.ecologyChange, business_change: gen.businessChange,
      merit_reward: gen.meritReward, is_read: false,
    };
  });

  const { data: created } = await supabase.from('monthly_reports').insert(rows).select('*');
  if (!created) return [];
  return (created as Record<string, unknown>[]).map(rowToMonthlyReport);
}

export async function getUnreadReports(saveId: string): Promise<MonthlyReport[]> {
  const { data } = await supabase
    .from('monthly_reports')
    .select('*')
    .eq('save_id', saveId)
    .eq('is_read', false)
    .order('created_at', { ascending: false })
    .limit(20);
  return (data ?? []).map((r: any) => rowToMonthlyReport(r as Record<string, unknown>));
}

export async function markReportsRead(saveId: string, monthKey: number): Promise<void> {
  await supabase.from('monthly_reports').update({ is_read: true })
    .eq('save_id', saveId).eq('month_key', monthKey);
}

export async function getAllReports(saveId: string): Promise<MonthlyReport[]> {
  const { data } = await supabase
    .from('monthly_reports')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: false })
    .limit(50);
  return (data ?? []).map((r: any) => rowToMonthlyReport(r as Record<string, unknown>));
}

// ============ 领导班子 ============
function rowToLeadership(row: Record<string, unknown>): LeadershipMember {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    subId: (row.sub_id as string) ?? null,
    roleKey: row.role_key as string,
    roleLabel: row.role_label as string,
    subName: (row.sub_name as string) ?? '',
    subAvatar: (row.sub_avatar as number) ?? 0,
    subGender: (row.sub_gender as string) ?? '男',
    assignedDay: (row.assigned_day as number) ?? 0,
  };
}

export async function getLeadershipBand(saveId: string): Promise<LeadershipMember[]> {
  const { data } = await supabase
    .from('leadership_band')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: true });
  return (data ?? []).map((r: any) => rowToLeadership(r as Record<string, unknown>));
}

export async function assignLeadershipRole(
  saveId: string, userId: string,
  subId: string, roleKey: string, roleLabel: string,
  subName: string, subAvatar: number, subGender: string, gameDays: number
): Promise<boolean> {
  // 先删除该角色已有的任命
  await supabase.from('leadership_band').delete().eq('save_id', saveId).eq('role_key', roleKey);
  const { error } = await supabase.from('leadership_band').insert({
    save_id: saveId, user_id: userId, sub_id: subId,
    role_key: roleKey, role_label: roleLabel,
    sub_name: subName, sub_avatar: subAvatar, sub_gender: subGender,
    assigned_day: gameDays,
  });
  return !error;
}

export async function removeLeadershipRole(saveId: string, roleKey: string): Promise<boolean> {
  const { error } = await supabase.from('leadership_band').delete()
    .eq('save_id', saveId).eq('role_key', roleKey);
  return !error;
}

// ============ 下属履历 ============
import type { Enterprise, SubResume } from '@/types/game';

function rowToSubResume(row: Record<string, unknown>): SubResume {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    subId: row.sub_id as string,
    position: row.position as string,
    deptName: (row.dept_name as string) ?? '',
    startDay: (row.start_day as number) ?? 0,
    endDay: (row.end_day as number) ?? null,
    note: (row.note as string) ?? '',
    createdAt: row.created_at as string,
  };
}

export async function getSubResumes(subId: string): Promise<SubResume[]> {
  const { data } = await supabase
    .from('subordinate_resumes')
    .select('*')
    .eq('sub_id', subId)
    .order('start_day', { ascending: false });
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(rowToSubResume);
}

export async function addSubResume(
  saveId: string, subId: string, position: string,
  deptName: string, startDay: number, note = ''
): Promise<void> {
  await supabase.from('subordinate_resumes').insert({
    save_id: saveId, sub_id: subId,
    position, dept_name: deptName,
    start_day: startDay, end_day: null, note,
  });
}

export async function closeSubResume(subId: string, endDay: number): Promise<void> {
  // 关闭当前在职履历
  await supabase.from('subordinate_resumes')
    .update({ end_day: endDay })
    .eq('sub_id', subId)
    .is('end_day', null);
}

// ============ 年度晋升候选人查询 ============
/** 每年初查询符合晋升条件的下属：年限到达(lastAssessedDay距今>=330天) 或 KPI达成(ability>=75) */
export async function getAnnualPromoEligible(saveId: string, currentDay: number, playerRankLevel: number): Promise<{
  id: string; name: string; subLevel: number; ability: number; experience: number;
  appointedDept: string | null; deptPosition: string; reason: string;
}[]> {
  const { data } = await supabase
    .from('subordinates')
    .select('id, name, sub_level, ability, experience, last_assessed_day, appointed_dept, dept_position')
    .eq('save_id', saveId)
    .is('transferred_city', null);
  if (!data) return [];
  const maxSubLevel = Math.min(12, playerRankLevel);
  return (data as { id: string; name: string; sub_level: number; ability: number; experience: number; last_assessed_day: number; appointed_dept: string | null; dept_position: string }[])
    .filter(s => s.sub_level < maxSubLevel)
    .map(s => {
      const daysInPost = currentDay - (s.last_assessed_day ?? 0);
      const yearThreshold = s.sub_level <= 4 ? GAME_YEAR_DAYS * 2 : s.sub_level <= 8 ? GAME_YEAR_DAYS * 3 : GAME_YEAR_DAYS * 4;
      const tenureReached = daysInPost >= yearThreshold;
      const kpiReached = s.ability >= 75 && s.experience >= 60;
      if (!tenureReached && !kpiReached) return null;
      const reason = tenureReached && kpiReached ? '年限到达 + KPI优秀' : tenureReached ? '在职年限已满' : 'KPI考核优秀';
      return { id: s.id, name: s.name, subLevel: s.sub_level, ability: s.ability, experience: s.experience, appointedDept: s.appointed_dept, deptPosition: s.dept_position, reason };
    })
    .filter((s): s is NonNullable<typeof s> => s !== null);
}

// ============ 下属晋升/降级 ============
export async function promoteSubordinate(
  saveId: string, subId: string, currentLevel: number, gameDays: number,
  currentPosition: string, deptName: string
): Promise<boolean> {
  const newLevel = Math.min(12, currentLevel + 1);
  if (newLevel === currentLevel) return false;
  const { error } = await supabase
    .from('subordinates')
    .update({ sub_level: newLevel })
    .eq('id', subId);
  if (!error) {
    await closeSubResume(subId, gameDays);
    await addSubResume(saveId, subId, currentPosition, deptName, gameDays, '晋升');
  }
  return !error;
}

export async function demoteSubordinate(
  saveId: string, subId: string, currentLevel: number, gameDays: number,
  currentPosition: string, deptName: string
): Promise<boolean> {
  const newLevel = Math.max(1, currentLevel - 1);
  if (newLevel === currentLevel) return false;
  const { error } = await supabase
    .from('subordinates')
    .update({ sub_level: newLevel })
    .eq('id', subId);
  if (!error) {
    await closeSubResume(subId, gameDays);
    await addSubResume(saveId, subId, currentPosition, deptName, gameDays, '降级');
  }
  return !error;
}

// ============ 人事局年底晋升评审 ============
// 返回符合晋升条件的下属列表（能力>=60，经验>=50）
export async function getPersonnelCandidates(saveId: string): Promise<Subordinate[]> {
  const { data } = await supabase
    .from('subordinates')
    .select('*')
    .eq('save_id', saveId)
    .gte('ability', 60)
    .gte('experience', 50)
    .lt('sub_level', 12)
    .order('ability', { ascending: false })
    .limit(8);
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(rowToSubordinate);
}

// ============ 招商引资企业 ============
const INDUSTRY_LIST = ['制造业', '信息技术', '新能源', '生物医药', '高端装备', '商贸零售', '农业产业化', '文化旅游', '现代物流', '金融服务'];
const NAME_PREFIXES = ['华盛', '鼎兴', '腾远', '宏达', '聚力', '鑫源', '瑞丰', '卓越', '恒信', '晨阳', '盛世', '创合', '博远', '同兴', '智汇', '龙腾', '福瑞', '康泰', '永业', '嘉和'];
const NAME_SUFFIXES = ['科技有限公司', '实业有限公司', '投资集团', '新材料有限公司', '装备制造有限公司', '生物科技有限公司', '能源科技有限公司', '集团有限公司', '产业有限公司', '发展有限公司'];

function rowToEnterprise(row: Record<string, unknown>): Enterprise {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    name: row.name as string,
    industry: (row.industry as string) ?? '制造业',
    scale: ((row.scale as string) ?? 'small') as Enterprise['scale'],
    investAmount: (row.invest_amount as number) ?? 0,
    taxContribution: (row.tax_contribution as number) ?? 0,
    employeeCount: (row.employee_count as number) ?? 0,
    introducedMonth: (row.introduced_month as number) ?? 0,
    status: ((row.status as string) ?? 'operating') as Enterprise['status'],
    foundedDay: (row.founded_day as number) ?? 0,
    createdAt: row.created_at as string,
  };
}

export async function getEnterprises(saveId: string): Promise<Enterprise[]> {
  const { data } = await supabase
    .from('enterprises')
    .select('*')
    .eq('save_id', saveId)
    .order('created_at', { ascending: false });
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(rowToEnterprise);
}

// 月度自动引进1-2家企业（由招商局负责人能力影响）
export async function generateMonthlyEnterprises(
  saveId: string, userId: string, gameDays: number, headAbility: number
): Promise<Enterprise[]> {
  const count = headAbility >= 70 ? 2 : 1;
  const currentMonth = Math.floor(gameDays / 30) + 1;
  const rows = Array.from({ length: count }, () => {
    const prefix = NAME_PREFIXES[Math.floor(Math.random() * NAME_PREFIXES.length)];
    const suffix = NAME_SUFFIXES[Math.floor(Math.random() * NAME_SUFFIXES.length)];
    const industry = INDUSTRY_LIST[Math.floor(Math.random() * INDUSTRY_LIST.length)];
    const invest = 500 + Math.floor(Math.random() * 4500);
    const tax = Math.round(invest * (0.05 + Math.random() * 0.08));
    const scaleVal: Enterprise['scale'] = invest >= 3000 ? 'large' : invest >= 1200 ? 'medium' : 'small';
    const employees = scaleVal === 'large' ? 200 + Math.floor(Math.random() * 800)
      : scaleVal === 'medium' ? 50 + Math.floor(Math.random() * 150)
      : 10 + Math.floor(Math.random() * 40);
    return {
      save_id: saveId, user_id: userId,
      name: prefix + suffix,
      industry,
      scale: scaleVal,
      invest_amount: invest,
      tax_contribution: tax,
      employee_count: employees,
      introduced_month: currentMonth,
      status: 'operating',
      founded_day: gameDays,
    };
  });
  const { data } = await supabase.from('enterprises').insert(rows).select('*');
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(rowToEnterprise);
}

// 计算企业月度总税收（operating企业累加）
export async function calcMonthlyTax(saveId: string): Promise<number> {
  const { data } = await supabase
    .from('enterprises')
    .select('tax_contribution')
    .eq('save_id', saveId)
    .eq('status', 'operating');
  if (!data) return 0;
  return (data as Record<string, unknown>[]).reduce((sum, r) => sum + ((r.tax_contribution as number) ?? 0), 0);
}

// 关停企业
export async function closeEnterprise(enterpriseId: string): Promise<boolean> {
  const { error } = await supabase
    .from('enterprises')
    .update({ status: 'closed' })
    .eq('id', enterpriseId);
  return !error;
}

// 部门工作汇报：表扬/问责
export async function rewardDeptHead(subId: string, isReward: boolean): Promise<boolean> {
  const loyaltyDelta = isReward ? 8 : -8;
  const abilityDelta = isReward ? 2 : -2;
  const { data: sub } = await supabase
    .from('subordinates').select('loyalty, ability').eq('id', subId).single();
  if (!sub) return false;
  const r = sub as Record<string, unknown>;
  const newLoyalty = Math.max(0, Math.min(100, (r.loyalty as number) + loyaltyDelta));
  const newAbility = Math.max(0, Math.min(100, (r.ability as number) + abilityDelta));
  const { error } = await supabase.from('subordinates')
    .update({ loyalty: newLoyalty, ability: newAbility })
    .eq('id', subId);
  return !error;
}

// 获取各部门人数统计
export async function getDeptStaffCounts(saveId: string): Promise<Record<string, number>> {
  const { data } = await supabase
    .from('subordinates')
    .select('appointed_dept')
    .eq('save_id', saveId)
    .eq('is_appointed', true)
    .eq('dept_position', 'staff')
    .not('appointed_dept', 'is', null);
  if (!data) return {};
  const counts: Record<string, number> = {};
  for (const r of data as Record<string, unknown>[]) {
    const dept = r.appointed_dept as string;
    counts[dept] = (counts[dept] ?? 0) + 1;
  }
  return counts;
}

// ============ 财政汇总 ============
export interface FiscalSummary {
  // 主账户余额（player_saves.fund_balance，唯一权威来源）
  mainBalance: number;
  // 月度收入
  monthlyTaxIncome: number;        // 企业税收
  monthlyLoanRepayment: number;    // 贷款月供（支出）
  monthlyAdminExpense: number;     // 行政运营支出（按编制人数估算）
  monthlyNetFlow: number;          // 月净现金流
  // 企业明细
  enterpriseCount: number;
  enterpriseTotalTax: number;
  enterprises: Enterprise[];
  // 贷款明细
  activeLoans: LoanRecord[];
  debtTotal: number;
  // 投资明细
  runningInvestments: InvestmentRecord[];
  // 部门编制
  deptStaffCounts: Record<string, number>;
  totalStaff: number;
  // 累计税收记录
  totalTaxRevenue: number;
  // 城市税率
  cityTaxRate: number;
}

export async function getFiscalSummary(saveId: string, userId: string): Promise<FiscalSummary | null> {
  const [entData, financeData, staffData, saveData] = await Promise.all([
    supabase.from('enterprises').select('*').eq('save_id', saveId).order('created_at', { ascending: false }),
    getOrCreateFinance(saveId, userId),
    supabase.from('subordinates').select('appointed_dept').eq('save_id', saveId).eq('is_appointed', true).eq('dept_position', 'staff').not('appointed_dept', 'is', null),
    supabase.from('player_saves').select('fund_balance,tax_revenue,city_tax_rate').eq('id', saveId).maybeSingle(),
  ]);

  const enterprises = (Array.isArray(entData.data) ? entData.data : []).map((r: any) => rowToEnterprise(r as Record<string, unknown>));
  const operating = enterprises.filter((e: any) => e.status === 'operating');
  const monthlyTaxIncome = operating.reduce((s: number, e: any) => s + e.taxContribution, 0);

  const activeLoans = financeData?.loans.filter(l => l.status === 'active') ?? [];
  const monthlyLoanRepayment = activeLoans.reduce((s, l) => s + l.monthlyPay, 0);

  const runningInvestments = financeData?.investments.filter(i => i.status === 'running') ?? [];

  // 部门编制人数 → 行政运营成本（每人每月约 2~5 万估算）
  const deptStaffCounts: Record<string, number> = {};
  for (const r of (staffData.data ?? []) as Record<string, unknown>[]) {
    const dept = r.appointed_dept as string;
    deptStaffCounts[dept] = (deptStaffCounts[dept] ?? 0) + 1;
  }
  const totalStaff = Object.values(deptStaffCounts).reduce((s, n) => s + n, 0);
  const monthlyAdminExpense = totalStaff * 3; // 人均 3 万元/月

  const saveRow = saveData.data as Record<string, unknown> | null;
  const mainBalance = (saveRow?.fund_balance as number) ?? 0;
  const totalTaxRevenue = (saveRow?.tax_revenue as number) ?? 0;
  const cityTaxRate = (saveRow?.city_tax_rate as number) ?? 0.12;

  const monthlyNetFlow = monthlyTaxIncome - monthlyLoanRepayment - monthlyAdminExpense;

  return {
    mainBalance,
    monthlyTaxIncome,
    monthlyLoanRepayment,
    monthlyAdminExpense,
    monthlyNetFlow,
    enterpriseCount: operating.length,
    enterpriseTotalTax: monthlyTaxIncome,
    enterprises,
    activeLoans,
    debtTotal: financeData?.debtTotal ?? 0,
    runningInvestments,
    deptStaffCounts,
    totalStaff,
    totalTaxRevenue,
    cityTaxRate,
  };
}

// ============ 信访事件 ============
const PETITION_COMPLAINTS = [
  { title: '群众反映基础设施差', content: '辖区多名群众联名来信，反映道路破损严重，出行不便，请求政府尽快修缮。' },
  { title: '企业噪音扰民投诉', content: '附近居民投诉新引进企业夜间施工噪音扰民，严重影响居民休息，要求整改。' },
  { title: '行政审批效率低下', content: '多家企业主来信反映营业执照审批周期过长，影响正常经营，要求提高行政效率。' },
  { title: '征地拆迁补偿纠纷', content: '某村民投诉征地补偿款未足额发放，请求政府介入协调解决。' },
  { title: '城区环境卫生问题', content: '市民投诉某街道垃圾清运不及时，堆积严重，影响环境卫生和居民健康。' },
  { title: '教育资源分配不均', content: '家长代表来信，反映优质学校招生名额分配不公，要求公开招生标准。' },
  { title: '医疗服务质量投诉', content: '患者家属投诉某医院服务态度恶劣、看病难问题突出，要求相关部门介入处理。' },
  { title: '政务服务态度问题', content: '群众投诉窗口工作人员服务态度差，推诿扯皮，影响政府形象。' },
];

const PETITION_PRAISES = [
  { title: '群众感谢道路改造工程', content: '辖区居民联名来信，对近期完成的道路改造工程表示感谢，称赞政府为民办实事。' },
  { title: '表扬扶贫工作成效显著', content: '贫困村村民来信，感谢政府精准扶贫政策，村子面貌焕然一新，生活大为改善。' },
  { title: '市民表扬城市环境整治', content: '市民来信表扬近期城市环境整治工作成效，称赞城市变得干净整洁。' },
  { title: '企业肯定营商环境改善', content: '本地企业家协会来函，高度评价近年来营商环境持续优化，表示将加大在本地投资。' },
  { title: '群众感谢民生帮扶政策', content: '困难群众来信，感谢政府发放的生活补贴和帮扶措施，解决了燃眉之急。' },
  { title: '表扬行政审批改革成效', content: '多家企业来函称赞"一窗通办"改革，审批效率大幅提升，为企业节省了大量时间成本。' },
];

function rowToPetitionEvent(row: Record<string, unknown>): PetitionEvent {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    eventType: row.event_type as 'complaint' | 'praise',
    title: row.title as string,
    content: row.content as string,
    gameDay: (row.game_day as number) ?? 0,
    monthKey: (row.month_key as number) ?? 0,
    bosFavorDelta: (row.bos_favor_delta as number) ?? 0,
    meritDelta: (row.merit_delta as number) ?? 0,
    isProcessed: (row.is_processed as boolean) ?? false,
    createdAt: row.created_at as string,
  };
}

// 生成月度信访事件（约30%概率，外部决策是否调用）
export async function generatePetitionEvent(
  saveId: string, userId: string, gameDays: number
): Promise<PetitionEvent | null> {
  const monthKey = Math.floor(gameDays / 30);
  // 检查本月是否已生成
  const { data: existing } = await supabase
    .from('petition_events')
    .select('id')
    .eq('save_id', saveId)
    .eq('month_key', monthKey)
    .limit(1);
  if (existing && existing.length > 0) return null;

  const isComplaint = Math.random() < 0.60; // 60%是投诉，40%是表扬
  const pool = isComplaint ? PETITION_COMPLAINTS : PETITION_PRAISES;
  const template = pool[Math.floor(Math.random() * pool.length)];

  const bosFavorDelta = isComplaint
    ? -(1 + Math.floor(Math.random() * 3))
    : (1 + Math.floor(Math.random() * 2));
  const meritDelta = isComplaint
    ? -(5 + Math.floor(Math.random() * 6))
    : (3 + Math.floor(Math.random() * 6));

  const { data } = await supabase.from('petition_events').insert({
    save_id: saveId, user_id: userId,
    event_type: isComplaint ? 'complaint' : 'praise',
    title: template.title, content: template.content,
    game_day: gameDays, month_key: monthKey,
    bos_favor_delta: bosFavorDelta, merit_delta: meritDelta,
    is_processed: false,
  }).select('*').maybeSingle();
  if (!data) return null;
  return rowToPetitionEvent(data as Record<string, unknown>);
}

// 查询信访事件列表
export async function getPetitionEvents(saveId: string, limit = 20): Promise<PetitionEvent[]> {
  const { data } = await supabase
    .from('petition_events')
    .select('*')
    .eq('save_id', saveId)
    .order('game_day', { ascending: false })
    .limit(limit);
  return (data ?? []).map((r: any) => rowToPetitionEvent(r as Record<string, unknown>));
}

// 处理信访事件（标记已处理，并返回受影响的delta值）
export async function processPetitionEvent(
  eventId: string
): Promise<{ bosFavorDelta: number; meritDelta: number } | null> {
  const { data } = await supabase
    .from('petition_events')
    .select('bos_favor_delta, merit_delta, is_processed')
    .eq('id', eventId)
    .maybeSingle();
  if (!data) return null;
  const r = data as Record<string, unknown>;
  if (r.is_processed) return null;
  await supabase.from('petition_events').update({ is_processed: true }).eq('id', eventId);
  return { bosFavorDelta: r.bos_favor_delta as number, meritDelta: r.merit_delta as number };
}

// ============ 招商引资立即入驻 ============
// 招商行政活动执行后立即生成企业（1~3家，按能力加成）
export async function generateImmediateEnterprises(
  saveId: string, userId: string, gameDays: number, headAbility: number, count = 1
): Promise<Enterprise[]> {
  const realCount = Math.min(count + (headAbility >= 70 ? 1 : 0), 3);
  const currentMonth = Math.floor(gameDays / 30) + 1;
  const rows = Array.from({ length: realCount }, () => {
    const prefix = NAME_PREFIXES[Math.floor(Math.random() * NAME_PREFIXES.length)];
    const suffix = NAME_SUFFIXES[Math.floor(Math.random() * NAME_SUFFIXES.length)];
    const industry = INDUSTRY_LIST[Math.floor(Math.random() * INDUSTRY_LIST.length)];
    const invest = 500 + Math.floor(Math.random() * 4500);
    const tax = Math.round(invest * (0.05 + Math.random() * 0.08));
    const scaleVal: Enterprise['scale'] = invest >= 3000 ? 'large' : invest >= 1200 ? 'medium' : 'small';
    const employees = scaleVal === 'large' ? 200 + Math.floor(Math.random() * 800)
      : scaleVal === 'medium' ? 50 + Math.floor(Math.random() * 150)
      : 10 + Math.floor(Math.random() * 40);
    return {
      save_id: saveId, user_id: userId,
      name: prefix + suffix, industry, scale: scaleVal,
      invest_amount: invest, tax_contribution: tax,
      employee_count: employees, introduced_month: currentMonth,
      status: 'operating', founded_day: gameDays,
    };
  });
  const { data } = await supabase.from('enterprises').insert(rows).select('*');
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(rowToEnterprise);
}

// ============ 工商局企业管理功能 ============
// 专项检查：随机增减单家企业的税收贡献
export async function inspectEnterprise(
  enterpriseId: string
): Promise<{ delta: number } | null> {
  const { data: ent } = await supabase
    .from('enterprises').select('tax_contribution').eq('id', enterpriseId).maybeSingle();
  if (!ent) return null;
  const r = ent as Record<string, unknown>;
  const current = r.tax_contribution as number;
  // 检查结果：60%正向（发现良好）10%不变，30%负向（发现问题）
  const roll = Math.random();
  const delta = roll < 0.60
    ? Math.round(current * (0.05 + Math.random() * 0.10))
    : roll < 0.70
    ? 0
    : -Math.round(current * (0.05 + Math.random() * 0.10));
  const newVal = Math.max(1, current + delta);
  await supabase.from('enterprises').update({ tax_contribution: newVal }).eq('id', enterpriseId);
  return { delta };
}

// 违规整改：关停企业
export async function regulateEnterprise(enterpriseId: string): Promise<boolean> {
  return closeEnterprise(enterpriseId);
}

// 优化营商服务：批量提升所有运营企业税收贡献 5~10%
export async function optimizeBusinessService(saveId: string): Promise<number> {
  const { data } = await supabase
    .from('enterprises')
    .select('id, tax_contribution')
    .eq('save_id', saveId)
    .eq('status', 'operating');
  if (!data || data.length === 0) return 0;
  const boostRate = 0.05 + Math.random() * 0.05;
  const updates = (data as Record<string, unknown>[]).map(r => ({
    id: r.id as string,
    tax_contribution: Math.round((r.tax_contribution as number) * (1 + boostRate)),
  }));
  // 并行批量更新：Promise.all 并发消除 N+1，企业数量越多优化越显著
  await Promise.all(
    updates.map(u =>
      supabase.from('enterprises').update({ tax_contribution: u.tax_contribution }).eq('id', u.id)
    )
  );
  return Math.round(boostRate * 100);
}

// ============ 部门补充科员（任命正/副职后调用）============
// deptPosition='staff' 为科员/科长/办事员，is_appointed=true，随机2~4人
export async function fillDeptStaff(
  saveId: string, userId: string, deptKey: DeptKey
): Promise<number> {
  // 先检查该部门已有的staff数量
  const { data: existing } = await supabase
    .from('subordinates')
    .select('id')
    .eq('save_id', saveId)
    .eq('appointed_dept', deptKey)
    .eq('dept_position', 'staff')
    .eq('is_appointed', true);
  const currentStaff = existing?.length ?? 0;
  if (currentStaff >= 4) return 0; // 已有足够科员

  const needed = (2 + Math.floor(Math.random() * 3)) - currentStaff; // 补充到2~4人
  if (needed <= 0) return 0;

  const NAMES_MALE = ['张伟', '王磊', '李强', '刘洋', '赵磊', '孙辉', '吴刚', '郑博', '韩杰', '冯刚', '陈勇', '周毅', '林峰', '黄浩', '马超', '许昊', '曹阳', '邓宇'];
  const NAMES_FEMALE = ['王芳', '陈敏', '周娟', '冯霞', '李静', '张丽', '刘云', '赵雪', '孙梅', '吴萍', '林慧', '黄婷', '马晓', '徐倩', '曾欢'];
  const DEPT_CFG = DEPT_CONFIG[deptKey];

  const rows = Array.from({ length: needed }, (_, i) => {
    const isMale = Math.random() > 0.45;
    const names = isMale ? NAMES_MALE : NAMES_FEMALE;
    // 每5人中首位为科长（20%），其余为科员（80%）
    const isSectionChief = (currentStaff + i) % 5 === 0;
    const roleLabel = isSectionChief ? `${DEPT_CFG?.name ?? ''}科长` : `${DEPT_CFG?.name ?? ''}科员`;
    return {
      save_id: saveId, user_id: userId,
      name: names[Math.floor(Math.random() * names.length)],
      position: isSectionChief ? '科长' : '科员',
      role: roleLabel,
      avatar_id: Math.floor(Math.random() * 6),
      gender: isMale ? '男' : '女',
      ability: 30 + Math.floor(Math.random() * 35),
      loyalty: 40 + Math.floor(Math.random() * 35),
      integrity: 50 + Math.floor(Math.random() * 30),
      experience: 5 + Math.floor(Math.random() * 25),
      is_appointed: true,
      appointed_role: roleLabel,
      appointed_dept: deptKey,
      dept_position: 'staff',
      transferred_city: null,
      last_assessed_day: 0,
    };
  });
  await supabase.from('subordinates').insert(rows);
  return needed;
}

// ============ 年度综合排行报表 ============
export async function generateAnnualRankReport(
  saveId: string, userId: string, gameDays: number,
  stats: {
    cityGdp: number; cityLivelihood: number; cityEcology: number; cityBusiness: number;
    meritPoints: number; taxRevenue: number; enterpriseCount: number; totalStaff: number;
    eventsThisYear: number; annualRankPct: number; isExcellentRank: boolean;
  }
): Promise<MonthlyReport | null> {
  const yearKey = Math.floor(gameDays / GAME_YEAR_DAYS);
  const monthKey = Math.floor(gameDays / 30);

  // 防重：每年只生成一份
  const { data: existing } = await supabase
    .from('monthly_reports')
    .select('id')
    .eq('save_id', saveId)
    .eq('year_key', yearKey)
    .eq('dept_key', 'annual_rank')
    .limit(1);
  if (existing && existing.length > 0) return null;

  const grade =
    stats.annualRankPct >= 95 ? '特等' :
    stats.annualRankPct >= 80 ? '优秀' :
    stats.annualRankPct >= 60 ? '良好' :
    stats.annualRankPct >= 40 ? '合格' : '待改进';

  const gradeEmoji = { '特等': '🏅', '优秀': '🌟', '良好': '✅', '合格': '📋', '待改进': '⚠️' }[grade];

  const title = `第${yearKey}年度综合政绩排行报表`;
  const content = [
    `【综合排名】全市同级 TOP ${100 - stats.annualRankPct}% · 综合等级：${gradeEmoji}${grade}`,
    ``,
    `【年度指标概览】`,
    `· GDP指数：${stats.cityGdp.toFixed(1)}（排名前 ${Math.max(5, 100 - stats.cityGdp)}%）`,
    `· 民生指数：${stats.cityLivelihood.toFixed(1)}（排名前 ${Math.max(5, 100 - stats.cityLivelihood)}%）`,
    `· 生态指数：${stats.cityEcology.toFixed(1)}（排名前 ${Math.max(5, 100 - stats.cityEcology)}%）`,
    `· 营商环境：${stats.cityBusiness.toFixed(1)}（排名前 ${Math.max(5, 100 - stats.cityBusiness)}%）`,
    ``,
    `【财政与产业】`,
    `· 本年度累计税收：${stats.taxRevenue.toFixed(0)} 万元`,
    `· 引进运营企业：${stats.enterpriseCount} 家`,
    `· 在编行政人员：${stats.totalStaff} 人`,
    `· 累计政绩积分：${stats.meritPoints.toFixed(0)} 分`,
    ``,
    `【年度事件回顾】`,
    `· 本年突发事件：${stats.eventsThisYear} 起`,
    stats.eventsThisYear === 0
      ? '· 全年无重大突发事件，施政平稳'
      : stats.eventsThisYear <= 3
      ? '· 突发事件处置得当，未对城市发展造成重大影响'
      : '· 本年突发事件较多，建议加强风险防控',
    ``,
    `【晋升影响】`,
    stats.isExcellentRank
      ? '· 优秀评定！任期年限要求缩短50%，晋升通道加速开启'
      : '· 综合排名未达优秀，继续努力提升各项指标',
  ].join('\n');

  const { data } = await supabase.from('monthly_reports').insert({
    save_id: saveId, user_id: userId,
    month_key: monthKey, year_key: yearKey,
    dept_key: 'annual_rank', title, content,
    gdp_change: 0, livelihood_change: 0, ecology_change: 0, business_change: 0,
    merit_reward: stats.isExcellentRank ? 30 : 0,
    is_read: false,
  }).select('*').maybeSingle();
  if (!data) return null;

  // 兼容 rowToMonthlyReport 函数（复用现有转换）
  const r = data as Record<string, unknown>;
  return {
    id: r.id as string,
    saveId: r.save_id as string,
    monthKey: r.month_key as number,
    yearKey: r.year_key as number,
    deptKey: r.dept_key as string,
    title: r.title as string,
    content: r.content as string,
    gdpChange: r.gdp_change as number,
    livelihoodChange: r.livelihood_change as number,
    ecologyChange: r.ecology_change as number,
    businessChange: r.business_change as number,
    meritReward: r.merit_reward as number,
    isRead: r.is_read as boolean,
    createdAt: r.created_at as string,
  };
}

// ============ 各部门正职每月自动行动 ============
/**
 * 遍历所有已任命正职的部门，按正职能力系数自动执行月度行动。
 * 能力系数 = ability / 100（范围 0.5~1.0，最低保底 50%）
 * 返回实际叠加到 save 上的增量对象，由调用方写入。
 */
export async function execDeptAutoActions(
  saveId: string,
): Promise<{
  cityGdp: number; cityLivelihood: number; cityEcology: number;
  cityBusiness: number; securityIndex: number; meritPoints: number;
  bossFavor: number; fundBalance: number; taxRevenue: number;
  policeForce: number;
  log: string[];
}> {
  const result = {
    cityGdp: 0, cityLivelihood: 0, cityEcology: 0,
    cityBusiness: 0, securityIndex: 0, meritPoints: 0,
    bossFavor: 0, fundBalance: 0, taxRevenue: 0,
    policeForce: 0,
    log: [] as string[],
  };

  // 查询所有正职下属
  const { data } = await supabase
    .from('subordinates')
    .select('appointed_dept, dept_position, ability, name, is_appointed')
    .eq('save_id', saveId)
    .eq('is_appointed', true)
    .eq('dept_position', 'head');

  if (!data || data.length === 0) return result;

  for (const row of data as Record<string, unknown>[]) {
    const deptKey = row.appointed_dept as DeptKey | null;
    if (!deptKey) continue;
    const cfg = DEPT_CONFIG[deptKey];
    if (!cfg?.autoEffect) continue;

    // 能力系数：保底 50%，最高 100%
    const ability = typeof row.ability === 'number' ? row.ability : 50;
    const factor = Math.max(0.5, Math.min(1.0, ability / 100));

    const fx = cfg.autoEffect;
    const apply = (v?: number) => v ? Math.round(v * factor * 10) / 10 : 0;

    result.cityGdp        += apply(fx.cityGdp);
    result.cityLivelihood += apply(fx.cityLivelihood);
    result.cityEcology    += apply(fx.cityEcology);
    result.cityBusiness   += apply(fx.cityBusiness);
    result.securityIndex  += apply(fx.securityIndex);
    result.meritPoints    += apply(fx.meritPoints);
    result.bossFavor      += apply(fx.bossFavor);
    result.fundBalance    += apply(fx.fundBalance);
    result.taxRevenue     += apply(fx.taxRevenue);
    result.policeForce    += apply(fx.policeForce);

    result.log.push(`${cfg.name}[${row.name as string}]执行了【${cfg.autoActionName}】`);
  }

  return result;
}

// ============ 民生人口自然增长 ============
export async function growPopulation(saveId: string): Promise<number> {
  const { data } = await supabase
    .from('player_saves')
    .select('city_population, city_livelihood, city_business, city_gdp')
    .eq('id', saveId)
    .maybeSingle();
  if (!data) return 50000;
  const pop        = (data.city_population as number) ?? 50000;
  const livelihood = (data.city_livelihood as number) ?? 50;
  const business   = (data.city_business as number) ?? 50;
  const gdp        = (data.city_gdp as number) ?? 50;
  const baseRate   = 0.003;
  const bonus      = (livelihood > 60 ? 0.001 : 0) + (business > 60 ? 0.001 : 0) + (gdp > 70 ? 0.001 : 0);
  const newPop     = Math.max(1000, Math.round(pop * (1 + baseRate + bonus)));
  await supabase.from('player_saves').update({ city_population: newPop }).eq('id', saveId);
  return newPop;
}

// ============ 秘书能力每月自动+1 ============
export async function autoGrowSecretaryAbility(saveId: string): Promise<void> {
  const { data } = await supabase.from('secretary').select('id, ability').eq('save_id', saveId).maybeSingle();
  if (!data) return;
  const cur = (data.ability as number) ?? 50;
  if (cur >= 100) return;
  await supabase.from('secretary').update({ ability: Math.min(100, cur + 1) }).eq('id', data.id as string);
}

// ============ 一键考评所有在岗下属 ============
export async function batchAssessSubordinates(saveId: string, gameDays: number): Promise<number> {
  const { data } = await supabase
    .from('subordinates')
    .select('id, ability, loyalty, experience')
    .eq('save_id', saveId)
    .eq('is_appointed', true);
  if (!data || data.length === 0) return 0;
  // 并行批量考评：将串行 N 次 DB 写入改为 Promise.all 一次并发，消除 N+1 查询
  await Promise.all(
    (data as Record<string, unknown>[]).map(row =>
      supabase.from('subordinates').update({
        ability:           Math.min(100, Math.max(0, (row.ability as number)    + (Math.floor(Math.random() * 5) - 1))),
        loyalty:           Math.min(100, Math.max(0, (row.loyalty as number)    + (Math.floor(Math.random() * 4) - 1))),
        experience:        Math.min(100, (row.experience as number) + 2 + Math.floor(Math.random() * 3)),
        last_assessed_day: gameDays,
      }).eq('id', row.id as string)
    )
  );
  return data.length;
}

// ============ 一键分配岗位 ============
/**
 * 一键分配岗位（智能级联策略）：
 * 1. 优先填充空缺正职（每部门最多1名）
 * 2. 正职全满后，填充空缺副职（每部门最多3名）
 * 3. 副职全满后，将剩余人员分配为科员（就近分配人数不足的部门）
 * 返回总分配人数。
 */
export async function autoAssignSubordinates(saveId: string, userId: string, rankLevel = 7): Promise<number> {
  // 获取全部未在岗下属（is_appointed=false，transferred_city 为 null）
  const { data: unassigned } = await supabase
    .from('subordinates')
    .select('id, ability, faction, sub_level')
    .eq('save_id', saveId)
    .eq('is_appointed', false)
    .is('transferred_city', null);
  if (!unassigned || unassigned.length === 0) return 0;

  // 获取当前已任命情况，统计各部门正职/副职/科员人数
  const { data: appointedAll } = await supabase
    .from('subordinates')
    .select('appointed_dept, dept_position')
    .eq('save_id', saveId)
    .eq('is_appointed', true);

  // 编制上限：1 正职 / 5 副职 / 无限科员（科长占20%，科员占80%）
  const HEAD_LIMIT   = 1;
  const DEPUTY_LIMIT = 5;

  type DeptCounts = { head: number; deputy: number; staff: number };
  const deptCounts: Record<string, DeptCounts> = {};
  const allDepts = Object.keys(DEPT_CONFIG) as DeptKey[];
  for (const d of allDepts) deptCounts[d] = { head: 0, deputy: 0, staff: 0 };
  for (const row of (appointedAll ?? [])) {
    const r = row as Record<string, unknown>;
    const dept = r.appointed_dept as string;
    const pos  = r.dept_position as string;
    if (deptCounts[dept] && (pos === 'head' || pos === 'deputy' || pos === 'staff')) {
      deptCounts[dept][pos as keyof DeptCounts]++;
    }
  }

  // 能力降序排列，清除残留字段
  const pool = [...(unassigned as { id: string; ability: number; faction: string; sub_level: number }[])]
    .sort((a, b) => b.ability - a.ability);
  const unassignedIds = pool.map(s => s.id);
  await supabase.from('subordinates')
    .update({ appointed_dept: null, dept_position: null, appointed_role: null })
    .in('id', unassignedIds);

  let assigned = 0;
  let poolIdx  = 0;

  // ── 阶段 1：填充正职空缺（能力最强者担任正职）──
  // 先收集全部正职更新任务，再并行执行，消除串行 N+1
  const headVacant = allDepts.filter(d => deptCounts[d].head < HEAD_LIMIT);
  const headUpdates: Array<{ sub: { id: string }; dept: DeptKey }> = [];
  for (const dept of headVacant) {
    if (poolIdx >= pool.length) break;
    const sub = pool[poolIdx++];
    headUpdates.push({ sub, dept });
    deptCounts[dept].head++;
    assigned++;
  }
  await Promise.all(
    headUpdates.map(({ sub, dept }) =>
      supabase.from('subordinates').update({
        is_appointed: true,
        appointed_role: getDeptHeadTitle(dept, rankLevel),
        appointed_dept: dept,
        dept_position: 'head',
      }).eq('id', sub.id)
    )
  );
  // 正职入位后，并行为各部门补充科员
  await Promise.all(headUpdates.map(({ dept }) => fillDeptStaff(saveId, userId, dept)));

  // ── 阶段 2：填充副职空缺（每部门最多 5 名副职）──
  if (poolIdx < pool.length) {
    const deputyVacant: DeptKey[] = [];
    for (const d of allDepts) {
      const gap = DEPUTY_LIMIT - deptCounts[d].deputy;
      for (let i = 0; i < gap; i++) deputyVacant.push(d);
    }
    // 先收集全部副职更新任务，再并行执行，消除串行 N+1
    const deputyUpdates: Array<{ sub: { id: string }; dept: DeptKey }> = [];
    for (const dept of deputyVacant) {
      if (poolIdx >= pool.length) break;
      const sub = pool[poolIdx++];
      deputyUpdates.push({ sub, dept });
      deptCounts[dept].deputy++;
      assigned++;
    }
    await Promise.all(
      deputyUpdates.map(({ sub, dept }) =>
        supabase.from('subordinates').update({
          is_appointed: true,
          appointed_role: getDeptDeputyTitle(dept, rankLevel),
          appointed_dept: dept,
          dept_position: 'deputy',
        }).eq('id', sub.id)
      )
    );
  }

  // ── 阶段 3：剩余人员按 20%科长/80%科员 轮询分配到各部门 ──
  // 先收集所有分配任务，最后并行写库，消除串行 N+1
  if (poolIdx < pool.length) {
    const deptArr = allDepts.slice().sort((a, b) => deptCounts[a].staff - deptCounts[b].staff);
    const newStaffCount: Record<string, number> = {};
    for (const d of allDepts) newStaffCount[d] = 0;
    let deptIdx = 0;

    type StaffTask = { subId: string; dept: DeptKey; role: string };
    const staffTasks: StaffTask[] = [];

    while (poolIdx < pool.length) {
      let found = false;
      for (let attempt = 0; attempt < deptArr.length; attempt++) {
        const dept = deptArr[(deptIdx + attempt) % deptArr.length];
        if (deptCounts[dept].staff < 30) {
          const sub = pool[poolIdx++];
          const cfg = DEPT_CONFIG[dept];
          const isSectionChief = newStaffCount[dept] % 5 === 0;
          const role = isSectionChief ? `${cfg.name}科长` : `${cfg.name}科员`;
          staffTasks.push({ subId: sub.id, dept, role });
          deptCounts[dept].staff++;
          newStaffCount[dept]++;
          deptIdx = (deptIdx + attempt + 1) % deptArr.length;
          assigned++;
          found = true;
          break;
        }
      }
      if (!found) break;
    }
    // 并行批量写库，将科员分配从串行 N 次降为一次并发
    await Promise.all(
      staffTasks.map(t =>
        supabase.from('subordinates').update({
          is_appointed: true,
          appointed_role: t.role,
          appointed_dept: t.dept,
          dept_position: 'staff',
        }).eq('id', t.subId)
      )
    );
  }

  return assigned;
}

// ============ 岗位变动时刷新下属队伍（晋升/换城市/换岗位）============
/**
 * 玩家晋升或换岗时调用：
 * 1. 将现有下属随机分配去向（转任/退休），高忠诚者保留在"申请跟随"候选列表
 * 2. 为新岗位生成初始下属并自动填满80%以上编制
 * 返回：申请跟随玩家的下属列表（由 promotion.tsx 弹窗处理）
 */
export async function refreshSubordinatesForNewPost(
  saveId: string,
  userId: string,
  newRankLevel: number,
  newCityName: string,
  keepFollowers: string[] = [],  // 已确认跟随的下属ID（在弹窗确认后调用）
): Promise<void> {
  // 获取所有在岗下属
  const { data: allSubs } = await supabase
    .from('subordinates')
    .select('id, loyalty, is_appointed')
    .eq('save_id', saveId)
    .is('transferred_city', null);

  if (!allSubs) return;

  const keepSet = new Set(keepFollowers);
  const toDispatch: string[] = [];

  for (const s of allSubs as { id: string; loyalty: number; is_appointed: boolean }[]) {
    if (keepSet.has(s.id)) continue; // 跟随者保留
    toDispatch.push(s.id);
  }

  if (toDispatch.length > 0) {
    // 批量标记为调任其他城市（用固定占位城市，不影响游戏）
    const DISPATCH_CITY = `原任地（${newCityName}前）`;
    await supabase.from('subordinates')
      .update({ is_appointed: false, transferred_city: DISPATCH_CITY, appointed_dept: null, dept_position: null, appointed_role: null })
      .in('id', toDispatch);
  }

  // 为新岗位生成初始下属（数量根据职级）
  const { SUBORDINATE_LIMIT } = await import('@/types/game');
  const targetCount = Math.ceil((SUBORDINATE_LIMIT[newRankLevel] ?? 10) * 0.85);
  const NAMES_M = ['张国强', '李建平', '王志远', '刘明华', '陈学勤', '赵伟民', '孙建国', '吴天明', '郑浩宇', '冯光辉', '韩志国', '许大勇', '曹俊峰', '邓晓波'];
  const NAMES_F = ['王雅云', '李秀芳', '张晓梅', '陈慧琴', '刘雨晴', '赵婉婷', '周文慧', '吴雪莹', '郑思远', '冯晓燕', '林碧霞', '黄美玲'];
  const FACTIONS = ['reform', 'pragmatic', 'neutral'] as const;
  const DEPT_KEYS_NEW = Object.keys(DEPT_CONFIG) as DeptKey[];

  const newSubs = Array.from({ length: targetCount }, () => {
    const isMale = Math.random() > 0.4;
    const names = isMale ? NAMES_M : NAMES_F;
    const dept = DEPT_KEYS_NEW[Math.floor(Math.random() * DEPT_KEYS_NEW.length)];
    const cfg = DEPT_CONFIG[dept];
    return {
      save_id: saveId,
      user_id: userId,
      name: names[Math.floor(Math.random() * names.length)],
      position: '科员',
      role: `${cfg.name}科员`,
      avatar_id: Math.floor(Math.random() * 8),
      gender: isMale ? '男' : '女',
      ability: 35 + Math.floor(Math.random() * 40),
      loyalty: 40 + Math.floor(Math.random() * 35),
      integrity: 45 + Math.floor(Math.random() * 35),
      experience: 5 + Math.floor(Math.random() * 30),
      faction: FACTIONS[Math.floor(Math.random() * FACTIONS.length)],
      is_appointed: false,
      sub_level: Math.max(1, newRankLevel - 2),
      transferred_city: null,
      last_assessed_day: 0,
    };
  });

  if (newSubs.length > 0) {
    await supabase.from('subordinates').insert(newSubs);
  }

  // 自动分配编制
  await autoAssignSubordinates(saveId, userId, newRankLevel);
}

/**
 * 获取当前在岗下属中愿意跟随玩家的候选人列表（忠诚度≥70）
 * 供晋升弹窗展示，最多返回3名
 */
export async function getFollowCandidates(saveId: string): Promise<{ id: string; name: string; loyalty: number; appointedRole: string | null }[]> {
  const { data } = await supabase
    .from('subordinates')
    .select('id, name, loyalty, appointed_role')
    .eq('save_id', saveId)
    .is('transferred_city', null)
    .gte('loyalty', 70)
    .order('loyalty', { ascending: false })
    .limit(3);
  return (data ?? []).map((r: any) => ({
    id: r.id as string,
    name: r.name as string,
    loyalty: r.loyalty as number,
    appointedRole: r.appointed_role as string | null,
  }));
}
const EXCHANGE_CITIES = ['广州市', '成都市', '武汉市', '西安市', '南京市', '杭州市', '济南市', '郑州市', '长沙市', '合肥市'];
const EXCHANGE_NAMES_M = ['刘建国', '张维新', '王国华', '陈明远', '李志勇', '赵子强', '周文博', '吴天明', '郑昊宇', '孙家豪'];
const EXCHANGE_NAMES_F = ['刘晓燕', '张敏华', '王雅琳', '陈思远', '李晓萍', '赵婉婷', '周文慧', '吴雨欣', '郑梦瑶', '孙秀媛'];

export interface ExchangeOfficer {
  name: string;
  gender: '男' | '女';
  avatarId: number;
  fromCity: string;
  position: string;
  ability: number;
  loyalty: number;
  integrity: number;
  experience: number;
  faction: 'reform' | 'pragmatic' | 'neutral';
  subLevel: number;
}

export function generateExchangeOfficer(): ExchangeOfficer {
  const gender: '男' | '女' = Math.random() < 0.6 ? '男' : '女';
  const names = gender === '男' ? EXCHANGE_NAMES_M : EXCHANGE_NAMES_F;
  const factions: ('reform' | 'pragmatic' | 'neutral')[] = ['reform', 'pragmatic', 'neutral'];
  return {
    name:       names[Math.floor(Math.random() * names.length)],
    gender,
    avatarId:   Math.floor(Math.random() * 8),
    fromCity:   EXCHANGE_CITIES[Math.floor(Math.random() * EXCHANGE_CITIES.length)],
    position:   ['县委常委', '市局副局长', '乡镇党委书记', '市直机关科长', '县政府办副主任'][Math.floor(Math.random() * 5)],
    ability:    50 + Math.floor(Math.random() * 30),
    loyalty:    40 + Math.floor(Math.random() * 30),
    integrity:  50 + Math.floor(Math.random() * 30),
    experience: 40 + Math.floor(Math.random() * 40),
    faction:    factions[Math.floor(Math.random() * 3)],
    subLevel:   3 + Math.floor(Math.random() * 4),
  };
}

export async function acceptExchangeOfficer(
  saveId: string, userId: string, officer: ExchangeOfficer
): Promise<boolean> {
  const { error } = await supabase.from('subordinates').insert({
    save_id:           saveId,
    user_id:           userId,
    name:              officer.name,
    position:          officer.position,
    role:              officer.position,
    avatar_id:         officer.avatarId,
    gender:            officer.gender,
    ability:           officer.ability,
    loyalty:           officer.loyalty,
    integrity:         officer.integrity,
    experience:        officer.experience,
    faction:           officer.faction,
    sub_level:         officer.subLevel,
    is_appointed:      false,
    appointed_role:    null,
    appointed_dept:    null,
    dept_position:     'head',
    transferred_city:  null,
    last_assessed_day: 0,
  });
  return !error;
}

// ============ 月度附加逻辑：贪腐举报检测 ============

/** 检测是否有忠诚/廉洁过低的下属，若有则随机触发贪腐举报（10%概率）
 *  返回触发的下属姓名，未触发返回 null */
export async function checkCorruptionReport(saveId: string): Promise<string | null> {
  const { data } = await supabase
    .from('subordinates')
    .select('id, name, loyalty, integrity')
    .eq('save_id', saveId)
    .eq('is_appointed', true);
  if (!data || (data as Record<string, unknown>[]).length === 0) return null;

  // 筛选忠诚<30 或 廉洁<30 的下属
  const risky = (data as Record<string, unknown>[]).filter(
    r => (r.loyalty as number) < 30 || (r.integrity as number) < 30
  );
  if (risky.length === 0) return null;

  // 10% 概率触发
  if (Math.random() > 0.10) return null;

  const target = risky[Math.floor(Math.random() * risky.length)];
  return (target.name as string);
}

// ============ 月度附加逻辑：上司任务超时处罚 ============

/** 检测已超期的上司任务，更新状态为 failed，返回超期任务数量 */
export async function expireOverdueBossTasks(saveId: string, gameDays: number): Promise<number> {
  const { data } = await supabase
    .from('boss_tasks')
    .select('id, deadline_days')
    .eq('save_id', saveId)
    .eq('status', 'active');
  if (!data) return 0;

  const overdue = (data as Record<string, unknown>[]).filter(
    r => (r.deadline_days as number) > 0 && gameDays > (r.deadline_days as number)
  );
  if (overdue.length === 0) return 0;

  const ids = overdue.map(r => r.id as string);
  await supabase.from('boss_tasks').update({ status: 'failed' }).in('id', ids);
  return overdue.length;
}

// ============ 月度附加逻辑：家庭成员统计（用于幸福度计算）============

/** 获取子女平均成绩（学业+品德均值），无子女返回 50 */
export async function getChildrenAvgScore(saveId: string): Promise<{ avgScore: number; childCount: number; milestones: { name: string; type: 'study' | 'moral' }[] }> {
  const { data } = await supabase
    .from('family_members')
    .select('name, study_score, moral_score, is_adult')
    .eq('save_id', saveId)
    .eq('member_type', 'child');

  if (!data || (data as Record<string, unknown>[]).length === 0) {
    return { avgScore: 50, childCount: 0, milestones: [] };
  }

  const rows = data as Record<string, unknown>[];
  let total = 0;
  const milestones: { name: string; type: 'study' | 'moral' }[] = [];
  for (const r of rows) {
    const study = (r.study_score as number) ?? 50;
    const moral = (r.moral_score as number) ?? 50;
    total += (study + moral) / 2;
    if (study >= 80) milestones.push({ name: r.name as string, type: 'study' });
    if (moral >= 80) milestones.push({ name: r.name as string, type: 'moral' });
  }
  return {
    avgScore: Math.round(total / rows.length),
    childCount: rows.length,
    milestones,
  };
}

// ── 成就缓存强制清除（供monument页面重新检测时调用）──
export function clearAchievementCache(saveId: string): void {
  _achievementCache.delete(saveId);
}

/** 统计本存档中玩家累计提拔下属次数（note = '晋升' 的履历条数） */
export async function getSubordinatePromotionCount(saveId: string): Promise<number> {
  const { count } = await supabase
    .from('subordinate_resumes')
    .select('id', { count: 'exact', head: true })
    .eq('save_id', saveId)
    .eq('note', '晋升');
  return count ?? 0;
}

// ============ 月度附加逻辑：子女里程碑政绩奖励追踪 ============

/** 子女里程碑奖励追踪表（localStorage key: child_milestone_{saveId}）
 *  避免同一个里程碑重复奖励 */
export function hasChildMilestoneRewarded(saveId: string, childName: string, type: 'study' | 'moral'): boolean {
  try {
    const key = `child_milestone_${saveId}`;
    const raw = localStorage.getItem(key) ?? '{}';
    const map = JSON.parse(raw) as Record<string, boolean>;
    return map[`${childName}_${type}`] === true;
  } catch {
    return false;
  }
}

export function markChildMilestoneRewarded(saveId: string, childName: string, type: 'study' | 'moral'): void {
  try {
    const key = `child_milestone_${saveId}`;
    const raw = localStorage.getItem(key) ?? '{}';
    const map = JSON.parse(raw) as Record<string, boolean>;
    map[`${childName}_${type}`] = true;
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // 忽略存储错误
  }
}

// ============ 仕途履历 CRUD ============

import type { AchievementCheckExtra, CareerRecord, PlayerAchievement } from '@/types/game';
import { ACHIEVEMENT_DEFS } from '@/types/game';

/** 保存一条任期记录 */
export async function saveCareerRecord(
  saveId: string,
  userId: string,
  record: Omit<CareerRecord, 'id' | 'saveId' | 'createdAt'>,
): Promise<void> {
  await supabase.from('career_records').insert({
    save_id: saveId,
    user_id: userId,
    rank_level: record.rankLevel,
    rank_name: record.rankName,
    city_name: record.cityName,
    started_day: record.startedDay,
    ended_day: record.endedDay,
    merit_total: record.meritTotal,
    city_score: record.cityScore,
    event_count: record.eventCount,
  });
}

/** 获取所有任期记录（按晋升顺序升序） */
export async function getCareerRecords(saveId: string): Promise<CareerRecord[]> {
  const { data } = await supabase
    .from('career_records')
    .select('*')
    .eq('save_id', saveId)
    .order('started_day', { ascending: true });
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(r => ({
    id: r.id as string,
    saveId: r.save_id as string,
    rankLevel: r.rank_level as number,
    rankName: r.rank_name as string,
    cityName: r.city_name as string,
    startedDay: r.started_day as number,
    endedDay: r.ended_day as number,
    meritTotal: r.merit_total as number,
    cityScore: r.city_score as number,
    eventCount: r.event_count as number,
    createdAt: r.created_at as string,
  }));
}

// ============ 政绩成就 CRUD ============

/** 获取已解锁成就列表 */
export async function getAchievements(saveId: string): Promise<PlayerAchievement[]> {
  const { data } = await supabase
    .from('player_achievements')
    .select('*')
    .eq('save_id', saveId)
    .order('game_day', { ascending: true });
  if (!data) return [];
  return (data as Record<string, unknown>[]).map(r => ({
    id: r.id as string,
    saveId: r.save_id as string,
    achievementKey: r.achievement_key as string,
    category: r.category as PlayerAchievement['category'],
    title: r.title as string,
    description: r.description as string,
    gameDay: r.game_day as number,
    createdAt: r.created_at as string,
  }));
}

/** 检测并授予新成就（增量检测），返回新解锁的成就列表 */
// 成就 obtained 集合短时缓存：同一 saveId 在 2s 内重复调用不再重查 DB
const _achievementCache = new Map<string, { obtained: Set<string>; ts: number }>();
const ACHIEVEMENT_CACHE_TTL = 2000;

export async function checkAndGrantAchievements(
  saveId: string,
  userId: string,
  save: import('@/types/game').PlayerSave,
  extra: AchievementCheckExtra = {},
): Promise<PlayerAchievement[]> {
  // 读取已获成就（优先命中短时缓存，避免月度/年度事件触发时重复查库）
  let obtained: Set<string>;
  const cached = _achievementCache.get(saveId);
  if (cached && Date.now() - cached.ts < ACHIEVEMENT_CACHE_TTL) {
    obtained = cached.obtained;
  } else {
    const { data: existing } = await supabase
      .from('player_achievements')
      .select('achievement_key')
      .eq('save_id', saveId);
    obtained = new Set((existing ?? []).map((r: Record<string, unknown>) => r.achievement_key as string));
    _achievementCache.set(saveId, { obtained, ts: Date.now() });
  }

  const toInsert: Record<string, unknown>[] = [];
  const newAchievements: PlayerAchievement[] = [];

  for (const def of ACHIEVEMENT_DEFS) {
    if (obtained.has(def.key)) continue;
    if (!def.check(save, extra)) continue;
    obtained.add(def.key); // 立即加入缓存防止同批次重复授予
    const row = {
      save_id: saveId,
      user_id: userId,
      achievement_key: def.key,
      category: def.category,
      title: def.title,
      description: def.description,
      game_day: save.gameDays,
    };
    toInsert.push(row);
    newAchievements.push({
      id: '',
      saveId,
      achievementKey: def.key,
      category: def.category as PlayerAchievement['category'],
      title: def.title,
      description: def.description,
      gameDay: save.gameDays,
      createdAt: new Date().toISOString(),
    });
  }

  if (toInsert.length > 0) {
    await supabase.from('player_achievements').insert(toInsert);
    // 刷新缓存时间戳（已包含新授予的key）
    _achievementCache.set(saveId, { obtained, ts: Date.now() });
  }
  return newAchievements;
}

/** 获取累计事件处理次数（所有career_records event_count之和 + 当前在职） */
export async function getTotalEventCount(saveId: string, currentEventCount: number): Promise<number> {
  const records = await getCareerRecords(saveId);
  const historical = records.reduce((sum, r) => sum + (r.eventCount ?? 0), 0);
  return historical + (currentEventCount ?? 0);
}
