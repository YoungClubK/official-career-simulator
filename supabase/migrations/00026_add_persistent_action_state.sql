-- 反腐案件、民意调查、政策研究状态持久化
ALTER TABLE player_saves
  ADD COLUMN IF NOT EXISTS anti_corruption_cases JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS survey_projects       JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS policy_projects       JSONB NOT NULL DEFAULT '[]';