import { useEffect, useLayoutEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import type { Answers, Category, RecommendResult } from './types';
import { fetchCatalog, type CatalogState } from './data/catalog';
import { recommend } from './engine/recommend';
import { CategoryPicker } from './components/CategoryPicker';
import { Quiz, QUIZ_STEPS } from './components/Quiz';
import { ResultView } from './components/ResultView';

const pages = ['pick', ...QUIZ_STEPS, 'result'] as const;
type Page = (typeof pages)[number];
const photoDemoAnswers: Answers = {
  budget: 4000,
  allowOverBudget: false,
  profiles: ['photo'],
  features: [],
  brands: [],
  purchaseMode: 'any',
};

export default function App() {
  const [page, setPage] = useState<Page>('pick');
  const [demoActive, setDemoActive] = useState(() =>
    !Capacitor.isNativePlatform() && new URLSearchParams(window.location.search).get('demo') === 'photo-phone',
  );
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' });
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [category, setCategory] = useState<Category | null>(null);
  const [draft, setDraft] = useState<Answers>({ budget: 0, profiles: [], features: [], brands: [] });
  const [submitted, setSubmitted] = useState<{ answers: Answers; result: RecommendResult } | null>(null);
  const [session] = useState(() => `${Date.now()}-${Math.random()}`);
  const demoCategory = demoActive && catalog.status === 'ready'
    ? catalog.categories.find((item) => item.id === 'phones' && item.profiles.some(({ id }) => id === 'photo'))
    : undefined;
  const visiblePage = demoCategory ? 'result' : page;
  const resultCategory = demoCategory ?? category;
  const visibleSubmission = demoCategory
    ? { answers: photoDemoAnswers, result: recommend(demoCategory, photoDemoAnswers) }
    : submitted;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    let disposed = false;

    fetchCatalog(controller.signal)
      .then((categories) => {
        if (!disposed) setCatalog({ status: 'ready', categories });
      })
      .catch(() => {
        if (!disposed) setCatalog({ status: 'error' });
      })
      .finally(() => window.clearTimeout(timeout));

    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [catalogAttempt]);

  const retryCatalog = () => {
    setCatalog({ status: 'loading' });
    setCatalogAttempt((attempt) => attempt + 1);
  };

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
    if (visiblePage !== 'pick') document.getElementById('screen-heading')?.focus({ preventScroll: true });
  }, [visiblePage]);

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
  const leaveDemo = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete('demo');
    window.history.replaceState(window.history.state, '', url);
    setDemoActive(false);
  };
  const goHome = () => {
    if (demoActive) leaveDemo();
    const offset = pages.indexOf(page);
    if (offset > 0) window.history.go(-offset);
  };

  const startCategory = (picked: Category, initialAnswers?: Answers) => {
    if (demoActive) leaveDemo();
    setCategory(picked);
    setDraft(initialAnswers ?? {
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
        {visiblePage === 'pick' ? (
          <span className="topbar-note">数码选购指南</span>
        ) : (
          <button className="ghost-btn" onClick={goHome}>
            换品类
          </button>
        )}
      </header>

      <main>
        {visiblePage === 'pick' && <CategoryPicker catalog={catalog} onPick={startCategory} onRetry={retryCatalog} />}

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

        {visiblePage === 'result' && resultCategory && visibleSubmission && (
          <ResultView
            category={resultCategory}
            answers={visibleSubmission.answers}
            result={visibleSubmission.result}
            demo={Boolean(demoCategory)}
            onAdjust={demoCategory ? () => startCategory(demoCategory, photoDemoAnswers) : goBack}
            onRestart={goHome}
          />
        )}
      </main>
    </div>
  );
}
