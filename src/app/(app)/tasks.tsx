// 上司任务页面
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useFocusEffect } from 'expo-router';
import { useGame } from '@/ctx/GameContext';
import { getBossTasks, completeTask, addNewTask, postponeTask } from '@/db/gameApi';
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
        borderWidth: 1,
        borderColor: urgent ? '#FFCDD2' : '#E0E0E0',
        borderLeftWidth: urgent ? 3 : 1,
        borderLeftColor: urgent ? '#A62121' : '#E0E0E0',
        padding: 13,
        marginBottom: 10,
      }}>
        {/* 顶部标签行 */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <View style={{ borderWidth: 1, borderColor: '#1D2D44', paddingHorizontal: 5, paddingVertical: 1 }}>
            <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>{TASK_TYPE_LABEL[task.taskType] ?? task.taskType}</Text>
          </View>
          {urgent && (
            <View style={{ backgroundColor: '#A62121', paddingHorizontal: 6, paddingVertical: 1 }}>
              <Text style={{ fontSize: 9, color: '#fff', fontWeight: '700' }}>紧急</Text>
            </View>
          )}
          {task.isPostponed && (
            <View style={{ borderWidth: 1, borderColor: '#e67e22', paddingHorizontal: 5, paddingVertical: 1 }}>
              <Text style={{ fontSize: 9, color: '#e67e22' }}>已申请延期</Text>
            </View>
          )}
          <Text style={{ fontSize: 10, color: remainDays < 90 ? '#A62121' : '#aaa', marginLeft: 'auto' }}>
            截止：{gameDaysToDate(task.deadlineDays)}（剩{remainDays}天）
          </Text>
        </View>

        <Text style={{ fontSize: 14, fontWeight: '700', color: '#222', marginBottom: 3 }}>{task.title}</Text>
        <Text style={{ fontSize: 11, color: '#666', lineHeight: 17, marginBottom: 8 }}>{task.description}</Text>

        {/* 进度条（颜色编码） */}
        <View style={{ marginBottom: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 3 }}>
            <Text style={{ fontSize: 10, color: '#888' }}>完成进度</Text>
            <Text style={{ fontSize: 10, color: barColor, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
              {rawProgress.toFixed(0)} / {task.targetValue} ({pctNum}%)
            </Text>
          </View>
          <View style={{ height: 5, backgroundColor: '#EDEBE6' }}>
            <View style={{ height: 5, width: `${pctNum}%`, backgroundColor: barColor }} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View>
            <Text style={{ fontSize: 10, color: '#888' }}>奖励：政绩 <Text style={{ color: '#A62121', fontWeight: '600' }}>+{task.rewardMerit}</Text>  好感 <Text style={{ color: '#1D2D44', fontWeight: '600' }}>+{task.rewardFavor}</Text></Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {/* 申请减负按钮 */}
            <Pressable
              onPress={() => void handlePostpone(task)}
              disabled={task.isPostponed || postponingId === task.id}
              style={{
                paddingHorizontal: 10, paddingVertical: 6,
                borderWidth: 1, borderColor: task.isPostponed ? '#CCC' : '#e67e22',
                backgroundColor: '#fff',
              }}
            >
              <Text style={{ fontSize: 10, color: task.isPostponed ? '#CCC' : '#e67e22', fontWeight: '600' }}>
                {postponingId === task.id ? '...' : task.isPostponed ? '已延期' : '申请减负-10政'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleComplete(task)}
              style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: canComplete ? '#2a7a3b' : '#CCC' }}
            >
              <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>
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

      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 12, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Pressable onPress={() => router.back()} style={{ marginRight: 12 }}>
            <Text style={{ color: '#ccc', fontSize: 22 }}>‹</Text>
          </Pressable>
          <View>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 2 }}>TASKS</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>上司任务</Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 10 }}>{save?.rankName}</Text>
          <Pressable onPress={() => void handleRequestNewTask()} style={{ opacity: 1 }}>
            <Text style={{ color: '#ffcdd2', fontSize: 12 }}>申请新任务</Text>
          </Pressable>
        </View>
      </View>

      {/* 三上司好感度概览 */}
      {save && (
        <View style={{ backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#D9D9D9', padding: 10, flexDirection: 'row', gap: 0 }}>
          {[1, 2, 3].map(level => {
            const info = getBossLevelInfo(level, save);
            return (
              <View key={level} style={{ flex: 1, alignItems: 'center', borderRightWidth: level < 3 ? 1 : 0, borderRightColor: '#EEE' }}>
                <Text style={{ fontSize: 9, color: '#888', marginBottom: 2 }}>{info.label}</Text>
                <Text style={{ fontSize: 11, color: info.color, fontWeight: '700' }}>{info.name}</Text>
                <Text style={{ fontSize: 13, color: info.favor >= 60 ? '#2a7a3b' : info.favor >= 40 ? '#e67e22' : '#A62121', fontWeight: '700', fontVariant: ['tabular-nums'], marginTop: 1 }}>
                  {info.favor}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      {feedback !== '' && (
        <View style={{ backgroundColor: feedbackOk ? '#e8f5e9' : '#ffebee', borderBottomWidth: 1, borderBottomColor: feedbackOk ? '#c8e6c9' : '#ffcdd2', padding: 10 }}>
          <Text style={{ color: feedbackOk ? '#2a7a3b' : '#A62121', fontSize: 12, fontWeight: '600' }}>{feedback}</Text>
        </View>
      )}

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator size="large" color="#C82829" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 14 }} contentInsetAdjustmentBehavior="automatic">
          {activeTasks.length === 0 ? (
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <Text style={{ color: '#888', fontSize: 14 }}>暂无进行中的任务</Text>
              <Pressable onPress={() => void handleRequestNewTask()} style={{ marginTop: 12 }}>
                <Text style={{ color: '#1D2D44', fontSize: 13 }}>点击申请新任务 ›</Text>
              </Pressable>
            </View>
          ) : (
            groups.map(g => {
              if (!save) return null;
              const info = getBossLevelInfo(g.level, save);
              return (
                <View key={g.level} style={{ marginBottom: 16 }}>
                  {/* 上司分组标题 */}
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, gap: 8 }}>
                    <View style={{ width: 3, height: 16, backgroundColor: info.color }} />
                    <Text style={{ fontSize: 12, color: info.color, fontWeight: '700', letterSpacing: 1 }}>
                      {info.label}：{info.name}
                    </Text>
                    <Text style={{ fontSize: 10, color: '#aaa' }}>好感度 {info.favor}</Text>
                    <Text style={{ fontSize: 10, color: '#aaa', marginLeft: 'auto' }}>{g.tasks.length}个任务</Text>
                  </View>
                  {g.tasks.map(renderTask)}
                </View>
              );
            })
          )}

          {/* 已完成任务折叠 */}
          {completedTasks.length > 0 && (
            <View style={{ marginTop: 4 }}>
              <Pressable onPress={() => setShowHistory(v => !v)} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderTopColor: '#E0E0E0' }}>
                <Text style={{ fontSize: 12, color: '#888', letterSpacing: 1 }}>已完成任务历史</Text>
                <Text style={{ fontSize: 11, color: '#1D2D44' }}>{showHistory ? '收起' : `${completedTasks.length}项 ›`}</Text>
              </Pressable>
              {showHistory && completedTasks.map(t => (
                <View key={t.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#F4F4F0', borderWidth: 1, borderColor: '#EEE', padding: 10, marginBottom: 6 }}>
                  <View>
                    <Text style={{ fontSize: 12, color: '#555', fontWeight: '600' }}>{t.title}</Text>
                    <Text style={{ fontSize: 10, color: '#aaa' }}>{TASK_TYPE_LABEL[t.taskType]} · {gameDaysToDate(t.createdDay)}完成</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={{ fontSize: 10, color: '#2a7a3b' }}>+{t.rewardMerit}政绩</Text>
                    <Text style={{ fontSize: 10, color: '#1D2D44' }}>+{t.rewardFavor}好感</Text>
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

