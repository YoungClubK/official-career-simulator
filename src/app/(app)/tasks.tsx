// 上司任务页面

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { SealBadge, StatusPulse, TickScale } from '@/components/DetailDecor';
import { C } from '@/lib/ds';
import { useGame } from '@/ctx/GameContext';
import { addNewTask, completeTask, getBossTasks, postponeTask } from '@/db/gameApi';
import type { BossTask } from '@/types/game';
import { gameDaysToDate } from '@/types/game';

const TASK_TYPE_LABEL: Record<string, string> = {
  merit: '政绩考核',
  city: '城市发展',
  security: '治安整治',
};

// 三上司显示名称（bossLevel 1/2/3 对应直属/二级/三级）
function getBossLevelInfo(level: number, save: { bossName: string; boss2Name: string; boss3Name: string; bossFavor: number; boss2Favor: number; boss3Favor: number }) {
  if (level === 2) return { label: '二级上司', name: save.boss2Name, favor: save.boss2Favor, color: '#1D2D44' };
  if (level === 3) return { label: '三级上司', name: save.boss3Name, favor: save.boss3Favor, color: '#7a5c2a' };
  return { label: '直属上司', name: save.bossName, favor: save.bossFavor, color: '#A62121' };
}

function getTaskProgress(task: BossTask, save: { cityGdp: number; cityLivelihood: number; cityBusiness: number; securityIndex: number; meritPoints: number }): number {
  switch (task.taskType) {
    case 'city':
      if (task.title.includes('GDP')) return save.cityGdp;
      if (task.title.includes('民生')) return save.cityLivelihood;
      if (task.title.includes('营商')) return save.cityBusiness;
      return (save.cityGdp + save.cityLivelihood + save.cityBusiness) / 3;
    case 'security': return save.securityIndex;
    case 'merit': return Math.min(task.targetValue, save.meritPoints);
    default: return 0;
  }
}

function isTaskComplete(task: BossTask, save: { cityGdp: number; cityLivelihood: number; cityBusiness: number; securityIndex: number; meritPoints: number }): boolean {
  return getTaskProgress(task, save) >= task.targetValue;
}

// 进度条颜色：红=紧急(<25%)，橙=告警(25~60%)，绿=良好(≥60%)
function progressColor(pct: number): string {
  if (pct < 25) return '#A62121';
  if (pct < 60) return '#e67e22';
  return '#2a7a3b';
}

// 任务是否紧急：剩余天数<90天
function isUrgent(task: BossTask, gameDays: number) {
  return task.deadlineDays - gameDays < 90 && task.status === 'active';
}

