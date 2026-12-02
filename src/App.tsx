import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import type { Answers, Category, RecommendResult } from './types';
import { categories } from './data';
import { recommend } from './engine/recommend';
import { CategoryPicker } from './components/CategoryPicker';
import { Quiz } from './components/Quiz';
import { ResultView } from './components/ResultView';

type Stage = 'pick' | 'quiz' | 'result';

export default function App() {
  const [stage, setStage] = useState<Stage>('pick');
  const [category, setCategory] = useState<Category | null>(null);
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [result, setResult] = useState<RecommendResult | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  /** popstate 引起的 stage 变化不要再写一条历史记录，否则返回键会陷入"一推一回" */
  const fromPopState = useRef(false);

  // 换步骤时回到顶部，否则手机上会停在页面中间
  useEffect(() => {
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [stage]);

  /**
   * 把每一步写进浏览器历史。
   * 安卓 WebView 里返回键优先消费历史记录：没有历史就直接退出 App，
   * 用户在问答中途误触就会被踢出去。有历史后，返回键等于"退回上一步"。
   */
  useEffect(() => {
    if (fromPopState.current) {
      fromPopState.current = false;
      return;
    }
    const state = { stage };
    if (stage === 'pick') {
      window.history.replaceState(state, '');
    } else {
      window.history.pushState(state, '');
    }
  }, [stage]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const next = (event.state as { stage?: Stage } | null)?.stage ?? 'pick';
      fromPopState.current = true;
      setStage(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  /**
   * 安卓返回键：Capacitor 7 默认直接关掉 Activity，不消费 WebView 历史，
   * 用户问答到一半误触返回就被踢出 App。这里显式接管：
   * 有上一步就退一步，已在首页则把 App 收进后台（而不是杀掉，回来还能接着看）。
   */
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let remove: (() => void) | undefined;
    CapApp.addListener('backButton', () => {
      const atHome = window.history.state?.stage === 'pick' || !window.history.state?.stage;
      if (atHome) {
        void CapApp.minimizeApp();
      } else {
        window.history.back();
      }
    }).then((handle) => {
      remove = () => void handle.remove();
    });
    return () => remove?.();
  }, []);

  const startCategory = (picked: Category) => {
    setCategory(picked);
    setAnswers(null);
    setResult(null);
    setStage('quiz');
  };

  const handleSubmit = (submitted: Answers) => {
    if (!category) return;
    setAnswers(submitted);
    setResult(recommend(category, submitted));
    setStage('result');
  };

  return (
    <div className="app">
      <div ref={topRef} />
      <header className="topbar">
        <button
          className="brand"
          onClick={() => setStage('pick')}
          aria-label="回到首页"
        >
          <strong>挑明白</strong>
          <span>PICKWISE</span>
        </button>
        {stage !== 'pick' && (
          <button className="ghost-btn" onClick={() => setStage('pick')}>
            换品类
          </button>
        )}
      </header>

      {stage === 'pick' && <CategoryPicker categories={categories} onPick={startCategory} />}

      {stage === 'quiz' && category && (
        <Quiz
          category={category}
          onSubmit={handleSubmit}
          onBack={() => setStage('pick')}
          initial={answers}
        />
      )}

      {stage === 'result' && category && answers && result && (
        <ResultView
          category={category}
          answers={answers}
          result={result}
          onAdjust={() => setStage('quiz')}
          onRestart={() => setStage('pick')}
        />
      )}
    </div>
  );
}
