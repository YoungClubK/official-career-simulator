// 新手引导 & 教学提示 Context
import React, {
  createContext, useCallback, useContext, useEffect, useRef, useState,
} from 'react';
import {completeTutorialStep, 
  getOrCreateTutorial, markTipShown,skipTutorial, 
  type TutorialProgress, type TutorialStepKey,
} from '@/db/tutorialApi';

// ─── 教学提示内容定义 ──────────────────────────────────────
export interface TipContent {
  key: string;
  title: string;
  steps: string[];
}

export const TIP_CONTENTS: Record<string, TipContent> = {
  dept: {
    key: 'dept',
    title: '职能管理',
    steps: [
      '点击各职能部门可进入部门详情页',
      '在详情页可执行「施政行动」提升城市指数',
      '为部门任命正职后，每月自动产生工作效益',
      '点击「一键全部布置」可批量执行所有未冷却行动',
    ],
  },
  events: {
    key: 'events',
    title: '突发事件',
    steps: [
      '突发事件随机触发，需要及时处理',
      '每个事件提供2-4个选项，不同选择影响政绩与道德值',
      '新手期（前30天）事件触发概率已降低50%，放心探索',
    ],
  },
  tasks: {
    key: 'tasks',
    title: '上司任务',
    steps: [
      '按时完成上司任务可提升好感度与政绩值',
      '好感度≥50且满足其他条件时，可申请晋升',
      '任务临近截止时可消耗好感度申请减负（延期30天）',
    ],
  },
  subordinates: {
    key: 'subordinates',
    title: '下属管理',
    steps: [
      '下属拥有能力、忠诚、廉洁、魄力、经验五维属性',
      '级别5+后可将下属任命为职能部门正职',
      '部门正职能力越高，每月自动行动效果越好',
    ],
  },
  promotion: {
    key: 'promotion',
    title: '晋升申请',
    steps: [
      '满足「任职年限 + 政绩 + 考评 + 道德值 + 上司好感度」全部条件后可晋升',
      '年度排名前20%可将所需任职年限缩短一半',
      '晋升成功后政绩值清零，开始新任期积累',
    ],
  },
  family: {
    key: 'family',
    title: '家庭系统',
    steps: [
      '主角年龄达到25岁可进行恋爱与结婚',
      '配偶关系值每月自然衰减，需定期约会维护感情',
      '家庭幸福度影响道德值，道德值归零将导致游戏结束',
    ],
  },
  wiki: {
    key: 'wiki',
    title: '游戏百科',
    steps: [
      '游戏百科收录了所有机制说明与术语解释',
      '支持分类浏览和关键词搜索',
      '遇到不懂的规则随时可以查阅',
    ],
  },
};

// ─── 引导步骤定义 ───────────────────────────────────────────
export interface GuideStep {
  stepKey: TutorialStepKey;
  label: string;
  desc: string;
  icon: string;
}

export const GUIDE_STEPS: GuideStep[] = [
  { stepKey: 'step_advance_time', label: '推进时间', desc: '点击主界面「开始」按钮，让时间流逝', icon: '⏩' },
  { stepKey: 'step_view_dept',    label: '查看部门', desc: '点击「职能管理」进入部门列表', icon: '🏛' },
  { stepKey: 'step_handle_event', label: '处理事件', desc: '点击「突发事件」处理一件随机事件', icon: '⚡' },
  { stepKey: 'step_appoint_sub',  label: '任命下属', desc: '在下属管理页将一名下属任命至部门', icon: '👔' },
  { stepKey: 'step_boss_task',    label: '完成任务', desc: '在「上司任务」页完成一项上司任务', icon: '📋' },
  { stepKey: 'step_view_family',  label: '查看家庭', desc: '点击「家庭」进入家庭管理页面', icon: '🏠' },
];

// ─── Context 类型 ───────────────────────────────────────────
interface TutorialContextType {
  progress: TutorialProgress | null;
  isTutorialVisible: boolean;         // 引导浮层是否显示
  activeTip: TipContent | null;       // 当前教学提示内容
  activeTipStep: number;              // 当前提示步骤索引
  isNewbiePhase: boolean;             // 是否处于新手期（gameDays < 30）
  completeStep: (step: TutorialStepKey) => Promise<void>;
  skipAll: () => Promise<void>;
  dismissTutorial: () => void;
  showTip: (key: string) => void;     // 手动触发提示
  showTipIfFirst: (key: string) => Promise<void>; // 首次自动触发提示
  nextTipStep: () => void;
  closeTip: () => void;
  initTutorial: (saveId: string, userId: string) => Promise<void>;
}

