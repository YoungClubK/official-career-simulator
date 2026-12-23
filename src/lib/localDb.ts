// 本地存储兼容层：用 localStorage 模拟 Supabase 的 QueryBuilder，
// 使业务代码（gameApi / tutorialApi）无需改动即可在本地存档运行。
// 数据表结构：{ [tableName]: Row[] }，每行是一个普通对象。
// 持久化键：GAME_LOCAL_DB_V1

// 确保 App 端（React Native）也有 localStorage：原 Supabase 客户端用 expo-sqlite polyfill。
// 放在此处自加载，避免依赖调用方的 import 顺序。
import 'expo-sqlite/localStorage/install';

const STORAGE_KEY = 'GAME_LOCAL_DB_V1';

type Row = Record<string, any>;
type Tables = Record<string, Row[]>;

interface DbState {
  tables: Tables;
  seq: number;
}

// 与游戏业务数据表保持一致（包含历史表，兼容旧存档结构）
const TABLE_NAMES = [
  'player_saves', 'subordinates', 'boss_tasks', 'police_cases', 'event_records',
  'family_members', 'construction_projects', 'governing_areas', 'recruit_candidates',
  'welfare_actions', 'city_finance', 'secretary', 'monthly_meetings', 'monthly_reports',
  'leadership_band', 'subordinate_resumes', 'enterprises', 'petition_events',
  'career_records', 'player_achievements', 'tutorial_progress', 'user_stats',
  'leaderboard_weekly_archive',
];

function emptyState(): DbState {
  const tables: Tables = {};
  for (const name of TABLE_NAMES) tables[name] = [];
  return { tables, seq: 1 };
}

// 读取 localStorage（Web 原生；App 端由 expo-sqlite/localStorage/install 提供）
function readState(): DbState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyState();
    const parsed = JSON.parse(raw) as DbState;
    if (!parsed || typeof parsed !== 'object' || !parsed.tables) return emptyState();
    // 补齐缺失表（版本升级兼容）
    for (const name of TABLE_NAMES) {
      if (!Array.isArray(parsed.tables[name])) parsed.tables[name] = [];
    }
    if (typeof parsed.seq !== 'number') parsed.seq = 1;
    return parsed;
  } catch {
    return emptyState();
  }
}

let writeTimer: ReturnType<typeof setTimeout> | null = null;
function persist(state: DbState): void {
  // 合并写入，避免高频调用阻塞主线程
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // 存储配额不足时静默失败，内存态仍可用
    }
  }, 120);
}

function nextId(state: DbState): string {
  const id = `local-${Date.now().toString(36)}-${state.seq++}`;
  return id;
}

function clone<T>(v: T): T {
  // 结构化克隆，避免调用方拿到引用后污染内部状态
  try {
    return JSON.parse(JSON.stringify(v)) as T;
  } catch {
    return v;
  }
}

// ---------- 查询构建器 ----------

type Filter = { col: string; op: string; value: any };
type Order = { col: string; asc: boolean };

class QueryBuilder {
  private table: string;
  private filters: Filter[] = [];
  private orders: Order[] = [];
  private limitCount: number | null = null;
  private mode: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private payload: Row | Row[] | null = null;
  private selectAfterWrite = false;
  private state: DbState;

  constructor(table: string, state: DbState) {
    this.table = table;
    this.state = state;
    if (!state.tables[table]) state.tables[table] = [];
  }

  // ---------- 过滤链 ----------
  eq(col: string, value: any) { this.filters.push({ col, op: 'eq', value }); return this; }
  neq(col: string, value: any) { this.filters.push({ col, op: 'neq', value }); return this; }
  gt(col: string, value: any) { this.filters.push({ col, op: 'gt', value }); return this; }
  gte(col: string, value: any) { this.filters.push({ col, op: 'gte', value }); return this; }
  lt(col: string, value: any) { this.filters.push({ col, op: 'lt', value }); return this; }
  lte(col: string, value: any) { this.filters.push({ col, op: 'lte', value }); return this; }
  is(col: string, value: any) { this.filters.push({ col, op: 'is', value }); return this; }
  in(col: string, values: any[]) { this.filters.push({ col, op: 'in', value: values }); return this; }
  // 业务代码用法：.not('col', 'is', null) → 取非
  not(col: string, op: string, value: any) { this.filters.push({ col, op: `not_${op}`, value }); return this; }

