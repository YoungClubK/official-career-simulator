// 下属管理页面 - 全量显示+正副职任命+派系+履历+12级职级晋降+一键分配+一键考评+工作分配+年度考评

import { useFocusEffect, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ArchiveHeader } from '@/components/ArchiveHeader';
import { DossierCode, HairlineRule, SealBadge, TickScale } from '@/components/DetailDecor';
import { StatBar } from '@/components/StatBar';
import { useGame } from '@/ctx/GameContext';
import { appointSubordinate, assessSubordinate, autoAssignSubordinates, batchAssessSubordinates, demoteSubordinate, fillDeptStaff, getSubordinatesByRank, getSubResumes, promoteSubordinate, recordSubAppointment, transferSubordinate } from '@/db/gameApi';
import type { DeptKey, PlayerSave, Subordinate, SubResume } from '@/types/game';
import { C, F, SHADOW } from '@/lib/ds';
import { DEPT_CONFIG, FACTION_COLOR, FACTION_LABEL, gameDaysToDate, getAvatarBgColor, getSubAvatarEmoji, MINISTRY_POOL, SUB_LEVEL_NAMES } from '@/types/game';

// ── 工作任务池（按部门性质分类） ──────────────────────────────────
const WORK_TASKS: { label: string; desc: string; meritReward: number; abilityBonus: number; tag: string }[] = [
  { label: '经济调研',   desc: '深入企业和市场一线开展调研，提交专题报告', meritReward: 8,  abilityBonus: 2, tag: '经济' },
  { label: '信访接待',   desc: '负责信访案件处置，化解群众矛盾纠纷',       meritReward: 6,  abilityBonus: 1, tag: '民生' },
  { label: '项目督导',   desc: '赴重点项目现场督导，确保进度和质量',       meritReward: 10, abilityBonus: 3, tag: '建设' },
  { label: '政策宣讲',   desc: '组织基层政策宣传培训，提高干部执行力',     meritReward: 5,  abilityBonus: 2, tag: '培训' },
  { label: '专项整治',   desc: '牵头开展专项整治行动，整治行业乱象',       meritReward: 12, abilityBonus: 3, tag: '治理' },
  { label: '招商洽谈',   desc: '赴外省市参加招商活动，推介当地投资环境',   meritReward: 15, abilityBonus: 2, tag: '招商' },
  { label: '统计核查',   desc: '核查本辖区统计数据，保证数据质量',         meritReward: 4,  abilityBonus: 1, tag: '统计' },
  { label: '应急处置',   desc: '负责突发事件应急协调处置',                 meritReward: 18, abilityBonus: 4, tag: '应急' },
];

// ── 年度考评等级 ──────────────────────────────────────────────────
const ANNUAL_GRADES: {
  label: string; color: string; meritGain: number;
  abilityDelta: number; loyaltyDelta: number; expDelta: number; desc: string;
}[] = [
  { label: '优秀',   color: '#A62121', meritGain: 15, abilityDelta: 3,  loyaltyDelta: 5,  expDelta: 8,  desc: '获得年度优秀奖励，全面提升，忠诚度大幅上涨' },
  { label: '称职',   color: '#2a7a3b', meritGain: 8,  abilityDelta: 1,  loyaltyDelta: 2,  expDelta: 5,  desc: '完成本职工作，稳步成长，关系维持良好' },
  { label: '基本称职', color: '#7B5E2A', meritGain: 3,  abilityDelta: 0,  loyaltyDelta: -1, expDelta: 2,  desc: '尚可完成任务，但需改进，忠诚度略有下降' },
  { label: '不称职', color: '#666',    meritGain: 0,  abilityDelta: -2, loyaltyDelta: -5, expDelta: 0,  desc: '工作表现不达标，能力和忠诚度明显下降' },
];

// 部委人员视图（部长级12+专用）——仅展示本部委的固定编制人员
const MINISTRY_OFFICES_MAP: Record<string, { name: string; headTitle: string; duty: string; staff: { name: string; title: string; level: 'head' | 'deputy' | 'staff' }[] }[]> = {
  'GDP经济': [
    { name: '综合发展司', headTitle: '司长', duty: '统筹全国经济发展规划',
      staff: [{ name: '张宏远', title: '司长', level: 'head' }, { name: '李思成', title: '副司长', level: 'deputy' }, { name: '王立群', title: '副司长', level: 'deputy' }] },
    { name: '产业政策司', headTitle: '司长', duty: '推进产业结构调整升级',
      staff: [{ name: '陈博文', title: '司长', level: 'head' }, { name: '刘晓燕', title: '副司长', level: 'deputy' }] },
    { name: '数字经济司', headTitle: '司长', duty: '引导数字经济与实体经济融合',
      staff: [{ name: '孙志远', title: '司长', level: 'head' }, { name: '周磊', title: '副司长', level: 'deputy' }] },
    { name: '财务与预算处', headTitle: '处长', duty: '负责部委年度预算编制',
      staff: [{ name: '吴建国', title: '处长', level: 'head' }, { name: '赵晓梅', title: '副处长', level: 'deputy' }] },
  ],
  '民生保障': [
    { name: '社会保障司', headTitle: '司长', duty: '统筹城乡社会保障政策',
      staff: [{ name: '林德义', title: '司长', level: 'head' }, { name: '杨春梅', title: '副司长', level: 'deputy' }, { name: '黄志强', title: '副司长', level: 'deputy' }] },
    { name: '就业促进司', headTitle: '司长', duty: '推动就业政策落地见效',
      staff: [{ name: '马国华', title: '司长', level: 'head' }, { name: '钱思远', title: '副司长', level: 'deputy' }] },
    { name: '基层民生处', headTitle: '处长', duty: '直接对接基层群众诉求',
      staff: [{ name: '朱明辉', title: '处长', level: 'head' }, { name: '许丽华', title: '副处长', level: 'deputy' }] },
    { name: '政策法规处', headTitle: '处长', duty: '负责民生相关法规研制',
      staff: [{ name: '何昌盛', title: '处长', level: 'head' }, { name: '郑思华', title: '副处长', level: 'deputy' }] },
  ],
  '生态文明': [
    { name: '生态保护司', headTitle: '司长', duty: '推进自然保护区建设管理',
      staff: [{ name: '宋建民', title: '司长', level: 'head' }, { name: '冯志远', title: '副司长', level: 'deputy' }] },
    { name: '大气环境司', headTitle: '司长', duty: '统筹大气污染防治攻坚',
      staff: [{ name: '韩世杰', title: '司长', level: 'head' }, { name: '蒋玉清', title: '副司长', level: 'deputy' }] },
    { name: '资源节约处', headTitle: '处长', duty: '推动能源节约与循环利用',
      staff: [{ name: '唐建华', title: '处长', level: 'head' }, { name: '曾志强', title: '副处长', level: 'deputy' }] },
    { name: '环境监测处', headTitle: '处长', duty: '全国环境质量数据汇总分析',
      staff: [{ name: '彭国梁', title: '处长', level: 'head' }, { name: '邓思远', title: '副处长', level: 'deputy' }] },
  ],
  '营商环境': [
    { name: '市场准入司', headTitle: '司长', duty: '降低市场准入壁垒',
      staff: [{ name: '卢建中', title: '司长', level: 'head' }, { name: '苏明远', title: '副司长', level: 'deputy' }] },
    { name: '公平竞争司', headTitle: '司长', duty: '维护市场公平竞争秩序',
      staff: [{ name: '廖国建', title: '司长', level: 'head' }, { name: '姜思成', title: '副司长', level: 'deputy' }] },
    { name: '政务服务处', headTitle: '处长', duty: '推进"一网通办"改革',
      staff: [{ name: '谭志华', title: '处长', level: 'head' }, { name: '崔晓东', title: '副处长', level: 'deputy' }] },
    { name: '中小企业处', headTitle: '处长', duty: '扶持中小企业发展',
      staff: [{ name: '侯建国', title: '处长', level: 'head' }, { name: '史思远', title: '副处长', level: 'deputy' }] },
  ],
  '社会治安': [
    { name: '治安管理司', headTitle: '司长', duty: '全国治安态势研判与部署',
      staff: [{ name: '许志强', title: '司长', level: 'head' }, { name: '闫国平', title: '副司长', level: 'deputy' }] },
    { name: '网络安全司', headTitle: '司长', duty: '防范打击网络违法犯罪',
      staff: [{ name: '秦志远', title: '司长', level: 'head' }, { name: '杜晓峰', title: '副司长', level: 'deputy' }] },
    { name: '综合协调处', headTitle: '处长', duty: '跨部门协同治安专项行动',
      staff: [{ name: '薛建平', title: '处长', level: 'head' }, { name: '贾思华', title: '副处长', level: 'deputy' }] },
  ],
  '外交事务': [
    { name: '双边关系司', headTitle: '司长', duty: '负责重点国家双边外交',
      staff: [{ name: '魏志国', title: '司长', level: 'head' }, { name: '傅思远', title: '副司长', level: 'deputy' }] },
    { name: '多边合作司', headTitle: '司长', duty: '推动多边国际合作',
      staff: [{ name: '蓝建华', title: '司长', level: 'head' }, { name: '余晓明', title: '副司长', level: 'deputy' }] },
    { name: '礼宾与翻译处', headTitle: '处长', duty: '重大外事活动礼宾安排',
      staff: [{ name: '欧阳志', title: '处长', level: 'head' }, { name: '司马远', title: '副处长', level: 'deputy' }] },
  ],
  '国家安全': [
    { name: '战略研究司', headTitle: '司长', duty: '国家安全形势分析研判',
      staff: [{ name: '常志强', title: '司长', level: 'head' }, { name: '段思远', title: '副司长', level: 'deputy' }] },
    { name: '情报协调处', headTitle: '处长', duty: '统筹协调涉密情报工作',
      staff: [{ name: '路建国', title: '处长', level: 'head' }, { name: '邵思华', title: '副处长', level: 'deputy' }] },
  ],
};

