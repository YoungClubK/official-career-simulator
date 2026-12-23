// 公安局管理页面

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, Text, View } from 'react-native';
import { StatBar } from '@/components/StatBar';
import { useGame } from '@/ctx/GameContext';
import { addNewCases, getPoliceCases, solveCase } from '@/db/gameApi';
import type { PoliceCase } from '@/types/game';

const CASE_TYPE_LABEL: Record<string, string> = {
  criminal: '刑事案件',
  corruption: '腐败案件',
  drug: '毒品案件',
  fraud: '诈骗案件',
};

const CASE_TYPE_COLOR: Record<string, string> = {
  criminal: '#1D2D44',
  corruption: '#A62121',
  drug: '#6a1a6a',
  fraud: '#8B4513',
};

const SPECIAL_ACTIONS = [
  { key: 'sweep', label: '扫黑除恶', desc: '开展扫黑除恶专项行动，大幅提升治安指数', policeCost: 30, securityGain: 15, meritGain: 20, duration: '3个月' },
  { key: 'drug', label: '禁毒专项', desc: '开展禁毒专项整治，减少辖区毒品犯罪', policeCost: 25, securityGain: 12, meritGain: 15, duration: '2个月' },
  { key: 'patrol', label: '加强巡逻', desc: '增加日常巡逻频次，震慑犯罪行为', policeCost: 10, securityGain: 5, meritGain: 5, duration: '1个月' },
];

