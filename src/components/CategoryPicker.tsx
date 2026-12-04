import { useRef } from 'react';
import type { Category } from '../types';
import { freshness } from '../data';
import type { CatalogState } from '../data/catalog';
import { CategoryIcon } from './CategoryIcon';

interface Props {
  catalog: CatalogState;
  onPick: (category: Category) => void;
  onRetry: () => void;
}

export function CategoryPicker({ catalog, onPick, onRetry }: Props) {
  const categoryHeading = useRef<HTMLHeadingElement>(null);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>选数码，<br /><em>先看需求。</em></h1>
          <p>选预算和用途，三步找到合适的机型。</p>
          <button
            className="btn btn-primary hero-button"
            onClick={() => {
              categoryHeading.current?.scrollIntoView({ block: 'start' });
              categoryHeading.current?.focus({ preventScroll: true });
            }}
          >
            开始选购 <span aria-hidden="true">↓</span>
          </button>
        </div>
        <div className="hero-media">
          <img src="./images/pickwise-studio.webp" alt="" width={1200} height={800} fetchPriority="high" />
        </div>
      </section>

      <section className="category-section" aria-labelledby="category-heading">
        <h2 id="category-heading" ref={categoryHeading} tabIndex={-1}>你想买什么？</h2>
        {catalog.status === 'ready' ? (
          <div className="cat-grid">
            {catalog.categories.map((category) => {
              const fresh = freshness(category);
              return (
                <button key={category.id} className="cat-card" onClick={() => onPick(category)}>
                  <CategoryIcon category={category} />
                  <span className="name">{category.name}</span>
                  <span className="tagline">{category.tagline}</span>
                  <span className="count">
                    {category.models.length} 款精选
                    {fresh.stale > 0 ? ` · ${fresh.stale} 款待核价` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="catalog-status">
            <div role="status">
              {catalog.status === 'loading' ? <p>正在加载在线机型库…</p> : (
                <>
                  <strong>暂时无法加载机型库</strong>
                  <p>请检查网络连接，然后重试。</p>
                </>
              )}
            </div>
            {catalog.status === 'error' && (
              <button
                className="btn btn-secondary"
                onClick={() => {
                  categoryHeading.current?.focus();
                  onRetry();
                }}
              >
                重试
              </button>
            )}
          </div>
        )}
      </section>

      <footer className="home-note">
        <p>机型库在线更新 · 本地计算 · 无广告</p>
        <a href="./privacy.html">隐私政策</a>
      </footer>
    </>
  );
}
