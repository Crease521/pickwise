import type { Category } from '../types';
import { freshness } from '../data';

interface Props {
  categories: Category[];
  onPick: (category: Category) => void;
}

export function CategoryPicker({ categories, onPick }: Props) {
  return (
    <>
      <section className="hero">
        <h1>
          不懂参数也能<em>挑明白</em>
          <br />
          买之前先回答三个问题
        </h1>
        <p>
          不用看评测、不用背参数。告诉我预算和用途，我按人工精选的清单帮你排掉不合适的，
          并且说清楚每台机器为什么适合你、哪里会踩坑。
        </p>
      </section>

      <p className="section-label">选择品类</p>
      <div className="cat-grid">
        {categories.map((category) => {
          const fresh = freshness(category);
          return (
            <button key={category.id} className="cat-card" onClick={() => onPick(category)}>
              <span className="icon" aria-hidden="true">
                {category.icon}
              </span>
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

      <p className="home-note">
        所有机型由社区人工维护，不含广告和返利链接。推荐结果完全在本地计算，不上传任何作答数据。
        价格会随市场变化，下单前请以电商实时价为准。
        <br />
        <a href="./privacy.html" style={{ color: 'var(--accent-ink)' }}>
          隐私政策
        </a>
        ：我们没有服务器保存你的数据，也没有统计和广告 SDK。
      </p>
    </>
  );
}
