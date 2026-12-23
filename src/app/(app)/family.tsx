// 家庭生活页 - 婚姻、子女、家庭培养，含配偶关系值、约会、纪念日、子女里程碑+成长路径

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { addChild, addSpouse, getFamilyMembers, updateFamilyMember } from '@/db/gameApi';
import type { FamilyMember } from '@/types/game';
import { GAME_YEAR_DAYS } from '@/types/game';

const CHILD_INVEST_OPTIONS = [
  { label: '加强学习', desc: '报课外辅导班', studyDelta: 8, moralDelta: -2, cost: 20 },
  { label: '品德教育', desc: '培养良好品格', moralDelta: 8, studyDelta: -1, cost: 15 },
  { label: '体育锻炼', desc: '参加体育运动', healthDelta: 10, cost: 10 },
  { label: '综合培养', desc: '全面均衡发展', studyDelta: 4, moralDelta: 4, healthDelta: 3, cost: 30 },
];
type InvestOption = typeof CHILD_INVEST_OPTIONS[number];

// ── 子女成长阶段 ──────────────────────────────────────────────────
type GrowthStage = '婴幼儿' | '小学' | '中学' | '大学' | '工作' | '成家';

function getGrowthStage(age: number, child: FamilyMember): GrowthStage {
  if (age < 6)  return '婴幼儿';
  if (age < 12) return '小学';
  if (age < 18) return '中学';
  if (age < 23) return '大学';
  if (!child.adultPath?.includes('已婚')) return '工作';
  return '成家';
}

const STAGE_COLOR: Record<GrowthStage, string> = {
  '婴幼儿': '#888', '小学': '#1D2D44', '中学': '#7B5E2A',
  '大学': '#2a7a3b', '工作': '#A62121', '成家': '#4a2c8a',
};

// 学校选择（小学 & 中学阶段均可选）
const SCHOOL_OPTIONS: { label: string; desc: string; studyBonus: number; moralBonus: number; cost: number; tag: string }[] = [
  { label: '普通学校',   desc: '均衡发展，学业+4·品德+2',   studyBonus: 4,  moralBonus: 2,  cost: 0,  tag: '免费' },
  { label: '重点学校',   desc: '学业提升明显，学业+10·品德+3', studyBonus: 10, moralBonus: 3,  cost: 30, tag: '推荐' },
  { label: '国际学校',   desc: '视野开阔，学业+6·品德+6',     studyBonus: 6,  moralBonus: 6,  cost: 60, tag: '精英' },
  { label: '贵族寄宿校', desc: '全面发展，学业+8·品德+8·健康+5', studyBonus: 8, moralBonus: 8,  cost: 100, tag: '豪华' },
];

// 职业选择（大学毕业/18岁+）
const CAREER_OPTIONS: { label: string; desc: string; meritBonus: number; moralBonus: number; tag: string }[] = [
  { label: '考公务员',   desc: '走上仕途，品德+5·每年为您带来政绩奖励',   meritBonus: 10, moralBonus: 5, tag: '稳定' },
  { label: '经商创业',   desc: '白手起家，每年为您带来更多资金',           meritBonus: 15, moralBonus: 0, tag: '高薪' },
  { label: '学术研究',   desc: '从事科研，声望与品德双提升',               meritBonus: 5,  moralBonus: 8, tag: '声望' },
  { label: '出国发展',   desc: '赴海外发展，开阔眼界，声望+10',            meritBonus: 8,  moralBonus: 3, tag: '海外' },
  { label: '艺术从业',   desc: '投身文艺，家庭幸福度持续提升',             meritBonus: 3,  moralBonus: 6, tag: '幸福' },
];

// 婚姻安排（25岁+）
const MARRIAGE_OPTIONS: { label: string; desc: string; meritBonus: number; moralBonus: number; tag: string }[] = [
  { label: '自由恋爱',   desc: '子女自行择偶，幸福度+10',                meritBonus: 0,  moralBonus: 5,  tag: '民心' },
  { label: '父母介绍',   desc: '你为其物色对象，增进家庭关系值',           meritBonus: 5,  moralBonus: 3,  tag: '关系' },
  { label: '政治联姻',   desc: '与官宦家庭联姻，政绩+20但幸福度-5',       meritBonus: 20, moralBonus: -3, tag: '仕途' },
  { label: '商业联姻',   desc: '与富商家庭结亲，政绩+15',                meritBonus: 15, moralBonus: 0,  tag: '财力' },
];

