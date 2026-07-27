// 数值变动浮层管理 hook
// 使用方式：
//   const { labels, emitFloat } = useFloatLabels();
//   emitFloat('+50 政绩', '#C82829');
//   return <FloatLabelLayer labels={labels} />;
import { useCallback, useRef, useState } from 'react';

export interface FloatEntry {
  id: number;
  value: string;
  color: string;
}

let uid = 0;

export function useFloatLabels() {
  const [labels, setLabels] = useState<FloatEntry[]>([]);
  const idRef = useRef(0);

  const emitFloat = useCallback((value: string, color = '#C82829') => {
    const id = ++uid;
    idRef.current = id;
    setLabels(prev => [...prev, { id, value, color }]);
  }, []);

  const removeFloat = useCallback((id: number) => {
    setLabels(prev => prev.filter(l => l.id !== id));
  }, []);

  return { labels, emitFloat, removeFloat };
}
