// 国家领导人名单页面 - 动态展示国家最高领导层结构，玩家职位实时高亮，上司姓名与游戏关联

import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useGame } from '@/ctx/GameContext';
import { MINISTRY_POOL, RANK_CONFIG } from '@/types/game';

// ============ 数据结构 ============
interface LeaderEntry {
  id: string;
  title: string;       // 职务全称
  name: string;        // 姓名
  sortOrder: number;
  tier: 'supreme' | 'top' | 'ministry' | 'province';
  system: string;      // 所属体系
  isPlayer?: boolean;
  isBoss?: boolean;    // 是否是玩家直属/二级/三级上司（游戏关联高亮）
  bossLevel?: 1 | 2 | 3;
  emoji: string;
  gameNote?: string;   // 游戏关联说明（影响晋升/施政的上司）
}

// ============ 伪随机姓名生成 ============
const MALE_NAMES = [
  '王建国', '李明志', '张伟华', '刘国强', '陈志远', '赵国栋', '孙建平', '周海龙',
  '马志刚', '吴国梁', '郑建军', '韩德政', '冯国庆', '朱建华', '沈志明', '徐国兴',
  '杨志刚', '曾建国', '林海清', '唐明远',
];
const FEMALE_NAMES = ['王秀兰', '李玉华', '张敏华', '刘淑华', '陈秀兰'];

function seededName(seed: number, female = false): string {
  const pool = female ? FEMALE_NAMES : MALE_NAMES;
  return pool[seed % pool.length];
}

// ============ 层级配色 ============
const TIER_CONFIG = {
  supreme: { bg: '#7B1FA2', light: '#F3E5F5', border: '#CE93D8', label: '最高领导层', desc: '总书记·国家主席·军委主席' },
  top:     { bg: '#B71C1C', light: '#FFEBEE', border: '#EF9A9A', label: '国家领导人（四套班子）', desc: '七常委及副国家级领导' },
  ministry:{ bg: '#1565C0', light: '#E3F2FD', border: '#90CAF9', label: '部级领导', desc: '国务院各部委及中央机构主要负责人' },
  province:{ bg: '#1B5E20', light: '#E8F5E9', border: '#A5D6A7', label: '省级党政主要领导', desc: '各省委书记、省长' },
};

// 现实24个省/直辖市/自治区名单（精简）
const PROV_LIST = [
  '北京', '天津', '上海', '重庆',
  '广东', '浙江', '江苏', '山东',
  '四川', '河南', '湖北', '湖南',
  '河北', '安徽', '福建', '陕西',
  '黑龙江', '吉林', '辽宁', '内蒙古',
  '广西', '云南', '贵州', '新疆',
];

