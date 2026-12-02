import { useEffect, useRef, useState } from 'react';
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

  // 换步骤时回到顶部，否则手机上会停在页面中间
  useEffect(() => {
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [stage]);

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
