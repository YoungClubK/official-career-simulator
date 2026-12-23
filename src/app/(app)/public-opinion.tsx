// 民意调查与舆情管理 — 投诉热点处理 / 听证会 / 舆情危机值 / 媒体公关

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';

// ============ 类型定义 ============
type ComplaintCategory = 'traffic' | 'medical' | 'education' | 'housing' | 'ecology';
type ComplaintUrgency = 'urgent' | 'normal' | 'minor';
type PROption = { key: string; label: string; desc: string; opinionChange: number; bossFavorChange: number; cost: number };

interface Complaint {
  id: string;
  category: ComplaintCategory;
  urgency: ComplaintUrgency;
  title: string;
  content: string;
  livelihoodGain: number;
  opinionCost: number; // 不处理时舆情恶化值
  fundCost: number;
}

// ============ 常量 ============
const CAT_LABEL: Record<ComplaintCategory, string> = {
  traffic: '交通出行', medical: '医疗卫生', education: '教育资源',
  housing: '住房保障', ecology: '生态环境',
};
const CAT_COLOR: Record<ComplaintCategory, string> = {
  traffic: '#1D2D44', medical: '#A62121', education: '#2A7A3B',
  housing: '#9B7340', ecology: '#1D6B50',
};
const URGENCY_LABEL: Record<ComplaintUrgency, string> = {
  urgent: '紧急', normal: '一般', minor: '轻微',
};
const URGENCY_COLOR: Record<ComplaintUrgency, string> = {
  urgent: '#A62121', normal: '#B36800', minor: '#888',
};

const COMPLAINT_POOL: Complaint[] = [
  // 交通
  { id: 'c1', category: 'traffic', urgency: 'urgent', title: '城区早高峰严重拥堵', content: '市中心主干道每天早晚高峰拥堵超2小时，市民反映强烈，已有多起投诉。', livelihoodGain: 8, opinionCost: 6, fundCost: 20 },
  { id: 'c2', category: 'traffic', urgency: 'normal', title: '公共停车位严重不足', content: '老城区停车位缺口约8000个，占道停车问题突出，影响居民日常生活。', livelihoodGain: 5, opinionCost: 4, fundCost: 15 },
  { id: 'c3', category: 'traffic', urgency: 'minor', title: '农村公路破损待修缮', content: '下辖3个乡镇的县道路面破损，雨季行车存在安全隐患。', livelihoodGain: 4, opinionCost: 2, fundCost: 10 },
  // 医疗
  { id: 'c4', category: 'medical', urgency: 'urgent', title: '医院急诊室长期爆满', content: '市第一人民医院急诊室床位严重不足，患者平均候诊时间超4小时。', livelihoodGain: 10, opinionCost: 8, fundCost: 30 },
  { id: 'c5', category: 'medical', urgency: 'normal', title: '社区卫生站药品短缺', content: '多个社区卫生服务站常用药品断货，居民看病配药需奔波至大医院。', livelihoodGain: 6, opinionCost: 5, fundCost: 18 },
  { id: 'c6', category: 'medical', urgency: 'minor', title: '农村老人医保报销难', content: '部分偏远村庄老年人对医保政策不了解，实际报销率偏低。', livelihoodGain: 4, opinionCost: 3, fundCost: 8 },
  // 教育
  { id: 'c7', category: 'education', urgency: 'urgent', title: '学区划分不公引发家长集体抗议', content: '新学期学区调整方案引发家长强烈不满，已有百余名家长联名上访。', livelihoodGain: 8, opinionCost: 10, fundCost: 5 },
  { id: 'c8', category: 'education', urgency: 'normal', title: '农民工子女入学受阻', content: '部分公立学校以"户籍限制"拒绝外来务工人员子女就读，引发媒体关注。', livelihoodGain: 7, opinionCost: 6, fundCost: 10 },
  { id: 'c9', category: 'education', urgency: 'minor', title: '乡村学校师资力量薄弱', content: '下辖农村学校专职教师缺口约120人，部分科目无专业教师。', livelihoodGain: 5, opinionCost: 3, fundCost: 15 },
  // 住房
  { id: 'c10', category: 'housing', urgency: 'urgent', title: '保障性住房分配不透明', content: '近期公租房摇号分配结果引发质疑，网络上流传内部操作的帖子。', livelihoodGain: 9, opinionCost: 9, fundCost: 5 },
  { id: 'c11', category: 'housing', urgency: 'normal', title: '棚改安置房交付延期', content: '某棚改项目安置房延期交付超1年，1200户居民仍在外借住。', livelihoodGain: 7, opinionCost: 6, fundCost: 12 },
  { id: 'c12', category: 'housing', urgency: 'minor', title: '老旧小区电梯老化问题', content: '主城区约40栋30年以上老旧楼栋电梯存在安全隐患，居民多次反映。', livelihoodGain: 4, opinionCost: 3, fundCost: 20 },
  // 生态
  { id: 'c13', category: 'ecology', urgency: 'urgent', title: '工业区异味扰民引爆投诉', content: '经开区某化工企业夜间偷排废气，周边居民长期遭受异味困扰，已向省环保厅投诉。', livelihoodGain: 10, opinionCost: 8, fundCost: 15 },
  { id: 'c14', category: 'ecology', urgency: 'normal', title: '城区空气质量持续超标', content: '近三个月PM2.5平均值超标，市民对户外运动安全性表达担忧。', livelihoodGain: 6, opinionCost: 5, fundCost: 10 },
  { id: 'c15', category: 'ecology', urgency: 'minor', title: '城市公园绿化设施陈旧', content: '主要公园健身设施老化，部分存在安全隐患，市民反映维护不及时。', livelihoodGain: 3, opinionCost: 2, fundCost: 8 },
];

