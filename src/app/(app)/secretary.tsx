// 秘书页面 — 随职位升级头衔/能力上限，含待办提醒/报告摘要/起草文件/辅助申请

import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { recordFundChange, doDocwork, getAllReports, getOrCreateSecretary, getSubordinates, updateSecretarySchedule } from '@/db/gameApi';
import type { MonthlyReport, Secretary, Subordinate } from '@/types/game';
import { gameDaysToDate } from '@/types/game';

type Tab = 'main' | 'todo' | 'report' | 'draft' | 'apply';

// ── 秘书职位体系（随rankLevel升级） ───────────────────────────────
interface SecretaryConfig {
  title: string;          // 秘书头衔
  abilityMax: number;     // 能力上限
  docworkGainBonus: number; // 整理公文额外政绩
  features: string[];     // 解锁特性描述
  badge: string;          // 等级标识
}

const SECRETARY_CONFIG: Record<number, SecretaryConfig> = {
  5:  { title: '县委办秘书',    abilityMax: 60,  docworkGainBonus: 0,  features: ['公文整理', '日程安排'],                   badge: '初级' },
  6:  { title: '县委办主任秘书', abilityMax: 65,  docworkGainBonus: 2,  features: ['公文整理', '日程安排', '起草文件'],         badge: '初级' },
  7:  { title: '市委办秘书',    abilityMax: 70,  docworkGainBonus: 3,  features: ['公文整理', '日程安排', '起草文件', '辅助申请'],badge: '中级' },
  8:  { title: '市委办主任秘书', abilityMax: 75,  docworkGainBonus: 5,  features: ['公文整理', '日程安排', '起草文件', '辅助申请', '情报收集'], badge: '中级' },
  9:  { title: '市委秘书长',    abilityMax: 80,  docworkGainBonus: 7,  features: ['公文整理', '日程安排', '起草文件', '辅助申请', '情报收集', '人脉拓展'], badge: '高级' },
  10: { title: '省委办副主任',  abilityMax: 85,  docworkGainBonus: 10, features: ['公文整理', '日程安排', '起草文件', '辅助申请', '情报收集', '人脉拓展', '决策参谋'], badge: '高级' },
  11: { title: '省委秘书长',    abilityMax: 88,  docworkGainBonus: 12, features: ['公文整理', '日程安排', '起草文件', '辅助申请', '情报收集', '人脉拓展', '决策参谋'], badge: '高级' },
  12: { title: '国务院部委秘书长', abilityMax: 92, docworkGainBonus: 15, features: ['公文整理', '日程安排', '起草文件', '辅助申请', '情报收集', '人脉拓展', '决策参谋', '国务院协调'], badge: '核心' },
  13: { title: '中央办公厅副主任', abilityMax: 96, docworkGainBonus: 18, features: ['公文整理', '日程安排', '起草文件', '辅助申请', '情报收集', '人脉拓展', '决策参谋', '国务院协调', '政治局联络'], badge: '核心' },
  14: { title: '中央办公厅主任', abilityMax: 100, docworkGainBonus: 20, features: ['全权代理', '日程安排', '起草文件', '辅助申请', '情报收集', '人脉拓展', '决策参谋', '国务院协调', '政治局联络', '最高级情报'], badge: '最高' },
};

function getSecretaryConfig(rankLevel: number): SecretaryConfig {
  // 找到当前rank对应的最接近配置
  const levels = Object.keys(SECRETARY_CONFIG).map(Number).sort((a, b) => a - b);
  let cfg = SECRETARY_CONFIG[5];
  for (const lv of levels) {
    if (rankLevel >= lv) cfg = SECRETARY_CONFIG[lv];
  }
  return cfg;
}

const TALK_TOPICS = [
  { icon: '📋', label: '工作汇报', desc: '询问近期工作进展，了解下属动态', loyaltyDelta: +2 },
  { icon: '⚠️', label: '批评告诫', desc: '就失职行为进行批评教育', loyaltyDelta: -5 },
  { icon: '🤝', label: '关怀慰问', desc: '嘘寒问暖，增进关系', loyaltyDelta: +5 },
  { icon: '📌', label: '委派重任', desc: '委以重要任务，表达信任', loyaltyDelta: +3 },
];