// 家庭事件池（含结婚纪念日）
const FAMILY_EVENTS = [
  { title: '配偶生病', desc: '配偶突发疾病，需要关心照顾', happinessDelta: -10, meritDelta: 0, relationDelta: -5 },
  { title: '孩子取得好成绩', desc: '子女在学校表现优异，获得表彰', happinessDelta: 8, meritDelta: 5, relationDelta: 3 },
  { title: '家庭矛盾', desc: '因工作繁忙引发家庭矛盾', happinessDelta: -15, meritDelta: -3, relationDelta: -8 },
  { title: '结婚纪念日', desc: '今天是你们的结婚纪念日，记得庆祝！', happinessDelta: 15, meritDelta: 2, relationDelta: 10, isAnniversary: true },
  { title: '家庭聚会', desc: '与亲属欢聚一堂，其乐融融', happinessDelta: 6, meritDelta: 0, relationDelta: 4 },
];

// 子女成就里程碑（学业≥80 或 品德≥80）
function getChildMilestone(child: FamilyMember): string | null {
  if (child.studyScore >= 80 && child.moralScore >= 80) return '🏆 品学兼优';
  if (child.studyScore >= 80) return '📚 学业优秀';
  if (child.moralScore >= 80) return '🌟 品德高尚';
  return null;
}

function calcChildAge(birthDay: number, gameDays: number): number {
  return Math.floor((gameDays - birthDay) / GAME_YEAR_DAYS);
}

function ScoreMini({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <Text style={{ fontSize: 9, color: '#888' }}>{label}</Text>
      <Text style={{ fontSize: 12, fontWeight: '700', color: color ?? '#222' }}>{value}</Text>
    </View>
  );
}