// ============ 构建名单 ============
function buildLeaderList(
  saveId: string,
  rankLevel: number,
  playerName: string,
  playerPosition: string,
  bossName: string,
  boss2Name: string,
  boss3Name: string,
  cityName: string,
): LeaderEntry[] {
  const seed = saveId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const s = (n: number, f = false) => seededName((seed + n) % (f ? FEMALE_NAMES.length : MALE_NAMES.length), f);

  // 玩家上司职务（直接用游戏 bossTitle 数据映射）
  const RANK_CFG = RANK_CONFIG[rankLevel];
  const boss1Title  = RANK_CFG?.bossTitle  ?? '上级领导';
  const boss2Title  = RANK_CFG?.bossTitle2 ?? '二级上级';
  const boss3Title  = RANK_CFG?.bossTitle3 ?? '三级上级';

  const entries: LeaderEntry[] = [];

  // ── 最高层 ──
  entries.push({
    id: 'genSec', title: '中共中央总书记、国家主席、中央军委主席',
    name: s(1), sortOrder: 1, tier: 'supreme', system: '中共中央', emoji: '⭐',
  });

  // ── 政治局常委（七常委）──
  const PSC: Array<{ id: string; title: string; seed: number; system: string }> = [
    { id: 'psc_premier',    title: '国务院总理',              seed: 2,  system: '国务院' },
    { id: 'psc_npc',        title: '全国人大常委会委员长',    seed: 3,  system: '全国人大' },
    { id: 'psc_ccdi',       title: '中央纪律检查委员会书记',  seed: 4,  system: '中央纪委' },
    { id: 'psc_cppcc',      title: '全国政协主席',            seed: 5,  system: '全国政协' },
    { id: 'psc_law',        title: '中央政法委书记',          seed: 6,  system: '中央政法委' },
    { id: 'psc_prop',       title: '中央宣传部部长（兼）',    seed: 7,  system: '中央宣传部' },
  ];
  PSC.forEach((p, i) => {
    // 若该职务 == 玩家某上司，用游戏中的上司名填充
    const name = (() => {
      if (boss1Title === p.title && bossName) return bossName;
      if (boss2Title === p.title && boss2Name) return boss2Name;
      if (boss3Title === p.title && boss3Name) return boss3Name;
      return s(p.seed);
    })();
    const isBossEntry = (bossName === name && boss1Title === p.title)
      ? 1 : (boss2Name === name && boss2Title === p.title)
        ? 2 : (boss3Name === name && boss3Title === p.title)
          ? 3 : undefined;
    entries.push({
      id: p.id, title: p.title, name, sortOrder: 10 + i,
      tier: 'top', system: p.system, emoji: '🔴',
      ...(isBossEntry ? { isBoss: true, bossLevel: isBossEntry as 1|2|3 } : {}),
    });
  });

  // ── 国务院副总理 + 国务委员 ──
  const stateCouncil: Array<{ id: string; title: string; seed: number; order: number }> = [
    { id: 'vp1', title: '国务院常务副总理',  seed: 8,  order: 20 },
    { id: 'vp2', title: '国务院副总理（二）', seed: 9,  order: 21 },
    { id: 'vp3', title: '国务院副总理（三）', seed: 10, order: 22 },
    { id: 'sc1', title: '国务委员（一）',     seed: 11, order: 23 },
    { id: 'sc2', title: '国务委员（二）',     seed: 12, order: 24 },
    { id: 'sg',  title: '国务院秘书长',       seed: 13, order: 25 },
  ];
  stateCouncil.forEach(x => {
    const name = (() => {
      if (boss1Title === x.title && bossName) return bossName;
      if (boss2Title === x.title && boss2Name) return boss2Name;
      if (boss3Title === x.title && boss3Name) return boss3Name;
      return s(x.seed);
    })();
    const isBossEntry = (bossName === name && boss1Title === x.title)
      ? 1 : (boss2Name === name && boss2Title === x.title)
        ? 2 : (boss3Name === name && boss3Title === x.title)
          ? 3 : undefined;
    entries.push({
      id: x.id, title: x.title, name, sortOrder: x.order,
      tier: 'top', system: '国务院',
      emoji: x.id.startsWith('vp') ? '🌟' : x.id === 'sg' ? '📋' : '💫',
      ...(isBossEntry ? { isBoss: true, bossLevel: isBossEntry as 1|2|3 } : {}),
    });
  });

  // ── 全国人大副委员长 ──
  for (let i = 0; i < 3; i++) {
    entries.push({
      id: `npc_v${i}`, title: `全国人大常委会副委员长（${['一','二','三'][i]}）`,
      name: s(14 + i), sortOrder: 30 + i, tier: 'top', system: '全国人大', emoji: '⚖️',
    });
  }

  // ── 全国政协副主席 ──
  for (let i = 0; i < 2; i++) {
    entries.push({
      id: `cppcc_v${i}`, title: `全国政协副主席（${['一','二'][i]}）`,
      name: s(17 + i), sortOrder: 40 + i, tier: 'top', system: '全国政协', emoji: '🤝',
    });
  }

  // ── 中央军委副主席 ──
  entries.push({ id: 'cmc1', title: '中央军委副主席（一）', name: s(2) + '上将', sortOrder: 50, tier: 'top', system: '中央军委', emoji: '🎖️' });
  entries.push({ id: 'cmc2', title: '中央军委副主席（二）', name: s(4) + '上将', sortOrder: 51, tier: 'top', system: '中央军委', emoji: '🎖️' });

  // ── 部级：国务院组成部门 ──
  const MINISTERS: Array<{ id: string; title: string; seed: number; emoji: string }> = [
    { id: 'fa',     title: '外交部部长',                   seed: 5,  emoji: '🌐' },
    { id: 'def',    title: '国防部部长',                   seed: 7,  emoji: '🛡️' },
    { id: 'ndrc',   title: '国家发展和改革委员会主任',     seed: 9,  emoji: '📈' },
    { id: 'edu',    title: '教育部部长',                   seed: 11, emoji: '📚' },
    { id: 'sci',    title: '科学技术部部长',               seed: 13, emoji: '🔬' },
    { id: 'miit',   title: '工业和信息化部部长',           seed: 15, emoji: '🏭' },
    { id: 'mps',    title: '公安部部长',                   seed: 0,  emoji: '🚔' },
    { id: 'mca',    title: '民政部部长',                   seed: 3,  emoji: '🤝' },
    { id: 'moj',    title: '司法部部长',                   seed: 6,  emoji: '⚖️' },
    { id: 'mof',    title: '财政部部长',                   seed: 8,  emoji: '💰' },
    { id: 'mohrss', title: '人力资源和社会保障部部长',     seed: 10, emoji: '👷' },
    { id: 'mnr',    title: '自然资源部部长',               seed: 12, emoji: '🌳' },
    { id: 'mee',    title: '生态环境部部长',               seed: 14, emoji: '♻️' },
    { id: 'mohurd', title: '住房和城乡建设部部长',         seed: 16, emoji: '🏗️' },
    { id: 'mot',    title: '交通运输部部长',               seed: 1,  emoji: '🚆' },
    { id: 'mwr',    title: '水利部部长',                   seed: 4,  emoji: '💧' },
    { id: 'moa',    title: '农业农村部部长',               seed: 7,  emoji: '🌾' },
    { id: 'mofcom', title: '商务部部长',                   seed: 9,  emoji: '🏪' },
    { id: 'mct',    title: '文化和旅游部部长',             seed: 11, emoji: '🎭' },
    { id: 'nhc',    title: '国家卫生健康委员会主任',       seed: 13, emoji: '🏥' },
    { id: 'mem',    title: '应急管理部部长',               seed: 2,  emoji: '🚨' },
    { id: 'audit',  title: '审计署审计长',                 seed: 5,  emoji: '📊' },
    { id: 'org',    title: '中央组织部部长',               seed: 7,  emoji: '🔴' },
    { id: 'united', title: '中央统战部部长',               seed: 9,  emoji: '🔴' },
  ];

  MINISTERS.forEach((m, i) => {
    // 若玩家当前在该部（rankLevel 12），用玩家替换对应条目
    const ministryInfo = MINISTRY_POOL.find(p => p.name === cityName);
    const playerMinTitle = ministryInfo
      ? `${ministryInfo.name}部长`
      : (playerPosition || '国务院部长');
    const isPlayerMinister = rankLevel === 12 && (
      m.title === playerMinTitle ||
      (cityName && m.title.includes(cityName.replace('部', '').replace('委', '').slice(0, 4)))
    );

    const name = (() => {
      if (boss1Title === m.title && bossName) return bossName;
      if (boss2Title === m.title && boss2Name) return boss2Name;
      if (boss3Title === m.title && boss3Name) return boss3Name;
      return isPlayerMinister ? playerName : s(m.seed);
    })();

    const isBossMatch = (bossName === name && boss1Title === m.title)
      ? 1 : (boss2Name === name && boss2Title === m.title)
        ? 2 : (boss3Name === name && boss3Title === m.title)
          ? 3 : undefined;

    entries.push({
      id: m.id, title: m.title, name, sortOrder: 60 + i,
      tier: 'ministry', system: '国务院组成部门', emoji: m.emoji,
      isPlayer: !!isPlayerMinister,
      ...(isBossMatch ? { isBoss: true, bossLevel: isBossMatch as 1|2|3 } : {}),
    });
  });

  // ── 玩家：副总理级（rankLevel 13）──
  if (rankLevel === 13) {
    entries.push({
      id: 'player', title: playerPosition || '国务院副总理',
      name: playerName, sortOrder: 20,
      tier: 'top', system: '国务院', emoji: '🏅', isPlayer: true,
    });
  }

  // ── 省级：省委书记 & 省长（根据种子生成，含玩家）──
  PROV_LIST.forEach((prov, i) => {
    const isPlayerProv = (rankLevel === 10 || rankLevel === 11) && cityName === prov;
    entries.push({
      id: `prov_sec_${i}`, title: `${prov}省委书记`,
      name: isPlayerProv && rankLevel === 11 ? playerName : s((seed + 30 + i * 2) % 20),
      sortOrder: 100 + i * 2, tier: 'province', system: `${prov}`,
      emoji: '🌲', isPlayer: isPlayerProv && rankLevel === 11,
    });
    entries.push({
      id: `prov_gov_${i}`, title: `${prov}省长`,
      name: isPlayerProv && rankLevel === 10 ? playerName : s((seed + 31 + i * 2) % 20),
      sortOrder: 101 + i * 2, tier: 'province', system: `${prov}`,
      emoji: '🌿', isPlayer: isPlayerProv && rankLevel === 10,
    });
  });

  return entries.sort((a, b) => a.sortOrder - b.sortOrder);
}