const HEARING_COOLDOWN = 60; // 听证会冷却天数

// 媒体公关选项
const PR_OPTIONS: PROption[] = [
  { key: 'press', label: '召开新闻发布会', desc: '正面回应媒体关切，公开表态整改决心，短期内有效降低舆情热度。', opinionChange: -15, bossFavorChange: 2, cost: 5 },
  { key: 'interview', label: '接受权威媒体专访', desc: '接受省级官方媒体专访，系统阐述施政理念，提升形象但需配合。', opinionChange: -20, bossFavorChange: 5, cost: 0 },
  { key: 'social', label: '开设官方互动平台', desc: '建立政府直播问政频道，定期与市民在线互动，长效降低舆情。', opinionChange: -25, bossFavorChange: 3, cost: 30 },
  { key: 'suppress', label: '要求平台删帖管控', desc: '通过网信部门管控负面信息扩散，见效快但有后遗症风险。', opinionChange: -30, bossFavorChange: -5, cost: 10 },
];

// ============ 辅助函数 ============
function getActiveComplaints(gameDays: number): Complaint[] {
  // 用 gameDays 做伪随机种子，每30天刷新一批6个投诉
  const cycle = Math.floor(gameDays / 30);
  const seed = cycle * 7;
  const shuffled = [...COMPLAINT_POOL].sort((a, b) => {
    const ha = parseInt(a.id.slice(1)) * seed % 17;
    const hb = parseInt(b.id.slice(1)) * seed % 17;
    return ha - hb;
  });
  return shuffled.slice(0, 6);
}

function getOpinionLevel(val: number): { label: string; color: string; bg: string } {
  if (val < 20) return { label: '平稳', color: '#2A7A3B', bg: '#e8f5e9' };
  if (val < 40) return { label: '关注', color: '#9B7340', bg: '#FDF6ED' };
  if (val < 60) return { label: '发酵', color: '#B36800', bg: '#FDF6ED' };
  if (val < 80) return { label: '危机', color: '#A62121', bg: '#FFEBEE' };
  return { label: '爆发', color: '#fff', bg: '#A62121' };
}

