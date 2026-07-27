// 城市建设页面 - 含经济效益汇总、投入统计、类型筛选、最快完工排序
import { useState, useCallback } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import { useGame } from '@/ctx/GameContext';
import { getBuildProjects, startBuildProject } from '@/db/gameApi';
import { getAvailableProjects } from '@/types/game';
import type { BuildProject, BuildProjectTemplate } from '@/types/game';
import { gameDaysToDate } from '@/types/game';

const EFFECT_LABEL: Record<string, string> = {
  gdp: 'GDP',
  livelihood: '民生',
  ecology: '生态',
  business: '营商',
};
const EFFECT_COLOR: Record<string, string> = {
  gdp: '#1D2D44',
  livelihood: '#2a7a3b',
  ecology: '#2a7a7a',
  business: '#7a5c2a',
};
const CATEGORY_LABEL: Record<string, string> = {
  town: '乡镇级',
  county: '县级',
  city: '市级',
};

// 效益类型筛选选项
type EffectFilter = 'all' | 'gdp' | 'livelihood' | 'ecology' | 'business';
const FILTER_OPTIONS: { key: EffectFilter; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'gdp', label: 'GDP' },
  { key: 'livelihood', label: '民生' },
  { key: 'ecology', label: '生态' },
  { key: 'business', label: '营商' },
];

type SortMode = 'default' | 'fastest';

function ProgressBar({ value, total }: { value: number; total: number }) {
  const pct = Math.min(100, (value / total) * 100);
  return (
    <View style={{ height: 4, backgroundColor: '#E8E8E5', marginTop: 4 }}>
      <View style={{ height: 4, width: `${pct}%`, backgroundColor: '#2a7a3b' }} />
    </View>
  );
}

function ProjectCard({ tpl, onBuild, canAfford, loading }: {
  tpl: BuildProjectTemplate;
  onBuild: (tpl: BuildProjectTemplate) => void;
  canAfford: boolean;
  loading: boolean;
}) {
  const effectColor = EFFECT_COLOR[tpl.effectType] ?? '#1D2D44';
  return (
    <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, marginRight: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4, flexWrap: 'wrap' }}>
            <View style={{ backgroundColor: '#EEF2F7', paddingHorizontal: 6, paddingVertical: 2, borderWidth: 1, borderColor: '#D9D9D9' }}>
              <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>{CATEGORY_LABEL[tpl.category]}</Text>
            </View>
            <View style={{ backgroundColor: effectColor, paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ fontSize: 9, color: '#fff', fontWeight: '600' }}>{EFFECT_LABEL[tpl.effectType]}</Text>
            </View>
            <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A' }}>{tpl.name}</Text>
          </View>
          <Text style={{ fontSize: 11, color: '#666', lineHeight: 17, marginBottom: 8 }}>{tpl.desc}</Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <View style={{ backgroundColor: '#FFF9E6', borderWidth: 1, borderColor: '#F0C050', paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ fontSize: 10, color: '#7A5C00' }}>消耗 {tpl.costMerit} 政绩</Text>
            </View>
            <View style={{ backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ fontSize: 10, color: '#1D2D44' }}>工期 {tpl.durationDays} 天</Text>
            </View>
            <View style={{ backgroundColor: '#e8f5e9', borderWidth: 1, borderColor: '#c8e6c9', paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ fontSize: 10, color: '#2a7a3b' }}>
                {EFFECT_LABEL[tpl.effectType]} +{tpl.effectValue} · 竣工+{tpl.meritReward}政绩
              </Text>
            </View>
          </View>
        </View>

        <Pressable
          onPress={() => onBuild(tpl)}
          disabled={!canAfford || loading}
          style={{ paddingHorizontal: 14, paddingVertical: 10, backgroundColor: !canAfford ? '#E0E0E0' : '#1D2D44', alignItems: 'center', minWidth: 60 }}
        >
          {loading ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={{ color: canAfford ? '#fff' : '#999', fontSize: 12, fontWeight: '700' }}>
              {canAfford ? '开工' : '不足'}
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

function BuildingCard({ proj, gameDays }: { proj: BuildProject; gameDays: number }) {
  const elapsed = Math.max(0, gameDays - proj.startDay);
  const effectColor = EFFECT_COLOR[proj.effectType] ?? '#2a7a3b';
  const remainDays = Math.max(0, proj.finishDay - gameDays);
  return (
    <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#2a7a3b', borderLeftWidth: 3, padding: 14, marginBottom: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A', flex: 1 }}>{proj.name}</Text>
        <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 8, paddingVertical: 3 }}>
          <Text style={{ fontSize: 10, color: '#2a7a3b', fontWeight: '600' }}>建设中</Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
        <Text style={{ fontSize: 11, color: '#666' }}>竣工：{gameDaysToDate(proj.finishDay)}（剩{remainDays}天）</Text>
        <Text style={{ fontSize: 11, color: effectColor, fontWeight: '600' }}>
          {EFFECT_LABEL[proj.effectType]} +{proj.effectValue}
        </Text>
      </View>
      <ProgressBar value={elapsed} total={proj.durationDays} />
      <Text style={{ fontSize: 10, color: '#888', marginTop: 4 }}>
        进度：{Math.min(100, Math.round((elapsed / proj.durationDays) * 100))}% · 竣工奖励 +{proj.meritReward} 政绩
      </Text>
    </View>
  );
}

