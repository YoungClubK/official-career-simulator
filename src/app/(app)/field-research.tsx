// 调研视察页面 — 玩家主动下基层调研，选择方向获得城市指数和政绩奖励

import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useMemo, useState } from 'react';
import {ActivityIndicator,Pressable, ScrollView, Text, 
  View, 
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGame } from '@/ctx/GameContext';
import { formatMoney } from '@/types/game';

// ─── 调研路线配置 ──────────────────────────────────────────
interface ResearchRoute {
  id: string;
  icon: string;
  title: string;
  subtitle: string;
  color: string;
  bg: string;
  cooldownDays: number;   // 冷却天数
  cost: number;           // 万元
  meritReward: number;
  effect: { key: 'cityGdp' | 'cityLivelihood' | 'cityEcology' | 'cityBusiness' | 'moralValue'; label: string; delta: number }[];
  findings: string[];     // 随机调研发现（显示用）
  minRank: number;
}

const RESEARCH_ROUTES: ResearchRoute[] = [
  {
    id: 'economy',
    icon: '📈', title: '经济调研',
    subtitle: '深入企业园区考察营商环境，听取企业家诉求',
    color: '#1565C0', bg: '#E3F2FD',
    cooldownDays: 30, cost: 5, meritReward: 15,
    effect: [
      { key: 'cityGdp',      label: 'GDP指数',    delta: 3 },
      { key: 'cityBusiness', label: '营商环境',   delta: 2 },
    ],
    findings: [
      '发现某工业园区招商引资政策落地存在堵点，建议优化审批流程',
      '了解到部分中小企业融资难问题突出，需要财政局跟进',
      '发现新能源产业链配套不完善，存在较大招商机会',
      '企业家普遍反映物流成本过高，交通基础设施有待提升',
    ],
    minRank: 1,
  },
  {
    id: 'livelihood',
    icon: '🏘️', title: '民生走访',
    subtitle: '走进社区村居，倾听群众心声，了解民情民意',
    color: '#2E7D32', bg: '#E8F5E9',
    cooldownDays: 25, cost: 3, meritReward: 12,
    effect: [
      { key: 'cityLivelihood', label: '民生指数', delta: 4 },
      { key: 'moralValue',     label: '道德值',   delta: 3 },
    ],
    findings: [
      '居民普遍反映医疗服务可及性不足，社区卫生院需扩容',
      '部分老旧小区基础设施老化，住房改造需求迫切',
      '留守儿童和老人的照料服务存在明显短板',
      '公共交通线路覆盖不足，居民出行不便',
    ],
    minRank: 1,
  },
  {
    id: 'ecology',
    icon: '🌿', title: '生态检查',
    subtitle: '实地检查环保落实情况，督察企业排放与生态修复',
    color: '#00695C', bg: '#E0F2F1',
    cooldownDays: 35, cost: 4, meritReward: 14,
    effect: [
      { key: 'cityEcology', label: '生态指数', delta: 5 },
      { key: 'moralValue',  label: '道德值',   delta: 2 },
    ],
    findings: [
      '发现一处非法倾倒固废的点位，已责令生态环境局立案查处',
      '河道水质监测存在数据造假嫌疑，需重点核查',
      '森林防火巡逻力度不足，存在安全隐患',
      '农村污水处理设施年久失修，需纳入新一轮建设计划',
    ],
    minRank: 1,
  },
  {
    id: 'business',
    icon: '🤝', title: '招商考察',
    subtitle: '赴外省招商引资，推介本地投资环境，洽谈重点项目',
    color: '#E65100', bg: '#FFF3E0',
    cooldownDays: 40, cost: 8, meritReward: 20,
    effect: [
      { key: 'cityBusiness', label: '营商环境', delta: 3 },
      { key: 'cityGdp',      label: 'GDP指数',  delta: 2 },
    ],
    findings: [
      '成功接触一家新能源龙头企业，已初步达成投资意向',
      '考察发现本地劳动力成本优势明显，可重点吸引制造业转移',
      '了解到竞争城市招商政策，建议提升本地优惠力度',
      '获得一批优质项目线索，交招商局跟进落地',
    ],
    minRank: 4,
  },
  {
    id: 'security',
    icon: '🚔', title: '治安巡查',
    subtitle: '深入一线了解社会治安状况，督导公安执法工作',
    color: '#6A1B9A', bg: '#F3E5F5',
    cooldownDays: 20, cost: 2, meritReward: 10,
    effect: [
      { key: 'cityLivelihood', label: '民生指数', delta: 2 },
      { key: 'moralValue',     label: '道德值',   delta: 2 },
    ],
    findings: [
      '发现某镇夜间治安巡逻存在漏洞，已要求公安局加强部署',
      '了解到电信诈骗案件高发，需加大宣传力度',
      '部分社区技防设施老化，视频监控存在盲区',
      '群众对警察执法规范总体满意，但投诉受理效率有待提高',
    ],
    minRank: 1,
  },
];