// ============ 主组件 ============
export default function PublicOpinionScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();

  // 舆情热度（0-100，存在 moralValue 偏移量中近似模拟，实际用本地state+gameDays）
  const [opinionHeat, setOpinionHeat] = useState<number>(() => {
    if (!save) return 20;
    // 初始舆情热度：民生低则热度高
    return Math.max(0, Math.min(100, 100 - save.cityLivelihood));
  });
  const [resolved, setResolved] = useState<Set<string>>(new Set());
  const [msg, setMsg] = useState('');
  const [acting, setActing] = useState(false);
  const [tab, setTab] = useState<'complaints' | 'hearing' | 'pr'>('complaints');
  const [filterCat, setFilterCat] = useState<ComplaintCategory | 'all'>('all');

  useFocusEffect(useCallback(() => {
    if (!save) return;
    setOpinionHeat(Math.max(0, Math.min(100, 100 - save.cityLivelihood)));
  }, [save?.id])
);

  if (!save) return null;

  const showMsg = (text: string) => {
    setMsg(text);
    setTimeout(() => setMsg(''), 3500);
  };

  const activeComplaints = getActiveComplaints(save.gameDays);
  const filtered = filterCat === 'all' ? activeComplaints : activeComplaints.filter(c => c.category === filterCat);
  const opLevel = getOpinionLevel(opinionHeat);

  // 上次听证会冷却追踪（独立字段 hearingLastDay）
  const lastHearingDay = save.hearingLastDay ?? 0;
  const hearingCdLeft = Math.max(0, HEARING_COOLDOWN - (save.gameDays - lastHearingDay));

  // ---- 处理投诉 ----
  const handleResolve = async (c: Complaint) => {
    if (resolved.has(c.id) || acting) return;
    if (save.fundBalance < c.fundCost) { showMsg(`💰 资金不足，需要 ${c.fundCost} 万元`); return; }
    setActing(true);
    const newLivelihood = Math.min(100, save.cityLivelihood + c.livelihoodGain);
    const newFund = save.fundBalance - c.fundCost;
    const newHeat = Math.max(0, opinionHeat - c.opinionCost);
    await updateGameSave({ cityLivelihood: newLivelihood, fundBalance: newFund });
    setOpinionHeat(newHeat);
    setResolved(prev => new Set([...prev, c.id]));
    showMsg(`✅ 已处置「${c.title}」，民生+${c.livelihoodGain}，舆情降${c.opinionCost}`);
    setActing(false);
  };

  // ---- 召开听证会 ----
  const handleHearing = async () => {
    if (acting || hearingCdLeft > 0) return;
    if (save.fundBalance < 50) { showMsg('💰 资金不足，听证会需50万元'); return; }
    setActing(true);
    const newLivelihood = Math.min(100, save.cityLivelihood + 15);
    const newBoss = Math.min(100, save.bossFavor + 3);
    const newFund = save.fundBalance - 50;
    const newHeat = Math.max(0, opinionHeat - 20);
    await updateGameSave({
      cityLivelihood: newLivelihood,
      bossFavor: newBoss,
      fundBalance: newFund,
      hearingLastDay: save.gameDays,
    });
    setOpinionHeat(newHeat);
    showMsg('🏛️ 听证会圆满举行！民生+15，上司好感+3，舆情大幅降低');
    setActing(false);
  };

  // ---- 媒体公关 ----
  const handlePR = async (opt: PROption) => {
    if (acting) return;
    if (opt.cost > 0 && save.fundBalance < opt.cost) { showMsg(`💰 资金不足，需 ${opt.cost} 万元`); return; }
    setActing(true);
    const newHeat = Math.max(0, opinionHeat + opt.opinionChange);
    const newBoss = Math.min(100, Math.max(0, save.bossFavor + opt.bossFavorChange));
    const updates: Parameters<typeof updateGameSave>[0] = { bossFavor: newBoss };
    if (opt.cost > 0) updates.fundBalance = save.fundBalance - opt.cost;
    await updateGameSave(updates);
    setOpinionHeat(newHeat);
    const sign = opt.opinionChange < 0 ? '' : '+';
    showMsg(`📣 「${opt.label}」执行完毕！舆情${sign}${opt.opinionChange}，上司好感${opt.bossFavorChange >= 0 ? '+' : ''}${opt.bossFavorChange}`);
    setActing(false);
  };

  // ============ 渲染 ============
  const TAB_LABELS: { key: typeof tab; label: string; icon: string }[] = [
    { key: 'complaints', label: '投诉热点', icon: '📋' },
    { key: 'hearing', label: '听证会', icon: '🏛️' },
    { key: 'pr', label: '媒体公关', icon: '📣' },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="dark" />

      {/* 页头 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 56, paddingBottom: 16, paddingHorizontal: 20 }}>
        <Pressable onPress={() => router.back()} style={{ marginBottom: 10 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 12 }}>← 返回主页</Text>
        </Pressable>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '700', letterSpacing: 2 }}>民意调查与舆情管理</Text>
        <Text style={{ color: '#a0b4cc', fontSize: 11, marginTop: 4 }}>处置市民投诉 · 管控舆情热度 · 维护执政公信力</Text>
      </View>

      {/* 舆情热度仪表 */}
      <View style={{ backgroundColor: opLevel.bg, margin: 14, padding: 14, borderWidth: 1, borderColor: opLevel.color === '#fff' ? '#A62121' : opLevel.color }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D2D44', letterSpacing: 2 }}>当前舆情热度</Text>
          <View style={{ backgroundColor: opLevel.bg, borderWidth: 1, borderColor: opLevel.color === '#fff' ? '#A62121' : opLevel.color, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text style={{ color: opLevel.color === '#fff' ? '#A62121' : opLevel.color, fontSize: 12, fontWeight: '700' }}>{opLevel.label}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 28, fontWeight: '900', color: opLevel.color === '#fff' ? '#A62121' : opLevel.color, fontVariant: ['tabular-nums'] }}>{opinionHeat}</Text>
          <View style={{ flex: 1 }}>
            <View style={{ height: 8, backgroundColor: '#EDEBE6', borderRadius: 4 }}>
              <View style={{ height: 8, width: `${opinionHeat}%` as `${number}%`, backgroundColor: opLevel.color === '#fff' ? '#A62121' : opLevel.color, borderRadius: 4 }} />
            </View>
            <Text style={{ fontSize: 10, color: '#888', marginTop: 4 }}>
              {opinionHeat < 40 ? '舆情平稳，继续保持' : opinionHeat < 70 ? '需关注并及时回应' : '高危！需立即处置'}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 16, marginTop: 8 }}>
          <Text style={{ fontSize: 11, color: '#595959' }}>民生指数：<Text style={{ fontWeight: '700', color: '#2A7A3B' }}>{save.cityLivelihood}</Text></Text>
          <Text style={{ fontSize: 11, color: '#595959' }}>资金余额：<Text style={{ fontWeight: '700', color: '#1D2D44' }}>{save.fundBalance}万</Text></Text>
          <Text style={{ fontSize: 11, color: '#595959' }}>上司好感：<Text style={{ fontWeight: '700', color: '#A62121' }}>{save.bossFavor}</Text></Text>
        </View>
      </View>

      {/* 反馈消息 */}
      {msg !== '' && (
        <View style={{ marginHorizontal: 14, marginBottom: 8, backgroundColor: '#1D2D44', padding: 10 }}>
          <Text style={{ color: '#fff', fontSize: 12, lineHeight: 18 }}>{msg}</Text>
        </View>
      )}

      {/* Tab 切换 */}
      <View style={{ flexDirection: 'row', marginHorizontal: 14, marginBottom: 8, borderWidth: 1, borderColor: '#D9D9D9' }}>
        {TAB_LABELS.map(t => (
          <Pressable
            key={t.key}
            onPress={() => setTab(t.key)}
            style={{ flex: 1, paddingVertical: 9, alignItems: 'center', backgroundColor: tab === t.key ? '#1D2D44' : '#fff' }}
          >
            <Text style={{ fontSize: 11, fontWeight: '700', color: tab === t.key ? '#fff' : '#595959' }}>
              {t.icon} {t.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentInsetAdjustmentBehavior="automatic">

        {/* ===== 投诉热点 ===== */}
        {tab === 'complaints' && (
          <View style={{ paddingHorizontal: 14, paddingBottom: 40 }}>
            <Text style={{ fontSize: 11, color: '#888', marginBottom: 10 }}>
              本周期活跃投诉（共{activeComplaints.length}件）· 每30天自动刷新
            </Text>

            {/* 分类筛选 */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {(['all', ...Object.keys(CAT_LABEL)] as (ComplaintCategory | 'all')[]).map(cat => (
                  <Pressable
                    key={cat}
                    onPress={() => setFilterCat(cat)}
                    style={{
                      paddingHorizontal: 12, paddingVertical: 5,
                      backgroundColor: filterCat === cat ? '#1D2D44' : '#fff',
                      borderWidth: 1, borderColor: filterCat === cat ? '#1D2D44' : '#D9D9D9',
                    }}
                  >
                    <Text style={{ fontSize: 11, color: filterCat === cat ? '#fff' : '#595959', fontWeight: '600' }}>
                      {cat === 'all' ? '全部' : CAT_LABEL[cat]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            {filtered.map(c => {
              const done = resolved.has(c.id);
              return (
                <View
                  key={c.id}
                  style={{
                    backgroundColor: done ? '#f5f5f0' : '#fff',
                    borderWidth: 1,
                    borderColor: done ? '#D9D9D9' : CAT_COLOR[c.category],
                    borderLeftWidth: 4,
                    borderLeftColor: done ? '#D9D9D9' : CAT_COLOR[c.category],
                    padding: 14,
                    marginBottom: 10,
                    opacity: done ? 0.6 : 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                    <View style={{ flex: 1, flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      <View style={{ backgroundColor: CAT_COLOR[c.category], paddingHorizontal: 6, paddingVertical: 1 }}>
                        <Text style={{ fontSize: 10, color: '#fff', fontWeight: '600' }}>{CAT_LABEL[c.category]}</Text>
                      </View>
                      <View style={{ borderWidth: 1, borderColor: URGENCY_COLOR[c.urgency], paddingHorizontal: 6, paddingVertical: 1 }}>
                        <Text style={{ fontSize: 10, color: URGENCY_COLOR[c.urgency], fontWeight: '600' }}>{URGENCY_LABEL[c.urgency]}</Text>
                      </View>
                      {done && (
                        <View style={{ backgroundColor: '#2A7A3B', paddingHorizontal: 6, paddingVertical: 1 }}>
                          <Text style={{ fontSize: 10, color: '#fff', fontWeight: '600' }}>已处置</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ fontSize: 10, color: '#A62121', fontWeight: '600', marginLeft: 8 }}>
                      不处理舆情+{c.opinionCost}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#262626', marginBottom: 4 }}>{c.title}</Text>
                  <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 10 }}>{c.content}</Text>
                  {!done && (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flexDirection: 'row', gap: 12 }}>
                        <Text style={{ fontSize: 11, color: '#2A7A3B' }}>民生+{c.livelihoodGain}</Text>
                        <Text style={{ fontSize: 11, color: '#1D2D44' }}>需{c.fundCost}万</Text>
                      </View>
                      <Pressable
                        onPress={() => void handleResolve(c)}
                        disabled={acting}
                        style={{ backgroundColor: '#1D2D44', paddingHorizontal: 14, paddingVertical: 6 }}
                      >
                        <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>立即处置</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              );
            })}

            {filtered.length === 0 && (
              <View style={{ alignItems: 'center', marginTop: 40 }}>
                <Text style={{ fontSize: 14, color: '#888' }}>暂无该类别投诉</Text>
              </View>
            )}
          </View>
        )}

        {/* ===== 听证会 ===== */}
        {tab === 'hearing' && (
          <View style={{ paddingHorizontal: 14, paddingBottom: 40 }}>
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 16, marginBottom: 14 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D2D44', marginBottom: 6, letterSpacing: 1 }}>召开市民听证会</Text>
              <Text style={{ fontSize: 12, color: '#595959', lineHeight: 20, marginBottom: 12 }}>
                邀请市民代表、人大代表及政协委员参加听证会，就当前民生热点问题进行公开讨论，并宣布政府整改措施。
                {'\n\n'}此举能有效提升政府公信力，大幅改善民生指数和舆情状况，但需消耗财政资金。
              </Text>
              <View style={{ backgroundColor: '#F4F4F0', padding: 12, marginBottom: 12 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D2D44', marginBottom: 6 }}>听证会效果</Text>
                <View style={{ gap: 4 }}>
                  {[
                    { label: '民生指数', value: '+15', color: '#2A7A3B' },
                    { label: '上司好感', value: '+3', color: '#1D2D44' },
                    { label: '舆情热度', value: '-20', color: '#A62121' },
                    { label: '财政消耗', value: '-50万', color: '#9B7340' },
                  ].map(item => (
                    <View key={item.label} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 12, color: '#595959' }}>{item.label}</Text>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: item.color }}>{item.value}</Text>
                    </View>
                  ))}
                </View>
              </View>
              {hearingCdLeft > 0 ? (
                <View style={{ backgroundColor: '#f5f5f0', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, color: '#888', fontWeight: '700' }}>⏳ 冷却中（距下次可召开还需 {hearingCdLeft} 天）</Text>
                </View>
              ) : (
                <Pressable
                  onPress={() => void handleHearing()}
                  disabled={acting}
                  style={{ backgroundColor: '#1D2D44', padding: 14, alignItems: 'center' }}
                >
                  <Text style={{ color: '#fff', fontWeight: '700', fontSize: 14 }}>🏛️ 召开听证会（-50万元）</Text>
                </Pressable>
              )}
            </View>

            {/* 历届听证会记录 */}
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 16 }}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', marginBottom: 10, letterSpacing: 1 }}>听证会规程说明</Text>
              {[
                { step: '01', title: '议题确定', desc: '根据近期投诉热点，确定听证议题，发布公告征集市民代表报名。' },
                { step: '02', title: '各方陈述', desc: '市民代表、专家学者、政府部门依次陈述意见，记录争议焦点。' },
                { step: '03', title: '质询答辩', desc: '市民代表就政府工作提出质询，相关部门负责人现场答辩。' },
                { step: '04', title: '决策公示', desc: '政府汇总听证意见，作出书面回复并限期整改，结果向社会公示。' },
              ].map(item => (
                <View key={item.step} style={{ flexDirection: 'row', gap: 12, marginBottom: 12 }}>
                  <View style={{ width: 28, height: 28, backgroundColor: '#1D2D44', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{item.step}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#262626', marginBottom: 2 }}>{item.title}</Text>
                    <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18 }}>{item.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* ===== 媒体公关 ===== */}
        {tab === 'pr' && (
          <View style={{ paddingHorizontal: 14, paddingBottom: 40 }}>
            <Text style={{ fontSize: 11, color: '#888', marginBottom: 10 }}>
              选择舆情应对策略，降低舆情热度，维护政府形象
            </Text>
            {PR_OPTIONS.map(opt => (
              <Pressable
                key={opt.key}
                onPress={() => void handlePR(opt)}
                disabled={acting}
                style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, marginBottom: 10 }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#1D2D44', flex: 1 }}>{opt.label}</Text>
                  {opt.cost > 0 && (
                    <Text style={{ fontSize: 11, color: '#9B7340', fontWeight: '600', marginLeft: 8 }}>需{opt.cost}万</Text>
                  )}
                </View>
                <Text style={{ fontSize: 12, color: '#595959', lineHeight: 18, marginBottom: 10 }}>{opt.desc}</Text>
                <View style={{ flexDirection: 'row', gap: 16 }}>
                  <Text style={{ fontSize: 11, color: '#A62121', fontWeight: '600' }}>
                    舆情 {opt.opinionChange}
                  </Text>
                  <Text style={{ fontSize: 11, color: opt.bossFavorChange >= 0 ? '#2A7A3B' : '#A62121', fontWeight: '600' }}>
                    上司好感 {opt.bossFavorChange >= 0 ? '+' : ''}{opt.bossFavorChange}
                  </Text>
                  {opt.cost === 0 && (
                    <Text style={{ fontSize: 11, color: '#888' }}>免费</Text>
                  )}
                </View>
              </Pressable>
            ))}

            {/* 舆情管理说明 */}
            <View style={{ backgroundColor: '#FDF6ED', borderWidth: 1, borderColor: '#C49A6C', padding: 14, marginTop: 4 }}>
              <Text style={{ fontSize: 12, fontWeight: '700', color: '#9B7340', marginBottom: 6 }}>⚠️ 舆情风险提示</Text>
              <Text style={{ fontSize: 11, color: '#595959', lineHeight: 18 }}>
                {`舆情热度超过60将引发媒体集中报道，影响上司评价；超过80可能触发"舆情危机"突发事件，大幅降低boss好感度和晋升评分。\n\n建议将舆情热度长期控制在40以下，通过积极处置投诉、定期召开听证会维持政府公信力。`}
              </Text>
            </View>
          </View>
        )}

      </ScrollView>
    </View>
  );
}