  order(col: string, opts?: { ascending?: boolean }) {
    this.orders.push({ col, asc: opts?.ascending !== false });
    return this;
  }
  limit(n: number) { this.limitCount = n; return this; }

  // ---------- 终端操作 ----------
  // 第二参数兼容 Supabase 的 { count: 'exact', head: true } 写法；
  // 返回 any 以对齐 @supabase/supabase-js 的宽松结果类型，避免业务层大量显式断言。
  select(_columns?: string, _options?: { count?: 'exact' | 'planned' | 'estimated'; head?: boolean }) {
    if (this.mode === 'insert' || this.mode === 'update') this.selectAfterWrite = true;
    else this.mode = 'select';
    return this;
  }
  insert(rows: Row | Row[]) { this.mode = 'insert'; this.payload = rows; return this; }
  update(patch: Row) { this.mode = 'update'; this.payload = patch; return this; }
  delete() { this.mode = 'delete'; return this; }

  // Supabase 终端：.single() / .maybeSingle() 返回单条对象
  single(): Promise<any> { return this.execute(true, false); }
  maybeSingle(): Promise<any> { return this.execute(true, true); }
  // QueryBuilder 本身 thenable，await 直接返回 { data, error }
  then(
    onFulfilled?: (v: { data: any; error: any; count: number | null }) => any,
    onRejected?: (e: any) => any,
  ): Promise<any> {
    return this.execute(false, false).then(onFulfilled, onRejected);
  }

  private match(row: Row): boolean {
    for (const f of this.filters) {
      const v = row[f.col];
      let ok = false;
      switch (f.op) {
        case 'eq': ok = v === f.value; break;
        case 'neq': ok = v !== f.value; break;
        case 'gt': ok = v > f.value; break;
        case 'gte': ok = v >= f.value; break;
        case 'lt': ok = v < f.value; break;
        case 'lte': ok = v <= f.value; break;
        case 'is': ok = v === f.value || (f.value === null && (v === null || v === undefined)); break;
        case 'in': ok = Array.isArray(f.value) && f.value.includes(v); break;
        case 'not_is': ok = !(v === f.value || (f.value === null && (v === null || v === undefined))); break;
        case 'not_eq': ok = v !== f.value; break;
        default: ok = true;
      }
      if (!ok) return false;
    }
    return true;
  }

  private async execute(single: boolean, maybe: boolean): Promise<{ data: any; error: any; count: number | null }> {
    const rows = this.state.tables[this.table] || [];
    try {
      if (this.mode === 'insert') {
        const payload = Array.isArray(this.payload) ? this.payload : [this.payload || {}];
        const created: Row[] = payload.map((p: Row) => {
          const row: Row = clone(p);
          if (row.id === undefined || row.id === null) row.id = nextId(this.state);
          if (row.created_at === undefined) row.created_at = new Date().toISOString();
          rows.push(row);
          return clone(row);
        });
        persist(this.state);
        if (single) {
          if (!created.length) return { data: null, error: { message: 'no rows' }, count: null };
          return { data: created[0], error: null, count: null };
        }
        return { data: created, error: null, count: created.length };
      }

      if (this.mode === 'update') {
        const patch = clone(this.payload || {});
        let matched: Row[] = [];
        for (const row of rows) {
          if (this.match(row)) {
            Object.assign(row, patch);
            matched.push(clone(row));
          }
        }
        persist(this.state);
        if (single) {
          if (!matched.length) {
            if (maybe) return { data: null, error: null, count: 0 };
            return { data: null, error: { message: 'no rows' }, count: 0 };
          }
          return { data: matched[0], error: null, count: matched.length };
        }
        return { data: matched, error: null, count: matched.length };
      }

      if (this.mode === 'delete') {
        const kept: Row[] = [];
        let deleted = 0;
        for (const row of rows) {
          if (this.match(row)) deleted++;
          else kept.push(row);
        }
        this.state.tables[this.table] = kept;
        persist(this.state);
        return { data: null, error: null, count: deleted };
      }

      // select
      let result = rows.filter((r) => this.match(r)).map((r) => clone(r));
      if (this.orders.length) {
        result.sort((a, b) => {
          for (const o of this.orders) {
            const av = a[o.col]; const bv = b[o.col];
            if (av === bv) continue;
            if (av === null || av === undefined) return o.asc ? -1 : 1;
            if (bv === null || bv === undefined) return o.asc ? 1 : -1;
            if (av > bv) return o.asc ? 1 : -1;
            return o.asc ? -1 : 1;
          }
          return 0;
        });
      }
      if (this.limitCount !== null) result = result.slice(0, this.limitCount);
      if (single) {
        if (!result.length) {
          if (maybe) return { data: null, error: null, count: 0 };
          return { data: null, error: { message: 'no rows' }, count: 0 };
        }
        return { data: result[0], error: null, count: result.length };
      }
      return { data: result, error: null, count: result.length };
    } catch (e: any) {
      return { data: null, error: { message: e?.message || String(e) }, count: null };
    }
  }
}

