// 新手引导与教学提示 API
import { supabase } from '@/client/supabase';

export type TutorialStepKey =
  | 'step_advance_time'
  | 'step_view_dept'
  | 'step_handle_event'
  | 'step_appoint_sub'
  | 'step_boss_task'
  | 'step_view_family';

export interface TutorialProgress {
  id: string;
  saveId: string;
  userId: string;
  stepAdvanceTime: boolean;
  stepViewDept: boolean;
  stepHandleEvent: boolean;
  stepAppointSub: boolean;
  stepBossTask: boolean;
  stepViewFamily: boolean;
  tutorialSkipped: boolean;
  tutorialCompleted: boolean;
  tipsShown: string[];
}

function mapRow(row: Record<string, unknown>): TutorialProgress {
  return {
    id: row.id as string,
    saveId: row.save_id as string,
    userId: row.user_id as string,
    stepAdvanceTime: row.step_advance_time as boolean,
    stepViewDept: row.step_view_dept as boolean,
    stepHandleEvent: row.step_handle_event as boolean,
    stepAppointSub: row.step_appoint_sub as boolean,
    stepBossTask: row.step_boss_task as boolean,
    stepViewFamily: row.step_view_family as boolean,
    tutorialSkipped: row.tutorial_skipped as boolean,
    tutorialCompleted: row.tutorial_completed as boolean,
    tipsShown: Array.isArray(row.tips_shown) ? (row.tips_shown as string[]) : [],
  };
}

/** 获取或创建引导进度记录 */
export async function getOrCreateTutorial(
  saveId: string,
  userId: string,
): Promise<TutorialProgress | null> {
  const { data: existing } = await supabase
    .from('tutorial_progress')
    .select('*')
    .eq('save_id', saveId)
    .maybeSingle();
  if (existing) return mapRow(existing as Record<string, unknown>);

  const { data: created } = await supabase
    .from('tutorial_progress')
    .insert({ save_id: saveId, user_id: userId })
    .select('*')
    .maybeSingle();
  return created ? mapRow(created as Record<string, unknown>) : null;
}

/** 完成某个引导步骤 */
export async function completeTutorialStep(
  saveId: string,
  step: TutorialStepKey,
): Promise<TutorialProgress | null> {
  const { data: current } = await supabase
    .from('tutorial_progress')
    .select('*')
    .eq('save_id', saveId)
    .maybeSingle();
  if (!current) return null;

  const patch: Record<string, unknown> = { [step]: true };

  // 全部6步完成则标记引导完成
  const allSteps: TutorialStepKey[] = [
    'step_advance_time', 'step_view_dept', 'step_handle_event',
    'step_appoint_sub', 'step_boss_task', 'step_view_family',
  ];
  const row = current as Record<string, unknown>;
  const allDone = allSteps.every(s => s === step ? true : !!row[s]);
  if (allDone) patch.tutorial_completed = true;

  const { data } = await supabase
    .from('tutorial_progress')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('save_id', saveId)
    .select('*')
    .maybeSingle();
  return data ? mapRow(data as Record<string, unknown>) : null;
}

/** 跳过全部引导 */
export async function skipTutorial(saveId: string): Promise<void> {
  await supabase
    .from('tutorial_progress')
    .update({
      tutorial_skipped: true,
      tutorial_completed: true,
      updated_at: new Date().toISOString(),
    })
    .eq('save_id', saveId);
}

/** 记录已展示过的教学提示key */
export async function markTipShown(saveId: string, tipKey: string): Promise<void> {
  const { data } = await supabase
    .from('tutorial_progress')
    .select('tips_shown')
    .eq('save_id', saveId)
    .maybeSingle();
  if (!data) return;
  const current = Array.isArray((data as Record<string, unknown>).tips_shown)
    ? ((data as Record<string, unknown>).tips_shown as string[])
    : [];
  if (current.includes(tipKey)) return;
  await supabase
    .from('tutorial_progress')
    .update({
      tips_shown: [...current, tipKey],
      updated_at: new Date().toISOString(),
    })
    .eq('save_id', saveId);
}
