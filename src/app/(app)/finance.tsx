// 城市金融页面

import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { BenchmarkBar, DossierCode, HairlineRule, SealBadge, TickScale } from '@/components/DetailDecor';
import { useGame } from '@/ctx/GameContext';
import { applyLoan, establishInvestGroup, getOrCreateFinance, repayLoan, startInvestment } from '@/db/gameApi';
import type { CityFinance, InvestmentRecord, LoanRecord } from '@/types/game';
import { C, F, SHADOW } from '@/lib/ds';
import { gameDaysToDate, INVEST_TEMPLATES, LOAN_TEMPLATES } from '@/types/game';

type Tab = 'overview' | 'loan' | 'invest';

function StatRow({ label, value, color }: { label: string; value: string; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f0f0f0' }}>
      <Text style={{ fontSize: 12, color: '#555' }}>{label}</Text>
      <Text style={{ fontSize: 12, fontWeight: '700', color: color ?? '#222', fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  );
}

export default function FinancePage() {
  const router = useRouter();
  const { save, updateGameSave, refreshSave } = useGame();
  const [tab, setTab] = useState<Tab>('overview');
  const [finance, setFinance] = useState<CityFinance | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');
  const [actionOk, setActionOk] = useState(false);
  const [acting, setActing] = useState(false);
  const [repayingId, setRepayingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!save) return;
    setLoading(true);
    try {
      const f = await getOrCreateFinance(save.id, save.userId);
      setFinance(f);
    } catch {
      // 保持上次数据
    } finally {
      setLoading(false);
    }
  }, [save]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  if (!save) return null;

  const handleLoan = async (idx: number) => {
    if (!save || !finance) return;
    const tpl = LOAN_TEMPLATES[idx];
    if (!tpl) return;
    setActing(true);
    setActionMsg('');
    const loan: LoanRecord = {
      id: `loan_${Date.now()}`,
      amount: tpl.amount,
      rate: tpl.rateYearly,
      startDay: save.gameDays,
      dueDay: save.gameDays + tpl.durationDays,
      // 等额还款：月供 = 月息 + 本金/期数（期数统一用 durationDays/30）
      monthlyPay: Math.round((tpl.amount * tpl.rateYearly / 12 + tpl.amount / (tpl.durationDays / 30)) * 10) / 10,
      status: 'active',
    };
    const ok = await applyLoan(save.id, loan);
    if (ok) {
      await updateGameSave({ fundBalance: save.fundBalance + tpl.amount });
      await load();
      await refreshSave();
      setActionMsg(`成功获得 ${tpl.amount} 万元贷款`);
      setActionOk(true);
    } else {
      setActionMsg('申请失败，请重试');
      setActionOk(false);
    }
    setActing(false);
  };

  const handleRepayLoan = async (loanId: string) => {
    if (!save) return;
    setRepayingId(loanId);
    setActionMsg('');
    const res = await repayLoan(save.id, loanId, save.gameDays);
    if (res.ok) {
      await updateGameSave({ fundBalance: res.balanceAfter });
      await load();
      await refreshSave();
      setActionMsg(`已结清贷款本金 ${res.amount.toLocaleString()} 万元，未偿债务同步更新`);
      setActionOk(true);
    } else {
      setActionMsg(res.error || '提前结清失败，请重试');
      setActionOk(false);
    }
    setRepayingId(null);
  };

  const handleInvest = async (idx: number) => {
    if (!save || !finance) return;
    const tpl = INVEST_TEMPLATES[idx];
    if (!tpl) return;
    if ((finance.fundBalance) < tpl.amount) {
      setActionMsg(`资金不足，需 ${tpl.amount} 万元`);
      setActionOk(false);
      return;
    }
    if (finance.investGroupEstDay == null) {
      setActionMsg('请先成立城市投资集团');
      setActionOk(false);
      return;
    }
    setActing(true);
    setActionMsg('');
    const inv: InvestmentRecord = {
      id: `inv_${Date.now()}`,
      name: tpl.name,
      amount: tpl.amount,
      startDay: save.gameDays,
      endDay: save.gameDays + tpl.durationDays,
      effectType: tpl.effectType,
      effectValue: tpl.effectValue,
      status: 'running',
    };
    const ok = await startInvestment(save.id, inv);
    if (ok) {
      await updateGameSave({ fundBalance: Math.max(0, save.fundBalance - tpl.amount) });
      await load();
      await refreshSave();
      setActionMsg(`${tpl.name} 已启动`);
      setActionOk(true);
    } else {
      setActionMsg('投资失败，请重试');
      setActionOk(false);
    }
    setActing(false);
  };

  const handleEstablishGroup = async () => {
    if (!save || !finance) return;
    if (finance.investGroupEstDay != null) return;
    setActing(true);
    const ok = await establishInvestGroup(save.id, save.gameDays);
    if (ok) { await load(); setActionMsg('投资集团已成立，可在全国范围开展投资'); setActionOk(true); }
    else { setActionMsg('成立失败，请重试'); setActionOk(false); }
    setActing(false);
  };

  const TABS: { key: Tab; label: string }[] = [
    { key: 'overview', label: '资金概览' },
    { key: 'loan',     label: '银行贷款' },
    { key: 'invest',   label: '招商投资' },
  ];

  const activeLoans  = finance?.loans.filter(l => l.status === 'active') ?? [];
  const runningInvs  = finance?.investments.filter(i => i.status === 'running') ?? [];
  const doneInvs     = finance?.investments.filter(i => i.status === 'done') ?? [];
  const totalRealizedProfit = doneInvs.reduce((acc, inv) => acc + (inv.profit ?? 0), 0);
  const ledgerRows = finance?.ledger ?? [];
  const ledgerInTotal = ledgerRows.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0);
  const ledgerOutTotal = ledgerRows.filter(r => r.amount < 0).reduce((s, r) => s - r.amount, 0);

  // 计算在运投资预计总盈利（基于profitRate）
  const totalEstimatedProfit = runningInvs.reduce((acc, inv) => {
    const tpl = INVEST_TEMPLATES.find(t => t.name === inv.name);
    if (!tpl) return acc;
    const durationYears = tpl.durationDays / 365;
    return acc + Math.round(inv.amount * tpl.profitRate * durationYears);
  }, 0);

  // 月均资金收入（贷款利息成本）
  const monthlyLoanCost = activeLoans.reduce((acc, l) => acc + l.monthlyPay, 0);

  const rankLevel = save?.rankLevel ?? 1;
  const isNationalScope = rankLevel >= 12;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <ArchiveHeader
        eyebrow={isNationalScope ? 'NATIONAL FINANCE' : 'CITY FINANCE'}
        title={isNationalScope ? '国家金融投资' : '城市金融'}
        subtitle={`${save?.rankName ?? ''} · ${isNationalScope ? '全国范围' : save?.cityName} · ${gameDaysToDate(save?.gameDays ?? 0)}`}
        code={`金档〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String(activeLoans.length + runningInvs.length).padStart(3, '0')}号`}
        level={isNationalScope ? '机要' : '内部'}
        seal={isNationalScope ? '国家金库' : '财政印鉴'}
        watermark="金库"
        onBack={() => router.back()}
        right={
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>可用资金</Text>
            <Text style={{ color: '#F0F4FA', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>
              {(finance?.fundBalance ?? 0).toLocaleString()} 万
            </Text>
          </View>
        }
      />

      {isNationalScope && (
        <View style={{ backgroundColor: C.primary, paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ fontSize: 14 }}>🏦</Text>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700', flex: 1 }}>国家级金融调控 · 覆盖全国所有城市</Text>
          <View style={{ backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text style={{ color: '#fff', fontSize: 9 }}>全国</Text>
          </View>
        </View>
      )}

      {/* Tab */}
      <View style={{ flexDirection: 'row', backgroundColor: '#fff', borderBottomWidth: 1, borderColor: '#D1D1CF' }}>
        {TABS.map(t => (
          <Pressable
            key={t.key}
            onPress={() => { setTab(t.key); setActionMsg(''); }}
            style={{ flex: 1, paddingVertical: 12, alignItems: 'center', borderBottomWidth: 2, borderColor: tab === t.key ? '#A62121' : 'transparent' }}
          >
            <Text style={{ fontSize: 13, color: tab === t.key ? '#A62121' : '#888', fontWeight: tab === t.key ? '700' : '400' }}>{t.label}</Text>
          </Pressable>
        ))}
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#1D3B5E" />
        </View>
      ) : (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 14 }}>
          {/* 消息提示 */}
          {actionMsg ? (
            <View style={{ backgroundColor: actionOk ? '#f0faf3' : '#fff5f5', borderWidth: 1, borderColor: actionOk ? '#2a7a3b' : '#A62121', padding: 10 }}>
              <Text style={{ fontSize: 12, color: actionOk ? '#2a7a3b' : '#A62121' }}>{actionMsg}</Text>
            </View>
          ) : null}

          {/* 概览 */}
          {tab === 'overview' && (
            <>
              {/* 资金主卡 */}
              <View style={{ backgroundColor: '#1D2D44', padding: 16 }}>
                <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>
                  {isNationalScope ? '国家可调配资金' : '城市可用资金'}
                </Text>
                <Text style={{ color: '#fff', fontSize: 28, fontWeight: '700', marginTop: 4, fontVariant: ['tabular-nums'] }}>
                  {(finance?.fundBalance ?? 0).toLocaleString()} <Text style={{ fontSize: 13, fontWeight: '400' }}>万元</Text>
                </Text>
                <View style={{ flexDirection: 'row', gap: 20, marginTop: 10 }}>
                  <View>
                    <Text style={{ color: '#a0b4cc', fontSize: 9 }}>月贷款支出</Text>
                    <Text style={{ color: '#FF8A80', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                      -{monthlyLoanCost.toFixed(0)} 万
                    </Text>
                  </View>
                  <View>
                    <Text style={{ color: '#a0b4cc', fontSize: 9 }}>在运投资预计盈利</Text>
                    <Text style={{ color: '#69F0AE', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                      +{totalEstimatedProfit.toLocaleString()} 万
                    </Text>
                  </View>
                  <View>
                    <Text style={{ color: '#a0b4cc', fontSize: 9 }}>税收指数</Text>
                    <Text style={{ color: '#69F0AE', fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                      {save.taxRevenue ?? 0}
                    </Text>
                  </View>
                </View>
              </View>

              {/* 财务状况 */}
              <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>财务状况</Text>
                <StatRow label="可用资金余额" value={`${(finance?.fundBalance ?? 0).toLocaleString()} 万元`} color="#1D3B5E" />
                <StatRow label="未偿还贷款" value={`${(finance?.debtTotal ?? 0).toLocaleString()} 万元`} color={((finance?.debtTotal ?? 0) > 0) ? '#A62121' : '#888'} />
                <StatRow label="活跃贷款数" value={`${activeLoans.length} 笔`} />
                <StatRow label="在运投资项目" value={`${runningInvs.length} 项`} color="#2a7a3b" />
                <StatRow label="已完成投资" value={`${doneInvs.length} 项`} color="#888" />
                <StatRow label="城市税收指数" value={`${save.taxRevenue ?? 0} 点`} color="#1D3B5E" />
                <StatRow label="投资集团" value={finance?.investGroupEstDay != null ? `✓ 已成立（第${finance.investGroupEstDay}天）` : '未成立'} color={finance?.investGroupEstDay != null ? '#2a7a3b' : '#888'} />
              </View>

              {/* 投资盈利明细 */}
              {runningInvs.length > 0 && (
                <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                  <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>📈 投资盈利预测</Text>
                  {runningInvs.map(inv => {
                    const tpl = INVEST_TEMPLATES.find(t => t.name === inv.name);
                    const profitRate = tpl?.profitRate ?? 0.10;
                    const durationYears = tpl ? tpl.durationDays / 365 : 1;
                    const estProfit = Math.round(inv.amount * profitRate * durationYears);
                    return (
                      <View key={inv.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f0f0f0' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 }}>
                          <Text style={{ fontSize: 12, fontWeight: '600', color: '#222' }}>{inv.name}</Text>
                          <Text style={{ fontSize: 12, color: '#2a7a3b', fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                            预计盈利 +{estProfit.toLocaleString()} 万
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={{ fontSize: 11, color: '#888' }}>
                            投入 {inv.amount.toLocaleString()} 万　年化 {((profitRate) * 100).toFixed(0)}%
                          </Text>
                          <Text style={{ fontSize: 11, color: '#888' }}>到期 {gameDaysToDate(inv.endDay)}</Text>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
                          <View style={{ flex: 1 }}>
                            <TickScale
                              value={Math.max(0, Math.min(100, ((save.gameDays - inv.startDay) / Math.max(1, inv.endDay - inv.startDay)) * 100))}
                              color={C.success} ticks={10}
                            />
                          </View>
                          <Text style={{ fontSize: F.xs, color: C.success, fontWeight: F.bold }}>
                            累计收益 +{(inv.profit ?? 0).toFixed(1)} 万
                          </Text>
                        </View>
                      </View>
                    );
                  })}
                  <View style={{ marginTop: 8, backgroundColor: '#f0faf3', padding: 10 }}>
                    <Text style={{ fontSize: 11, color: '#2a7a3b' }}>
                      合计预期盈利：<Text style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>+{totalEstimatedProfit.toLocaleString()} 万元</Text>
                    </Text>
                  </View>
                </View>
              )}

              {/* 已到期投资兑现明细 */}
              {doneInvs.length > 0 && (
                <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 14, ...SHADOW.xs }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <Text style={{ fontSize: 11, color: C.navy, fontWeight: F.bold, letterSpacing: F.wider }}>已兑现投资</Text>
                    <SealBadge label={`累计收益 +${totalRealizedProfit.toFixed(1)} 万`} tone="success" />
                  </View>
                  <HairlineRule />
                  {doneInvs.slice(0, 6).map(inv => (
                    <View key={inv.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: 1, borderColor: C.divider }}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: F.base, color: C.text, fontWeight: F.medium }}>{inv.name}</Text>
                        <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 2 }}>
                          投入 {inv.amount.toLocaleString()} 万 · 到期 {gameDaysToDate(inv.endDay)}
                        </Text>
                      </View>
                      <Text style={{ fontSize: F.base, color: C.success, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>
                        累计收益 +{(inv.profit ?? 0).toFixed(1)} 万
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* 贷款还款计划 */}
              {activeLoans.length > 0 && (
                <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                  <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>💳 贷款还款计划</Text>
                  {activeLoans.map(l => (
                    <View key={l.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f0f0f0' }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                        <Text style={{ fontSize: 12, color: '#333' }}>本金 <Text style={{ fontWeight: '700' }}>{l.amount.toLocaleString()} 万元</Text></Text>
                        <Text style={{ fontSize: 11, color: '#A62121', fontWeight: '700' }}>月供 {l.monthlyPay.toFixed(1)} 万元</Text>
                      </View>
                      <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>
                        到期：{gameDaysToDate(l.dueDay)}　年利率：{(l.rate * 100).toFixed(1)}%
                      </Text>
                      <Pressable
                        onPress={() => void handleRepayLoan(l.id)}
                        disabled={repayingId === l.id || (save.fundBalance ?? 0) < l.amount}
                        style={{
                          alignSelf: 'flex-start', marginTop: 8, paddingHorizontal: 10, paddingVertical: 5,
                          backgroundColor: (save.fundBalance ?? 0) >= l.amount ? C.navy : C.borderLight,
                          borderWidth: 1, borderColor: (save.fundBalance ?? 0) >= l.amount ? C.navy : C.border,
                        }}
                      >
                        <Text style={{ color: (save.fundBalance ?? 0) >= l.amount ? '#fff' : C.textMuted, fontSize: F.xs, fontWeight: F.bold }}>
                          {repayingId === l.id ? '结清中…' : (save.fundBalance ?? 0) >= l.amount ? `提前结清本金 ${l.amount.toLocaleString()} 万` : `余额不足（需 ${l.amount.toLocaleString()} 万）`}
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                  <View style={{ marginTop: 8, backgroundColor: '#fff5f5', padding: 10 }}>
                    <Text style={{ fontSize: 11, color: '#A62121' }}>
                      每月总还款：<Text style={{ fontWeight: '700', fontVariant: ['tabular-nums'] }}>{monthlyLoanCost.toFixed(1)} 万元</Text>
                    </Text>
                  </View>
                </View>
              )}

              {/* 资金流水台账 */}
              <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 14, ...SHADOW.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text style={{ fontSize: 11, color: C.navy, fontWeight: F.bold, letterSpacing: F.wider }}>资金流水台账</Text>
                  <SealBadge label={`${ledgerRows.length} 笔留痕`} tone="gold" />
                </View>
                <DossierCode code={`金流〔${gameDaysToDate(save.gameDays)}〕`} level="内部" />
                <HairlineRule />
                <View style={{ backgroundColor: C.navyPale, paddingHorizontal: 10, paddingVertical: 6, marginBottom: 4 }}>
                  <BenchmarkBar value={ledgerInTotal} target={Math.max(1, ledgerInTotal)} color={C.success} label={`收支结构 · 入账 +${ledgerInTotal.toFixed(1)} 万 / 支出 -${ledgerOutTotal.toFixed(1)} 万`} />
                </View>
                {ledgerRows.length === 0 ? (
                  <Text style={{ fontSize: F.sm, color: C.textMuted, paddingVertical: 8 }}>暂无收支流水，办理贷款、投资或施政后自动记账</Text>
                ) : (
                  ledgerRows.slice(0, 8).map(row => (
                    <View key={row.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderBottomWidth: 1, borderColor: C.divider }}>
                      <View style={{ width: 4, height: 22, backgroundColor: row.amount >= 0 ? C.success : C.primary, marginRight: 8 }} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: F.base, color: C.text, fontWeight: F.medium }}>{row.title}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                          <View style={{
                            borderWidth: 1,
                            borderColor: row.category === 'current' ? C.navy : C.gold,
                            backgroundColor: row.category === 'current' ? C.navyPale : C.goldLight,
                            paddingHorizontal: 4, paddingVertical: 0,
                          }}>
                            <Text style={{ fontSize: F.xs, color: row.category === 'current' ? C.navy : '#9B6B2E', fontWeight: F.bold }}>
                              {row.category === 'current' ? '经常' : '专项'}
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            <Text style={{ fontSize: F.xs, color: C.textMuted }}>
                              第 {row.day} 天 · 记账后余额 {row.balanceAfter.toLocaleString()} 万
                            </Text>
                            <View style={{ backgroundColor: row.category === 'current' ? C.navyPale : C.goldLight, paddingHorizontal: 4, paddingVertical: 1 }}>
                              <Text style={{ fontSize: F.xs, color: row.category === 'current' ? C.navy : '#8B632B', fontWeight: F.bold }}>
                                {row.category === 'current' ? '经常' : '专项'}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                      <Text style={{ fontSize: F.base, fontWeight: F.bold, color: row.amount >= 0 ? C.success : C.primary, fontVariant: ['tabular-nums'] }}>
                        {row.amount >= 0 ? '+' : ''}{row.amount.toFixed(1)} 万
                      </Text>
                    </View>
                  ))
                )}
                <Text style={{ fontSize: F.xs, color: C.textMuted, marginTop: 8, textAlign: 'right' }}>
                  {ledgerRows.length > 8 ? '仅显示最近 8 笔 · ' : ''}完整台账请见「城市财政总览 → 资金流水」
                </Text>
              </View>
            </>
          )}

          {/* 银行贷款 */}
          {tab === 'loan' && (
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
              <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 12 }}>
                {isNationalScope ? '可申请国家专项债券/主权债务' : '可申请政策性贷款'}
              </Text>
              {LOAN_TEMPLATES.map((tpl, i) => (
                <View key={i} style={{ borderWidth: 1, borderColor: '#D1D1CF', padding: 12, marginBottom: 10, backgroundColor: '#fafafa' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44', marginBottom: 4 }}>{tpl.name}</Text>
                  <Text style={{ fontSize: 11, color: '#888', marginBottom: 8 }}>{tpl.desc}</Text>
                  <View style={{ flexDirection: 'row', gap: 16, marginBottom: 10 }}>
                    <Text style={{ fontSize: 11, color: '#333' }}>额度 <Text style={{ fontWeight: '700' }}>{tpl.amount.toLocaleString()} 万</Text></Text>
                    <Text style={{ fontSize: 11, color: '#333' }}>利率 <Text style={{ fontWeight: '700' }}>{(tpl.rateYearly * 100).toFixed(1)}%</Text></Text>
                    <Text style={{ fontSize: 11, color: '#333' }}>期限 <Text style={{ fontWeight: '700' }}>{Math.round(tpl.durationDays / 365)} 年</Text></Text>
                  </View>
                  <Pressable
                    onPress={() => void handleLoan(i)}
                    disabled={acting}
                    style={{ backgroundColor: '#1D2D44', padding: 10, alignItems: 'center' }}
                  >
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>申请贷款</Text>
                  </Pressable>
                </View>
              ))}
              <Text style={{ fontSize: 11, color: '#888', lineHeight: 18, marginTop: 4 }}>
                注意：贷款需按月偿还，逾期将降低考评等级和政绩值
              </Text>
            </View>
          )}

          {/* 招商投资 */}
          {tab === 'invest' && (
            <>
              {finance?.investGroupEstDay == null ? (
                <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 16, alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontSize: 14, color: '#333', fontWeight: '700' }}>
                    {isNationalScope ? '成立国家战略投资基金' : '成立城市投资集团'}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#888', textAlign: 'center' }}>
                    {isNationalScope
                      ? '成立国家战略投资基金后，可在全国范围开展重大投资布局，定期获得GDP和营商环境指数收益'
                      : '成立城市投资集团后，可开展招商引资项目，定期获得GDP和营商环境指数收益'}
                  </Text>
                  <Pressable onPress={() => void handleEstablishGroup()} disabled={acting} style={{ backgroundColor: '#A62121', paddingHorizontal: 24, paddingVertical: 12, marginTop: 4 }}>
                    <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>立即成立</Text>
                  </Pressable>
                </View>
              ) : (
                <>
                  <View style={{ backgroundColor: '#2a7a3b', padding: 12 }}>
                    <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
                      {isNationalScope ? '国家战略投资基金' : '城市投资集团'}　成立于 {gameDaysToDate(finance.investGroupEstDay)}
                    </Text>
                    <Text style={{ color: '#c8f0d0', fontSize: 11, marginTop: 3 }}>在运项目 {runningInvs.length} 项　可用资金 {finance.fundBalance.toLocaleString()} 万元</Text>
                  </View>
                  <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                    <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 12 }}>招商引资项目</Text>
                    {INVEST_TEMPLATES.map((tpl, i) => {
                      const durationYears = tpl.durationDays / 365;
                      const estProfit = Math.round(tpl.amount * tpl.profitRate * durationYears);
                      const roi = (tpl.profitRate * durationYears * 100).toFixed(0);
                      const isRunning = runningInvs.some(r => r.name === tpl.name);
                      const canAfford = (finance?.fundBalance ?? 0) >= tpl.amount;
                      return (
                        <View key={i} style={{ borderWidth: 1, borderColor: isRunning ? '#c8e6c9' : '#D1D1CF', padding: 12, marginBottom: 10, backgroundColor: isRunning ? '#f0faf3' : '#fafafa' }}>
                          {isRunning && (
                            <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 8, paddingVertical: 2, alignSelf: 'flex-start', marginBottom: 6 }}>
                              <Text style={{ fontSize: 9, color: '#fff', fontWeight: '700' }}>进行中</Text>
                            </View>
                          )}
                          <Text style={{ fontSize: 13, fontWeight: '700', color: '#222', marginBottom: 4 }}>{tpl.name}</Text>
                          <Text style={{ fontSize: 11, color: '#888', marginBottom: 8 }}>{tpl.desc}</Text>
                          {/* 投资数据行 */}
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
                            <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 10, paddingVertical: 5 }}>
                              <Text style={{ fontSize: 9, color: '#888' }}>投入资金</Text>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#A62121', fontVariant: ['tabular-nums'] }}>{tpl.amount.toLocaleString()} 万</Text>
                            </View>
                            <View style={{ backgroundColor: '#F0F4F8', paddingHorizontal: 10, paddingVertical: 5 }}>
                              <Text style={{ fontSize: 9, color: '#888' }}>投资周期</Text>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{Math.round(tpl.durationDays / 30)} 个月</Text>
                            </View>
                            <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 10, paddingVertical: 5 }}>
                              <Text style={{ fontSize: 9, color: '#888' }}>年化盈利率</Text>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#2a7a3b' }}>{(tpl.profitRate * 100).toFixed(0)}%</Text>
                            </View>
                            <View style={{ backgroundColor: '#e8f5e9', paddingHorizontal: 10, paddingVertical: 5 }}>
                              <Text style={{ fontSize: 9, color: '#888' }}>预计盈利</Text>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#2a7a3b', fontVariant: ['tabular-nums'] }}>+{estProfit.toLocaleString()} 万</Text>
                            </View>
                            <View style={{ backgroundColor: '#FFF9E6', paddingHorizontal: 10, paddingVertical: 5 }}>
                              <Text style={{ fontSize: 9, color: '#888' }}>ROI</Text>
                              <Text style={{ fontSize: 12, fontWeight: '700', color: '#7A5C00' }}>{roi}%</Text>
                            </View>
                          </View>
                          {/* 城市效益 */}
                          <Text style={{ fontSize: 10, color: '#888', marginBottom: 8 }}>
                            到期城市效益：
                            <Text style={{ color: '#1D2D44', fontWeight: '600' }}>
                              {tpl.effectType === 'gdp' ? 'GDP' : tpl.effectType === 'business' ? '营商' : tpl.effectType === 'livelihood' ? '民生' : '生态'} +{tpl.effectValue} 点
                            </Text>
                          </Text>
                          <Pressable
                            onPress={() => void handleInvest(i)}
                            disabled={acting || !canAfford || isRunning}
                            style={{ backgroundColor: isRunning ? '#ccc' : canAfford ? '#1D2D44' : '#ccc', padding: 10, alignItems: 'center' }}
                          >
                            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>
                              {isRunning ? '项目进行中' : canAfford ? '启动投资项目' : `资金不足（差 ${(tpl.amount - (finance?.fundBalance ?? 0)).toLocaleString()} 万）`}
                            </Text>
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                  {runningInvs.length > 0 && (
                    <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#D1D1CF', padding: 14 }}>
                      <Text style={{ fontSize: 11, color: '#888', letterSpacing: 2, marginBottom: 8 }}>在运项目</Text>
                      {runningInvs.map(inv => (
                        <View key={inv.id} style={{ paddingVertical: 8, borderBottomWidth: 1, borderColor: '#f0f0f0' }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={{ fontSize: 12, color: '#333', fontWeight: '600' }}>{inv.name}</Text>
                            <Text style={{ fontSize: 11, color: '#2a7a3b' }}>到期+{inv.effectValue}点</Text>
                          </View>
                          <Text style={{ fontSize: 11, color: '#888', marginTop: 2 }}>到期：{gameDaysToDate(inv.endDay)}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </>
              )}
            </>
          )}

          {acting && <ActivityIndicator color="#1D3B5E" />}
        </ScrollView>
      )}
    </View>
  );
}