export default function PoliceScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();
  const [cases, setCases] = useState<PoliceCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [activeTab, setActiveTab] = useState<'cases' | 'actions'>('cases');

  useFocusEffect(
    useCallback(() => {
      if (!save) return;
      setLoading(true);
      getPoliceCases(save.id).then(data => {
        setCases(data);
      }).catch(() => {}).finally(() => setLoading(false));
    }, [save?.id])
  );

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const handleSolveCase = async (policeCase: PoliceCase) => {
    if (!save) return;
    if (save.policeForce < policeCase.requiredPolice) {
      showFeedback(`警力不足！本案需要 ${policeCase.requiredPolice} 警力，当前剩余 ${save.policeForce} 警力`);
      return;
    }

    // 破案成功率 = 公安局长能力影响 + 基础概率
    const successRate = 0.5 + (save.securityIndex / 200);
    const success = Math.random() < successRate;

    if (success) {
      await solveCase(policeCase.id, save.gameDays);
      const newPoliceForce = Math.max(0, save.policeForce - Math.floor(policeCase.requiredPolice * 0.5));
      const newSecurity = Math.min(100, save.securityIndex + policeCase.securityChange);
      const newMerit = save.meritPoints + policeCase.rewardMerit;
      const newLivelihood = Math.min(100, save.cityLivelihood + policeCase.securityChange * 0.3);
      await updateGameSave({
        policeForce: newPoliceForce,
        securityIndex: newSecurity,
        meritPoints: newMerit,
        cityLivelihood: newLivelihood,
      });
      showFeedback(`案件告破！治安+${policeCase.securityChange}，政绩+${policeCase.rewardMerit}`);
    } else {
      const newPoliceForce = Math.max(0, save.policeForce - policeCase.requiredPolice);
      await updateGameSave({ policeForce: newPoliceForce });
      showFeedback(`侦破失败，损失 ${policeCase.requiredPolice} 警力，请加强调查`);
    }

    getPoliceCases(save.id).then(setCases);
  };

  const handleSpecialAction = async (action: typeof SPECIAL_ACTIONS[0]) => {
    if (!save) return;
    if (save.policeForce < action.policeCost) {
      showFeedback(`警力不足！需要 ${action.policeCost} 警力，当前剩余 ${save.policeForce}`);
      return;
    }
    const newPoliceForce = Math.max(0, save.policeForce - action.policeCost);
    const newSecurity = Math.min(100, save.securityIndex + action.securityGain);
    const newMerit = save.meritPoints + action.meritGain;
    await updateGameSave({ policeForce: newPoliceForce, securityIndex: newSecurity, meritPoints: newMerit });
    showFeedback(`${action.label}行动启动！治安+${action.securityGain}，政绩+${action.meritGain}`);
  };

  const handleRestorePolice = async () => {
    if (!save) return;
    const restored = Math.min(100, save.policeForce + 20);
    await updateGameSave({ policeForce: restored });
    showFeedback(`警力补充完成，当前警力：${restored}`);
  };

  const pendingCases = cases.filter(c => c.status === 'pending');
  const solvedCases = cases.filter(c => c.status === 'solved');

  const renderCase = ({ item }: { item: PoliceCase }) => (
    <View style={{
      backgroundColor: '#fff',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: '#E8E8E2',
      borderLeftWidth: 4,
      borderLeftColor: CASE_TYPE_COLOR[item.caseType] ?? '#1D2D44',
      padding: 14,
      marginBottom: 10,
      shadowColor: '#1D2D44',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.07,
      shadowRadius: 4,
      elevation: 2,
    }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A', letterSpacing: 0.2 }}>{item.title}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{
              backgroundColor: (CASE_TYPE_COLOR[item.caseType] ?? '#1D2D44') + '18',
              borderWidth: 1, borderColor: (CASE_TYPE_COLOR[item.caseType] ?? '#1D2D44') + '40',
              paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4,
            }}>
              <Text style={{ fontSize: 9, color: CASE_TYPE_COLOR[item.caseType] ?? '#1D2D44', fontWeight: '700' }}>
                {CASE_TYPE_LABEL[item.caseType]}
              </Text>
            </View>
            <Text style={{ fontSize: 9, color: '#bbb' }}>难度 {item.difficulty}</Text>
          </View>
        </View>
        <View style={{
          backgroundColor: item.status === 'pending' ? '#FFF5F5' : '#F0FFF4',
          borderWidth: 1,
          borderColor: item.status === 'pending' ? '#FFCDD2' : '#C8E6C9',
          paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6, marginLeft: 8,
        }}>
          <Text style={{
            fontSize: 10, fontWeight: '700',
            color: item.status === 'pending' ? '#A62121' : '#2a7a3b',
          }}>
            {item.status === 'pending' ? '待侦破' : item.status === 'solved' ? '已告破' : '未破案'}
          </Text>
        </View>
      </View>

      <Text style={{ fontSize: 12, color: '#666', lineHeight: 18, marginBottom: 10 }}>{item.description}</Text>

      <View style={{
        flexDirection: 'row', gap: 0, marginBottom: item.status === 'pending' ? 12 : 0,
        backgroundColor: '#F7F6F2', borderRadius: 6, overflow: 'hidden',
      }}>
        <View style={{ flex: 1, alignItems: 'center', paddingVertical: 7, borderRightWidth: 1, borderRightColor: '#EBEBEB' }}>
          <Text style={{ fontSize: 9, color: '#999', marginBottom: 2 }}>所需警力</Text>
          <Text style={{ fontSize: 13, color: '#A62121', fontWeight: '700', fontVariant: ['tabular-nums'] }}>{item.requiredPolice}</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center', paddingVertical: 7, borderRightWidth: 1, borderRightColor: '#EBEBEB' }}>
          <Text style={{ fontSize: 9, color: '#999', marginBottom: 2 }}>案件难度</Text>
          <Text style={{ fontSize: 13, color: '#1D2D44', fontWeight: '700' }}>{item.difficulty}</Text>
        </View>
        <View style={{ flex: 1, alignItems: 'center', paddingVertical: 7 }}>
          <Text style={{ fontSize: 9, color: '#999', marginBottom: 2 }}>破案奖励</Text>
          <Text style={{ fontSize: 13, color: '#2a7a3b', fontWeight: '700', fontVariant: ['tabular-nums'] }}>+{item.rewardMerit}</Text>
        </View>
      </View>

      {item.status === 'pending' && (
        <Pressable
          onPress={() => handleSolveCase(item)}
          style={{
            backgroundColor: '#1D2D44',
            paddingVertical: 10,
            alignItems: 'center',
            borderRadius: 8,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 1.2 }}>
            组织侦破
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D2D44" />

      {/* 页头 */}
      <View style={{
        backgroundColor: '#1D2D44',
        paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16,
        flexDirection: 'row', alignItems: 'center',
        borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.10)',
        shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 8, elevation: 4,
      }}>
        <Pressable onPress={() => router.back()} style={{
          width: 32, height: 32, borderRadius: 16, marginRight: 12,
          backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
          alignItems: 'center', justifyContent: 'center',
        }}>
          <Text style={{ color: '#fff', fontSize: 20, lineHeight: 24, marginTop: -1 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase' }}>公安局</Text>
          <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.8 }}>公安局管理</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 9 }}>{save?.rankName}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '600' }}>{save?.cityName}</Text>
        </View>
      </View>

      {feedback !== '' && (
        <View style={{
          backgroundColor: '#F0FFF4', borderBottomWidth: 1, borderBottomColor: '#C8E6C9',
          paddingHorizontal: 16, paddingVertical: 10,
          flexDirection: 'row', alignItems: 'center', gap: 8,
        }}>
          <Text style={{ fontSize: 14 }}>💬</Text>
          <Text style={{ color: '#2a7a3b', fontSize: 12, fontWeight: '600', flex: 1 }}>{feedback}</Text>
        </View>
      )}

      {/* 公安状态卡 */}
      {save && (
        <View style={{
          backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#EBEBEB',
          padding: 14,
        }}>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            {/* 警力 */}
            <View style={{
              flex: 1, alignItems: 'center',
              backgroundColor: '#EBF0F7', borderRadius: 10, padding: 12,
              borderWidth: 1, borderColor: '#D0DCF0',
            }}>
              <Text style={{ fontSize: 22, fontWeight: '800', color: '#1D2D44', fontVariant: ['tabular-nums'] }}>
                {save.policeForce}
              </Text>
              <Text style={{ fontSize: 9, color: '#7a9ac0', marginTop: 2, letterSpacing: 0.5 }}>可用警力</Text>
            </View>
            {/* 治安指数 */}
            <View style={{
              flex: 1, alignItems: 'center',
              backgroundColor: save.securityIndex >= 70 ? '#F0FFF4' : save.securityIndex >= 40 ? '#FFF8ED' : '#FFF5F5',
              borderRadius: 10, padding: 12,
              borderWidth: 1,
              borderColor: save.securityIndex >= 70 ? '#C8E6C9' : save.securityIndex >= 40 ? '#FFE0A0' : '#FFCDD2',
            }}>
              <Text style={{
                fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'],
                color: save.securityIndex >= 70 ? '#2a7a3b' : save.securityIndex >= 40 ? '#e67e22' : '#A62121',
              }}>
                {save.securityIndex.toFixed(0)}
              </Text>
              <Text style={{ fontSize: 9, color: '#999', marginTop: 2, letterSpacing: 0.5 }}>治安指数</Text>
            </View>
            {/* 公安局长 */}
            <View style={{
              flex: 1, alignItems: 'center',
              backgroundColor: '#F7F6F2', borderRadius: 10, padding: 12,
              borderWidth: 1, borderColor: '#E0E0DA',
            }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A' }} numberOfLines={1}>
                {save.policeChiefName ?? '空缺'}
              </Text>
              <Text style={{ fontSize: 9, color: '#999', marginTop: 2, letterSpacing: 0.5 }}>公安局长</Text>
            </View>
          </View>
          <StatBar label="治安指数" value={save.securityIndex} />
          <Pressable
            onPress={handleRestorePolice}
            style={{
              marginTop: 4,
              borderWidth: 1, borderColor: '#1D2D44',
              paddingVertical: 9, borderRadius: 8,
              alignItems: 'center', backgroundColor: '#EBF0F7',
            }}
          >
            <Text style={{ fontSize: 12, color: '#1D2D44', fontWeight: '700', letterSpacing: 0.5 }}>补充警力 +20</Text>
          </Pressable>
        </View>
      )}

      {/* 标签切换 */}
      <View style={{
        flexDirection: 'row', backgroundColor: '#fff',
        borderBottomWidth: 1, borderBottomColor: '#EBEBEB',
        paddingHorizontal: 4,
      }}>
        {(['cases', 'actions'] as const).map(tab => (
          <Pressable
            key={tab}
            onPress={() => setActiveTab(tab)}
            style={{
              flex: 1, paddingVertical: 13, alignItems: 'center',
              borderBottomWidth: 3,
              borderBottomColor: activeTab === tab ? '#A62121' : 'transparent',
            }}
          >
            <Text style={{
              fontSize: 13, fontWeight: '700', letterSpacing: 0.5,
              color: activeTab === tab ? '#A62121' : '#999',
            }}>
              {tab === 'cases' ? `案件管理${pendingCases.length > 0 ? `（${pendingCases.length}）` : ''}` : '专项行动'}
            </Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="small" color="#1D2D44" />
          </View>
          <Text style={{ color: '#aaa', fontSize: 13 }}>加载案件中…</Text>
        </View>
      ) : activeTab === 'cases' ? (
        <FlatList
          data={pendingCases}
          renderItem={renderCase}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 14, paddingBottom: 32 }}
          contentInsetAdjustmentBehavior="automatic"
          ListEmptyComponent={
            <View style={{ alignItems: 'center', marginTop: 60, gap: 12 }}>
              <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: 32 }}>🔍</Text>
              </View>
              <Text style={{ color: '#888', fontSize: 14, fontWeight: '600' }}>暂无待处理案件</Text>
              <Text style={{ color: '#aaa', fontSize: 12 }}>推进时间后会有新案件出现</Text>
            </View>
          }
          ListFooterComponent={
            solvedCases.length > 0 ? (
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <View style={{ width: 3, height: 12, backgroundColor: '#2a7a3b', borderRadius: 2 }} />
                  <Text style={{ fontSize: 11, color: '#888', letterSpacing: 0.8 }}>已告破案件（{solvedCases.length}件）</Text>
                </View>
                {solvedCases.slice(0, 3).map(c => (
                  <View key={c.id} style={{
                    backgroundColor: '#F0FFF4', borderRadius: 8,
                    borderWidth: 1, borderColor: '#C8E6C9', padding: 10, marginBottom: 6,
                    flexDirection: 'row', alignItems: 'center', gap: 8,
                  }}>
                    <Text style={{ fontSize: 14 }}>✅</Text>
                    <Text style={{ fontSize: 12, color: '#555', fontWeight: '600', flex: 1 }}>{c.title}</Text>
                  </View>
                ))}
              </View>
            ) : null
          }
        />
      ) : (
        <FlatList
          data={SPECIAL_ACTIONS}
          keyExtractor={item => item.key}
          contentContainerStyle={{ padding: 14, paddingBottom: 32 }}
          contentInsetAdjustmentBehavior="automatic"
          renderItem={({ item }) => (
            <View style={{
              backgroundColor: '#fff', borderRadius: 10,
              borderWidth: 1, borderColor: '#E8E8E2',
              borderLeftWidth: 4, borderLeftColor: '#A62121',
              padding: 14, marginBottom: 10,
              shadowColor: '#A62121', shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.08, shadowRadius: 4, elevation: 2,
            }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A', letterSpacing: 0.2, flex: 1 }}>{item.label}</Text>
                <View style={{
                  backgroundColor: '#F7F0EE', borderRadius: 6,
                  paddingHorizontal: 8, paddingVertical: 3,
                  borderWidth: 1, borderColor: '#EBCFCC',
                }}>
                  <Text style={{ fontSize: 10, color: '#A62121', fontWeight: '600' }}>持续 {item.duration}</Text>
                </View>
              </View>
              <Text style={{ fontSize: 12, color: '#666', lineHeight: 18, marginBottom: 10 }}>{item.desc}</Text>
              <View style={{
                flexDirection: 'row', gap: 0, marginBottom: 12,
                backgroundColor: '#F7F6F2', borderRadius: 6, overflow: 'hidden',
              }}>
                <View style={{ flex: 1, alignItems: 'center', paddingVertical: 7, borderRightWidth: 1, borderRightColor: '#EBEBEB' }}>
                  <Text style={{ fontSize: 9, color: '#999', marginBottom: 2 }}>消耗警力</Text>
                  <Text style={{ fontSize: 13, color: '#A62121', fontWeight: '700', fontVariant: ['tabular-nums'] }}>{item.policeCost}</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'center', paddingVertical: 7, borderRightWidth: 1, borderRightColor: '#EBEBEB' }}>
                  <Text style={{ fontSize: 9, color: '#999', marginBottom: 2 }}>治安提升</Text>
                  <Text style={{ fontSize: 13, color: '#2a7a3b', fontWeight: '700' }}>+{item.securityGain}</Text>
                </View>
                <View style={{ flex: 1, alignItems: 'center', paddingVertical: 7 }}>
                  <Text style={{ fontSize: 9, color: '#999', marginBottom: 2 }}>政绩奖励</Text>
                  <Text style={{ fontSize: 13, color: '#1D2D44', fontWeight: '700' }}>+{item.meritGain}</Text>
                </View>
              </View>
              <Pressable
                onPress={() => handleSpecialAction(item)}
                style={{
                  backgroundColor: '#A62121', paddingVertical: 10,
                  alignItems: 'center', borderRadius: 8,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 1.2 }}>启动行动</Text>
              </Pressable>
            </View>
          )}
        />
      )}
    </View>
  );
}