// ============ 主屏 ============
export default function NationalLeadersScreen() {
  const router = useRouter();
  const { save } = useGame();
  const [expandedTiers, setExpandedTiers] = useState<Set<string>>(
    new Set(['supreme', 'top', 'ministry'])
  );

  const leaders = useMemo(() => {
    if (!save) return [];
    return buildLeaderList(
      save.id, save.rankLevel, save.playerName,
      save.playerPosition, save.bossName, save.boss2Name, save.boss3Name,
      save.cityName,
    );
  }, [save]);

  // 按 tier 分组，保持 sortOrder（必须在 return null 之前调用，遵守 Hooks 规则）
  const grouped = useMemo(() => {
    const map: Record<string, LeaderEntry[]> = {};
    for (const e of leaders) {
      if (!map[e.tier]) map[e.tier] = [];
      map[e.tier].push(e);
    }
    return map;
  }, [leaders]);

  if (!save) return null;

  const toggleTier = (tier: string) => {
    setExpandedTiers(prev => {
      const next = new Set(prev);
      if (next.has(tier)) next.delete(tier);
      else next.add(tier);
      return next;
    });
  };

  const tierOrder: Array<'supreme' | 'top' | 'ministry' | 'province'> = ['supreme', 'top', 'ministry', 'province'];

  const BOSS_BADGE: Record<number, { label: string; color: string }> = {
    1: { label: '直属上司', color: '#C62828' },
    2: { label: '二级上司', color: '#E65100' },
    3: { label: '三级上司', color: '#827717' },
  };

  const renderEntry = (entry: LeaderEntry) => {
    const cfg = TIER_CONFIG[entry.tier];
    const isPlayer = !!entry.isPlayer;
    const isBoss = !!entry.isBoss;
    const bossBadge = entry.bossLevel ? BOSS_BADGE[entry.bossLevel] : null;
    const bg = isPlayer ? '#FFF8E1' : isBoss ? '#FFF3E0' : cfg.light;
    const borderColor = isPlayer ? '#F9A825' : isBoss ? '#FFB74D' : cfg.border;
    const borderW = (isPlayer || isBoss) ? 2 : 1;

    return (
      <View key={entry.id} style={{
        backgroundColor: bg, borderWidth: borderW, borderColor,
        padding: 10, marginBottom: 5,
        flexDirection: 'row', alignItems: 'center', gap: 10,
      }}>
        {/* 头像方块 */}
        <View style={{
          width: 36, height: 36,
          backgroundColor: isPlayer ? '#F57F17' : isBoss ? '#E65100' : cfg.bg,
          alignItems: 'center', justifyContent: 'center',
        }}>
          <Text style={{ fontSize: 17 }}>{isPlayer ? '🏅' : entry.emoji}</Text>
        </View>

        <View style={{ flex: 1 }}>
          {/* 姓名 + 标签行 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap', marginBottom: 2 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: isPlayer ? '#BF360C' : isBoss ? '#E65100' : '#1A1A1A' }}>
              {entry.name}
            </Text>
            {isPlayer && (
              <View style={{ backgroundColor: '#F57F17', paddingHorizontal: 5, paddingVertical: 1 }}>
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>您</Text>
              </View>
            )}
            {bossBadge && (
              <View style={{ backgroundColor: bossBadge.color + '20', borderWidth: 1, borderColor: bossBadge.color, paddingHorizontal: 5, paddingVertical: 1 }}>
                <Text style={{ color: bossBadge.color, fontSize: 9, fontWeight: '700' }}>⬆ {bossBadge.label}</Text>
              </View>
            )}
            {entry.tier === 'province' && (
              <View style={{ backgroundColor: cfg.bg + '18', borderWidth: 1, borderColor: cfg.border, paddingHorizontal: 4, paddingVertical: 1 }}>
                <Text style={{ color: cfg.bg, fontSize: 9 }}>{entry.system}</Text>
              </View>
            )}
          </View>
          <Text style={{ fontSize: 11, color: isPlayer ? '#BF360C' : isBoss ? '#BF360C' : '#555' }}>
            {entry.title}
          </Text>
        </View>
      </View>
    );
  };

  // 玩家是否在名单中
  const playerInList = save.rankLevel >= 10;
  // 统计上司数量（实际游戏关联的）
  const bossCount = leaders.filter(e => e.isBoss).length;

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#6A1B9A" />

      {/* 顶栏 */}
      <View style={{ backgroundColor: '#6A1B9A', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={() => router.back()} style={{ paddingRight: 8 }}>
            <Text style={{ color: '#CE93D8', fontSize: 24 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#CE93D8', fontSize: 10, letterSpacing: 2 }}>中华人民共和国</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>
              📜 国家领导人名单
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 10, paddingVertical: 6 }}>
            <Text style={{ color: '#CE93D8', fontSize: 9 }}>您的职务</Text>
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', marginTop: 1 }}>
              {save.playerPosition || save.rankName}
            </Text>
          </View>
        </View>

        {/* 状态条 */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', padding: 8, alignItems: 'center' }}>
            <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{leaders.length}</Text>
            <Text style={{ color: '#CE93D8', fontSize: 9 }}>名单人数</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', padding: 8, alignItems: 'center' }}>
            <Text style={{ color: bossCount > 0 ? '#FFD54F' : '#CE93D8', fontSize: 15, fontWeight: '700' }}>{bossCount}</Text>
            <Text style={{ color: '#CE93D8', fontSize: 9 }}>关联上司</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.12)', padding: 8, alignItems: 'center' }}>
            <Text style={{ color: playerInList ? '#76FF7A' : '#CE93D8', fontSize: 15, fontWeight: '700' }}>
              {playerInList ? '✓ 在列' : '未入列'}
            </Text>
            <Text style={{ color: '#CE93D8', fontSize: 9 }}>您的状态</Text>
          </View>
        </View>

        {/* 玩家提示 */}
        <View style={{ backgroundColor: playerInList ? '#4A148C' : '#5C1A8A', borderWidth: 1, borderColor: '#CE93D8', padding: 8, marginTop: 8 }}>
          <Text style={{ color: playerInList ? '#fff' : '#CE93D8', fontSize: 11, lineHeight: 16 }}>
            {playerInList
              ? `🏅 您（${save.playerName}）已进入国家领导人名单 · ${save.playerPosition || save.rankName}`
              : `📌 当前${save.rankName}（${save.rankLevel}级）· 晋升至省部级（10级）以上可进入名单`}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14 }} contentInsetAdjustmentBehavior="automatic">
        {/* 图例说明 */}
        <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: '#E0D8F0', padding: 10, marginBottom: 12, flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 10, height: 10, backgroundColor: '#F57F17' }} />
            <Text style={{ fontSize: 10, color: '#555' }}>您本人</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 10, height: 10, backgroundColor: '#C62828' }} />
            <Text style={{ fontSize: 10, color: '#555' }}>直属上司（影响晋升）</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ width: 10, height: 10, backgroundColor: '#E65100' }} />
            <Text style={{ fontSize: 10, color: '#555' }}>二/三级上司</Text>
          </View>
        </View>

        {tierOrder.map(tier => {
          const entries = grouped[tier];
          if (!entries || entries.length === 0) return null;
          const cfg = TIER_CONFIG[tier];
          const expanded = expandedTiers.has(tier);
          return (
            <View key={tier} style={{ marginBottom: 14 }}>
              {/* 层级标题栏（可折叠）*/}
              <Pressable
                onPress={() => toggleTier(tier)}
                style={{ backgroundColor: cfg.bg, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, marginBottom: expanded ? 6 : 0 }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700', letterSpacing: 1 }}>{cfg.label}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 9, marginTop: 1 }}>{cfg.desc} · 共 {entries.length} 人</Text>
                </View>
                <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 16 }}>{expanded ? '▲' : '▼'}</Text>
              </Pressable>
              {expanded && entries.map(e => renderEntry(e))}
            </View>
          );
        })}

        {/* 底部说明 */}
        <View style={{ backgroundColor: '#EDE7F6', borderWidth: 1, borderColor: '#B39DDB', padding: 12, marginTop: 4 }}>
          <Text style={{ fontSize: 10, color: '#4527A0', lineHeight: 16 }}>
            💡 标注「直属/二/三级上司」的条目与您的游戏存档关联，反映您的真实晋升关系链。
            上司满意度越高，晋升审批速度越快，政策推行阻力越小。{'\n'}
            本名单为游戏模拟，人物关系与现实无关。
          </Text>
        </View>
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}


