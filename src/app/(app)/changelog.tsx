// 更新说明页面 — 版本历史记录
import { ScrollView, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

// ─── 版本数据 ────────────────────────────────────────────────

type ChangeType = '新增' | '修复' | '优化' | '调整';

interface ChangeItem {
  type: ChangeType;
  text: string;
}

interface VersionEntry {
  version: string;
  label: string;
  date: string;
  summary: string;
  changes: ChangeItem[];
}

const CHANGE_TYPE_COLOR: Record<ChangeType, { bg: string; text: string }> = {
  '新增': { bg: '#E8F5E9', text: '#2A7A3B' },
  '修复': { bg: '#FFF3E0', text: '#B36800' },
  '优化': { bg: '#E3F2FD', text: '#1565C0' },
  '调整': { bg: '#F3E5F5', text: '#6A1B9A' },
};

const VERSIONS: VersionEntry[] = [
  {
    version: 'v40',
    label: '数值平衡修复',
    date: '2026-05-17',
    summary: '修复政绩数值系统三项失衡问题，让游戏进程更加流畅合理',
    changes: [
      { type: '修复', text: '月度工作报告的政绩奖励（8-20分/月）此前未实际发放，现已正确累加到玩家政绩' },
      { type: '优化', text: '提升基础日政绩增速（0.12→0.20点/天），改善低级别无下属阶段前期体验' },
      { type: '调整', text: '调低高级别（省长~总书记，Lv10-15）晋升政绩门槛，使通关路径更合理可达' },
    ],
  },
  {
    version: 'v39',
    label: '时间系统修复',
    date: '2026-05-16',
    summary: '统一游戏时间系统，消除年/月/周期边界错位',
    changes: [
      { type: '修复', text: '将游戏年统一为360天（12×30），消除原365天制导致的5天"孤立期"' },
      { type: '修复', text: '月度报告「第X月」显示错误：由累计月数改为年内月份（第1-12月）' },
      { type: '修复', text: '仕途履历 formatTenure 修复可能显示"12个月"的溢出 bug' },
      { type: '调整', text: '同步修正成就系统「初心不改」「十年磨一剑」「老黄牛精神」的达成天数描述' },
      { type: '调整', text: '部委轮换、结婚纪念日、子女年龄等时间计算全部对齐新年制' },
    ],
  },
  {
    version: 'v38',
    label: '新增三大核心玩法',
    date: '2026-05-15',
    summary: '大幅扩充中高级别玩法内容，增加反腐、民意、政策三大新系统',
    changes: [
      { type: '新增', text: '反腐专项行动页：案件库、调查进度条、最终处置决定' },
      { type: '新增', text: '民意调查系统：发起调查项目、追踪进度、查看结果分析' },
      { type: '新增', text: '政策研究院：政策研究立项、草案制定、颁布实施追踪' },
      { type: '优化', text: '首页功能入口重构为6大模块分组（日常政务、干部管理、城市建设、政治生态、高层特权、个人发展）' },
      { type: '修复', text: '全站空白/占位页面检查，所有页面确保有实际可交互内容' },
    ],
  },
  {
    version: 'v37',
    label: '游戏系统审计',
    date: '2026-05-14',
    summary: '对游戏数值系统进行全面审计，为后续平衡修复奠定基础',
    changes: [
      { type: '优化', text: '扫描全部时间周期常数，建立月/年/季度/轮换/交流一致性清单' },
      { type: '优化', text: '梳理政绩收入来源（日常增速、部门行动、会议任务、上司任务、建设项目）' },
    ],
  },
  {
    version: 'v36',
    label: '城市经营增强',
    date: '2026-05-12',
    summary: '新增多项城市建设与治理功能',
    changes: [
      { type: '新增', text: '信访办系统：群众来访事件、接访处置、满意度影响' },
      { type: '新增', text: '公众舆情页：媒体报道、舆情热度、应对策略' },
      { type: '新增', text: '专项整治行动：专项运动启动、推进、收尾三阶段' },
      { type: '优化', text: '城市建设项目新增省级大型工程（高铁站、机场扩建等）' },
    ],
  },
  {
    version: 'v35',
    label: '家庭系统完善',
    date: '2026-05-10',
    summary: '家庭生活系统全面升级，子女成长路径更丰富',
    changes: [
      { type: '新增', text: '子女学习与品德成长里程碑系统，达成后给予政绩奖励' },
      { type: '新增', text: '配偶关系危机事件：关系值归零触发婚姻危机弹窗' },
      { type: '优化', text: '家庭幸福度计算优化：配偶关系值×0.6 + 子女平均分×0.4' },
      { type: '修复', text: '子女年龄计算精度修复（360天年制对齐）' },
    ],
  },
  {
    version: 'v34',
    label: '派系政治上线',
    date: '2026-05-08',
    summary: '引入改革派/务实派双派系博弈玩法',
    changes: [
      { type: '新增', text: '派系倾向系统：改革派与务实派每月受事件影响动态变化' },
      { type: '新增', text: '派系冲突事件：双派系差距过大时触发政治危机弹窗' },
      { type: '新增', text: '派系页面：查看当前倾向、历史走势、立场说明' },
    ],
  },
  {
    version: 'v33',
    label: '干部管理扩展',
    date: '2026-05-05',
    summary: '干部体系更加完整，新增多种人事管理功能',
    changes: [
      { type: '新增', text: '年度干部晋升提报：市委书记以上职级可提名下属晋升' },
      { type: '新增', text: '干部交流任职：每180天触发外地干部来挂职事件' },
      { type: '新增', text: '干部排行榜：按能力值对所有下属排名' },
      { type: '优化', text: '招募系统新增调任历史下属（Tab3）功能' },
    ],
  },
  {
    version: 'v32',
    label: '初始版本',
    date: '2026-04-28',
    summary: '游戏核心框架搭建完成，基础玩法全部上线',
    changes: [
      { type: '新增', text: '主线晋升系统：乡镇科员→总书记16级晋升通道' },
      { type: '新增', text: '城市经营四项指标：GDP、民生、生态、营商环境' },
      { type: '新增', text: '上司任务系统：接受、完成、逾期惩罚完整闭环' },
      { type: '新增', text: '突发事件系统：每年最多6次随机事件处置' },
      { type: '新增', text: '公安治理：警力部署、案件侦破、治安指数' },
      { type: '新增', text: '角色创建系统：姓名、学历、籍贯、外貌选择' },
    ],
  },
];

// ─── 子组件 ──────────────────────────────────────────────────

function TypeBadge({ type }: { type: ChangeType }) {
  const colors = CHANGE_TYPE_COLOR[type];
  return (
    <View style={{ backgroundColor: colors.bg, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 3, marginRight: 7, flexShrink: 0 }}>
      <Text style={{ fontSize: 10, color: colors.text, fontWeight: '700' }}>{type}</Text>
    </View>
  );
}

function VersionCard({ entry, isLatest }: { entry: VersionEntry; isLatest: boolean }) {
  return (
    <View style={{
      backgroundColor: '#fff',
      borderWidth: isLatest ? 1.5 : 1,
      borderColor: isLatest ? '#A62121' : '#D9D9D9',
      marginBottom: 12,
    }}>
      {/* 版本头部 */}
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: isLatest ? '#A62121' : '#F4F4F0',
        borderBottomWidth: 1,
        borderBottomColor: isLatest ? '#8B1010' : '#E0E0E0',
      }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{
            backgroundColor: isLatest ? '#fff' : '#1D2D44',
            paddingHorizontal: 8,
            paddingVertical: 3,
          }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: isLatest ? '#A62121' : '#fff', letterSpacing: 1 }}>
              {entry.version}
            </Text>
          </View>
          <Text style={{ fontSize: 13, fontWeight: '700', color: isLatest ? '#fff' : '#1D2D44', letterSpacing: 0.5 }}>
            {entry.label}
          </Text>
          {isLatest && (
            <View style={{ backgroundColor: '#fff3', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 2 }}>
              <Text style={{ fontSize: 9, color: '#fff', fontWeight: '700', letterSpacing: 1 }}>最新</Text>
            </View>
          )}
        </View>
        <Text style={{ fontSize: 10, color: isLatest ? '#ffcccc' : '#888', letterSpacing: 0.5 }}>{entry.date}</Text>
      </View>

      {/* 版本摘要 */}
      <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6 }}>
        <Text style={{ fontSize: 12, color: '#555', lineHeight: 18, fontStyle: 'italic' }}>{entry.summary}</Text>
      </View>

      {/* 变更列表 */}
      <View style={{ paddingHorizontal: 14, paddingBottom: 12, gap: 7 }}>
        {entry.changes.map((item, idx) => (
          <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
            <TypeBadge type={item.type} />
            <Text style={{ fontSize: 12, color: '#333', lineHeight: 18, flex: 1 }}>{item.text}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── 页面主体 ────────────────────────────────────────────────

export default function ChangelogScreen() {
  const router = useRouter();

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D3B5E" />

      {/* 顶栏 */}
      <View style={{ backgroundColor: '#1D3B5E', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable onPress={() => router.back()} style={{ padding: 4 }}>
          <Text style={{ color: '#a0b4cc', fontSize: 20 }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontSize: 17, fontWeight: '700', letterSpacing: 2 }}>更新说明</Text>
          <Text style={{ color: '#a0b4cc', fontSize: 11, letterSpacing: 1, marginTop: 2 }}>VERSION HISTORY</Text>
        </View>
        <View style={{ backgroundColor: '#A62121', paddingHorizontal: 10, paddingVertical: 4 }}>
          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700', letterSpacing: 1 }}>{VERSIONS[0].version}</Text>
        </View>
      </View>

      {/* 图例说明 */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' }}>
        {(Object.entries(CHANGE_TYPE_COLOR) as [ChangeType, { bg: string; text: string }][]).map(([type, colors]) => (
          <View key={type} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <View style={{ backgroundColor: colors.bg, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 3 }}>
              <Text style={{ fontSize: 10, color: colors.text, fontWeight: '700' }}>{type}</Text>
            </View>
          </View>
        ))}
        <Text style={{ fontSize: 10, color: '#aaa', marginLeft: 4, alignSelf: 'center' }}>— 变更类型标识</Text>
      </View>

      <ScrollView contentInsetAdjustmentBehavior="automatic" style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {/* 版本历史列表 */}
        {VERSIONS.map((entry, idx) => (
          <VersionCard key={entry.version} entry={entry} isLatest={idx === 0} />
        ))}

        {/* 底部提示 */}
        <View style={{ alignItems: 'center', marginTop: 8 }}>
          <Text style={{ fontSize: 11, color: '#bbb', letterSpacing: 1 }}>以上为全部版本历史记录</Text>
        </View>
      </ScrollView>
    </View>
  );
}