export default function FamilyScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [feedbackOk, setFeedbackOk] = useState(true);
  const [showMarryForm, setShowMarryForm] = useState(false);
  const [spouseName, setSpouseName] = useState('');
  const [spouseGender, setSpouseGender] = useState<'男' | '女'>('女');
  const [expandedChild, setExpandedChild] = useState<string | null>(null);
  const [showEvent, setShowEvent] = useState(false);
  const [activeEvent, setActiveEvent] = useState<typeof FAMILY_EVENTS[0] | null>(null);

  const isMarried = save?.marriageStatus === 'married';
  const spouse = members.find(m => m.memberType === 'spouse');
  const children = members.filter(m => m.memberType === 'child');

  useFocusEffect(
    useCallback(() => {
      if (!save) return;
      setLoading(true);
      getFamilyMembers(save.id).then(data => {
        setMembers(data);
      }).catch(() => {}).finally(() => setLoading(false));
    }, [save?.id])
  );

  const showMsg = (msg: string, ok = true) => {
    setFeedback(msg);
    setFeedbackOk(ok);
    setTimeout(() => setFeedback(''), 3000);
  };

  // 结婚（同时记录结婚纪念日）
  const handleMarry = async () => {
    if (!save || !spouseName.trim()) return;
    const newSpouse = await addSpouse(save.id, save.userId, spouseName.trim(), spouseGender, save.gameDays);
    if (!newSpouse) { showMsg('结婚操作失败，请重试', false); return; }
    await updateGameSave({
      marriageStatus: 'married',
      familyHappiness: Math.min(100, save.familyHappiness + 20),
      spouseRelationValue: 70,
      marriageDay: save.gameDays,
    });
    setShowMarryForm(false);
    setSpouseName('');
    getFamilyMembers(save.id).then(setMembers);
    showMsg(`🎊 恭喜！与 ${spouseName} 步入婚姻殿堂`, true);
  };

  // 约会（消耗10政绩，+15关系值，+5幸福度）
  const handleDate = async () => {
    if (!save || !isMarried) return;
    if (save.meritPoints < 10) { showMsg('约会需消耗10政绩（当前不足）', false); return; }
    await updateGameSave({
      meritPoints: save.meritPoints - 10,
      spouseRelationValue: Math.min(100, (save.spouseRelationValue ?? 50) + 15),
      familyHappiness: Math.min(100, save.familyHappiness + 5),
    });
    showMsg('💑 约会愉快！配偶关系值+15，幸福度+5', true);
  };

  // 生子
  const handleHaveChild = async (gender: '男' | '女') => {
    if (!save || !isMarried) return;
    const familyName = save.playerName.charAt(0);
    const child = await addChild(save.id, save.userId, gender, save.gameDays, familyName);
    if (!child) { showMsg('操作失败，请重试', false); return; }
    await updateGameSave({ familyHappiness: Math.min(100, save.familyHappiness + 15) });
    getFamilyMembers(save.id).then(setMembers);
    showMsg(`🍼 恭喜！迎来一位${gender}宝宝`, true);
  };

  // 培养子女（未成年投入）
  const handleInvest = async (child: FamilyMember, opt: InvestOption) => {
    if (!save) return;
    const updates: Parameters<typeof updateFamilyMember>[1] = {};
    if (opt.studyDelta) updates.studyScore = Math.max(0, Math.min(100, child.studyScore + opt.studyDelta));
    if (opt.moralDelta) updates.moralScore = Math.max(0, Math.min(100, child.moralScore + (opt.moralDelta ?? 0)));
    if ((opt as { healthDelta?: number }).healthDelta) updates.healthScore = Math.max(0, Math.min(100, child.healthScore + ((opt as { healthDelta?: number }).healthDelta ?? 0)));
    await updateFamilyMember(child.id, updates);
    getFamilyMembers(save.id).then(setMembers);
    setExpandedChild(null);
    showMsg(`✓ 对 ${child.name} 实施「${opt.label}」，效果已更新`, true);
  };

  // 选择学校
  const handleChooseSchool = async (child: FamilyMember, opt: typeof SCHOOL_OPTIONS[0]) => {
    if (!save) return;
    if (save.meritPoints < opt.cost) { showMsg(`政绩不足，需 ${opt.cost} 点政绩`, false); return; }
    const pathTag = `学校:${opt.label}`;
    const updates: Parameters<typeof updateFamilyMember>[1] = {
      studyScore: Math.min(100, child.studyScore + opt.studyBonus),
      moralScore: Math.min(100, child.moralScore + opt.moralBonus),
      adultPath: pathTag,
    };
    await updateFamilyMember(child.id, updates);
    if (opt.cost > 0) await updateGameSave({ meritPoints: save.meritPoints - opt.cost });
    getFamilyMembers(save.id).then(setMembers);
    setExpandedChild(null);
    showMsg(`✅ ${child.name} 就读${opt.label}！学业+${opt.studyBonus} 品德+${opt.moralBonus}`, true);
  };

  // 选择职业方向（成年后）
  const handleChooseCareer = async (child: FamilyMember, opt: typeof CAREER_OPTIONS[0]) => {
    if (!save) return;
    const pathTag = `职业:${opt.label}`;
    await updateFamilyMember(child.id, {
      job: opt.label,
      isAdult: true,
      adultPath: pathTag,
      moralScore: Math.min(100, child.moralScore + opt.moralBonus),
    });
    if (opt.meritBonus > 0) await updateGameSave({ meritPoints: save.meritPoints + opt.meritBonus });
    getFamilyMembers(save.id).then(setMembers);
    setExpandedChild(null);
    showMsg(`🎓 ${child.name} 选择了「${opt.label}」道路！获得政绩+${opt.meritBonus}`, true);
  };

  // 安排婚姻（25岁+）
  const handleArrangeMarriage = async (child: FamilyMember, opt: typeof MARRIAGE_OPTIONS[0]) => {
    if (!save) return;
    const currentPath = child.adultPath ?? '';
    const pathTag = `${currentPath}|已婚:${opt.label}`;
    await updateFamilyMember(child.id, {
      adultPath: pathTag,
      moralScore: Math.min(100, Math.max(0, child.moralScore + opt.moralBonus)),
    });
    if (opt.meritBonus !== 0) {
      await updateGameSave({
        meritPoints: save.meritPoints + opt.meritBonus,
        familyHappiness: Math.min(100, save.familyHappiness + (opt.label === '自由恋爱' ? 10 : 5)),
      });
    } else {
      await updateGameSave({ familyHappiness: Math.min(100, save.familyHappiness + 10) });
    }
    getFamilyMembers(save.id).then(setMembers);
    setExpandedChild(null);
    showMsg(`🎊 ${child.name} 通过「${opt.label}」完成婚配！政绩${opt.meritBonus >= 0 ? '+' : ''}${opt.meritBonus}`, true);
  };

  // 随机家庭事件（检查是否逢结婚纪念日）
  const triggerFamilyEvent = () => {
    if (!isMarried) { showMsg('请先成婚再触发家庭事件', false); return; }
    // 若今天是结婚纪念日（每360天一次），优先触发纪念日事件
    const isAnniversary = save && save.marriageDay > 0
      && ((save.gameDays - save.marriageDay) % GAME_YEAR_DAYS === 0)
      && save.gameDays !== save.marriageDay;
    const pool = isAnniversary
      ? FAMILY_EVENTS.filter(e => e.isAnniversary)
      : FAMILY_EVENTS.filter(e => !e.isAnniversary);
    const ev = pool[Math.floor(Math.random() * pool.length)];
    setActiveEvent(ev ?? FAMILY_EVENTS[0]);
    setShowEvent(true);
  };

  const handleProcessEvent = async () => {
    if (!save || !activeEvent) return;
    const updates: Parameters<typeof updateGameSave>[0] = {
      familyHappiness: Math.max(0, Math.min(100, save.familyHappiness + activeEvent.happinessDelta)),
      meritPoints: save.meritPoints + activeEvent.meritDelta,
    };
    if (activeEvent.relationDelta) {
      updates.spouseRelationValue = Math.max(0, Math.min(100, (save.spouseRelationValue ?? 50) + activeEvent.relationDelta));
    }
    await updateGameSave(updates);
    setShowEvent(false);
    setActiveEvent(null);
    showMsg(`事件处理完毕：幸福度${activeEvent.happinessDelta >= 0 ? '+' : ''}${activeEvent.happinessDelta}`, activeEvent.happinessDelta >= 0);
  };

  if (loading || !save) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F4F4F0' }}>
        <ActivityIndicator size="large" color="#C82829" />
      </View>
    );
  }

  const relationValue = save.spouseRelationValue ?? 50;
  const relationColor = relationValue >= 70 ? '#2a7a3b' : relationValue >= 40 ? '#e67e22' : '#A62121';
  const relationLabel = relationValue >= 70 ? '亲密' : relationValue >= 40 ? '普通' : '疏远';

  // 结婚周年
  const anniversaryYear = save.marriageDay > 0
    ? Math.floor((save.gameDays - save.marriageDay) / GAME_YEAR_DAYS)
    : 0;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D3B5E" />

      {/* 顶栏 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
          <Text style={{ color: '#ccc', fontSize: 22 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>私人生活</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>家庭生活</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: '#a0b4cc', fontSize: 10 }}>{save?.rankName}</Text>
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '600', marginTop: 1 }}>{save?.cityName}</Text>
        </View>
      </View>

      {feedback ? (
        <View style={{ backgroundColor: feedbackOk ? '#e8f5e9' : '#ffebee', borderBottomWidth: 1, borderBottomColor: feedbackOk ? '#c8e6c9' : '#ffcdd2', padding: 10 }}>
          <Text style={{ color: feedbackOk ? '#2a7a3b' : '#A62121', fontSize: 12, fontWeight: '600' }}>{feedback}</Text>
        </View>
      ) : null}

      {/* 家庭事件弹窗 */}
      {showEvent && activeEvent && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 100, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <View style={{ backgroundColor: '#fff', borderWidth: 2, borderColor: activeEvent.isAnniversary ? '#A62121' : '#1D2D44', padding: 20, width: '100%' }}>
            {activeEvent.isAnniversary && (
              <View style={{ backgroundColor: '#A62121', paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start', marginBottom: 8 }}>
                <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>结婚纪念日</Text>
              </View>
            )}
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#222', marginBottom: 6 }}>{activeEvent.title}</Text>
            <Text style={{ fontSize: 13, color: '#555', lineHeight: 20, marginBottom: 12 }}>{activeEvent.desc}</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={{ flex: 1, backgroundColor: activeEvent.happinessDelta >= 0 ? '#e8f5e9' : '#ffebee', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 10, color: '#888' }}>幸福度</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: activeEvent.happinessDelta >= 0 ? '#2a7a3b' : '#A62121' }}>
                  {activeEvent.happinessDelta >= 0 ? '+' : ''}{activeEvent.happinessDelta}
                </Text>
              </View>
              <View style={{ flex: 1, backgroundColor: (activeEvent.relationDelta ?? 0) >= 0 ? '#e8f5e9' : '#ffebee', padding: 10, alignItems: 'center' }}>
                <Text style={{ fontSize: 10, color: '#888' }}>关系值</Text>
                <Text style={{ fontSize: 16, fontWeight: '700', color: (activeEvent.relationDelta ?? 0) >= 0 ? '#2a7a3b' : '#A62121' }}>
                  {(activeEvent.relationDelta ?? 0) >= 0 ? '+' : ''}{activeEvent.relationDelta ?? 0}
                </Text>
              </View>
              {activeEvent.meritDelta !== 0 && (
                <View style={{ flex: 1, backgroundColor: activeEvent.meritDelta > 0 ? '#e8f5e9' : '#ffebee', padding: 10, alignItems: 'center' }}>
                  <Text style={{ fontSize: 10, color: '#888' }}>政绩</Text>
                  <Text style={{ fontSize: 16, fontWeight: '700', color: activeEvent.meritDelta > 0 ? '#2a7a3b' : '#A62121' }}>
                    {activeEvent.meritDelta > 0 ? '+' : ''}{activeEvent.meritDelta}
                  </Text>
                </View>
              )}
            </View>
            <Pressable onPress={() => void handleProcessEvent()} style={{ backgroundColor: '#1D2D44', paddingVertical: 12, alignItems: 'center', marginTop: 14 }}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>处理事件</Text>
            </Pressable>
          </View>
        </View>
      )}

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 14, gap: 10 }} showsVerticalScrollIndicator={false}>

        {/* 家庭概况 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>家庭概况</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text style={{ fontSize: 10, color: '#888' }}>家庭幸福度</Text>
              <Text style={{ fontSize: 16, fontWeight: '700', color: save.familyHappiness >= 60 ? '#2a7a3b' : save.familyHappiness >= 30 ? '#888' : '#A62121' }}>
                {save.familyHappiness}
              </Text>
            </View>
          </View>
          <View style={{ height: 6, backgroundColor: '#EDEBE6', marginBottom: 10 }}>
            <View style={{ height: 6, width: `${save.familyHappiness}%`, backgroundColor: save.familyHappiness >= 60 ? '#2a7a3b' : '#A62121' }} />
          </View>

          <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1, backgroundColor: '#F0F4F8', padding: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 18 }}>{isMarried ? '💑' : '👤'}</Text>
              <Text style={{ fontSize: 10, color: '#888', marginTop: 3 }}>婚姻</Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: isMarried ? '#2a7a3b' : '#888' }}>
                {isMarried ? '已婚' : '未婚'}
              </Text>
            </View>
            <View style={{ flex: 1, backgroundColor: '#F0F4F8', padding: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 18 }}>👨‍👩‍👧‍👦</Text>
              <Text style={{ fontSize: 10, color: '#888', marginTop: 3 }}>子女</Text>
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#1D2D44' }}>{children.length}位</Text>
            </View>
            <View style={{ flex: 1, backgroundColor: '#F0F4F8', padding: 10, alignItems: 'center' }}>
              <Text style={{ fontSize: 18 }}>🎲</Text>
              <Text style={{ fontSize: 10, color: '#888', marginTop: 3 }}>家庭事件</Text>
              <Pressable onPress={triggerFamilyEvent} style={{ marginTop: 2 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '600' }}>触发 ›</Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* 婚姻 + 配偶关系值 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
          <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2, marginBottom: 12 }}>婚姻</Text>

          {isMarried && spouse ? (
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <View style={{ width: 52, height: 52, backgroundColor: '#FFF0F0', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                  <Text style={{ fontSize: 28 }}>{spouse.gender === '女' ? '👩' : '👨'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: '#222' }}>{spouse.name}</Text>
                  <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{spouse.gender} · {spouse.job}</Text>
                  {anniversaryYear > 0 && (
                    <Text style={{ fontSize: 10, color: '#A62121', marginTop: 2 }}>💍 结婚{anniversaryYear}周年</Text>
                  )}
                </View>
                <View style={{ alignItems: 'center', gap: 3 }}>
                  <ScoreMini label="健康" value={spouse.healthScore} color="#2a7a3b" />
                  <ScoreMini label="品德" value={spouse.moralScore} color="#1D3B5E" />
                </View>
              </View>

              {/* 配偶关系值 */}
              <View style={{ backgroundColor: '#F4F4F0', borderWidth: 1, borderColor: '#E0E0E0', padding: 10, marginBottom: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <Text style={{ fontSize: 11, color: '#555' }}>配偶关系值</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={{ paddingHorizontal: 6, paddingVertical: 2, backgroundColor: relationColor }}>
                      <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{relationLabel}</Text>
                    </View>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: relationColor, fontVariant: ['tabular-nums'] }}>{relationValue}</Text>
                  </View>
                </View>
                <View style={{ height: 5, backgroundColor: '#EDEBE6' }}>
                  <View style={{ height: 5, width: `${relationValue}%`, backgroundColor: relationColor }} />
                </View>
              </View>

              {/* 约会按钮 */}
              <Pressable
                onPress={() => void handleDate()}
                style={{ backgroundColor: '#A62121', paddingVertical: 10, alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>💑 安排约会（消耗10政绩 · 关系+15）</Text>
              </Pressable>
            </View>
          ) : showMarryForm ? (
            <View style={{ gap: 10 }}>
              <TextInput
                value={spouseName}
                onChangeText={setSpouseName}
                placeholder="输入配偶姓名"
                style={{ borderWidth: 1, borderColor: '#D9D9D9', padding: 10, fontSize: 14 }}
                placeholderTextColor="#aaa"
              />
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['女', '男'] as const).map(g => (
                  <Pressable
                    key={g}
                    onPress={() => setSpouseGender(g)}
                    style={{ flex: 1, paddingVertical: 8, alignItems: 'center', borderWidth: 1, borderColor: spouseGender === g ? '#A62121' : '#D9D9D9', backgroundColor: spouseGender === g ? '#A62121' : '#fff' }}
                  >
                    <Text style={{ color: spouseGender === g ? '#fff' : '#555', fontWeight: '600' }}>{g}方</Text>
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={() => void handleMarry()} style={{ flex: 1, backgroundColor: '#1D2D44', paddingVertical: 11, alignItems: 'center' }}>
                  <Text style={{ color: '#fff', fontWeight: '700' }}>确认成婚</Text>
                </Pressable>
                <Pressable onPress={() => setShowMarryForm(false)} style={{ flex: 1, borderWidth: 1, borderColor: '#D9D9D9', paddingVertical: 11, alignItems: 'center' }}>
                  <Text style={{ color: '#666' }}>取消</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View>
              <Text style={{ fontSize: 13, color: '#888', marginBottom: 12 }}>您目前尚未婚配，成婚可提升家庭幸福度。</Text>
              <Pressable onPress={() => setShowMarryForm(true)} style={{ backgroundColor: '#1D2D44', paddingVertical: 12, alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>💍 登记结婚</Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* 子女 + 成就里程碑 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>子女</Text>
            {isMarried && children.length < 3 && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Pressable onPress={() => void handleHaveChild('男')} style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#1D2D44' }}>
                  <Text style={{ color: '#fff', fontSize: 11 }}>生男孩</Text>
                </Pressable>
                <Pressable onPress={() => void handleHaveChild('女')} style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#A62121' }}>
                  <Text style={{ color: '#fff', fontSize: 11 }}>生女孩</Text>
                </Pressable>
              </View>
            )}
          </View>

          {children.length === 0 ? (
            <Text style={{ fontSize: 13, color: '#888' }}>
              {isMarried ? '尚无子女，可选择生育。' : '成婚后可养育子女。'}
            </Text>
          ) : (
            <View style={{ gap: 10 }}>
              {children.map(child => {
                const age = calcChildAge(child.birthDay, save.gameDays);
                const isExpanded = expandedChild === child.id;
                const milestone = getChildMilestone(child);
                const stage = getGrowthStage(age, child);
                const stageColor = STAGE_COLOR[stage];
                const isMarriedChild = child.adultPath?.includes('已婚');
                return (
                  <Pressable
                    key={child.id}
                    onPress={() => setExpandedChild(isExpanded ? null : child.id)}
                    style={{ borderWidth: 1, borderColor: milestone ? '#A62121' : isExpanded ? '#1D2D44' : '#D9D9D9', padding: 12 }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ width: 44, height: 44, backgroundColor: '#F0F4F8', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D9D9D9' }}>
                        <Text style={{ fontSize: 24 }}>{child.gender === '女' ? '👧' : '👦'}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#222' }}>{child.name}</Text>
                          {milestone && (
                            <View style={{ backgroundColor: '#A62121', paddingHorizontal: 5, paddingVertical: 1 }}>
                              <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{milestone}</Text>
                            </View>
                          )}
                          <View style={{ backgroundColor: stageColor, paddingHorizontal: 5, paddingVertical: 1 }}>
                            <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{stage}</Text>
                          </View>
                        </View>
                        <Text style={{ fontSize: 11, color: '#888', marginTop: 1 }}>
                          {child.gender} · {age}岁 · {child.isAdult ? child.job : '学生'}
                          {child.adultPath ? ` · ${child.adultPath.split('|').pop()}` : ''}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <ScoreMini label="学业" value={child.studyScore} color={child.studyScore >= 80 ? '#A62121' : '#1D2D44'} />
                        <ScoreMini label="品德" value={child.moralScore} color={child.moralScore >= 80 ? '#A62121' : '#2a7a3b'} />
                        <ScoreMini label="健康" value={child.healthScore} color="#7a5c2a" />
                      </View>
                    </View>

                    {/* ── 展开：成长阶段面板 ── */}
                    {isExpanded && (
                      <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: '#EEE', paddingTop: 10, gap: 10 }}>

                        {/* 婴幼儿：暂无操作 */}
                        {stage === '婴幼儿' && (
                          <Text style={{ fontSize: 12, color: '#888', fontStyle: 'italic' }}>宝宝还小，用心陪伴是最好的礼物。</Text>
                        )}

                        {/* 小学/中学：培养投入 + 选择学校 */}
                        {(stage === '小学' || stage === '中学') && (
                          <>
                            <Text style={{ fontSize: 10, color: '#888', letterSpacing: 1, fontWeight: '700' }}>📚 日常培养</Text>
                            <View style={{ gap: 6 }}>
                              {CHILD_INVEST_OPTIONS.map(opt => (
                                <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{opt.label}</Text>
                                    <Text style={{ fontSize: 10, color: '#888' }}>{opt.desc}</Text>
                                  </View>
                                  <Pressable onPress={() => void handleInvest(child, opt)} style={{ backgroundColor: '#1D2D44', paddingHorizontal: 12, paddingVertical: 5 }}>
                                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>投入</Text>
                                  </Pressable>
                                </View>
                              ))}
                            </View>
                            <Text style={{ fontSize: 10, color: '#888', letterSpacing: 1, fontWeight: '700', marginTop: 4 }}>🏫 选择学校</Text>
                            <View style={{ gap: 6 }}>
                              {SCHOOL_OPTIONS.map(opt => {
                                const current = child.adultPath?.startsWith('学校:') && child.adultPath.includes(opt.label);
                                return (
                                  <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: current ? '#2a7a3b' : '#D9D9D9', padding: 10, backgroundColor: current ? '#f0faf3' : '#fff' }}>
                                    <View style={{ flex: 1 }}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{opt.label}</Text>
                                        <View style={{ backgroundColor: '#7B5E2A', paddingHorizontal: 4, paddingVertical: 1 }}>
                                          <Text style={{ color: '#fff', fontSize: 8 }}>{opt.tag}</Text>
                                        </View>
                                        {opt.cost > 0 && <Text style={{ fontSize: 10, color: '#A62121' }}>消耗{opt.cost}政绩</Text>}
                                      </View>
                                      <Text style={{ fontSize: 10, color: '#888' }}>{opt.desc}</Text>
                                    </View>
                                    {current ? (
                                      <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 10, paddingVertical: 5 }}>
                                        <Text style={{ color: '#fff', fontSize: 10 }}>就读中</Text>
                                      </View>
                                    ) : (
                                      <Pressable onPress={() => void handleChooseSchool(child, opt)} style={{ backgroundColor: '#7B5E2A', paddingHorizontal: 10, paddingVertical: 5 }}>
                                        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>择校</Text>
                                      </Pressable>
                                    )}
                                  </View>
                                );
                              })}
                            </View>
                          </>
                        )}

                        {/* 大学阶段：学业提升 */}
                        {stage === '大学' && (
                          <>
                            <Text style={{ fontSize: 10, color: '#888', letterSpacing: 1, fontWeight: '700' }}>🎓 大学阶段</Text>
                            <Text style={{ fontSize: 12, color: '#555' }}>
                              {child.name} 正在大学就读，您可以为其学习深造提供支持。
                            </Text>
                            <View style={{ gap: 6 }}>
                              {[
                                { label: '支持深造', desc: '鼓励努力学习，学业+10·品德+3', studyDelta: 10, moralDelta: 3 },
                                { label: '海外交流', desc: '送出国交换，学业+6·品德+8', studyDelta: 6, moralDelta: 8 },
                                { label: '实习锻炼', desc: '安排实习机会，品德+5·健康+5', moralDelta: 5, healthDelta: 5 },
                              ].map(opt => (
                                <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{opt.label}</Text>
                                    <Text style={{ fontSize: 10, color: '#888' }}>{opt.desc}</Text>
                                  </View>
                                  <Pressable onPress={() => void handleInvest(child, opt as InvestOption)} style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 12, paddingVertical: 5 }}>
                                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>支持</Text>
                                  </Pressable>
                                </View>
                              ))}
                            </View>
                          </>
                        )}

                        {/* 工作阶段：选择职业 */}
                        {stage === '工作' && (
                          <>
                            <Text style={{ fontSize: 10, color: '#888', letterSpacing: 1, fontWeight: '700' }}>💼 职业方向</Text>
                            {child.isAdult && child.job && child.job !== '未定' ? (
                              <View style={{ backgroundColor: '#F0F4F8', padding: 10, borderWidth: 1, borderColor: '#D9D9D9' }}>
                                <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '600' }}>
                                  {child.name} 现从事：{child.job}
                                </Text>
                                {child.adultPath && (
                                  <Text style={{ fontSize: 10, color: '#888', marginTop: 3 }}>{child.adultPath}</Text>
                                )}
                              </View>
                            ) : (
                              <View style={{ gap: 6 }}>
                                {CAREER_OPTIONS.map(opt => (
                                  <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                                    <View style={{ flex: 1 }}>
                                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{opt.label}</Text>
                                        <View style={{ backgroundColor: '#A62121', paddingHorizontal: 4, paddingVertical: 1 }}>
                                          <Text style={{ color: '#fff', fontSize: 8 }}>{opt.tag}</Text>
                                        </View>
                                        {opt.meritBonus > 0 && <Text style={{ fontSize: 10, color: '#2a7a3b' }}>政绩+{opt.meritBonus}</Text>}
                                      </View>
                                      <Text style={{ fontSize: 10, color: '#888' }}>{opt.desc}</Text>
                                    </View>
                                    <Pressable onPress={() => void handleChooseCareer(child, opt)} style={{ backgroundColor: '#A62121', paddingHorizontal: 10, paddingVertical: 5 }}>
                                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>选择</Text>
                                    </Pressable>
                                  </View>
                                ))}
                              </View>
                            )}
                            {/* 25岁以上可安排婚姻 */}
                            {age >= 25 && !isMarriedChild && (
                              <>
                                <Text style={{ fontSize: 10, color: '#888', letterSpacing: 1, fontWeight: '700', marginTop: 6 }}>💍 婚姻安排</Text>
                                <View style={{ gap: 6 }}>
                                  {MARRIAGE_OPTIONS.map(opt => (
                                    <View key={opt.label} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#D9D9D9', padding: 10 }}>
                                      <View style={{ flex: 1 }}>
                                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                                          <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{opt.label}</Text>
                                          <View style={{ backgroundColor: '#4a2c8a', paddingHorizontal: 4, paddingVertical: 1 }}>
                                            <Text style={{ color: '#fff', fontSize: 8 }}>{opt.tag}</Text>
                                          </View>
                                        </View>
                                        <Text style={{ fontSize: 10, color: '#888' }}>{opt.desc}</Text>
                                      </View>
                                      <Pressable onPress={() => void handleArrangeMarriage(child, opt)} style={{ backgroundColor: '#4a2c8a', paddingHorizontal: 10, paddingVertical: 5 }}>
                                        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>安排</Text>
                                      </Pressable>
                                    </View>
                                  ))}
                                </View>
                              </>
                            )}
                          </>
                        )}

                        {/* 成家阶段 */}
                        {stage === '成家' && (
                          <View style={{ backgroundColor: '#F4F0FA', padding: 10, borderWidth: 1, borderColor: '#4a2c8a' }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: '#4a2c8a', marginBottom: 4 }}>🏡 已成家立业</Text>
                            <Text style={{ fontSize: 12, color: '#555' }}>
                              {child.name}（{age}岁）从事{child.job}，婚姻美满，家庭幸福。
                            </Text>
                            <Text style={{ fontSize: 10, color: '#888', marginTop: 4 }}>
                              {child.adultPath?.split('|').join(' · ')}
                            </Text>
                          </View>
                        )}

                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* 家庭经营提示 */}
        <View style={{ backgroundColor: '#F0F4F8', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, marginBottom: 8 }}>
          <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700', letterSpacing: 1, marginBottom: 4 }}>家庭经营提示</Text>
          <Text style={{ fontSize: 11, color: '#666', lineHeight: 17 }}>
            · 定期约会可提升配偶关系值，关系值影响家庭幸福度{'\n'}
            · 结婚纪念日将自动触发特殊事件，带来更多幸福度{'\n'}
            · 子女学业≥80获得「学业优秀」里程碑，品德≥80获「品德高尚」{'\n'}
            · 子女6岁起可选择学校，18岁进入大学，毕业后择业，25岁可安排婚姻{'\n'}
            · 家庭幸福度影响道德值的每日自然增减
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

