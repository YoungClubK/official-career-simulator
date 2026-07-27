// 用户统计数据上报 Edge Function
// 游戏推进时调用，更新玩家的政绩、官阶、活跃天数等排行榜数据
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface UpdatePayload {
  device_id: string;
  nickname: string;
  rank_level: number;
  merit_points: number;
  days_to_rank: number;        // 游戏内总天数（当前官阶下的累计天数）
  achievement_count: number;
  is_active_today?: boolean;   // 今日是否有游戏行为
  weekly_merit?: number;       // 本周新增政绩
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const payload: UpdatePayload = await req.json();
    const {
      device_id,
      nickname,
      rank_level,
      merit_points,
      days_to_rank,
      achievement_count,
      is_active_today = true,
      weekly_merit = 0,
    } = payload;

    if (!device_id) {
      return new Response(
        JSON.stringify({ success: false, error: 'device_id is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
      );
    }

    // 获取当前记录
    const { data: existing } = await supabase
      .from('user_stats')
      .select('*')
      .eq('device_id', device_id)
      .maybeSingle();

    // 本周起始日期（周一）
    const now = new Date();
    const dayOfWeek = now.getDay() || 7; // 0=周日→7
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - dayOfWeek + 1);
    const weekStartStr = weekStart.toISOString().split('T')[0];

    if (existing) {
      // 检查本周是否需要重置
      const needsWeekReset = existing.week_start !== weekStartStr;

      // 如果需要重置，先归档上周前10名（仅在第一个触发重置的用户时归档）
      if (needsWeekReset) {
        const { data: archiveCheck } = await supabase
          .from('leaderboard_weekly_archive')
          .select('id')
          .eq('week_start', existing.week_start)
          .limit(1)
          .maybeSingle();

        if (!archiveCheck) {
          // 归档上周前10名
          const { data: top10 } = await supabase
            .from('user_stats')
            .select('device_id, nickname, rank_level, weekly_points, active_days_this_week')
            .order('weekly_points', { ascending: false })
            .limit(10);

          if (top10 && top10.length > 0) {
            const archiveRows = top10.map((row, idx) => ({
              week_start: existing.week_start,
              rank_pos: idx + 1,
              device_id: row.device_id,
              nickname: row.nickname,
              rank_level: row.rank_level,
              weekly_points: row.weekly_points,
              active_days: row.active_days_this_week,
            }));
            await supabase.from('leaderboard_weekly_archive').insert(archiveRows);
          }
        }
      }

      const updateData: Record<string, unknown> = {
        nickname,
        rank_level,
        merit_points,
        days_to_rank,
        achievement_count,
      };

      if (needsWeekReset) {
        // 重置本周数据
        updateData.week_start = weekStartStr;
        updateData.active_days_this_week = is_active_today ? 1 : 0;
        updateData.weekly_points = weekly_merit;
      } else {
        // 累加本周数据
        // 活跃天数：当天首次上报才+1（简单方案：与 updated_at 日期比较）
        const lastUpdateDate = existing.updated_at
          ? new Date(existing.updated_at).toISOString().split('T')[0]
          : null;
        const todayStr = now.toISOString().split('T')[0];
        const isNewDay = lastUpdateDate !== todayStr;

        if (is_active_today && isNewDay) {
          updateData.active_days_this_week = (existing.active_days_this_week || 0) + 1;
        }
        updateData.weekly_points = (existing.weekly_points || 0) + weekly_merit;
      }

      await supabase
        .from('user_stats')
        .update(updateData)
        .eq('device_id', device_id);
    } else {
      // 新玩家：创建记录
      await supabase.from('user_stats').insert({
        device_id,
        nickname,
        rank_level,
        merit_points,
        days_to_rank,
        achievement_count,
        week_start: weekStartStr,
        active_days_this_week: is_active_today ? 1 : 0,
        weekly_points: weekly_merit,
      });
    }

    // 更新前三名称号奖励
    await updateTopTitles(supabase);

    return new Response(
      JSON.stringify({ success: true }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, error: String(err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});

// 更新政绩总榜前三名的特殊称号
async function updateTopTitles(supabase: ReturnType<typeof createClient>) {
  const { data: top3 } = await supabase
    .from('user_stats')
    .select('id, device_id, best_rank_merit')
    .order('merit_points', { ascending: false })
    .limit(3);

  if (!top3 || top3.length === 0) return;

  const titles = ['年度功勋', '卓越贡献', '优秀表现'];

  for (let i = 0; i < top3.length; i++) {
    const row = top3[i];
    const newRank = i + 1;
    const updatePayload: Record<string, unknown> = { title_badge: titles[i] };

    // 更新历史最高排名
    if (!row.best_rank_merit || newRank < row.best_rank_merit) {
      updatePayload.best_rank_merit = newRank;
    }

    await supabase.from('user_stats').update(updatePayload).eq('id', row.id);
  }

  // 清除已跌出前三的称号
  const top3Ids = top3.map((r) => r.id);
  await supabase
    .from('user_stats')
    .update({ title_badge: null })
    .not('id', 'in', `(${top3Ids.map((id) => `'${id}'`).join(',')})`)
    .not('title_badge', 'is', null);
}