export default function TasksScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();
  const [tasks, setTasks] = useState<BossTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [feedbackOk, setFeedbackOk] = useState(true);
  const [showHistory, setShowHistory] = useState(false);
  const [postponingId, setPostponingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!save) return;
      setLoading(true);
      getBossTasks(save.id).then(data => {
        setTasks(data);
      }).catch(() => {}).finally(() => setLoading(false));
    }, [save?.id])
  );

  const showFeedback = (msg: string, ok = true) => {
    setFeedback(msg);
    setFeedbackOk(ok);
    setTimeout(() => setFeedback(''), 3500);
  };

  const handleComplete = async (task: BossTask) => {
    if (!save) return;
    if (!isTaskComplete(task, save)) {
      showFeedback('任务条件尚未达成，请继续努力！', false);
      return;
    }
    await completeTask(task.id);
    const favField = task.bossLevel === 2 ? { boss2Favor: Math.min(100, save.boss2Favor + task.rewardFavor) }
      : task.bossLevel === 3 ? { boss3Favor: Math.min(100, save.boss3Favor + task.rewardFavor) }
      : { bossFavor: Math.min(100, save.bossFavor + task.rewardFavor) };
    await updateGameSave({ meritPoints: save.meritPoints + task.rewardMerit, ...favField });
    showFeedback(`✓ 任务完成！获得政绩+${task.rewardMerit}，好感+${task.rewardFavor}`, true);
    getBossTasks(save.id).then(setTasks);
  };

  const handlePostpone = async (task: BossTask) => {
    if (!save) return;
    if (task.isPostponed) {
      showFeedback('已申请过延期，不可重复申请', false);
      return;
    }
    if (save.meritPoints < 10) {
      showFeedback('申请减负需消耗10政绩（当前不足）', false);
      return;
    }
    setPostponingId(task.id);
    try {
      const ok = await postponeTask(task.id, 30);
      if (ok) {
        await updateGameSave({ meritPoints: save.meritPoints - 10 });
        showFeedback('减负申请已通过，任务期限延长30天', true);
        getBossTasks(save.id).then(setTasks);
      } else {
        showFeedback('申请失败，请重试', false);
      }
    } catch {
      showFeedback('申请失败，请重试', false);
    } finally {
      setPostponingId(null);
    }
  };

  const handleRequestNewTask = async () => {
    if (!save) return;
    const activeTasks = tasks.filter(t => t.status === 'active');
    if (activeTasks.length >= 5) {
      showFeedback('当前任务过多，请先完成现有任务', false);
      return;
    }
    await addNewTask(save.id, save.userId, save.gameDays);
    getBossTasks(save.id).then(setTasks);
    showFeedback('上司已下达新任务', true);
  };

  const activeTasks = tasks.filter(t => t.status === 'active');
  const completedTasks = tasks.filter(t => t.status === 'completed');

  // 按上司等级分组
  const boss1Tasks = activeTasks.filter(t => t.bossLevel === 1);
  const boss2Tasks = activeTasks.filter(t => t.bossLevel === 2);
  const boss3Tasks = activeTasks.filter(t => t.bossLevel === 3);
  const groups = [
    { level: 1, tasks: boss1Tasks },
    { level: 2, tasks: boss2Tasks },
    { level: 3, tasks: boss3Tasks },
  ].filter(g => g.tasks.length > 0);

  const renderTask = (task: BossTask) => {
    if (!save) return null;
    const canComplete = isTaskComplete(task, save);
    const rawProgress = getTaskProgress(task, save);
    const pct = Math.min(100, (rawProgress / task.targetValue) * 100);
    const pctNum = Math.min(100, Math.round((rawProgress / task.targetValue) * 100));
    const barColor = progressColor(pctNum);
    const urgent = isUrgent(task, save.gameDays);
    const remainDays = task.deadlineDays - save.gameDays;

    return (
      <View key={task.id} style={{
        backgroundColor: '#fff',
        borderRadius: 10,
        borderWidth: 1,
        borderColor: urgent ? '#FFCDD2' : '#E8E8E2',
        borderLeftWidth: 4,
        borderLeftColor: urgent ? '#A62121' : canComplete ? '#2a7a3b' : '#1D2D44',
        padding: 14,
        marginBottom: 10,
        shadowColor: '#1D2D44',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 4,
        elevation: 2,
      }}>
        {/* 顶部标签行 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 8, flexWrap: 'wrap' }}>
          <View style={{
            backgroundColor: '#1D2D44' + '18', borderWidth: 1, borderColor: '#1D2D44' + '40',
            paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4,
          }}>
            <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '700', letterSpacing: 0.4 }}>{TASK_TYPE_LABEL[task.taskType] ?? task.taskType}</Text>
          </View>
          {urgent && (
            <View style={{ backgroundColor: '#A62121', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4 }}>
              <Text style={{ fontSize: 9, color: '#fff', fontWeight: '700', letterSpacing: 0.4 }}>紧急</Text>
            </View>
          )}
          {canComplete && (
            <View style={{ backgroundColor: '#2a7a3b', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4 }}>
              <Text style={{ fontSize: 9, color: '#fff', fontWeight: '700', letterSpacing: 0.4 }}>可领取</Text>
            </View>
          )}
          {task.isPostponed && (
            <View style={{
              borderWidth: 1, borderColor: '#e67e22' + '60', backgroundColor: '#e67e22' + '15',
              paddingHorizontal: 7, paddingVertical: 3, borderRadius: 4,
            }}>
              <Text style={{ fontSize: 9, color: '#e67e22', fontWeight: '600' }}>已申请延期</Text>
            </View>
          )}
          <Text style={{ fontSize: 10, color: remainDays < 90 ? '#A62121' : '#aaa', marginLeft: 'auto' }}>
            剩 {remainDays} 天
          </Text>
          {urgent && <SealBadge label="督办" tone="primary" />}
        </View>

        <Text style={{ fontSize: 14, fontWeight: '700', color: '#1A1A1A', marginBottom: 4, letterSpacing: 0.2 }}>{task.title}</Text>
        <Text style={{ fontSize: 11, color: '#666', lineHeight: 18, marginBottom: 10 }}>{task.description}</Text>

        {/* 进度条 */}
        <View style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
            <Text style={{ fontSize: 10, color: '#999' }}>完成进度</Text>
            <Text style={{ fontSize: 11, color: barColor, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {rawProgress.toFixed(0)} / {task.targetValue}
              <Text style={{ fontSize: 10, color: barColor + 'CC' }}>  {pctNum}%</Text>
            </Text>
          </View>
          <View style={{ height: 6, backgroundColor: '#EDEBE6', borderRadius: 3, overflow: 'hidden' }}>
            <View style={{ height: 6, width: `${pctNum}%` as `${number}%`, backgroundColor: barColor, borderRadius: 3 }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5 }}>
            <TickScale value={pctNum} color={barColor} ticks={10} />
            {canComplete
              ? <StatusPulse color={C.success} label="可结项" size={5} />
              : urgent ? <StatusPulse color={C.primary} label="督办中" size={5} /> : null}
          </View>
        </View>

        {/* 奖励 + 操作行 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{
            flexDirection: 'row', gap: 10, flex: 1,
            backgroundColor: '#F7F6F2', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 6,
          }}>
            <Text style={{ fontSize: 10, color: '#888' }}>
              政绩 <Text style={{ color: '#A62121', fontWeight: '700' }}>+{task.rewardMerit}</Text>
            </Text>
            <Text style={{ fontSize: 10, color: '#888' }}>
              好感 <Text style={{ color: '#1D2D44', fontWeight: '700' }}>+{task.rewardFavor}</Text>
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Pressable
              onPress={() => void handlePostpone(task)}
              disabled={task.isPostponed || postponingId === task.id}
              style={{
                paddingHorizontal: 10, paddingVertical: 7,
                borderWidth: 1, borderRadius: 6,
                borderColor: task.isPostponed ? '#DDD' : '#e67e22',
                backgroundColor: task.isPostponed ? '#F7F6F2' : '#fff',
              }}
            >
              <Text style={{ fontSize: 10, color: task.isPostponed ? '#CCC' : '#e67e22', fontWeight: '600' }}>
                {postponingId === task.id ? '…' : task.isPostponed ? '已延期' : '减负-10'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleComplete(task)}
              style={{
                paddingHorizontal: 14, paddingVertical: 7, borderRadius: 6,
                backgroundColor: canComplete ? '#2a7a3b' : '#D0CEC9',
              }}
            >
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 0.5 }}>
                {canComplete ? '领取奖励' : '未达成'}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  };

  const pct = (n: number) => 0; void pct;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D2D44" />

      {/* 页头 */}
      <View style={{
        backgroundColor: '#1D2D44',
        paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.10)',
        shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 8, elevation: 4,
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable onPress={() => router.back()} style={{
            width: 32, height: 32, borderRadius: 16,
            backgroundColor: 'rgba(255,255,255,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)',
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Text style={{ color: '#fff', fontSize: 20, lineHeight: 24, marginTop: -1 }}>‹</Text>
          </Pressable>
          <View>
            <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 9, letterSpacing: 2, textTransform: 'uppercase' }}>TASKS</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 0.8 }}>上司任务</Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 9 }}>{save?.rankName}</Text>
          <Pressable onPress={() => void handleRequestNewTask()} style={{
            backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 6,
            paddingHorizontal: 10, paddingVertical: 5,
            borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)',
          }}>
            <Text style={{ color: '#ffcdd2', fontSize: 11, fontWeight: '600' }}>+ 申请新任务</Text>
          </Pressable>
        </View>
      </View>

      {/* 三上司好感度概览 */}
      {save && (
        <View style={{
          backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#EBEBEB',
          paddingHorizontal: 4, paddingVertical: 8, flexDirection: 'row',
        }}>
          {[1, 2, 3].map(level => {
            const info = getBossLevelInfo(level, save);
            const fc = info.favor >= 60 ? '#2a7a3b' : info.favor >= 40 ? '#e67e22' : '#A62121';
            return (
              <View key={level} style={{
                flex: 1, alignItems: 'center', paddingVertical: 4,
                borderRightWidth: level < 3 ? 1 : 0, borderRightColor: '#F0F0F0',
              }}>
                <Text style={{ fontSize: 9, color: '#aaa', marginBottom: 2, letterSpacing: 0.5 }}>{info.label}</Text>
                <Text style={{ fontSize: 11, color: info.color, fontWeight: '700' }} numberOfLines={1}>{info.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 2, marginTop: 2 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: fc, fontVariant: ['tabular-nums'] }}>{info.favor}</Text>
                  <Text style={{ fontSize: 9, color: '#aaa' }}>分</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {feedback !== '' && (
        <View style={{
          backgroundColor: feedbackOk ? '#F0FFF4' : '#FFF5F5',
          borderBottomWidth: 1, borderBottomColor: feedbackOk ? '#C8E6C9' : '#FFCDD2',
          paddingHorizontal: 16, paddingVertical: 10,
          flexDirection: 'row', alignItems: 'center', gap: 8,
        }}>
          <Text style={{ fontSize: 14 }}>{feedbackOk ? '✅' : '⚠️'}</Text>
          <Text style={{ color: feedbackOk ? '#2a7a3b' : '#A62121', fontSize: 12, fontWeight: '600', flex: 1 }}>{feedback}</Text>
        </View>
      )}

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <View style={{
            width: 56, height: 56, borderRadius: 28,
            backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center',
          }}>
            <ActivityIndicator size="small" color="#1D2D44" />
          </View>
          <Text style={{ color: '#aaa', fontSize: 13 }}>加载任务中…</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 32 }} contentInsetAdjustmentBehavior="automatic">
          {activeTasks.length === 0 ? (
            <View style={{ alignItems: 'center', marginTop: 60, gap: 12 }}>
              <View style={{
                width: 72, height: 72, borderRadius: 36,
                backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center',
              }}>
                <Text style={{ fontSize: 32 }}>📋</Text>
              </View>
              <Text style={{ color: '#888', fontSize: 14, fontWeight: '600' }}>暂无进行中的任务</Text>
              <Pressable
                onPress={() => void handleRequestNewTask()}
                style={{
                  backgroundColor: '#1D2D44', borderRadius: 8,
                  paddingHorizontal: 20, paddingVertical: 10,
                }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>申请新任务</Text>
              </Pressable>
            </View>
          ) : (
            groups.map(g => {
              if (!save) return null;
              const info = getBossLevelInfo(g.level, save);
              return (
                <View key={g.level} style={{ marginBottom: 18 }}>
                  {/* 上司分组标题 */}
                  <View style={{
                    flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8,
                    backgroundColor: info.color + '10', borderRadius: 8,
                    paddingHorizontal: 10, paddingVertical: 7,
                    borderLeftWidth: 3, borderLeftColor: info.color,
                  }}>
                    <Text style={{ fontSize: 12, color: info.color, fontWeight: '700', letterSpacing: 0.8, flex: 1 }}>
                      {info.label}：{info.name}
                    </Text>
                    <View style={{
                      backgroundColor: info.color, borderRadius: 10,
                      paddingHorizontal: 8, paddingVertical: 2,
                    }}>
                      <Text style={{ fontSize: 10, color: '#fff', fontWeight: '700' }}>好感 {info.favor}</Text>
                    </View>
                    <Text style={{ fontSize: 10, color: '#aaa' }}>{g.tasks.length}项</Text>
                  </View>
                  {g.tasks.map(renderTask)}
                </View>
              );
            })
          )}

          {/* 已完成任务折叠 */}
          {completedTasks.length > 0 && (
            <View style={{ marginTop: 4 }}>
              <Pressable
                onPress={() => setShowHistory(v => !v)}
                style={{
                  flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                  paddingVertical: 11, paddingHorizontal: 4,
                  borderTopWidth: 1, borderTopColor: '#E8E8E2',
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <View style={{ width: 3, height: 12, backgroundColor: '#aaa', borderRadius: 2 }} />
                  <Text style={{ fontSize: 12, color: '#888', letterSpacing: 0.8 }}>已完成任务历史</Text>
                </View>
                <Text style={{ fontSize: 11, color: '#1D2D44', fontWeight: '600' }}>{showHistory ? '收起 ∧' : `${completedTasks.length}项 ›`}</Text>
              </Pressable>
              {showHistory && completedTasks.map(t => (
                <View key={t.id} style={{
                  flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
                  backgroundColor: '#F7F6F2', borderRadius: 8,
                  borderWidth: 1, borderColor: '#EBEBEB',
                  padding: 12, marginBottom: 6,
                }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, color: '#555', fontWeight: '600' }}>{t.title}</Text>
                    <Text style={{ fontSize: 10, color: '#aaa', marginTop: 2 }}>{TASK_TYPE_LABEL[t.taskType]} · {gameDaysToDate(t.createdDay)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <Text style={{ fontSize: 11, color: '#2a7a3b', fontWeight: '600' }}>+{t.rewardMerit} 政绩</Text>
                    <Text style={{ fontSize: 10, color: '#1D2D44' }}>+{t.rewardFavor} 好感</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