// ─── 调研发现选项（完成后随机抽3条，玩家选1条重点关注获额外奖励）
interface FindingOption {
  text: string;
  bonus: number; // 额外政绩
  label: string;
}

function generateFindingOptions(route: ResearchRoute): FindingOption[] {
  const pool = [...route.findings];
  const selected: string[] = [];
  while (selected.length < 3 && pool.length > 0) {
    const idx = Math.floor(Math.random() * pool.length);
    selected.push(pool.splice(idx, 1)[0]);
  }
  return selected.map((text, i) => ({
    text,
    bonus: [8, 5, 3][i],
    label: ['重点关注', '督促整改', '备案存档'][i],
  }));
}

// ─── 主页面 ────────────────────────────────────────────────
export default function FieldResearchScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { save, updateGameSave, spendFund } = useGame();

  const [phase, setPhase] = useState<'list' | 'confirm' | 'findings' | 'done'>('list');
  const [selectedRoute, setSelectedRoute] = useState<ResearchRoute | null>(null);
  const [findingOptions, setFindingOptions] = useState<FindingOption[]>([]);
  const [chosenFinding, setChosenFinding] = useState<FindingOption | null>(null);
  const [saving, setSaving] = useState(false);

  const cooldowns = useMemo(() => save?.researchCooldowns ?? {}, [save?.researchCooldowns]);

  // 某路线剩余冷却天数
  const getCooldownRemain = (routeId: string): number => {
    const lastDay = cooldowns[routeId] ?? 0;
    const route = RESEARCH_ROUTES.find(r => r.id === routeId);
    if (!route || !save) return 0;
    return Math.max(0, lastDay + route.cooldownDays - save.gameDays);
  };

  // 点击某路线
  const handleSelectRoute = (route: ResearchRoute) => {
    setSelectedRoute(route);
    setPhase('confirm');
  };

  // 确认出发
  const handleConfirm = async () => {
    if (!save || !selectedRoute) return;
    if (save.fundBalance < selectedRoute.cost) return;

    setSaving(true);
    // 结算主效果
    const updates: Parameters<typeof updateGameSave>[0] = {
      meritPoints: save.meritPoints + selectedRoute.meritReward,
      researchCooldowns: { ...cooldowns, [selectedRoute.id]: save.gameDays },
    };
    for (const eff of selectedRoute.effect) {
      const cur = (save[eff.key as keyof typeof save] as number) ?? 0;
      (updates as Record<string, unknown>)[eff.key] = Math.min(100, cur + eff.delta);
    }
    await spendFund(selectedRoute.cost, `基层调研 · ${selectedRoute.title}`, updates);
    setSaving(false);

    // 生成发现选项
    setFindingOptions(generateFindingOptions(selectedRoute));
    setPhase('findings');
  };

  // 选择重点关注的发现
  const handleChooseFinding = async (finding: FindingOption) => {
    if (!save) return;
    setChosenFinding(finding);
    setSaving(true);
    await updateGameSave({ meritPoints: save.meritPoints + finding.bonus });
    setSaving(false);
    setPhase('done');
  };

  if (!save) return <ActivityIndicator style={{ flex: 1 }} />;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F5F8' }}>
      <StatusBar style="light" backgroundColor="#1D2D44" />

      {/* 顶栏 */}
      <View style={{
        backgroundColor: '#1D2D44',
        paddingTop: insets.top + 12, paddingBottom: 16, paddingHorizontal: 16,
        flexDirection: 'row', alignItems: 'center',
      }}>
        <Pressable
          onPress={() => phase === 'list' ? router.back() : setPhase('list')}
          style={{
            marginRight: 12, width: 32, height: 32, borderRadius: 16,
            backgroundColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Text style={{ color: '#FFF', fontSize: 16 }}>←</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18, fontWeight: '800', color: '#FFF', letterSpacing: 0.5 }}>
            🔭 调研视察
          </Text>
          <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.55)', marginTop: 1 }}>
            下基层调研，倾听民声，获取第一手情况
          </Text>
        </View>
      </View>

      {/* ── 路线列表 ── */}
      {phase === 'list' && (
        <ScrollView contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 48 }}>
          {/* 资金提示 */}
          <View style={{
            backgroundColor: '#FFF', borderRadius: 10, padding: 12,
            flexDirection: 'row', alignItems: 'center', gap: 8,
            borderWidth: 1, borderColor: '#E8E8E6',
          }}>
            <Text style={{ fontSize: 18 }}>💰</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 12, color: '#888' }}>当前可用资金</Text>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#1D2D44' }}>
                ¥{formatMoney(save.fundBalance)}
              </Text>
            </View>
            <View style={{
              backgroundColor: '#EEF2F7', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
            }}>
              <Text style={{ fontSize: 11, color: '#2A5A8B', fontWeight: '600' }}>
                第 {save.gameDays} 天
              </Text>
            </View>
          </View>

          {RESEARCH_ROUTES.filter(r => r.minRank <= save.rankLevel).map(route => {
            const remain = getCooldownRemain(route.id);
            const isLocked = remain > 0;
            const noFund = save.fundBalance < route.cost;
            const disabled = isLocked || noFund;
            return (
              <Pressable
                key={route.id}
                onPress={() => !disabled && handleSelectRoute(route)}
                style={{
                  backgroundColor: '#FFF',
                  borderRadius: 12, borderWidth: 1,
                  borderColor: disabled ? '#E8E8E6' : route.color + '44',
                  overflow: 'hidden',
                  opacity: disabled ? 0.7 : 1,
                }}
              >
                {/* 左侧色条 */}
                <View style={{ flexDirection: 'row' }}>
                  <View style={{ width: 4, backgroundColor: disabled ? '#CCC' : route.color }} />
                  <View style={{ flex: 1, padding: 14 }}>
                    {/* 标题行 */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <Text style={{ fontSize: 20 }}>{route.icon}</Text>
                      <Text style={{ fontSize: 15, fontWeight: '700', color: disabled ? '#AAA' : '#1A1A1A', flex: 1 }}>
                        {route.title}
                      </Text>
                      {isLocked && (
                        <View style={{ backgroundColor: '#F2F2F0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ fontSize: 10, color: '#888' }}>冷却 {remain} 天</Text>
                        </View>
                      )}
                      {!isLocked && noFund && (
                        <View style={{ backgroundColor: '#FFF0F0', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ fontSize: 10, color: '#C62828' }}>资金不足</Text>
                        </View>
                      )}
                      {!disabled && (
                        <View style={{ backgroundColor: route.bg, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ fontSize: 10, color: route.color, fontWeight: '700' }}>可出发</Text>
                        </View>
                      )}
                    </View>
                    <Text style={{ fontSize: 12, color: '#777', lineHeight: 18, marginBottom: 10 }}>
                      {route.subtitle}
                    </Text>
                    {/* 效果预览 */}
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {route.effect.map(eff => (
                        <View key={eff.key} style={{
                          backgroundColor: route.bg, borderRadius: 6,
                          paddingHorizontal: 8, paddingVertical: 3,
                          flexDirection: 'row', alignItems: 'center', gap: 3,
                        }}>
                          <Text style={{ fontSize: 10, color: route.color, fontWeight: '600' }}>
                            {eff.label} +{eff.delta}
                          </Text>
                        </View>
                      ))}
                      <View style={{
                        backgroundColor: '#FFF8E1', borderRadius: 6,
                        paddingHorizontal: 8, paddingVertical: 3,
                      }}>
                        <Text style={{ fontSize: 10, color: '#B36800', fontWeight: '600' }}>
                          政绩 +{route.meritReward}
                        </Text>
                      </View>
                    </View>
                    {/* 消耗 */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 }}>
                      <Text style={{ fontSize: 11, color: '#999' }}>
                        💰 出行费用 {route.cost}万
                      </Text>
                      <Text style={{ fontSize: 11, color: '#999' }}>
                        ⏱ 冷却 {route.cooldownDays} 天
                      </Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            );
          })}

          {/* 未解锁路线提示 */}
          {RESEARCH_ROUTES.filter(r => r.minRank > save.rankLevel).map(route => (
            <View key={route.id} style={{
              backgroundColor: '#FAFAFA', borderRadius: 12, borderWidth: 1,
              borderColor: '#EBEBEA', padding: 14, opacity: 0.5,
              flexDirection: 'row', alignItems: 'center', gap: 12,
            }}>
              <Text style={{ fontSize: 20 }}>{route.icon}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#888' }}>{route.title}</Text>
                <Text style={{ fontSize: 11, color: '#BBB', marginTop: 2 }}>
                  需要达到 {route.minRank} 级解锁
                </Text>
              </View>
              <Text style={{ fontSize: 18 }}>🔒</Text>
            </View>
          ))}
        </ScrollView>
      )}

      {/* ── 出发确认 ── */}
      {phase === 'confirm' && selectedRoute && (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48 }}>
          {/* 路线卡 */}
          <View style={{
            backgroundColor: selectedRoute.bg, borderRadius: 16, padding: 20,
            alignItems: 'center', gap: 8,
          }}>
            <Text style={{ fontSize: 48 }}>{selectedRoute.icon}</Text>
            <Text style={{ fontSize: 20, fontWeight: '800', color: selectedRoute.color }}>
              {selectedRoute.title}
            </Text>
            <Text style={{ fontSize: 13, color: selectedRoute.color + 'AA', textAlign: 'center', lineHeight: 20 }}>
              {selectedRoute.subtitle}
            </Text>
          </View>

          {/* 预期收益 */}
          <View style={{ backgroundColor: '#FFF', borderRadius: 12, padding: 16, gap: 10, borderWidth: 1, borderColor: '#EBEBEA' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', marginBottom: 4 }}>📊 预期收益</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {selectedRoute.effect.map(eff => (
                <View key={eff.key} style={{
                  backgroundColor: selectedRoute.bg, borderRadius: 8,
                  paddingHorizontal: 12, paddingVertical: 6,
                }}>
                  <Text style={{ fontSize: 12, color: selectedRoute.color, fontWeight: '700' }}>
                    {eff.label} +{eff.delta}
                  </Text>
                </View>
              ))}
              <View style={{ backgroundColor: '#FFF8E1', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Text style={{ fontSize: 12, color: '#B36800', fontWeight: '700' }}>政绩 +{selectedRoute.meritReward}</Text>
              </View>
              <View style={{ backgroundColor: '#E8F5E9', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Text style={{ fontSize: 12, color: '#2E7D32', fontWeight: '700' }}>
                  + 额外发现奖励（随机）
                </Text>
              </View>
            </View>
          </View>

          {/* 费用 */}
          <View style={{ backgroundColor: '#FFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#EBEBEA', gap: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', marginBottom: 4 }}>💰 出行成本</Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>出行费用</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#C62828' }}>- {selectedRoute.cost} 万元</Text>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>当前资金</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44' }}>¥{formatMoney(save.fundBalance)}</Text>
            </View>
            <View style={{ height: 1, backgroundColor: '#F2F2F0', marginVertical: 4 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>冷却时间</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#888' }}>{selectedRoute.cooldownDays} 天</Text>
            </View>
          </View>

          {/* 按钮 */}
          <Pressable
            onPress={handleConfirm}
            disabled={saving}
            style={{
              backgroundColor: saving ? '#AAA' : selectedRoute.color,
              borderRadius: 12, padding: 16, alignItems: 'center',
            }}
          >
            {saving
              ? <ActivityIndicator color="#FFF" />
              : <Text style={{ fontSize: 15, fontWeight: '800', color: '#FFF' }}>
                  出发调研 →
                </Text>
            }
          </Pressable>
          <Pressable onPress={() => setPhase('list')} style={{ alignItems: 'center', paddingVertical: 8 }}>
            <Text style={{ fontSize: 13, color: '#888' }}>取消</Text>
          </Pressable>
        </ScrollView>
      )}

      {/* ── 调研发现（选择重点关注方向）── */}
      {phase === 'findings' && selectedRoute && (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48 }}>
          <View style={{ backgroundColor: selectedRoute.bg, borderRadius: 12, padding: 16, alignItems: 'center', gap: 6 }}>
            <Text style={{ fontSize: 36 }}>🔍</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: selectedRoute.color }}>调研已完成！</Text>
            <Text style={{ fontSize: 12, color: selectedRoute.color + 'AA', textAlign: 'center' }}>
              本次调研发现以下问题，请选择一项重点关注方向
            </Text>
          </View>

          {findingOptions.map((opt, i) => (
            <Pressable
              key={i}
              onPress={() => !saving && handleChooseFinding(opt)}
              style={{
                backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1,
                borderColor: '#E0ECF8', padding: 16, gap: 8,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                <View style={{
                  width: 28, height: 28, borderRadius: 14,
                  backgroundColor: selectedRoute.bg,
                  alignItems: 'center', justifyContent: 'center', marginTop: 1, flexShrink: 0,
                }}>
                  <Text style={{ fontSize: 13, color: selectedRoute.color, fontWeight: '800' }}>
                    {i + 1}
                  </Text>
                </View>
                <Text style={{ flex: 1, fontSize: 13, color: '#2A2A2A', lineHeight: 21 }}>
                  {opt.text}
                </Text>
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{
                  backgroundColor: selectedRoute.bg, borderRadius: 8,
                  paddingHorizontal: 10, paddingVertical: 4,
                }}>
                  <Text style={{ fontSize: 11, color: selectedRoute.color, fontWeight: '700' }}>
                    {opt.label}
                  </Text>
                </View>
                <Text style={{ fontSize: 12, color: '#B36800', fontWeight: '700' }}>
                  额外政绩 +{opt.bonus}
                </Text>
              </View>
            </Pressable>
          ))}

          {saving && (
            <View style={{ alignItems: 'center', paddingVertical: 10 }}>
              <ActivityIndicator color="#1D2D44" />
            </View>
          )}
        </ScrollView>
      )}

      {/* ── 完成结算 ── */}
      {phase === 'done' && selectedRoute && chosenFinding && (
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: 48, alignItems: 'center' }}>
          <View style={{
            backgroundColor: '#E8F5E9', borderRadius: 16, padding: 24,
            alignItems: 'center', gap: 10, width: '100%',
          }}>
            <Text style={{ fontSize: 52 }}>✅</Text>
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#2E7D32' }}>调研圆满完成！</Text>
            <Text style={{ fontSize: 13, color: '#388E3C', textAlign: 'center', lineHeight: 20 }}>
              「{chosenFinding.text.slice(0, 30)}…」{'\n'}
              已列为重点关注事项，交相关部门跟进落实。
            </Text>
          </View>

          {/* 奖励汇总 */}
          <View style={{ backgroundColor: '#FFF', borderRadius: 12, padding: 16, width: '100%', gap: 8, borderWidth: 1, borderColor: '#EBEBEA' }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', marginBottom: 4 }}>📊 本次收益汇总</Text>
            {selectedRoute.effect.map(eff => (
              <View key={eff.key} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 13, color: '#555' }}>{eff.label}</Text>
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#2E7D32' }}>+ {eff.delta}</Text>
              </View>
            ))}
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>政绩奖励</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#B36800' }}>+ {selectedRoute.meritReward + chosenFinding.bonus}</Text>
            </View>
            <View style={{ height: 1, backgroundColor: '#F2F2F0', marginVertical: 4 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 13, color: '#555' }}>下次调研可用</Text>
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#888' }}>
                第 {(save?.gameDays ?? 0) + selectedRoute.cooldownDays} 天
              </Text>
            </View>
          </View>

          <Pressable
            onPress={() => { setPhase('list'); setSelectedRoute(null); setChosenFinding(null); }}
            style={{
              backgroundColor: '#1D2D44', borderRadius: 12, padding: 16,
              alignItems: 'center', width: '100%',
            }}
          >
            <Text style={{ fontSize: 15, fontWeight: '800', color: '#FFF' }}>返回路线列表</Text>
          </Pressable>
          <Pressable onPress={() => router.back()} style={{ alignItems: 'center', paddingVertical: 4 }}>
            <Text style={{ fontSize: 13, color: '#888' }}>回到主界面</Text>
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}
