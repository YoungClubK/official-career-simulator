
-- 仕途履历表：记录每段任职经历
CREATE TABLE IF NOT EXISTS career_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  save_id     uuid NOT NULL REFERENCES player_saves(id) ON DELETE CASCADE,
  rank_level  int  NOT NULL,                         -- 晋升后职级
  rank_name   text NOT NULL,                         -- 职级名称（如 县长）
  city_name   text NOT NULL,                         -- 任职城市/机构
  started_day int  NOT NULL,                         -- 任职起始游戏天
  ended_day   int  NOT NULL,                         -- 任职结束游戏天（晋升时）
  merit_total numeric(10,1) NOT NULL DEFAULT 0,      -- 任期累计政绩
  city_score  int  NOT NULL DEFAULT 0,               -- 任期末城市综合分（0-100）
  event_count int  NOT NULL DEFAULT 0,               -- 任期内重大决策/事件次数
  created_at  timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE career_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "career_records_own" ON career_records
  FOR ALL TO authenticated
  USING (
    save_id IN (SELECT id FROM player_saves WHERE user_id = auth.uid())
  )
  WITH CHECK (
    save_id IN (SELECT id FROM player_saves WHERE user_id = auth.uid())
  );

CREATE INDEX IF NOT EXISTS career_records_save_id_idx ON career_records(save_id);

-- 政绩丰碑（成就）表
CREATE TABLE IF NOT EXISTS player_achievements (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  save_id      uuid NOT NULL REFERENCES player_saves(id) ON DELETE CASCADE,
  achievement_key text NOT NULL,                     -- 唯一成就标识，如 first_promotion
  category    text NOT NULL,                         -- 分类：career/city/personnel/family/integrity
  title       text NOT NULL,
  description text NOT NULL,
  game_day    int  NOT NULL,                         -- 达成时游戏天
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE(save_id, achievement_key)
);

ALTER TABLE player_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "player_achievements_own" ON player_achievements
  FOR ALL TO authenticated
  USING (
    save_id IN (SELECT id FROM player_saves WHERE user_id = auth.uid())
  )
  WITH CHECK (
    save_id IN (SELECT id FROM player_saves WHERE user_id = auth.uid())
  );

CREATE INDEX IF NOT EXISTS player_achievements_save_id_idx ON player_achievements(save_id);