type Tab = 'all' | 'appointed' | 'transferred';

// ── 部长级专用子组件：本部委人员名单 ──
type OfficeItem = { name: string; headTitle: string; duty: string; staff: { name: string; title: string; level: 'head' | 'deputy' | 'staff' }[] };
function MinistryRosterView({ save, offices, allStaff, headCnt, deputyCnt, onBack }: {
  save: PlayerSave;
  offices: OfficeItem[];
  allStaff: OfficeItem['staff'];
  headCnt: number;
  deputyCnt: number;
  onBack: () => void;
}) {
  const [expandedOffice, setExpandedOffice] = useState<string | null>(null);
  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#0D1F35" />
      <View style={{ backgroundColor: '#0F1E30', paddingTop: 52, paddingBottom: 12, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Pressable onPress={onBack}>
            <Text style={{ color: '#a0b4cc', fontSize: 22 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10, letterSpacing: 1 }}>国务院 · {save.cityName}</Text>
            <Text style={{ color: '#fff', fontSize: 16, fontWeight: '700', letterSpacing: 1 }}>本部委人员名单</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#a0b4cc', fontSize: 10 }}>编制人员</Text>
            <Text style={{ color: '#FFD700', fontSize: 14, fontWeight: '700' }}>{allStaff.length} 人</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
          {[
            { label: '司/处级正职', count: headCnt, color: '#A62121' },
            { label: '司/处级副职', count: deputyCnt, color: '#90CAF9' },
            { label: '下设机构数', count: offices.length, color: '#FFD700' },
          ].map(item => (
            <View key={item.label} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.08)', padding: 8, alignItems: 'center' }}>
              <Text style={{ color: item.color, fontSize: 16, fontWeight: '700' }}>{item.count}</Text>
              <Text style={{ color: '#a0b4cc', fontSize: 9, marginTop: 2 }}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>
      <View style={{ backgroundColor: '#E8EAF6', borderBottomWidth: 1, borderBottomColor: '#9FA8DA', paddingHorizontal: 14, paddingVertical: 8 }}>
        <Text style={{ fontSize: 11, color: '#283593', lineHeight: 18 }}>
          🏛️ 以下人员为<Text style={{ fontWeight: '700' }}>{save.cityName}</Text>独立编制，由<Text style={{ fontWeight: '700' }}>中央组织部</Text>统一管理
        </Text>
        <Text style={{ fontSize: 10, color: '#5C6BC0', marginTop: 4, lineHeight: 16 }}>
          ℹ️ 部委级干部人事由中央组织部统一调配，本级无考评与任命权限。如需人员调配，须经组织部审批程序。
        </Text>
      </View>
      <FlatList
        data={offices}
        keyExtractor={o => o.name}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        contentInsetAdjustmentBehavior="automatic"
        renderItem={({ item: office }) => {
          const isExp = expandedOffice === office.name;
          return (
            <View style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: isExp ? '#9FA8DA' : '#D9D9D9', overflow: 'hidden' }}>
              <Pressable
                onPress={() => setExpandedOffice(isExp ? null : office.name)}
                style={{ flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 }}
              >
                <View style={{ backgroundColor: '#0F1E30', paddingHorizontal: 7, paddingVertical: 3 }}>
                  <Text style={{ color: '#fff', fontSize: 9 }}>{office.headTitle}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#1D2D44' }}>{office.name}</Text>
                  <Text style={{ fontSize: 10, color: '#999', marginTop: 2 }}>{office.duty}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 2 }}>
                  <Text style={{ fontSize: 12, color: '#A62121', fontWeight: '700' }}>{office.staff.length} 人</Text>
                  <Text style={{ fontSize: 10, color: '#aaa' }}>{isExp ? '▲ 收起' : '▼ 展开'}</Text>
                </View>
              </Pressable>
              {isExp && (
                <View style={{ borderTopWidth: 1, borderTopColor: '#F0EEEA' }}>
                  {office.staff.map((s, si) => {
                    const lc = s.level === 'head' ? '#A62121' : s.level === 'deputy' ? '#1D2D44' : '#777';
                    const ll = s.level === 'head' ? '正职' : s.level === 'deputy' ? '副职' : '科员';
                    return (
                      <View key={si} style={{
                        flexDirection: 'row', alignItems: 'center',
                        paddingVertical: 9, paddingHorizontal: 12, gap: 8,
                        borderBottomWidth: si < office.staff.length - 1 ? 1 : 0, borderBottomColor: '#F5F5F5',
                        backgroundColor: si % 2 === 0 ? '#FAFAFA' : '#fff',
                      }}>
                        <View style={{ backgroundColor: lc, paddingHorizontal: 5, paddingVertical: 2, minWidth: 28, alignItems: 'center' }}>
                          <Text style={{ color: '#fff', fontSize: 8, fontWeight: '700' }}>{ll}</Text>
                        </View>
                        <Text style={{ flex: 1, fontSize: 13, color: '#222', fontWeight: '600' }}>{s.name}</Text>
                        <Text style={{ fontSize: 11, color: '#888' }}>{s.title}</Text>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          );
        }}
      />
    </View>
  );
}

// ── 副总理以上：管辖部门模式 ─────────────────────────────────────
// 参照现实中国政府架构的主要国务院下属部门
const SUPERVISED_DEPTS: {
  id: string; icon: string; name: string; headTitle: string;
  staffCount: number; functions: string[]; vpAssign: string;
}[] = [
  { id: 'ndrc',    icon: '📊', name: '国家发展和改革委员会', headTitle: '主任',   staffCount: 1200, functions: ['宏观经济调控','固定资产投资审批','价格监管','区域协调发展'], vpAssign: '第一副总理' },
  { id: 'mof',     icon: '💰', name: '财政部',               headTitle: '部长',   staffCount: 800,  functions: ['国家预算编制','税收政策','国债管理','转移支付'], vpAssign: '第一副总理' },
  { id: 'pboc',    icon: '🏦', name: '中国人民银行',          headTitle: '行长',   staffCount: 3000, functions: ['货币政策制定','金融稳定','外汇管理','银行监管'], vpAssign: '第一副总理' },
  { id: 'mci',     icon: '🏭', name: '工业和信息化部',        headTitle: '部长',   staffCount: 600,  functions: ['工业发展规划','信息化推进','制造业升级','5G政策'], vpAssign: '第一副总理' },
  { id: 'moe',     icon: '🎓', name: '教育部',               headTitle: '部长',   staffCount: 500,  functions: ['教育政策','高考制度','义务教育','高校管理'], vpAssign: '第二副总理' },
  { id: 'nhc',     icon: '🏥', name: '国家卫生健康委员会',    headTitle: '主任',   staffCount: 700,  functions: ['公共卫生','医疗改革','药品监管','人口政策'], vpAssign: '第二副总理' },
  { id: 'mca',     icon: '🏘️', name: '民政部',               headTitle: '部长',   staffCount: 400,  functions: ['社会救助','社区治理','婚姻登记','慈善管理'], vpAssign: '第二副总理' },
  { id: 'molss',   icon: '👷', name: '人力资源和社会保障部',  headTitle: '部长',   staffCount: 900,  functions: ['就业政策','社会保险','工资标准','职业培训'], vpAssign: '第二副总理' },
  { id: 'mfa',     icon: '🌐', name: '外交部',               headTitle: '部长',   staffCount: 6000, functions: ['双边外交','多边合作','领事保护','外交礼宾'], vpAssign: '第三副总理' },
  { id: 'cmac',    icon: '🏢', name: '国务院港澳事务办公室',  headTitle: '主任',   staffCount: 200,  functions: ['港澳政策制定','一国两制落实','经济合作','人员交流'], vpAssign: '第三副总理' },
  { id: 'tac',     icon: '🤝', name: '国务院台湾事务办公室',  headTitle: '主任',   staffCount: 300,  functions: ['对台政策','两岸交流','经贸往来','涉台法律'], vpAssign: '第三副总理' },
  { id: 'mnd',     icon: '⚔️', name: '国防部',               headTitle: '部长',   staffCount: 50000, functions: ['国防建设','军事外交','国防动员','军民融合'], vpAssign: '（中央军委）' },
  { id: 'mps',     icon: '🛡️', name: '公安部',               headTitle: '部长',   staffCount: 8000, functions: ['社会治安','打击犯罪','出入境管理','网络安全'], vpAssign: '第二副总理' },
  { id: 'samr',    icon: '⚖️', name: '国家市场监督管理总局',  headTitle: '局长',   staffCount: 1100, functions: ['市场秩序监管','食品安全','知识产权','反垄断'], vpAssign: '第一副总理' },
  { id: 'mee',     icon: '🌿', name: '生态环境部',            headTitle: '部长',   staffCount: 600,  functions: ['环境保护','碳排放管理','生态修复','排污许可'], vpAssign: '第二副总理' },
];

const DEPT_VP_TABS = ['全部部委', '第一副总理', '第二副总理', '第三副总理', '（中央军委）'];

function DeptManagementView({ save, router }: { save: PlayerSave; router: ReturnType<typeof useRouter> }) {
  const [deptTab, setDeptTab] = useState('全部部委');
  const [expanded, setExpanded] = useState<string | null>(null);

  const filtered = deptTab === '全部部委'
    ? SUPERVISED_DEPTS
    : SUPERVISED_DEPTS.filter(d => d.vpAssign === deptTab);

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      {/* 顶栏 */}
      <View style={{ backgroundColor: '#1D2D44', paddingTop: 52, paddingBottom: 14, paddingHorizontal: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable onPress={() => router.back()}>
            <Text style={{ color: '#a0b4cc', fontSize: 22 }}>‹</Text>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'rgba(160,180,204,0.7)', fontSize: 9, letterSpacing: 3 }}>国务院 · 管辖部门</Text>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>🏛️ 管辖部门总览</Text>
            <Text style={{ color: 'rgba(160,180,204,0.8)', fontSize: 10, marginTop: 2 }}>{save.rankName} · 国务院直属 {SUPERVISED_DEPTS.length} 个部委</Text>
          </View>
        </View>
      </View>

      {/* 分管Tab */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, backgroundColor: '#fff', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' }} contentContainerStyle={{ paddingHorizontal: 6 }}>
        {DEPT_VP_TABS.map(t => (
          <Pressable key={t} onPress={() => setDeptTab(t)} style={{ paddingHorizontal: 10, paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: deptTab === t ? '#1D2D44' : 'transparent' }}>
            <Text style={{ fontSize: 11, fontWeight: deptTab === t ? '700' : '400', color: deptTab === t ? '#1D2D44' : '#888' }}>{t}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 12, gap: 8 }}>
        {filtered.map(dept => {
          const isOpen = expanded === dept.id;
          // 模拟人员编制数（略有浮动）
          const actualStaff = dept.staffCount + Math.floor(Math.sin(dept.id.charCodeAt(0)) * dept.staffCount * 0.05);
          const staffRatio = Math.min(100, Math.round((actualStaff / dept.staffCount) * 100));

          return (
            <Pressable
              key={dept.id}
              onPress={() => setExpanded(isOpen ? null : dept.id)}
              style={{ backgroundColor: '#fff', borderWidth: 1, borderColor: isOpen ? '#1D2D44' : '#D8D8D8' }}
            >
              {/* 卡片头 */}
              <View style={{ flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 }}>
                <Text style={{ fontSize: 20 }}>{dept.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#1D2D44' }}>{dept.name}</Text>
                  <Text style={{ fontSize: 10, color: '#888', marginTop: 1 }}>正职：{dept.headTitle} · 编制人数：{dept.staffCount.toLocaleString()}人 · {dept.vpAssign}分管</Text>
                </View>
                <Text style={{ fontSize: 11, color: '#aaa' }}>{isOpen ? '▲' : '▼'}</Text>
              </View>

              {/* 展开详情 */}
              {isOpen && (
                <View style={{ borderTopWidth: 1, borderTopColor: '#F0F0F0', padding: 12, gap: 10 }}>
                  {/* 编制人员情况 */}
                  <View style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ fontSize: 10, color: '#555', fontWeight: '600' }}>人员编制情况</Text>
                      <Text style={{ fontSize: 10, color: staffRatio >= 95 ? '#2a7a3b' : '#A62121' }}>
                        {actualStaff.toLocaleString()} / {dept.staffCount.toLocaleString()}人（{staffRatio}%）
                      </Text>
                    </View>
                    <View style={{ height: 5, backgroundColor: '#EEE', borderRadius: 3 }}>
                      <View style={{ width: `${staffRatio}%`, height: 5, backgroundColor: staffRatio >= 95 ? '#2a7a3b' : '#E08030', borderRadius: 3 }} />
                    </View>
                    {staffRatio < 90 && (
                      <Text style={{ fontSize: 9, color: '#A62121' }}>⚠️ 人员不足，系统将自动按编制补充</Text>
                    )}
                  </View>

                  {/* 职能列表 */}
                  <View style={{ gap: 4 }}>
                    <Text style={{ fontSize: 10, color: '#555', fontWeight: '600' }}>主要职能</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                      {dept.functions.map(fn => (
                        <View key={fn} style={{ backgroundColor: '#EEF4FF', paddingHorizontal: 7, paddingVertical: 3 }}>
                          <Text style={{ fontSize: 9, color: '#1D2D44' }}>{fn}</Text>
                        </View>
                      ))}
                    </View>
                  </View>

                  {/* 分管副总理说明 */}
                  <View style={{ backgroundColor: '#F4F4F0', padding: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 9, color: '#888' }}>分管领导：</Text>
                    <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>
                      {dept.vpAssign === '（中央军委）' ? '中央军事委员会（副总理协助联络）' : `国务院${dept.vpAssign}`}
                    </Text>
                  </View>
                </View>
              )}
            </Pressable>
          );
        })}
        <View style={{ height: 20 }} />
      </ScrollView>
    </View>
  );
}

export default function SubordinatesScreen() {
  const router = useRouter();
  const { save, updateGameSave } = useGame();
  const [subordinates, setSubordinates] = useState<Subordinate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSub, setSelectedSub] = useState<Subordinate | null>(null);
  const [feedback, setFeedback] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferCity, setTransferCity] = useState('');
  const [resumeModal, setResumeModal] = useState<{ sub: Subordinate; resumes: SubResume[] } | null>(null);
  const [promotingId, setPromotingId] = useState<string | null>(null);
  const [batchLoading, setBatchLoading] = useState(false);
  // 工作分配面板：subId → 已分配任务label
  const [workAssignments, setWorkAssignments] = useState<Record<string, string>>({});
  // 面板模式：null / 'work' / 'review'
  const [subPanelMode, setSubPanelMode] = useState<Record<string, 'work' | 'review' | null>>({});
  // 年度考评正在执行
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      if (!save) return;
      setLoading(true);
      getSubordinatesByRank(save.id, save.rankLevel).then(data => {
        setSubordinates(data);
      }).catch(() => {}).finally(() => setLoading(false));
    }, [save?.id])
  );

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3000);
  };

  const getAppointedForDeptPosition = (deptKey: DeptKey, position: 'head' | 'deputy') => {
    return subordinates.filter(s => s.appointedDept === deptKey && s.deptPosition === position && s.isAppointed);
  };

  const handleAppoint = async (sub: Subordinate, deptKey: DeptKey, position: 'head' | 'deputy' | 'staff') => {
    if (!save) return;
    const cfg = DEPT_CONFIG[deptKey];
    let roleLabel: string;
    if (position === 'head') {
      roleLabel = cfg.headTitle;
      const existing = getAppointedForDeptPosition(deptKey, 'head');
      if (existing.length >= 1 && !existing.find(s => s.id === sub.id)) {
        showFeedback(`${cfg.name}正职已有人选，请先解除`);
        return;
      }
    } else if (position === 'deputy') {
      roleLabel = cfg.deputyTitle;
      const existing = getAppointedForDeptPosition(deptKey, 'deputy');
      if (existing.length >= 3 && !existing.find(s => s.id === sub.id)) {
        showFeedback(`${cfg.name}副职已满（最多3名），请先解除一名副职`);
        return;
      }
    } else {
      roleLabel = `${cfg.name}科员`;
    }
    await appointSubordinate(sub.id, `${deptKey}_${position}`, roleLabel, deptKey, position);
    await recordSubAppointment({ ...sub, appointedRole: roleLabel, appointedDept: deptKey }, save.gameDays, 'appoint');
    if (deptKey === 'police' && position === 'head') {
      await updateGameSave({ policeChiefName: sub.name });
    }
    // 任命正/副职后自动补充科员
    let staffMsg = '';
    if (position === 'head' || position === 'deputy') {
      const added = await fillDeptStaff(save.id, save.userId, deptKey);
      staffMsg = added > 0 ? `，已自动补充 ${added} 名科员` : '';
    }
    showFeedback(`已任命 ${sub.name} 为${roleLabel}${staffMsg}`);
    setSelectedSub(null);
    getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
  };

  const handleRemove = async (sub: Subordinate) => {
    if (!save) return;
    await appointSubordinate(sub.id, null, null, null);
    await recordSubAppointment(sub, save.gameDays, 'remove');
    if (sub.appointedDept === 'police' && sub.deptPosition === 'head') {
      await updateGameSave({ policeChiefName: null });
    }
    showFeedback(`已解除 ${sub.name} 的职务`);
    setSelectedSub(null);
    getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
  };

  const handleAssess = async (sub: Subordinate) => {
    if (!save) return;
    const daysSince = save.gameDays - sub.lastAssessedDay;
    if (daysSince < 90) {
      showFeedback(`${sub.name} 上次考评不足90天，请稍后`);
      return;
    }
    const abilityDelta = Math.floor(Math.random() * 6) - 1;
    const loyaltyDelta = Math.floor(Math.random() * 4) - 1;
    const integrityDelta = Math.floor(Math.random() * 4) - 2;
    const expDelta = 3 + Math.floor(Math.random() * 4);
    await assessSubordinate(sub.id, save.gameDays, abilityDelta, loyaltyDelta, integrityDelta, expDelta);
    await updateGameSave({ meritPoints: save.meritPoints + 5 });
    showFeedback(`考评完成：${sub.name} 经验+${expDelta}，政绩+5`);
    getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
  };

  const handleTransfer = async () => {
    if (!save || !selectedSub || !transferCity.trim()) return;
    await transferSubordinate(selectedSub.id, transferCity.trim());
    showFeedback(`已将 ${selectedSub.name} 调任至${transferCity.trim()}`);
    setShowTransferModal(false);
    setTransferCity('');
    setSelectedSub(null);
    getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
  };

  const handlePromote = async (sub: Subordinate) => {
    if (!save) return;
    const maxSubLevel = Math.min(12, save.rankLevel);
    if (sub.subLevel >= maxSubLevel) {
      showFeedback(`⚠️ ${sub.name} 级别已达上限（主角级别限制）`);
      return;
    }
    setPromotingId(sub.id);
    try {
      const deptName = DEPT_CONFIG[sub.appointedDept ?? 'police']?.name ?? '机关';
      await promoteSubordinate(save.id, sub.id, sub.subLevel, save.gameDays, sub.position, deptName);
      showFeedback(`✅ ${sub.name} 晋升为 ${SUB_LEVEL_NAMES[Math.min(12, sub.subLevel + 1)]}`);
      getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
    } catch {
      showFeedback('操作失败，请重试');
    } finally {
      setPromotingId(null);
    }
  };

  const handleDemote = async (sub: Subordinate) => {
    if (!save || sub.subLevel <= 1) return;
    setPromotingId(sub.id);
    try {
      const deptName = DEPT_CONFIG[sub.appointedDept ?? 'police']?.name ?? '机关';
      await demoteSubordinate(save.id, sub.id, sub.subLevel, save.gameDays, sub.position, deptName);
      showFeedback(`⚠️ ${sub.name} 降级为 ${SUB_LEVEL_NAMES[sub.subLevel - 1]}`);
      getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
    } catch {
      showFeedback('操作失败，请重试');
    } finally {
      setPromotingId(null);
    }
  };

  const handleViewResume = async (sub: Subordinate) => {
    if (!save) return;
    const resumes = await getSubResumes(sub.id);
    setResumeModal({ sub, resumes });
  };

  // 一键分配岗位：正职满→副职→科员级联分配
  const handleAutoAssign = async () => {
    if (!save) return;
    setBatchLoading(true);
    const count = await autoAssignSubordinates(save.id, save.userId);
    await getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
    setBatchLoading(false);
    if (count > 0) {
      showFeedback(`✅ 一键分配完成，共任命 ${count} 名干部（优先正职→副职→科员）`);
    } else {
      showFeedback('所有岗位已满员或暂无待分配人员');
    }
  };

  // 一键考评：批量考评所有在岗下属
  const handleBatchAssess = async () => {
    if (!save) return;
    setBatchLoading(true);
    try {
      const count = await batchAssessSubordinates(save.id, save.gameDays);
      await getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
      showFeedback(count > 0 ? `✅ 一键考评完成，共考评 ${count} 名在岗人员` : '暂无在岗下属可考评');
    } catch {
      showFeedback('操作失败，请重试');
    } finally {
      setBatchLoading(false);
    }
  };

  // ── 分配工作任务 ──
  const handleAssignWork = async (sub: Subordinate, task: typeof WORK_TASKS[0]) => {
    if (!save) return;
    // 记录分配（内存态，本次会话有效）
    setWorkAssignments(prev => ({ ...prev, [sub.id]: task.label }));
    // 执行任务效果：能力提升 + 政绩奖励
    if (task.abilityBonus > 0 || task.meritReward > 0) {
      await assessSubordinate(sub.id, save.gameDays, task.abilityBonus, 0, 0, 2);
      await updateGameSave({ meritPoints: save.meritPoints + task.meritReward });
    }
    setSubPanelMode(prev => ({ ...prev, [sub.id]: null }));
    showFeedback(`✅ 已向 ${sub.name} 分配「${task.label}」，政绩+${task.meritReward}`);
    getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
  };

  // ── 年度考评（评级制） ──
  const handleAnnualReview = async (sub: Subordinate, grade: typeof ANNUAL_GRADES[0]) => {
    if (!save) return;
    const daysSince = save.gameDays - sub.lastAssessedDay;
    if (daysSince < 30) {
      showFeedback(`${sub.name} 近期已接受考评，请30天后再进行`);
      return;
    }
    setReviewingId(sub.id);
    await assessSubordinate(
      sub.id, save.gameDays,
      grade.abilityDelta, grade.loyaltyDelta, 0, grade.expDelta
    );
    if (grade.meritGain > 0) {
      await updateGameSave({ meritPoints: save.meritPoints + grade.meritGain });
    }
    setSubPanelMode(prev => ({ ...prev, [sub.id]: null }));
    setReviewingId(null);
    showFeedback(`📋 ${sub.name} 年度考评「${grade.label}」完成，政绩+${grade.meritGain}`);
    getSubordinatesByRank(save.id, save.rankLevel).then(setSubordinates);
  };

  const filteredSubs = subordinates.filter(s => {
    if (tab === 'appointed') return s.isAppointed && !s.transferredCity;
    if (tab === 'transferred') return !!s.transferredCity;
    return !s.transferredCity;
  });

  const totalCount = subordinates.filter(s => !s.transferredCity).length;
  const appointedCount = subordinates.filter(s => s.isAppointed && !s.transferredCity).length;
  const transferredCount = subordinates.filter(s => !!s.transferredCity).length;

  const renderSub = ({ item }: { item: Subordinate }) => {
    const needsAssess = save ? (save.gameDays - item.lastAssessedDay) >= 90 : false;
    const isExpanded = selectedSub?.id === item.id;
    const avatarEmoji = getSubAvatarEmoji(item.avatarId ?? 0, item.gender ?? '男');
    const avatarBg    = getAvatarBgColor(item.avatarId ?? 0, item.faction ?? 'neutral');
    const isTransferred = !!item.transferredCity;
    const factionLabel = FACTION_LABEL[item.faction] ?? '无';
    const factionColor = FACTION_COLOR[item.faction] ?? '#888';
    const levelName = SUB_LEVEL_NAMES[item.subLevel] ?? '待定';
    const currentWork = workAssignments[item.id];
    const panelMode = subPanelMode[item.id] ?? null;

    return (
      <Pressable
        onPress={() => setSelectedSub(isExpanded ? null : item)}
        style={{
          backgroundColor: isTransferred ? '#F7F6F2' : '#fff',
          borderRadius: 10,
          borderWidth: 1,
          borderColor: isExpanded ? '#1D2D44' : '#E8E8E2',
          borderLeftWidth: isExpanded ? 4 : 1,
          borderLeftColor: isExpanded ? '#1D2D44' : '#E8E8E2',
          padding: 14,
          marginBottom: 8,
          opacity: isTransferred ? 0.72 : 1,
          shadowColor: '#1D2D44',
          shadowOffset: { width: 0, height: isExpanded ? 3 : 1 },
          shadowOpacity: isExpanded ? 0.12 : 0.05,
          shadowRadius: isExpanded ? 6 : 2,
          elevation: isExpanded ? 3 : 1,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
          {/* 头像 */}
          <View style={{
            width: 46, height: 46, borderRadius: 23,
            backgroundColor: avatarBg,
            alignItems: 'center', justifyContent: 'center',
            borderWidth: 2.5,
            borderColor: isExpanded ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.35)',
            shadowColor: avatarBg, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.4, shadowRadius: 4, elevation: 2,
          }}>
            <Text style={{ fontSize: 23 }}>{avatarEmoji}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
              <Text style={{ fontSize: 15, fontWeight: '700', color: '#1A1A1A', letterSpacing: 0.2 }}>{item.name}</Text>
              <Text style={{ fontSize: 10, color: '#bbb' }}>{item.gender}</Text>
              <View style={{
                backgroundColor: factionColor + '18', borderWidth: 1, borderColor: factionColor + '50',
                paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
              }}>
                <Text style={{ color: factionColor, fontSize: 9, fontWeight: '700' }}>{factionLabel}</Text>
              </View>
              <View style={{
                backgroundColor: '#EBF0F7', borderRadius: 4,
                paddingHorizontal: 6, paddingVertical: 2,
              }}>
                <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>{levelName}</Text>
              </View>
              {currentWork && !isTransferred && (
                <View style={{ backgroundColor: '#2a7a3b', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 9, fontWeight: '600' }}>执行：{currentWork}</Text>
                </View>
              )}
              {isTransferred && (
                <View style={{ backgroundColor: '#888', borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2 }}>
                  <Text style={{ color: '#fff', fontSize: 9 }}>已调任{item.transferredCity}</Text>
                </View>
              )}
            </View>
            <Text style={{ fontSize: 11, color: '#999' }}>{item.position}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            {item.isAppointed && item.appointedRole && (
              <View style={{
                backgroundColor: item.deptPosition === 'head' ? '#1D2D44' : '#2a5a3e',
                borderRadius: 5, paddingHorizontal: 7, paddingVertical: 3,
              }}>
                <Text style={{ color: '#fff', fontSize: 9, fontWeight: '700' }}>{item.appointedRole}</Text>
              </View>
            )}
            {needsAssess && !isTransferred && (
              <View style={{
                backgroundColor: '#FFF8E8', borderRadius: 5,
                borderWidth: 1, borderColor: '#E6C97A',
                paddingHorizontal: 6, paddingVertical: 2,
              }}>
                <Text style={{ color: '#7d4e00', fontSize: 9, fontWeight: '700' }}>待考评</Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <StatBar label="能力" value={item.ability} />
            <StatBar label="忠诚" value={item.loyalty} />
          </View>
          <View style={{ flex: 1 }}>
            <StatBar label="廉洁" value={item.integrity} />
            <StatBar label="经验" value={item.experience} />
          </View>
        </View>

        {isExpanded && !isTransferred && (
          <View style={{ marginTop: 10, borderTopWidth: 1, borderTopColor: '#EEE', paddingTop: 10, gap: 8 }}>

            {/* 职级操作行 */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontSize: 10, color: '#555', flex: 1 }}>职级：{levelName}（{item.subLevel}/{Math.min(12, save?.rankLevel ?? 12)}级上限）</Text>
              <Pressable
                onPress={() => void handleDemote(item)}
                disabled={promotingId === item.id || item.subLevel <= 1}
                style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: item.subLevel <= 1 ? '#CCC' : '#7a1a1a' }}
              >
                <Text style={{ color: '#fff', fontSize: 10 }}>▼ 降级</Text>
              </Pressable>
              <Pressable
                onPress={() => void handlePromote(item)}
                disabled={promotingId === item.id || item.subLevel >= Math.min(12, save?.rankLevel ?? 12)}
                style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: item.subLevel >= Math.min(12, save?.rankLevel ?? 12) ? '#CCC' : '#1a4a2e' }}
              >
                <Text style={{ color: '#fff', fontSize: 10 }}>▲ 晋升</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleViewResume(item)}
                style={{ paddingHorizontal: 10, paddingVertical: 5, backgroundColor: '#2a2a4a' }}
              >
                <Text style={{ color: '#fff', fontSize: 10 }}>履历</Text>
              </Pressable>
            </View>

            {/* ── 任命区域 ── */}
            <Text style={{ fontSize: 10, color: '#888', letterSpacing: 1 }}>任命职务（正职 / 副职 / 科员）</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {Object.entries(DEPT_CONFIG).map(([key, cfg]) => {
                  const dk = key as DeptKey;
                  const isHead    = item.appointedDept === dk && item.deptPosition === 'head';
                  const isDeputy  = item.appointedDept === dk && item.deptPosition === 'deputy';
                  const isStaff   = item.appointedDept === dk && item.deptPosition === 'staff';
                  const deputyFull = getAppointedForDeptPosition(dk, 'deputy').length >= 3 && !isDeputy;
                  return (
                    <View key={dk} style={{ alignItems: 'center', gap: 3 }}>
                      <Text style={{ fontSize: 9, color: '#555' }}>{cfg.name}</Text>
                      <Pressable
                        onPress={() => void handleAppoint(item, dk, 'head')}
                        style={{ paddingHorizontal: 7, paddingVertical: 4, backgroundColor: isHead ? '#A62121' : '#1D2D44' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 9 }}>正</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleAppoint(item, dk, 'deputy')}
                        style={{ paddingHorizontal: 7, paddingVertical: 4, backgroundColor: isDeputy ? '#2a7a3b' : deputyFull ? '#999' : '#2a5a3e' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 9 }}>{deputyFull && !isDeputy ? '满' : '副'}</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void handleAppoint(item, dk, 'staff')}
                        style={{ paddingHorizontal: 7, paddingVertical: 4, backgroundColor: isStaff ? '#7B5E2A' : '#5a4a2a' }}
                      >
                        <Text style={{ color: '#fff', fontSize: 9 }}>员</Text>
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </ScrollView>

            {/* ── 操作按钮行：分配工作 / 年度考评 / 调任 ── */}
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {item.isAppointed && (
                <Pressable
                  onPress={() => void handleRemove(item)}
                  style={{ paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: '#CCC' }}
                >
                  <Text style={{ fontSize: 11, color: '#666' }}>解除职务</Text>
                </Pressable>
              )}
              {/* 分配工作按钮 */}
              <Pressable
                onPress={() => setSubPanelMode(prev => ({ ...prev, [item.id]: prev[item.id] === 'work' ? null : 'work' }))}
                style={{ paddingHorizontal: 10, paddingVertical: 7, backgroundColor: panelMode === 'work' ? '#0e2240' : '#1D2D44' }}
              >
                <Text style={{ fontSize: 11, color: '#fff', fontWeight: '600' }}>📋 分配工作</Text>
              </Pressable>
              {/* 年度考评按钮 */}
              <Pressable
                onPress={() => setSubPanelMode(prev => ({ ...prev, [item.id]: prev[item.id] === 'review' ? null : 'review' }))}
                style={{ paddingHorizontal: 10, paddingVertical: 7, backgroundColor: panelMode === 'review' ? '#7a1010' : '#A62121' }}
              >
                <Text style={{ fontSize: 11, color: '#fff', fontWeight: '600' }}>🏆 年度考评</Text>
              </Pressable>
              <Pressable
                onPress={() => { setShowTransferModal(true); }}
                style={{ paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: '#666', backgroundColor: '#444' }}
              >
                <Text style={{ fontSize: 11, color: '#fff' }}>调任</Text>
              </Pressable>
            </View>

            {panelMode === 'work' && (
              <View style={{
                backgroundColor: '#EBF0F7', borderRadius: 10,
                borderWidth: 1, borderColor: '#C0D0E8', padding: 12, gap: 6,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <View style={{ width: 3, height: 12, backgroundColor: '#1D2D44', borderRadius: 2 }} />
                  <Text style={{ fontSize: 10, color: '#1D2D44', fontWeight: '700', letterSpacing: 0.8 }}>选择工作任务</Text>
                </View>
                {WORK_TASKS.map(task => (
                  <Pressable
                    key={task.label}
                    onPress={() => void handleAssignWork(item, task)}
                    style={{
                      flexDirection: 'row', alignItems: 'center',
                      backgroundColor: '#fff', borderRadius: 8,
                      borderWidth: 1, borderColor: '#DDEAF8', padding: 10, gap: 8,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#1A1A1A' }}>{task.label}</Text>
                        <View style={{ backgroundColor: '#1D2D44', borderRadius: 3, paddingHorizontal: 5, paddingVertical: 1 }}>
                          <Text style={{ color: '#fff', fontSize: 8, fontWeight: '600' }}>{task.tag}</Text>
                        </View>
                        <Text style={{ fontSize: 10, color: '#2a7a3b', fontWeight: '700' }}>+{task.meritReward}</Text>
                      </View>
                      <Text style={{ fontSize: 10, color: '#888', marginTop: 2, lineHeight: 14 }}>{task.desc}</Text>
                    </View>
                    <View style={{ backgroundColor: '#2a7a3b', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 }}>
                      <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>分配</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            )}

            {/* ── 年度考评面板 ── */}
            {panelMode === 'review' && (
              <View style={{
                backgroundColor: '#FFF5F5', borderRadius: 10,
                borderWidth: 1, borderColor: '#E8C5C5', padding: 12, gap: 6,
              }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                  <View style={{ width: 3, height: 12, backgroundColor: '#A62121', borderRadius: 2 }} />
                  <Text style={{ fontSize: 10, color: '#A62121', fontWeight: '700', letterSpacing: 0.8 }}>年度考评评级</Text>
                </View>
                {reviewingId === item.id ? (
                  <View style={{ alignItems: 'center', paddingVertical: 12 }}>
                    <ActivityIndicator size="small" color="#A62121" />
                  </View>
                ) : (
                  ANNUAL_GRADES.map(grade => (
                    <Pressable
                      key={grade.label}
                      onPress={() => void handleAnnualReview(item, grade)}
                      style={{
                        flexDirection: 'row', alignItems: 'center',
                        backgroundColor: '#fff', borderRadius: 8,
                        borderWidth: 1, borderColor: grade.color + '44', padding: 10, gap: 10,
                      }}
                    >
                      <View style={{
                        backgroundColor: grade.color, borderRadius: 6,
                        paddingHorizontal: 10, paddingVertical: 5,
                        minWidth: 56, alignItems: 'center',
                      }}>
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>{grade.label}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 10, color: '#555', lineHeight: 15 }}>{grade.desc}</Text>
                        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                          {grade.meritGain > 0 && <Text style={{ fontSize: 9, color: '#2a7a3b', fontWeight: '700' }}>政绩+{grade.meritGain}</Text>}
                          {grade.abilityDelta !== 0 && <Text style={{ fontSize: 9, color: grade.abilityDelta > 0 ? '#2a7a3b' : '#A62121', fontWeight: '600' }}>能力{grade.abilityDelta > 0 ? '+' : ''}{grade.abilityDelta}</Text>}
                          {grade.loyaltyDelta !== 0 && <Text style={{ fontSize: 9, color: grade.loyaltyDelta > 0 ? '#2a7a3b' : '#A62121', fontWeight: '600' }}>忠诚{grade.loyaltyDelta > 0 ? '+' : ''}{grade.loyaltyDelta}</Text>}
                          {grade.expDelta > 0 && <Text style={{ fontSize: 9, color: '#1D2D44', fontWeight: '600' }}>经验+{grade.expDelta}</Text>}
                        </View>
                      </View>
                    </Pressable>
                  ))
                )}
              </View>
            )}

          </View>
        )}
      </Pressable>
    );
  };

  // ── 部长级（rankLevel >= 12）专用视图：仅展示本部委编制人员 ──
  if (save && save.rankLevel >= 12) {
    const foundMinistry = MINISTRY_POOL.find(m => m.name === save.cityName);
    const focus = foundMinistry?.focus ?? 'GDP经济';
    const offices = MINISTRY_OFFICES_MAP[focus] ?? MINISTRY_OFFICES_MAP['GDP经济'];
    const allStaff = offices.flatMap(o => o.staff);
    const headCnt = allStaff.filter(s => s.level === 'head').length;
    const deputyCnt = allStaff.filter(s => s.level === 'deputy').length;

    return (
      <MinistryRosterView
        save={save}
        offices={offices}
        allStaff={allStaff}
        headCnt={headCnt}
        deputyCnt={deputyCnt}
        onBack={() => router.back()}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#F4F4F0' }}>
      <StatusBar style="light" backgroundColor="#1D3B5E" />

      {/* ── rank 13+ 管辖部门模式 ── */}
      {save != null && save.rankLevel >= 13 ? (
        <DeptManagementView save={save} router={router} />
      ) : (
        <>
          <ArchiveHeader
            eyebrow="PERSONNEL BUREAU"
            title="下属管理"
            subtitle={`${save?.rankName ?? ''} · ${save?.cityName} · ${gameDaysToDate(save?.gameDays ?? 0)}`}
            code={`人档〔${Math.floor(2020 + (save?.gameDays ?? 0) / 360)}〕${String(totalCount).padStart(3, '0')}号`}
            level="内部"
            seal="人事任免"
            watermark="人事"
            onBack={() => router.back()}
            right={
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>在职</Text>
                  <Text style={{ color: '#fff', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{totalCount}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>已任命</Text>
                  <Text style={{ color: '#FFD700', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{appointedCount}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: '#9FB5CC', fontSize: F.xs }}>调任</Text>
                  <Text style={{ color: '#fff', fontSize: F.md, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{transferredCount}</Text>
                </View>
              </View>
            }
          />
          {/* 一键操作行 */}
          <View style={{ flexDirection: 'row', gap: 8, backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border }}>
            <Pressable
              onPress={() => void handleAutoAssign()}
              disabled={batchLoading}
              style={{ flex: 1, backgroundColor: C.navy, paddingVertical: 9, alignItems: 'center', borderRadius: 4 }}
            >
              <Text style={{ color: '#fff', fontSize: F.base, fontWeight: F.bold }}>⚡ 一键分配岗位</Text>
            </Pressable>
            <Pressable
              onPress={() => void handleBatchAssess()}
              disabled={batchLoading}
              style={{ flex: 1, backgroundColor: C.primary, paddingVertical: 9, alignItems: 'center', borderRadius: 4 }}
            >
              <Text style={{ color: '#fff', fontSize: F.base, fontWeight: F.bold }}>📋 一键考评</Text>
            </Pressable>
          </View>
          {batchLoading && <ActivityIndicator size="small" color={C.navyMid} style={{ marginTop: 6 }} />}

      {/* Tab */}
      <View style={{
        flexDirection: 'row', backgroundColor: '#fff',
        borderBottomWidth: 1, borderBottomColor: '#EBEBEB',
        paddingHorizontal: 4,
      }}>
        {([['all', '全部在职'], ['appointed', '已任命'], ['transferred', '调任']] as [Tab, string][]).map(([t, label]) => (
          <Pressable
            key={t}
            onPress={() => setTab(t)}
            style={{
              flex: 1, paddingVertical: 13, alignItems: 'center',
              borderBottomWidth: 3,
              borderBottomColor: tab === t ? '#1D2D44' : 'transparent',
            }}
          >
            <Text style={{
              fontSize: 13, fontWeight: '700', letterSpacing: 0.3,
              color: tab === t ? '#1D2D44' : '#999',
            }}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {/* 反馈条 */}
      {feedback ? (
        <View style={{
          backgroundColor: '#E8F5E9', borderBottomWidth: 1, borderBottomColor: '#C8E6C9',
          paddingHorizontal: 16, paddingVertical: 10,
          flexDirection: 'row', alignItems: 'center', gap: 8,
        }}>
          <Text style={{ fontSize: 14 }}>✅</Text>
          <Text style={{ color: '#2a7a3b', fontSize: 12, fontWeight: '600', flex: 1 }}>{feedback}</Text>
        </View>
      ) : null}

      {loading ? (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#EBF0F7', alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="small" color="#1D2D44" />
          </View>
          <Text style={{ color: '#aaa', fontSize: 13 }}>加载下属数据…</Text>
        </View>
      ) : (
        <FlatList
          data={filteredSubs}
          renderItem={renderSub}
          keyExtractor={item => item.id}
          contentContainerStyle={{ padding: 14 }}
          contentInsetAdjustmentBehavior="automatic"
          ListEmptyComponent={
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <Text style={{ color: '#888', fontSize: 14 }}>暂无人员</Text>
            </View>
          }
          ListHeaderComponent={
            <View style={{ marginBottom: 10, gap: 8 }}>
              {/* 人事考核总览卡 */}
              {save && (() => {
                const roster = subordinates.filter(s => !s.transferredCity);
                const avgAbility = roster.length ? Math.round(roster.reduce((a, s) => a + s.ability, 0) / roster.length) : 0;
                const avgLoyalty = roster.length ? Math.round(roster.reduce((a, s) => a + s.loyalty, 0) / roster.length) : 0;
                const avgIntegrity = roster.length ? Math.round(roster.reduce((a, s) => a + s.integrity, 0) / roster.length) : 0;
                const pendingAssess = roster.filter(s => (save.gameDays - s.lastAssessedDay) >= 90).length;
                const appointedRatio = roster.length ? Math.round((appointedCount / roster.length) * 100) : 0;
                return (
                  <View style={{ backgroundColor: C.card, borderWidth: 1, borderColor: C.border, padding: 12, ...SHADOW.xs }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ width: 3, height: 12, backgroundColor: C.gold }} />
                        <Text style={{ fontSize: F.base, color: C.navy, fontWeight: F.bold, letterSpacing: 1 }}>干部队伍考核总览</Text>
                      </View>
                      <SealBadge label={pendingAssess > 0 ? `${pendingAssess} 人待考评` : '考评齐备'} tone={pendingAssess > 0 ? 'gold' : 'success'} />
                    </View>
                    <DossierCode code={`人考〔${save.rankLevel}级〕· 辖 ${save.rankName}直属干部`} level="内部" />
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                      {[
                        { label: '平均能力', value: avgAbility, color: C.navy },
                        { label: '平均忠诚', value: avgLoyalty, color: C.primary },
                        { label: '平均廉洁', value: avgIntegrity, color: C.success },
                      ].map(m => (
                        <View key={m.label} style={{ flex: 1, backgroundColor: C.cardMuted, borderWidth: 1, borderColor: C.border, padding: 7 }}>
                          <Text style={{ fontSize: F.xs, color: C.textMuted }}>{m.label}</Text>
                          <Text style={{ fontSize: F.lg, color: m.color, fontWeight: F.bold, fontVariant: ['tabular-nums'], marginTop: 1 }}>{m.value}</Text>
                          <TickScale value={m.value} color={m.color} ticks={6} />
                        </View>
                      ))}
                    </View>
                    <HairlineRule />
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                      <Text style={{ fontSize: F.sm, color: C.textSub }}>岗位配备率</Text>
                      <Text style={{ fontSize: F.sm, color: C.navy, fontWeight: F.bold, fontVariant: ['tabular-nums'] }}>{appointedCount}/{roster.length} · {appointedRatio}%</Text>
                    </View>
                    <View style={{ height: 6, backgroundColor: C.bgDeep, borderWidth: 1, borderColor: C.border }}>
                      <View style={{ width: `${appointedRatio}%`, height: '100%', backgroundColor: C.navy }} />
                    </View>
                  </View>
                );
              })()}
              <Text style={{ fontSize: F.sm, color: C.textMuted, lineHeight: 16 }}>
                每个部门可任命1名正职、3名副职及若干科员，任免自动入个人履历。一键分配按正职→副职→科员顺序自动填充。展开可查看履历、调整职级（共12级）、实施考评或调任。
              </Text>
            </View>
          }
        />
      )}

      {/* 调任弹窗 */}
      {showTransferModal && selectedSub && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ backgroundColor: '#fff', padding: 20, width: '85%' }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: '#1D2D44', marginBottom: 4 }}>调任下属</Text>
            <Text style={{ fontSize: 12, color: '#888', marginBottom: 12 }}>
              将 {selectedSub.name} 调任至其他城市，调任后不再参与本地任命
            </Text>
            <TextInput
              value={transferCity}
              onChangeText={setTransferCity}
              placeholder="输入目标城市名称"
              style={{ borderWidth: 1, borderColor: '#CCC', paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, marginBottom: 14 }}
            />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Pressable
                onPress={() => { setShowTransferModal(false); setTransferCity(''); }}
                style={{ flex: 1, paddingVertical: 10, borderWidth: 1, borderColor: '#CCC', alignItems: 'center' }}
              >
                <Text style={{ color: '#666', fontSize: 13 }}>取消</Text>
              </Pressable>
              <Pressable
                onPress={() => void handleTransfer()}
                style={{ flex: 1, paddingVertical: 10, backgroundColor: '#1D2D44', alignItems: 'center' }}
              >
                <Text style={{ color: '#fff', fontSize: 13, fontWeight: '700' }}>确认调任</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}

      {/* 履历弹窗 */}
      {resumeModal && (
        <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#fff', maxHeight: '65%' }}>
            <View style={{ backgroundColor: C.navy, padding: 14, borderBottomWidth: 2, borderBottomColor: C.gold, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View>
                <Text style={{ color: '#A8BDD6', fontSize: F.xs, letterSpacing: 1.6 }}>PERSONNEL DOSSIER · 个人档案</Text>
                <Text style={{ color: '#fff', fontSize: F.lg, fontWeight: F.bold, letterSpacing: 0.8, marginTop: 2 }}>{resumeModal.sub.name} 履历</Text>
                <View style={{ marginTop: 6 }}>
                  <DossierCode code={`履档〔第${save?.gameDays ?? 0}天〕`} level="内部" dark />
                </View>
              </View>
              <Pressable onPress={() => setResumeModal(null)} hitSlop={8}>
                <Text style={{ color: '#A8BDD6', fontSize: 22 }}>×</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, padding: 14, backgroundColor: '#F4F4F0', borderBottomWidth: 1, borderBottomColor: '#E0E0E0' }}>
              <View style={{ backgroundColor: '#E8F0F8', paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44' }}>派系：{FACTION_LABEL[resumeModal.sub.faction]}</Text>
              </View>
              <View style={{ backgroundColor: '#E8F0F8', paddingHorizontal: 8, paddingVertical: 4 }}>
                <Text style={{ fontSize: 11, color: '#1D2D44' }}>现职级：{SUB_LEVEL_NAMES[resumeModal.sub.subLevel]}</Text>
              </View>
            </View>
            <ScrollView contentContainerStyle={{ padding: 14, gap: 8 }}>
              {resumeModal.resumes.length === 0 ? (
                <View style={{ alignItems: 'center', paddingVertical: 24 }}>
                  <Text style={{ color: '#888', fontSize: 13 }}>暂无履历记录</Text>
                  <Text style={{ color: '#aaa', fontSize: 11, marginTop: 4 }}>任命或晋降级后将自动记录</Text>
                </View>
              ) : (
                resumeModal.resumes.map((r, i) => (
                  <View key={r.id} style={{ flexDirection: 'row', gap: 10 }}>
                    <View style={{ alignItems: 'center', width: 24 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#1D2D44', marginTop: 2 }} />
                      {i < resumeModal.resumes.length - 1 && <View style={{ width: 1, flex: 1, backgroundColor: '#D9D9D9', marginTop: 2 }} />}
                    </View>
                    <View style={{ flex: 1, paddingBottom: 12 }}>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#222' }}>{r.position}</Text>
                      <Text style={{ fontSize: 11, color: '#888', marginTop: 1 }}>{r.deptName}</Text>
                      <Text style={{ fontSize: 10, color: '#aaa', marginTop: 2 }}>游戏第{r.startDay}天{r.endDay ? ` — 第${r.endDay}天` : ' — 至今'}</Text>
                      {r.note && <Text style={{ fontSize: 10, color: '#7a5c00', marginTop: 2, fontStyle: 'italic' }}>{r.note}</Text>}
                    </View>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      )}
        </>
      )}
    </View>
  );
}

