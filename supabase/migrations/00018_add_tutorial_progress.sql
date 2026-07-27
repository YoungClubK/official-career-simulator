
-- 新手引导与教学提示状态表
CREATE TABLE IF NOT EXISTS tutorial_progress (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  save_id     uuid NOT NULL REFERENCES player_saves(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL,

  -- 新手引导：6个任务完成标志
  step_advance_time    boolean NOT NULL DEFAULT false,  -- 任务1：首次推进时间
  step_view_dept       boolean NOT NULL DEFAULT false,  -- 任务2：首次查看职能部门
  step_handle_event    boolean NOT NULL DEFAULT false,  -- 任务3：首次处理突发事件
  step_appoint_sub     boolean NOT NULL DEFAULT false,  -- 任务4：首次任命下属
  step_boss_task       boolean NOT NULL DEFAULT false,  -- 任务5：首次完成上司任务
  step_view_family     boolean NOT NULL DEFAULT false,  -- 任务6：首次查看家庭

  -- 引导总体状态
  tutorial_skipped     boolean NOT NULL DEFAULT false,  -- 是否跳过了全部引导
  tutorial_completed   boolean NOT NULL DEFAULT false,  -- 是否完成所有引导

  -- 已触发过教学提示的功能列表（JSON数组，如 ["dept","events","tasks"]）
  tips_shown           jsonb   NOT NULL DEFAULT '[]',

  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- 每个存档仅一条记录
CREATE UNIQUE INDEX IF NOT EXISTS tutorial_progress_save_id_idx ON tutorial_progress(save_id);

-- RLS：用户只能读写自己的记录
ALTER TABLE tutorial_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tutorial_own_select" ON tutorial_progress FOR SELECT
  TO authenticated USING (user_id = auth.uid());

CREATE POLICY "tutorial_own_insert" ON tutorial_progress FOR INSERT
  TO authenticated WITH CHECK (user_id = auth.uid());

CREATE POLICY "tutorial_own_update" ON tutorial_progress FOR UPDATE
  TO authenticated USING (user_id = auth.uid());

CREATE POLICY "tutorial_own_delete" ON tutorial_progress FOR DELETE
  TO authenticated USING (user_id = auth.uid());
