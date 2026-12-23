// 本地存档入口：不再连接 Supabase，全部数据存于 localStorage。
// 保留 supabase 命名仅为兼容现有数据层调用写法。
import 'expo-sqlite/localStorage/install';
import { localSupabase } from '@/lib/localDb';

export const supabase = localSupabase;