function CompletedCard({ proj }: { proj: BuildProject }) {
  const effectColor = EFFECT_COLOR[proj.effectType] ?? '#555';
  return (
    <View style={{ backgroundColor: '#F9F9F9', borderWidth: 1, borderColor: '#D9D9D9', padding: 12, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: '#555' }}>{proj.name}</Text>
          <Text style={{ fontSize: 10, color: '#888', marginTop: 3 }}>竣工日 {gameDaysToDate(proj.finishDay)} · 投入 {proj.costMerit ?? 0} 政绩</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <View style={{ backgroundColor: '#E0E0E0', paddingHorizontal: 6, paddingVertical: 2 }}>
            <Text style={{ fontSize: 9, color: '#777', fontWeight: '600' }}>已竣工</Text>
          </View>
          <Text style={{ fontSize: 10, color: effectColor, fontWeight: '600' }}>{EFFECT_LABEL[proj.effectType]} +{proj.effectValue}</Text>
        </View>
      </View>
    </View>
  );
}

export default function ConstructionScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();
  const [projects, setProjects] = useState<BuildProject[]>([]);
  const [buildingTpl, setBuildingTpl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');
  const [feedbackOk, setFeedbackOk] = useState(true);
  const [effectFilter, setEffectFilter] = useState<EffectFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');

  const rankLevel = save?.rankLevel ?? 1;
  const availableTemplates = getAvailableProjects(rankLevel);

  const showFeedback = (msg: string, ok = true) => {
    setFeedback(msg);
    setFeedbackOk(ok);
    setTimeout(() => setFeedback(''), 3500);
  };

  useFocusEffect(
    useCallback(() => {
      if (!save) return;
      getBuildProjects(save.id).then(setProjects);
    }, [save?.id])
  );

  const handleBuild = async (tpl: BuildProjectTemplate) => {
    if (!save) return;
    if (save.meritPoints < tpl.costMerit) {
      showFeedback(`政绩值不足，需 ${tpl.costMerit} 点`, false);
      return;
    }
    setBuildingTpl(tpl.name);
    const proj = await startBuildProject(save.id, save.userId, save.gameDays, tpl);
    if (proj) {
      await updateGameSave({ meritPoints: save.meritPoints - tpl.costMerit });
      const fresh = await getBuildProjects(save.id);
      setProjects(fresh);
      showFeedback(`✓ 【${tpl.name}】已开工，预计 ${tpl.durationDays} 天后竣工`, true);
    }
    setBuildingTpl(null);
  };

  const buildingProjects = projects.filter(p => p.status === 'building');
  const completedProjects = projects.filter(p => p.status === 'done');
  const buildingNames = new Set(buildingProjects.map(p => p.name));

  // 应用类型筛选
  let filteredTemplates = availableTemplates.filter(t => !buildingNames.has(t.name));
  if (effectFilter !== 'all') filteredTemplates = filteredTemplates.filter(t => t.effectType === effectFilter);

  // 应用排序
  if (sortMode === 'fastest') filteredTemplates = [...filteredTemplates].sort((a, b) => a.durationDays - b.durationDays);

  // 在建项目按剩余天数排序（最快完工在前）
  const sortedBuilding = sortMode === 'fastest'
    ? [...buildingProjects].sort((a, b) => a.finishDay - b.finishDay)
    : buildingProjects;

  // 经济效益汇总（已竣工）
  const effectSummary: Record<string, number> = { gdp: 0, livelihood: 0, ecology: 0, business: 0 };
  completedProjects.forEach(p => { effectSummary[p.effectType] = (effectSummary[p.effectType] ?? 0) + p.effectValue; });
  const totalMeritInvested = completedProjects.reduce((s, p) => s + (p.costMerit ?? 0), 0);
  const totalMeritRewarded = completedProjects.reduce((s, p) => s + (p.meritReward ?? 0), 0);

  const buildGroupLabel = rankLevel <= 3 ? '乡镇建设项目' : rankLevel <= 6 ? '县级重点工程' : rankLevel <= 11 ? '市级重大项目' : '全国基础设施工程';
  const isNationalScope = rankLevel >= 12;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D2D44" />

      {/* 顶栏 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 4 }}>
          <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
            <Text style={{ color: '#ccc', fontSize: 22 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>CONSTRUCTION</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>城市建设</Text>
          </View>
        </View>
        <Text style={{ color: '#a0b4cc', fontSize: 11 }}>
          {save?.rankName} · {isNationalScope ? '全国范围' : save?.cityName} · 在建 {buildingProjects.length} 个
        </Text>
      </View>

      {/* 国务院级别全国范围横幅 */}
      {isNationalScope && (
        <View style={{ backgroundColor: '#A62121', paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 14 }}>🏗️</Text>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700', flex: 1 }}>
            国家级建设工程 · 覆盖全国所有城市
          </Text>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text style={{ color: '#fff', fontSize: 9 }}>全国</Text>
          </View>
        </View>
      )}

      {feedback ? (
        <View style={{ backgroundColor: feedbackOk ? '#e8f5e9' : '#ffebee', borderBottomWidth: 1, borderBottomColor: feedbackOk ? '#c8e6c9' : '#ffcdd2', padding: 10 }}>
          <Text style={{ color: feedbackOk ? '#2a7a3b' : '#A62121', fontSize: 12, fontWeight: '600' }}>{feedback}</Text>
        </View>
      ) : null}

      <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }} showsVerticalScrollIndicator={false}>

        {/* 经济效益汇总 */}
        {completedProjects.length > 0 && (
          <View style={{ backgroundColor: '#1D2D44', padding: 14 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2, marginBottom: 10 }}>累计经济效益（已竣工）</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              {Object.entries(effectSummary).filter(([, v]) => v > 0).map(([k, v]) => (
                <View key={k} style={{ backgroundColor: 'rgba(255,255,255,0.1)', paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center', minWidth: 70 }}>
                  <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] }}>+{v}</Text>
                  <Text style={{ color: '#a0b4cc', fontSize: 9, marginTop: 2 }}>{EFFECT_LABEL[k]}</Text>
                </View>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Text style={{ color: '#a0b4cc', fontSize: 10 }}>项目数：<Text style={{ color: '#fff', fontWeight: '700' }}>{completedProjects.length}</Text></Text>
              <Text style={{ color: '#a0b4cc', fontSize: 10 }}>投入政绩：<Text style={{ color: '#ef9a9a', fontWeight: '700' }}>{totalMeritInvested}</Text></Text>
              <Text style={{ color: '#a0b4cc', fontSize: 10 }}>竣工奖励：<Text style={{ color: '#81c784', fontWeight: '700' }}>+{totalMeritRewarded}</Text></Text>
            </View>
          </View>
        )}

        {/* 在建项目 */}
        {sortedBuilding.length > 0 && (
          <View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>
                在建项目（{buildingProjects.length}）
              </Text>
              <Pressable
                onPress={() => setSortMode(v => v === 'fastest' ? 'default' : 'fastest')}
                style={{ borderWidth: 1, borderColor: sortMode === 'fastest' ? '#A62121' : '#CCC', paddingHorizontal: 8, paddingVertical: 3, backgroundColor: sortMode === 'fastest' ? '#FFF0F0' : '#fff' }}
              >
                <Text style={{ fontSize: 10, color: sortMode === 'fastest' ? '#A62121' : '#888', fontWeight: '600' }}>
                  {sortMode === 'fastest' ? '✓ 最快完工' : '最快完工'}
                </Text>
              </Pressable>
            </View>
            {sortedBuilding.map(p => <BuildingCard key={p.id} proj={p} gameDays={save?.gameDays ?? 0} />)}
          </View>
        )}

        {/* 类型筛选 + 排序控制 */}
        {rankLevel >= 2 && (
          <View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '700', letterSpacing: 2 }}>{buildGroupLabel}</Text>
            </View>

            {/* 类型筛选条 */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {FILTER_OPTIONS.map(opt => (
                  <Pressable
                    key={opt.key}
                    onPress={() => setEffectFilter(opt.key)}
                    style={{
                      paddingHorizontal: 12, paddingVertical: 6,
                      backgroundColor: effectFilter === opt.key ? '#1D2D44' : '#fff',
                      borderWidth: 1, borderColor: effectFilter === opt.key ? '#1D2D44' : '#D9D9D9',
                    }}
                  >
                    <Text style={{ fontSize: 11, color: effectFilter === opt.key ? '#fff' : '#555', fontWeight: effectFilter === opt.key ? '700' : '400' }}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>

            {filteredTemplates.length === 0 ? (
              <View style={{ backgroundColor: '#EEF2F7', borderWidth: 1, borderColor: '#D9D9D9', padding: 14, alignItems: 'center' }}>
                <Text style={{ fontSize: 12, color: '#1D2D44' }}>
                  {effectFilter !== 'all' ? `暂无可用的${EFFECT_LABEL[effectFilter]}类项目` : '所有项目均已开工'}
                </Text>
              </View>
            ) : (
              filteredTemplates.map(tpl => (
                <ProjectCard
                  key={tpl.name}
                  tpl={tpl}
                  onBuild={handleBuild}
                  canAfford={(save?.meritPoints ?? 0) >= tpl.costMerit}
                  loading={buildingTpl === tpl.name}
                />
              ))
            )}
          </View>
        )}

        {rankLevel < 2 && (
          <View style={{ backgroundColor: '#FFF9E6', borderWidth: 1, borderColor: '#F0C050', padding: 14, alignItems: 'center' }}>
            <Text style={{ fontSize: 13, color: '#7A5C00', fontWeight: '600', marginBottom: 4 }}>功能尚未解锁</Text>
            <Text style={{ fontSize: 11, color: '#888', textAlign: 'center' }}>晋升至副乡镇长（2级）后即可开启城市建设功能</Text>
          </View>
        )}

        {/* 已竣工项目 */}
        {completedProjects.length > 0 && (
          <View>
            <Text style={{ fontSize: 11, color: '#888', fontWeight: '700', letterSpacing: 2, marginBottom: 8 }}>
              已竣工项目（{completedProjects.length}）
            </Text>
            {completedProjects.slice(0, 5).map(p => <CompletedCard key={p.id} proj={p} />)}
            {completedProjects.length > 5 && (
              <Text style={{ fontSize: 11, color: '#888', textAlign: 'center', paddingVertical: 8 }}>还有 {completedProjects.length - 5} 个历史项目</Text>
            )}
          </View>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}
