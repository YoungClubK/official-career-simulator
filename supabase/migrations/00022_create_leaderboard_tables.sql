
-- ============================================================
-- 用户统计表：每位玩家一行，记录排行榜所需核心指标
-- ============================================================
CREATE TABLE IF NOT EXISTS user_stats (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id      text NOT NULL UNIQUE,          -- 匿名设备标识（无账号体系）
  nickname       text NOT NULL DEFAULT '匿名干部',
  rank_level     int  NOT NULL DEFAULT 1,        -- 当前官阶 1-16
  merit_points   bigint NOT NULL DEFAULT 0,      -- 累计政绩积分
  days_to_rank   int  NOT NULL DEFAULT 0,        -- 晋升速度：游戏内天数
  active_days_this_week int NOT NULL DEFAULT 0,  -- 本周活跃天数
  weekly_points  bigint NOT NULL DEFAULT 0,      -- 本周积分
  achievement_count int NOT NULL DEFAULT 0,      -- 成就勋章数量
  week_start     date NOT NULL DEFAULT date_trunc('week', now())::date,
  title_badge    text,                           -- 特殊称号（前三名奖励）
  best_rank_merit int,                           -- 历史最高政绩榜排名
  best_rank_speed int,                           -- 历史最高晋升速度榜排名
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- 周度榜单归档表：每周一零点快照前10名
-- ============================================================
CREATE TABLE IF NOT EXISTS leaderboard_weekly_archive (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  week_start  date NOT NULL,
  rank_pos    int  NOT NULL,   -- 1-10
  device_id   text NOT NULL,
  nickname    text NOT NULL,
  rank_level  int  NOT NULL,
  weekly_points bigint NOT NULL DEFAULT 0,
  active_days   int  NOT NULL DEFAULT 0,
  archived_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- 自动更新 updated_at
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER user_stats_updated_at
  BEFORE UPDATE ON user_stats
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 索引优化：各榜单排序字段
-- ============================================================
CREATE INDEX idx_user_stats_merit    ON user_stats (merit_points DESC);
CREATE INDEX idx_user_stats_speed    ON user_stats (days_to_rank ASC) WHERE days_to_rank > 0;
CREATE INDEX idx_user_stats_weekly   ON user_stats (weekly_points DESC, active_days_this_week DESC);
CREATE INDEX idx_user_stats_achieve  ON user_stats (achievement_count DESC);
CREATE INDEX idx_archive_week        ON leaderboard_weekly_archive (week_start DESC, rank_pos ASC);

-- ============================================================
-- RLS
-- ============================================================
ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_weekly_archive ENABLE ROW LEVEL SECURITY;

-- user_stats: 任何人可读（展示排行榜）
CREATE POLICY "user_stats_select_anon"
  ON user_stats FOR SELECT
  TO anon, authenticated
  USING (true);

-- user_stats: 设备凭证由 Edge Function 以 service_role 写入（前端不直接写）
-- 此处只需保留 anon INSERT/UPDATE 供 Edge Function service_role 调用，不允许 anon 绕过
CREATE POLICY "user_stats_insert_anon"
  ON user_stats FOR INSERT
  TO anon
  WITH CHECK (false);

CREATE POLICY "user_stats_update_anon"
  ON user_stats FOR UPDATE
  TO anon
  USING (false);

-- leaderboard_weekly_archive: 任何人可读
CREATE POLICY "archive_select_anon"
  ON leaderboard_weekly_archive FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "archive_insert_anon"
  ON leaderboard_weekly_archive FOR INSERT
  TO anon
  WITH CHECK (false);
