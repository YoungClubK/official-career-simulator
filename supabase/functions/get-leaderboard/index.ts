// 排行榜查询 Edge Function
// 支持四种榜单类型：merit（政绩总榜）、speed（晋升速度榜）、weekly（周度活跃榜）、achievement（成就榜）
// 同时返回本人排名（通过 device_id 标识）
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const url = new URL(req.url);
    const type = url.searchParams.get('type') || 'merit'; // merit | speed | weekly | achievement
    const deviceId = url.searchParams.get('device_id') || '';

    // 根据榜单类型确定排序字段
    let orderField: string;
    let ascending = false;

    switch (type) {
      case 'speed':
        orderField = 'days_to_rank';
        ascending = true; // 天数越少越好
        break;
      case 'weekly':
        orderField = 'weekly_points';
        ascending = false;
        break;
      case 'achievement':
        orderField = 'achievement_count';
        ascending = false;
        break;
      default: // merit
        orderField = 'merit_points';
        ascending = false;
    }

    // 查询前100名
    let query = supabase
      .from('user_stats')
      .select('id, device_id, nickname, rank_level, merit_points, days_to_rank, active_days_this_week, weekly_points, achievement_count, title_badge, best_rank_merit, best_rank_speed')
      .order(orderField, { ascending });

    // 晋升速度榜只统计 days_to_rank > 0 的（至少有晋升记录）
    if (type === 'speed') {
      query = query.gt('days_to_rank', 0);
    }

    const { data: topList, error: topError } = await query.limit(100);
    if (topError) throw topError;

    // 查询本人排名（如果提供了 device_id）
    let myRank: number | null = null;
    let myStats = null;

    if (deviceId) {
      // 获取本人数据
      const { data: me } = await supabase
        .from('user_stats')
        .select('*')
        .eq('device_id', deviceId)
        .maybeSingle();

      myStats = me;

      if (me) {
        // 计算本人名次：统计比本人分数更高的人数
        let countQuery = supabase
          .from('user_stats')
          .select('id', { count: 'exact', head: true });

        if (type === 'speed') {
          countQuery = countQuery.gt('days_to_rank', 0).lt('days_to_rank', me.days_to_rank || 999999);
        } else if (type === 'weekly') {
          countQuery = countQuery.gt('weekly_points', me.weekly_points || 0);
        } else if (type === 'achievement') {
          countQuery = countQuery.gt('achievement_count', me.achievement_count || 0);
        } else {
          countQuery = countQuery.gt('merit_points', me.merit_points || 0);
        }

        const { count } = await countQuery;
        myRank = (count ?? 0) + 1;
      }
    }

    // 历史周度归档（最近5周）
    let weeklyArchive: unknown[] = [];
    if (type === 'weekly') {
      const { data: archive } = await supabase
        .from('leaderboard_weekly_archive')
        .select('*')
        .order('week_start', { ascending: false })
        .order('rank_pos', { ascending: true })
        .limit(50);
      weeklyArchive = archive ?? [];
    }

    return new Response(
      JSON.stringify({
        success: true,
        type,
        topList: topList ?? [],
        myRank,
        myStats,
        weeklyArchive,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ success: false, error: String(err) }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});