// 单例状态：整个 App 生命周期内共享一份内存数据
const state = readState();

// 固定的本地用户（不再有登录）
const LOCAL_USER_ID = 'local-player';

export const localSupabase = {
  from(table: string) {
    return new QueryBuilder(table, state);
  },
  auth: {
    getUser: async () => ({ data: { user: { id: LOCAL_USER_ID, is_anonymous: false } }, error: null }),
    getSession: async () => ({ data: { session: null }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } }, error: null }),
    signOut: async () => ({ error: null }),
  },
  functions: {
    // 排行榜已移除，保留空实现防止任何残留调用报错
    invoke: async () => ({ data: null, error: null }),
  },
};

/** 清空本地存档（供「删档重来」使用） */
export function clearLocalSave(): void {
  const fresh = emptyState();
  state.tables = fresh.tables;
  state.seq = fresh.seq;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

/** 立即刷写本地存档到磁盘 */
export function flushLocalSave(): void {
  if (writeTimer) { clearTimeout(writeTimer); writeTimer = null; }
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}

/** 导出存档为带版本标记的 JSON 字符串（用于本地备份） */
export function exportLocalSave(): string {
  flushLocalSave();
  return JSON.stringify({
    format: 'official-career-simulator-save',
    version: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  });
}

/** 校验并导入存档 JSON；返回 { ok, error } */
export function importLocalSave(json: string): { ok: boolean; error?: string } {
  let parsed: any;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, error: '文件格式不正确，无法解析 JSON' };
  }
  const data = parsed?.data ?? parsed;
  if (!data || typeof data !== 'object' || !data.tables || typeof data.tables !== 'object') {
    return { ok: false, error: '不是有效的游戏存档文件' };
  }
  if (!Array.isArray(data.tables.player_saves) || data.tables.player_saves.length === 0) {
    return { ok: false, error: '存档中缺少角色数据' };
  }
  const fresh = emptyState();
  for (const name of TABLE_NAMES) {
    fresh.tables[name] = Array.isArray(data.tables[name]) ? data.tables[name] : [];
  }
  fresh.seq = typeof data.seq === 'number' && Number.isFinite(data.seq) ? data.seq : 1;
  state.tables = fresh.tables;
  state.seq = fresh.seq;
  flushLocalSave();
  return { ok: true };
}

/** 获取本地存档摘要信息（用于设置面板展示） */
export function getLocalSaveSummary(): {
  playerName: string;
  gameDays: number;
  bytes: number;
  rowCount: number;
} {
  flushLocalSave();
  const raw = localStorage.getItem(STORAGE_KEY) || '';
  const save = state.tables.player_saves?.[0] || {};
  const rowCount = Object.values(state.tables).reduce((n: number, rows: any[]) => n + (rows?.length || 0), 0);
  return {
    playerName: save.player_name || save.playerName || '未知',
    gameDays: save.game_days ?? save.gameDays ?? 0,
    bytes: raw.length,
    rowCount,
  };
}
