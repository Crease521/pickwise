import { useRef } from 'react';
import type { Category } from '../types';
import { freshness } from '../data';
import { CategoryIcon } from './CategoryIcon';

interface Props {
  categories: Category[];
  onPick: (category: Category) => void;
}

export function CategoryPicker({ categories, onPick }: Props) {
  const categoryHeading = useRef<HTMLHeadingElement>(null);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>数码怎么选？<br /><em>按你的需求来。</em></h1>
          <p>告诉我预算和用途。三步筛出适合你的机型，把为什么推荐、哪里要取舍说清楚。</p>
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
          <img src="./images/pickwise-devices.webp" alt="" width={1536} height={1024} />
        </div>
      </section>

      <section className="category-section" aria-labelledby="category-heading">
        <h2 id="category-heading" ref={categoryHeading} tabIndex={-1}>你想买什么？</h2>
        <div className="cat-grid">
          {categories.map((category) => {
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
                <span className="card-arrow" aria-hidden="true">↗</span>
              </button>
            );
          })}
        </div>
      </section>

      <footer className="home-note">
        <p>社区维护 · 本地计算 · 无广告</p>
        <a href="./privacy.html">隐私政策</a>
      </footer>
    </>
  );
}