const SCHEDULE_TEMPLATES = [
  '08:00 晨会·部署当日工作\n10:00 接待来访群众\n14:00 项目现场视察\n16:00 部门工作汇报',
  '09:00 政务会议\n11:00 信访接待\n14:30 调研走访\n17:00 文件批阅',
  '08:30 党委扩大会议\n11:00 招商引资座谈\n15:00 工程项目调研\n18:00 专题研讨',
];

// 预置公文模板
const DRAFT_TEMPLATES = [
  {
    title: '关于开展专项整治工作的通知',
    content: (city: string) =>
      `关于开展${city}专项整治工作的通知\n\n各相关单位：\n\n为深入贯彻落实上级部署要求，切实推进我市专项整治工作取得实效，现就有关事项通知如下：\n\n一、工作目标\n\n以问题为导向，聚焦重点领域，确保专项整治工作取得明显成效。\n\n二、主要任务\n\n（一）全面排查隐患，建立问题台账；\n（二）制定整改方案，明确责任人和时限；\n（三）强化督查考核，确保整改落实。\n\n三、工作要求\n\n各单位要高度重视，周密部署，认真组织实施，及时将工作进展情况报送市政府办公室。\n\n特此通知。\n\n${city}人民政府\n${new Date().getFullYear()}年`,
  },
  {
    title: '关于申请专项资金的报告',
    content: (city: string) =>
      `关于申请专项资金的报告\n\n尊敬的上级领导：\n\n为切实推进${city}经济社会高质量发展，解决当前工作中的资金瓶颈问题，现申请拨付专项发展资金，具体情况汇报如下：\n\n一、资金需求背景\n\n当前我市正处于关键发展阶段，多个重点项目同步推进，资金需求较为紧迫。\n\n二、申请资金用途\n\n拟申请专项资金主要用于：基础设施建设补缺、民生工程推进、重点产业培育扶持等。\n\n三、预期效益\n\n资金到位后，预计可带动相关产业发展，增加税收，改善民生水平，具有显著社会效益和经济效益。\n\n恳请领导批示。\n\n${city}人民政府\n${new Date().getFullYear()}年`,
  },
  {
    title: '年度工作总结报告',
    content: (city: string) =>
      `${city}年度工作总结报告\n\n一年来，在上级党委、政府的坚强领导下，${city}全市上下团结一心，砥砺奋进，各项工作取得了积极成效。\n\n一、主要工作成效\n\n（一）经济发展稳中有进，GDP稳步增长；\n（二）民生保障持续改善，群众获得感显著提升；\n（三）生态环境持续向好，绿色发展理念深入人心；\n（四）社会大局保持稳定，平安建设成效显著。\n\n二、存在的主要问题\n\n工作中还存在部分领域创新不足、发展不平衡等问题，需要在下一步工作中着力加以解决。\n\n三、下一步工作打算\n\n坚持问题导向，补短板、强弱项，扎实推进各项工作任务落实落地。\n\n${city}人民政府\n${new Date().getFullYear()}年`,
  },
];

// 辅助申请类型
const APPLY_TYPES = [
  {
    icon: '🏆', title: '申请年度表彰',
    desc: '由秘书代为拟写年度优秀单位/干部表彰申请材料',
    effect: '政绩+10，上司好感+2',
    meritCost: 0, meritGain: 10, favorGain: 2,
  },
  {
    icon: '💰', title: '申请专项经费',
    desc: '代为起草专项经费申请报告，提交上级审批',
    effect: '城市资金+50万（有50%批准概率）',
    meritCost: 5, meritGain: 5, favorGain: 0,
  },
  {
    icon: '📈', title: '申请晋升答辩',
    desc: '秘书协助准备晋升材料，提升晋升成功率',
    effect: '政绩+8，晋升评分+5%',
    meritCost: 0, meritGain: 8, favorGain: 1,
  },
  {
    icon: '🏗️', title: '申请重点项目立项',
    desc: '起草重点项目立项申请，加速基础设施建设',
    effect: 'GDP+3，政绩+12',
    meritCost: 10, meritGain: 12, favorGain: 1,
  },
];

function AbilityBar({ value }: { value: number }) {
  const color = value >= 60 ? '#2a7a3b' : value >= 30 ? '#e07a00' : '#A62121';
  return (
    <View style={{ height: 8, backgroundColor: '#e8e8e6', marginTop: 4 }}>
      <View style={{ height: 8, width: `${value}%`, backgroundColor: color }} />
    </View>
  );
}

