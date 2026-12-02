import { useEffect, useLayoutEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import type { Answers, Category, RecommendResult } from './types';
import { categories } from './data';
import { recommend } from './engine/recommend';
import { CategoryPicker } from './components/CategoryPicker';
import { Quiz, QUIZ_STEPS } from './components/Quiz';
import { ResultView } from './components/ResultView';

const pages = ['pick', ...QUIZ_STEPS, 'result'] as const;
type Page = (typeof pages)[number];

export default function App() {
  const [page, setPage] = useState<Page>('pick');
  const [category, setCategory] = useState<Category | null>(null);
  const [draft, setDraft] = useState<Answers>({ budget: 0, profiles: [], features: [], brands: [] });
  const [submitted, setSubmitted] = useState<{ answers: Answers; result: RecommendResult } | null>(null);
  const [session] = useState(() => `${Date.now()}-${Math.random()}`);

  // 历史记录只存步骤，作答留在内存里。刷新后，旧会话的步骤不能恢复。
  useEffect(() => {
    const scrollRestoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    window.history.replaceState({ session, page: 'pick' }, '');

    const onPopState = (event: PopStateEvent) => {
      const state = event.state as { session?: string; page?: Page } | null;
      setPage(state?.session === session && state.page && pages.includes(state.page) ? state.page : 'pick');
    };
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.history.scrollRestoration = scrollRestoration;
    };
  }, [session]);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    if (page !== 'pick') document.getElementById('screen-heading')?.focus({ preventScroll: true });
  }, [page]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let disposed = false;
    let remove: (() => void) | undefined;
    CapApp.addListener('backButton', () => {
      const dialog = document.querySelector<HTMLDialogElement>('dialog[open]');
      if (dialog) {
        dialog.close();
      } else if (window.history.state?.session === session && window.history.state.page !== 'pick') {
        window.history.back();
      } else {
        void CapApp.minimizeApp();
      }
    }).then((handle) => {
      if (disposed) void handle.remove();
      else remove = () => void handle.remove();
    });
    return () => {
      disposed = true;
      remove?.();
    };
  }, [session]);

  const goNext = () => {
    const next = pages[pages.indexOf(page) + 1];
    if (!next) return;
    window.history.pushState({ session, page: next }, '');
    setPage(next);
  };

  const goBack = () => window.history.back();
  const goHome = () => {
    const offset = pages.indexOf(page);
    if (offset > 0) window.history.go(-offset);
  };

  const startCategory = (picked: Category) => {
    setCategory(picked);
    setDraft({
      budget: picked.budget.default,
      allowOverBudget: false,
      profiles: [],
      features: [],
      brands: [],
      purchaseMode: 'any',
    });
    setSubmitted(null);
    window.history.replaceState({ session, page: 'pick' }, '');
    goNext();
  };

  const handleSubmit = () => {
    if (!category) return;
    setSubmitted({ answers: draft, result: recommend(category, draft) });
    goNext();
  };

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={goHome} aria-label="回到首页">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name"><strong>挑明白</strong><small>PICKWISE</small></span>
        </button>
        {page === 'pick' ? (
          <span className="topbar-note">数码选购指南</span>
        ) : (
          <button className="ghost-btn" onClick={goHome}>
            换品类
          </button>
        )}
      </header>

      <main>
        {page === 'pick' && <CategoryPicker categories={categories} onPick={startCategory} />}

        {page !== 'pick' && page !== 'result' && category && (
          <Quiz
            category={category}
            step={page}
            answers={draft}
            onChange={setDraft}
            onNext={goNext}
            onBack={goBack}
            onSubmit={handleSubmit}
          />
        )}

        {page === 'result' && category && submitted && (
          <ResultView
            category={category}
            answers={submitted.answers}
            result={submitted.result}
            onAdjust={goBack}
            onRestart={goHome}
          />
        )}
      </main>
    </div>
  );
}