const TutorialContext = createContext<TutorialContextType>({
  progress: null,
  isTutorialVisible: false,
  activeTip: null,
  activeTipStep: 0,
  isNewbiePhase: false,
  completeStep: async () => {},
  skipAll: async () => {},
  dismissTutorial: () => {},
  showTip: () => {},
  showTipIfFirst: async () => {},
  nextTipStep: () => {},
  closeTip: () => {},
  initTutorial: async () => {},
});

export function useTutorial() {
  return useContext(TutorialContext);
}

interface Props { children: React.ReactNode; gameDays?: number; }

export function TutorialProvider({ children, gameDays = 0 }: Props) {
  const [progress, setProgress] = useState<TutorialProgress | null>(null);
  const [isTutorialVisible, setIsTutorialVisible] = useState(false);
  const [activeTip, setActiveTip] = useState<TipContent | null>(null);
  const [activeTipStep, setActiveTipStep] = useState(0);
  const saveIdRef = useRef<string>('');

  const isNewbiePhase = gameDays < 30;

  // 初始化：加载或创建引导进度
  const initTutorial = useCallback(async (saveId: string, userId: string) => {
    saveIdRef.current = saveId;
    const p = await getOrCreateTutorial(saveId, userId);
    if (p) {
      setProgress(p);
      // 未完成且未跳过 → 展示引导浮层
      if (!p.tutorialCompleted && !p.tutorialSkipped) {
        setIsTutorialVisible(true);
      }
    }
  }, []);

  // 完成某步骤
  const completeStep = useCallback(async (step: TutorialStepKey) => {
    const sid = saveIdRef.current;
    if (!sid) return;
    const updated = await completeTutorialStep(sid, step);
    if (updated) {
      setProgress(updated);
      if (updated.tutorialCompleted) setIsTutorialVisible(false);
    }
  }, []);

  // 跳过全部
  const skipAll = useCallback(async () => {
    const sid = saveIdRef.current;
    if (!sid) return;
    await skipTutorial(sid);
    setProgress(prev => prev ? { ...prev, tutorialSkipped: true, tutorialCompleted: true } : prev);
    setIsTutorialVisible(false);
  }, []);

  const dismissTutorial = useCallback(() => setIsTutorialVisible(false), []);

  // 手动触发提示（忽略是否已展示过）
  const showTip = useCallback((key: string) => {
    const tip = TIP_CONTENTS[key];
    if (!tip) return;
    setActiveTip(tip);
    setActiveTipStep(0);
  }, []);

  // 首次自动触发提示（已展示过则跳过）
  const showTipIfFirst = useCallback(async (key: string) => {
    const sid = saveIdRef.current;
    if (!sid || !progress) return;
    if (progress.tipsShown.includes(key)) return;
    const tip = TIP_CONTENTS[key];
    if (!tip) return;
    setActiveTip(tip);
    setActiveTipStep(0);
    await markTipShown(sid, key);
    setProgress(prev => prev ? { ...prev, tipsShown: [...prev.tipsShown, key] } : prev);
  }, [progress]);

  const nextTipStep = useCallback(() => {
    if (!activeTip) return;
    if (activeTipStep < activeTip.steps.length - 1) {
      setActiveTipStep(s => s + 1);
    } else {
      setActiveTip(null);
      setActiveTipStep(0);
    }
  }, [activeTip, activeTipStep]);

  const closeTip = useCallback(() => {
    setActiveTip(null);
    setActiveTipStep(0);
  }, []);

  // 当引导完成后自动隐藏浮层
  useEffect(() => {
    if (progress?.tutorialCompleted) setIsTutorialVisible(false);
  }, [progress?.tutorialCompleted]);

  return (
    <TutorialContext.Provider value={{
      progress, isTutorialVisible, activeTip, activeTipStep, isNewbiePhase,
      completeStep, skipAll, dismissTutorial,
      showTip, showTipIfFirst, nextTipStep, closeTip, initTutorial,
    }}>
      {children}
    </TutorialContext.Provider>
  );
}