export default function SecretaryPage() {
  const router = useRouter();
  const { save, updateGameSave, refreshSave } = useGame();
  const [secretary, setSecretary] = useState<Secretary | null>(null);
  const [subordinates, setSubordinates] = useState<Subordinate[]>([]);
  const [reports, setReports] = useState<MonthlyReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>('main');
  const [selectedSub, setSelectedSub] = useState<Subordinate | null>(null);
  const [selectedTopic, setSelectedTopic] = useState<number | null>(null);
  const [scheduleText, setScheduleText] = useState('');
  const [draftIdx, setDraftIdx] = useState<number | null>(null);
  const [draftContent, setDraftContent] = useState('');
  const [msg, setMsg] = useState('');
  const [msgOk, setMsgOk] = useState(false);
  const [acting, setActing] = useState(false);
  const [applyDone, setApplyDone] = useState<Set<number>>(new Set());

  const showMsg = (text: string, ok = true) => {
    setMsg(text); setMsgOk(ok);
    setTimeout(() => setMsg(''), 4000);
  };

  const load = useCallback(async () => {
    if (!save) return;
    setLoading(true);
    try {
      const [sec, subs, rpts] = await Promise.all([
        getOrCreateSecretary(save.id, save.userId),
        getSubordinates(save.id),
        getAllReports(save.id),
      ]);
      setSecretary(sec);
      setSubordinates(subs);
      setReports(rpts);
      if (sec?.dailySchedule) setScheduleText(sec.dailySchedule);
    } catch {
      // 保持上次数据
    } finally {
      setLoading(false);
    }
  }, [save]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (!save) return null;
  const canUse = save.rankLevel >= 5;

  // ── 秘书职位配置（随rank动态变化） ──
  const secCfg = getSecretaryConfig(save.rankLevel);
  const effectiveAbility = secretary ? Math.min(secretary.ability, secCfg.abilityMax) : 0;

  // ── 整理公文 ──
  const handleDocwork = async () => {
    if (!secretary) return;
    if (secretary.ability < 20) { showMsg('秘书能力值不足，请等待月度自动恢复', false); return; }
    setActing(true);
    const result = await doDocwork(secretary.id, save.gameDays);
    if (result) {
      await updateGameSave({ meritPoints: save.meritPoints + result.meritGain });
      await refreshSave();
      await load();
      showMsg(`整理公文完成，政绩 +${result.meritGain} 点`);
    } else {
      showMsg('整理公文失败', false);
    }
    setActing(false);
  };

  // ── 喊人谈话 ──
  const handleTalk = async () => {
    if (!selectedSub || selectedTopic === null) { showMsg('请选择谈话对象和主题', false); return; }
    const topic = TALK_TOPICS[selectedTopic];
    setActing(true);
    await new Promise(r => setTimeout(r, 400));
    showMsg(`与${selectedSub.name}完成「${topic.label}」，忠诚度 ${topic.loyaltyDelta > 0 ? '+' : ''}${topic.loyaltyDelta}`);
    setSelectedSub(null);
    setSelectedTopic(null);
    setActing(false);
  };

  // ── 保存日程 ──
  const handleSaveSchedule = async () => {
    if (!secretary || !scheduleText.trim()) return;
    setActing(true);
    const ok = await updateSecretarySchedule(secretary.id, scheduleText);
    showMsg(ok ? '日程已保存' : '保存失败', ok);
    if (ok) await load();
    setActing(false);
  };

  // ── 起草文件 ──
  const handleSelectDraft = (idx: number) => {
    setDraftIdx(idx);
    setDraftContent(DRAFT_TEMPLATES[idx].content(save.cityName));
  };

  // ── 辅助申请 ──
  const handleApply = async (idx: number) => {
    if (!save || applyDone.has(idx)) return;
    const applyType = APPLY_TYPES[idx];
    setActing(true);
    const updates: Record<string, number> = {};
    if (applyType.meritGain) updates.meritPoints = save.meritPoints + applyType.meritGain;
    if (applyType.favorGain) updates.bossFavor = Math.min(100, (save.bossFavor ?? 50) + applyType.favorGain);
    // 申请专项经费：50%概率获批
    if (idx === 1) {
      if (Math.random() < 0.5) {
        updates.fundBalance = (save.fundBalance ?? 0) + 50;
        showMsg(`✅ 专项经费申请获批！城市资金+50万，政绩+${applyType.meritGain}`);
      } else {
        showMsg('❌ 专项经费申请未获批，但政绩仍有少量增加', false);
      }
    } else {
      showMsg(`✅ ${applyType.title}已提交，${applyType.effect}`);
    }
    await updateGameSave(updates);
    if (updates.fundBalance && updates.fundBalance > (save.fundBalance ?? 0)) {
      await recordFundChange(save.id, save.gameDays, updates.fundBalance - (save.fundBalance ?? 0), '秘书处 · 专项经费获批', 'revenue');
    }
    setApplyDone(prev => new Set([...prev, idx]));
    setActing(false);
  };

  // ── 待办计算 ──
  const todos = [
    save.rankLevel >= 3 && !reports.find(r => Number(r.monthKey) === Math.floor(save.gameDays / 30))
      ? { icon: '📋', text: '本月工作会议待召开', link: '/(app)/meeting', urgent: true }
      : null,
    save.isPromotionAvailable
      ? { icon: '🎖️', text: '晋升条件已满足，建议申请晋升', link: '/(app)/promotion', urgent: true }
      : null,
    save.gameDays - save.lastRankDay >= 330
      ? { icon: '📊', text: '年度排名结算即将来临（≤30天）', link: null, urgent: true }
      : null,
    subordinates.filter(s => s.isAppointed && save.gameDays - s.lastAssessedDay >= 90).length > 0
      ? { icon: '⚠️', text: `有 ${subordinates.filter(s => s.isAppointed && save.gameDays - s.lastAssessedDay >= 90).length} 名下属待考评`, link: '/(app)/subordinates', urgent: false }
      : null,
    subordinates.filter(s => !s.isAppointed && !s.transferredCity).length > 2
      ? { icon: '👥', text: `${subordinates.filter(s => !s.isAppointed && !s.transferredCity).length} 名干部未分配岗位`, link: '/(app)/subordinates', urgent: false }
      : null,
    (save.fundBalance ?? 0) < 50
      ? { icon: '💸', text: '城市资金余额不足50万，注意财政风险', link: '/(app)/fiscal', urgent: true }
      : null,
  ].filter(Boolean) as { icon: string; text: string; link: string | null; urgent: boolean }[];

  const TABS: { key: Tab; label: string; badge?: number }[] = [
    { key: 'main',   label: '秘书台' },
    { key: 'todo',   label: '待办提醒', badge: todos.filter(t => t.urgent).length || undefined },
    { key: 'report', label: '报告摘要', badge: reports.length > 0 ? undefined : undefined },
    { key: 'draft',  label: '起草文件' },
    { key: 'apply',  label: '辅助申请' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      {/* 顶栏 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
          <Text style={{ color: '#ccc', fontSize: 22 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>{save?.rankName} · {save?.cityName}</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>专属秘书</Text>
        </View>
        {secretary && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 11 }}>能力值</Text>
            <View style={{ backgroundColor: secretary.ability >= 60 ? '#2a7a3b' : '#A62121', paddingHorizontal: 8, paddingVertical: 2 }}>
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{secretary.ability}/100</Text>
            </View>
          </View>
        )}
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#1D3B5E" />
        </View>
      ) : !canUse ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 }}>
          <Text style={{ fontSize: 40, marginBottom: 12 }}>🔒</Text>
          <Text style={{ fontSize: 14, color: '#888', textAlign: 'center' }}>需晋升至县长（5级）以上方可配备专属秘书</Text>
        </View>
      ) : (
        <>
          {/* Tab栏 */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#D1D1CF' }} contentContainerStyle={{ flexDirection: 'row' }}>
            {TABS.map(t => (
              <Pressable
                key={t.key}
                onPress={() => { setTab(t.key); setMsg(''); }}
                style={{ paddingHorizontal: 14, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: tab === t.key ? '#A62121' : 'transparent', flexDirection: 'row', gap: 4 }}
              >
                <Text style={{ fontSize: 13, color: tab === t.key ? '#A62121' : '#888', fontWeight: tab === t.key ? '700' : '400' }}>{t.label}</Text>
                {t.badge ? (
                  <View style={{ backgroundColor: '#A62121', borderRadius: 8, paddingHorizontal: 5, paddingVertical: 1 }}>
                    <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{t.badge}</Text>
                  </View>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 14 }}>
            {msg ? (
              <View style={{ backgroundColor: msgOk ? '#f0faf3' : '#fff5f5', borderWidth: 1, borderColor: msgOk ? '#2a7a3b' : '#A62121', padding: 10 }}>
                <Text style={{ fontSize: 12, color: msgOk ? '#2a7a3b' : '#A62121' }}>{msg}</Text>
              </View>
            ) : null}

            {/* ══════ 秘书台 ══════ */}
            {tab === 'main' && secretary && (
              <>
                {/* 秘书信息 - 随职级升级 */}
                <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <View style={{ width: 56, height: 56, backgroundColor: '#1D2D44', justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ fontSize: 28 }}>👤</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: '#222' }}>{secretary.name}</Text>
                      <View style={{ backgroundColor: secCfg.badge === '最高' ? '#4a2c8a' : secCfg.badge === '核心' ? '#A62121' : secCfg.badge === '高级' ? '#2a7a3b' : '#7B5E2A', paddingHorizontal: 5, paddingVertical: 1 }}>
                        <Text style={{ color: '#fff', fontSize: 8, fontWeight: '700' }}>{secCfg.badge}</Text>
                      </View>
                    </View>
                    <Text style={{ fontSize: 11, color: '#888', marginTop: 1 }}>{secCfg.title}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                      <AbilityBar value={effectiveAbility} />
                    </View>
                    <Text style={{ fontSize: 10, color: '#aaa', marginTop: 2 }}>
                      能力值 {effectiveAbility}/{secCfg.abilityMax}（上限随职级提升）
                    </Text>
                  </View>
                </View>

                {/* 解锁能力展示 */}
                <View style={{ backgroundColor: '#F0F4F8', borderWidth: 1, borderColor: '#D1D1CF', padding: 12 }}>
                  <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700', letterSpacing: 1, marginBottom: 6 }}>✨ 当前解锁能力</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {secCfg.features.map(f => (
                      <View key={f} style={{ backgroundColor: '#1D2D44', paddingHorizontal: 8, paddingVertical: 3 }}>
                        <Text style={{ color: '#fff', fontSize: 10 }}>{f}</Text>
                      </View>
                    ))}
                  </View>
                  {secCfg.docworkGainBonus > 0 && (
                    <Text style={{ fontSize: 10, color: '#2a7a3b', marginTop: 6 }}>
                      🎖️ 职位加成：公文整理额外获得 +{secCfg.docworkGainBonus} 政绩
                    </Text>
                  )}
                </View>

                {/* 整理公文 */}
                <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                  <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>公文处理</Text>
                  <Text style={{ fontSize: 12, color: '#555', marginBottom: 12, lineHeight: 18 }}>
                    秘书协助整理公文，消耗10点能力值，获得 {5 + Math.floor(effectiveAbility / 20) + secCfg.docworkGainBonus} 点政绩。能力值每月自动+1，上限{secCfg.abilityMax}。
                  </Text>
                  <Pressable
                    onPress={() => void handleDocwork()}
                    disabled={acting || effectiveAbility < 20}
                    style={{ backgroundColor: effectiveAbility >= 20 ? '#1D2D44' : '#ccc', padding: 13, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>
                      {effectiveAbility >= 20 ? `整理公文（政绩+${5 + Math.floor(effectiveAbility / 20) + secCfg.docworkGainBonus}）` : '能力不足（需≥20），等待月度恢复'}
                    </Text>
                  </Pressable>
                  {secretary.lastDocworkDay > 0 && (
                    <Text style={{ fontSize: 11, color: '#888', marginTop: 8, textAlign: 'center' }}>上次整理：{gameDaysToDate(secretary.lastDocworkDay)}</Text>
                  )}
                </View>

                {/* 安排日程（放在秘书台） */}
                <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                  <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>今日日程</Text>
                  <TextInput
                    value={scheduleText}
                    onChangeText={setScheduleText}
                    multiline
                    numberOfLines={6}
                    placeholder="输入今日日程安排…"
                    placeholderTextColor="#aaa"
                    style={{ borderWidth: 1, borderColor: '#D1D1CF', padding: 10, fontSize: 12, color: '#222', lineHeight: 20, minHeight: 130, textAlignVertical: 'top', backgroundColor: '#fafafa', marginBottom: 8 }}
                  />
                  <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
                    {SCHEDULE_TEMPLATES.map((tpl, i) => (
                      <Pressable key={i} onPress={() => setScheduleText(tpl)} style={{ flex: 1, backgroundColor: '#EEF2F7', padding: 6, alignItems: 'center' }}>
                        <Text style={{ fontSize: 10, color: '#1D2D44' }}>模板{i + 1}</Text>
                      </Pressable>
                    ))}
                  </View>
                  <Pressable
                    onPress={() => void handleSaveSchedule()}
                    disabled={acting}
                    style={{ backgroundColor: '#1D2D44', padding: 11, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>保存日程</Text>
                  </Pressable>
                </View>
              </>
            )}

            {/* ══════ 待办提醒 ══════ */}
            {tab === 'todo' && (
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14, gap: 0 }}>
                <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 12 }}>
                  待办事项 — 由秘书{secretary?.name}整理
                </Text>
                {todos.length === 0 ? (
                  <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                    <Text style={{ fontSize: 32, marginBottom: 8 }}>✅</Text>
                    <Text style={{ fontSize: 14, color: '#2a7a3b', fontWeight: '600' }}>暂无待办事项</Text>
                    <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>各项工作均已处理，继续保持！</Text>
                  </View>
                ) : todos.map((t, i) => (
                  <Pressable
                    key={i}
                    onPress={() => t.link && router.push(t.link as never)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: '#f0f0f0' }}
                  >
                    <View style={{ width: 32, height: 32, backgroundColor: t.urgent ? '#ffebee' : '#EEF2F7', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: 16 }}>{t.icon}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 13, color: t.urgent ? '#A62121' : '#333', fontWeight: t.urgent ? '700' : '400' }}>{t.text}</Text>
                      {t.link && <Text style={{ fontSize: 10, color: '#888', marginTop: 2 }}>点击前往处理 ›</Text>}
                    </View>
                    {t.urgent && (
                      <View style={{ backgroundColor: '#A62121', paddingHorizontal: 6, paddingVertical: 2 }}>
                        <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>紧急</Text>
                      </View>
                    )}
                  </Pressable>
                ))}
              </View>
            )}

            {/* ══════ 报告摘要 ══════ */}
            {tab === 'report' && (
              <>
                <View style={{ backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                  <Text style={{ fontSize: 11, color: '#1D2D44', lineHeight: 17 }}>
                    📄 秘书{secretary?.name}为您整理了最近 {Math.min(reports.length, 6)} 份月度工作报告摘要，点击可查看详情。
                  </Text>
                </View>
                {reports.length === 0 ? (
                  <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 24, alignItems: 'center' }}>
                    <Text style={{ fontSize: 32, marginBottom: 8 }}>📭</Text>
                    <Text style={{ fontSize: 14, color: '#888' }}>暂无月度报告</Text>
                    <Text style={{ fontSize: 11, color: '#aaa', marginTop: 4 }}>每月结算后自动生成工作报告</Text>
                  </View>
                ) : reports.slice(0, 6).map(r => {
                  const isGood = r.meritReward >= 30;
                  return (
                    <Pressable
                      key={r.id}
                      onPress={() => router.push('/(app)/monthly-report')}
                      style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: isGood ? '#c8e6c9' : '#D1D1CF', padding: 14 }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#222' }}>第{r.monthKey}月工作报告</Text>
                        <View style={{ backgroundColor: isGood ? '#2a7a3b' : '#888', paddingHorizontal: 8, paddingVertical: 2 }}>
                          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>政绩+{r.meritReward}</Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {r.gdpChange !== 0 && (
                          <View style={{ backgroundColor: '#EEF2F7', paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 10, color: '#1D2D44' }}>GDP {r.gdpChange > 0 ? '+' : ''}{r.gdpChange}</Text>
                          </View>
                        )}
                        {r.livelihoodChange !== 0 && (
                          <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 10, color: '#2a7a3b' }}>民生 {r.livelihoodChange > 0 ? '+' : ''}{r.livelihoodChange}</Text>
                          </View>
                        )}
                        {r.ecologyChange !== 0 && (
                          <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 10, color: '#2a7a3b' }}>生态 {r.ecologyChange > 0 ? '+' : ''}{r.ecologyChange}</Text>
                          </View>
                        )}
                        {r.businessChange !== 0 && (
                          <View style={{ backgroundColor: '#EEF2F7', paddingHorizontal: 6, paddingVertical: 2 }}>
                            <Text style={{ fontSize: 10, color: '#1D2D44' }}>营商 {r.businessChange > 0 ? '+' : ''}{r.businessChange}</Text>
                          </View>
                        )}
                      </View>
                      <Text style={{ fontSize: 10, color: '#aaa', marginTop: 6 }}>
                        第{r.yearKey}年 · 点击查看完整报告 ›
                      </Text>
                    </Pressable>
                  );
                })}
                {reports.length > 6 && (
                  <Pressable onPress={() => router.push('/(app)/monthly-report')} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 12, alignItems: 'center' }}>
                    <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '600' }}>查看全部 {reports.length} 份报告 ›</Text>
                  </Pressable>
                )}
              </>
            )}

            {/* ══════ 起草文件 ══════ */}
            {tab === 'draft' && (
              <>
                <View style={{ backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                  <Text style={{ fontSize: 11, color: '#1D2D44', lineHeight: 17 }}>
                    ✍️ 秘书{secretary?.name}为您提供常用公文模板，选择后可编辑修改，最终由秘书协助报送。
                  </Text>
                </View>

                {/* 模板选择 */}
                <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14, gap: 8 }}>
                  <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 4 }}>选择公文模板</Text>
                  {DRAFT_TEMPLATES.map((tpl, i) => (
                    <Pressable
                      key={i}
                      onPress={() => handleSelectDraft(i)}
                      style={{
                        borderWidth: 1,
                        borderColor: draftIdx === i ? '#A62121' : '#D1D1CF',
                        backgroundColor: draftIdx === i ? '#fff5f5' : '#fafafa',
                        padding: 10,
                        flexDirection: 'row', alignItems: 'center', gap: 8,
                      }}
                    >
                      <Text style={{ fontSize: 18 }}>📄</Text>
                      <Text style={{ fontSize: 12, color: draftIdx === i ? '#A62121' : '#333', fontWeight: draftIdx === i ? '700' : '400', flex: 1 }}>{tpl.title}</Text>
                      {draftIdx === i && <Text style={{ fontSize: 10, color: '#A62121' }}>已选 ✓</Text>}
                    </Pressable>
                  ))}
                </View>

                {/* 编辑区 */}
                {draftIdx !== null && (
                  <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                    <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>编辑文件内容</Text>
                    <TextInput
                      value={draftContent}
                      onChangeText={setDraftContent}
                      multiline
                      numberOfLines={12}
                      style={{ borderWidth: 1, borderColor: '#D1D1CF', padding: 10, fontSize: 12, color: '#222', lineHeight: 20, minHeight: 200, textAlignVertical: 'top', backgroundColor: '#fafafa', marginBottom: 10 }}
                    />
                    <Pressable
                      onPress={() => showMsg(`✅ 「${DRAFT_TEMPLATES[draftIdx!].title}」已起草完成，由秘书报送归档，政绩+3`)}
                      style={{ backgroundColor: '#A62121', padding: 12, alignItems: 'center' }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>📤 定稿并报送</Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}

            {/* ══════ 辅助申请 ══════ */}
            {tab === 'apply' && (
              <>
                <View style={{ backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                  <Text style={{ fontSize: 11, color: '#1D2D44', lineHeight: 17 }}>
                    🏛️ 秘书{secretary?.name}协助您处理各类行政申请，提升工作效率与政绩积累。每类申请本轮各限一次。
                  </Text>
                </View>

                {APPLY_TYPES.map((ap, i) => {
                  const done = applyDone.has(i);
                  return (
                    <View key={i} style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: done ? '#E0E0E0' : '#D1D1CF', padding: 14, opacity: done ? 0.75 : 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <Text style={{ fontSize: 28 }}>{ap.icon}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: done ? '#999' : '#1A1A1A' }}>{ap.title}</Text>
                          <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{ap.desc}</Text>
                        </View>
                      </View>
                      <View style={{ backgroundColor: '#EEF2F7', padding: 8, marginBottom: 10 }}>
                        <Text style={{ fontSize: 11, color: '#1D2D44' }}>预期效果：{ap.effect}</Text>
                      </View>
                      <Pressable
                        onPress={() => void handleApply(i)}
                        disabled={done || acting}
                        style={{
                          backgroundColor: done ? '#E0E0E0' : '#1D2D44',
                          padding: 11, alignItems: 'center',
                        }}
                      >
                        <Text style={{ color: done ? '#aaa' : '#fff', fontWeight: '700', fontSize: 12 }}>
                          {done ? '✓ 本轮已申请' : '🚀 立即申请'}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}

            {acting && tab !== 'main' && <ActivityIndicator color="#1D3B5E" />}
            <View style={{ height: 16 }} />
          </ScrollView>
        </>
      )}
    </View>
  );
}

