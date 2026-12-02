import { useState } from 'react';
import type { Answers, Category, Recommendation, RecommendResult } from '../types';
import { verdict } from '../engine/recommend';
import { freshness } from '../data';
import { usedPriceHint } from '../engine/used-price';
import { hasStreetPrice, priceBasis } from '../engine/effective-price';
import { explainWhyNot } from '../engine/why-not';
import { CompareTable } from './CompareTable';

interface Props {
  category: Category;
  answers: Answers;
  result: RecommendResult;
  onAdjust: () => void;
  onRestart: () => void;
}

const pct = (weight: number) => Math.round(weight * 100);

function labelOf(category: Category, id: string) {
  return category.features.find((f) => f.id === id)?.label ?? id;
}

export function ResultView({ category, answers, result, onAdjust, onRestart }: Props) {
  const [openDetail, setOpenDetail] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);

  const fresh = freshness(category);
  // 场景名称用于解释"为什么只看某类机型"
  const profileLabels = answers.profiles
    .map((id) => category.profiles.find((p) => p.id === id)?.label)
    .filter(Boolean)
    .join('、');
  const compareModels = result.picked
    .filter((r) => compareIds.includes(r.model.id))
    .map((r) => r.model);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= 3 ? prev : [...prev, id],
    );
  };

  return (
    <>
      <div className="result-head">
        <h2>{verdict(result)}</h2>
        <p>
          按预算 ¥{answers.budget.toLocaleString()}、场景
          {answers.profiles
            .map((id) => category.profiles.find((p) => p.id === id)?.label ?? id)
            .filter(Boolean)
            .map((label) => `「${label}」`)
            .join('')}
          从 {category.models.length} 款里筛出 {result.picked.length} 款
          {result.screenedOut > 0 && `，另有 ${result.screenedOut} 款因条件不符被排除`}。
        </p>
        {result.brandFallback && (
          <div className="brand-fallback">
            你选了「{result.brandFallback.requested.join('、')}」，但
            {result.brandFallback.cheapest
              ? `预算内没有合格的机型——该品牌最便宜的 ${result.brandFallback.cheapest.name} 到手 ¥${result.brandFallback.cheapest.price.toLocaleString()}，${
                  result.brandFallback.cheapest.gap > 0
                    ? `超出预算 ¥${result.brandFallback.cheapest.gap.toLocaleString()}`
                    : '但与你的硬性要求不符'
                }。`
              : '该品类目前没有收录这个品牌。'}
            下面是其他品牌的结果。
          </div>
        )}
        {result.profileRequirement && (
          <p className="scene-note">
            {result.profileRequirement.applied
              ? `「${profileLabels}」只看${result.profileRequirement.labels.join('、')}的机型。`
              : `「${profileLabels}」通常需要${result.profileRequirement.labels.join('、')}，但预算内没有符合条件的机型，下面按全部机型排序。`}
          </p>
        )}
        {fresh.stale > 0 && (
          <div className="data-note">
            {fresh.fresh > 0
              ? `本页 ${fresh.total} 款机型中，${fresh.fresh} 款的价格近期核过，另有 ${fresh.stale} 款尚未更新。`
              : `本页 ${fresh.total} 款机型的价格尚未重新核对。`}
            价格随渠道和促销波动，下单前请以电商实时价为准。
          </div>
        )}
      </div>

      {result.picked.length === 0 ? (
        <div className="empty">
          {answers.purchaseMode === 'used'
            ? '这个品类没有可用的二手报价，试试「都看」或「只要全新」。'
            : '没有机型同时满足预算和硬性要求。试着提高预算、或去掉一个硬性条件再看。'}
        </div>
      ) : (
        <div className="cards">
          {result.picked.map((item, index) => (
            <ModelCard
              key={item.model.id}
              item={item}
              rank={index}
              category={category}
              answers={answers}
              detailOpen={openDetail === item.model.id}
              onToggleDetail={() =>
                setOpenDetail(openDetail === item.model.id ? null : item.model.id)
              }
              compareSelected={compareIds.includes(item.model.id)}
              onToggleCompare={() => toggleCompare(item.model.id)}
              top={index > 0 ? result.picked[0] : null}
            />
          ))}
        </div>
      )}

      {result.nearMiss.length > 0 && (
        <section className="nearmiss">
          <h3>差一点就入选的</h3>
          <p className="sub">它们某方面不错，但没完全对上你的条件——如果愿意让步，可以看看。</p>
          {result.nearMiss.map((item) => (
            <div key={item.model.id} className="nm-item">
              <span>
                {item.model.name}
                <span style={{ color: 'var(--muted)', marginLeft: 8 }}>
                  ¥{item.model.price.toLocaleString()}
                </span>
              </span>
              <span className="reason">{item.reason}</span>
            </div>
          ))}
        </section>
      )}

      {compareIds.length >= 2 && (
        <div className="compare-bar">
          <span>已选 {compareIds.length} 款</span>
          <button onClick={() => setShowCompare(true)}>开始对比</button>
        </div>
      )}

      <div className="actions">
        <button className="btn btn-secondary" onClick={onAdjust}>
          改条件重选
        </button>
        <button className="btn btn-primary" onClick={onRestart}>
          换个品类
        </button>
      </div>

      {showCompare && (
        <CompareTable
          category={category}
          models={compareModels}
          onClose={() => setShowCompare(false)}
        />
      )}
    </>
  );
}

interface CardProps {
  item: Recommendation;
  rank: number;
  category: Category;
  answers: Answers;
  detailOpen: boolean;
  onToggleDetail: () => void;
  compareSelected: boolean;
  onToggleCompare: () => void;
  /** 第一名，用于解释备选为什么没被选中 */
  top: Recommendation | null;
}

function ModelCard({
  item,
  rank,
  category,
  answers,
  detailOpen,
  onToggleDetail,
  compareSelected,
  onToggleCompare,
  top,
}: CardProps) {
  const { model } = item;
  const whyNot = top && rank > 0 ? explainWhyNot(top, item) : null;
  // 这张卡片是按二手价算的吗？是的话价格行要换口径，否则"¥1,700"会被当成全新价
  const price = priceBasis(model, answers.purchaseMode ?? 'any');
  const wanted = answers.features;

  return (
    <article className={`card${rank === 0 ? ' top' : ''}`}>
      <div className="card-head">
        <div>
          <div className="rank">{rank === 0 ? '最匹配' : `备选 ${rank}`}</div>
          <h3 className="model-name">{model.name}</h3>
          <div className="price-line">
            <span>
              <b>¥{price.value.toLocaleString()}</b>
            </span>
            <span>
              {' '}
              · {price.basis === 'used' ? `按二手价计算（${model.usedPrice?.grade}）` : model.priceNote}
            </span>
            {hasStreetPrice(model) && (
              <span className="was-price">标价 ¥{model.price.toLocaleString()}</span>
            )}
            <span style={{ color: 'var(--muted)' }}> · {model.released} 上市</span>
          </div>
          {(() => {
            const hint = usedPriceHint(model);
            if (!hint) return null;
            return <p className={`used-hint ${hint.tone}`}>{hint.text}</p>;
          })()}
          {whyNot && <p className="why-not">{whyNot.text}</p>}
        </div>
        <div className="match">
          <div className="num">
            {Math.round(item.match)}
            <small>%</small>
          </div>
          <div className="cap">匹配度</div>
        </div>
      </div>

      <div className="match-bar">
        <i style={{ width: `${item.match}%` }} />
      </div>

      <div className="why">
        <div className="kicker">为什么适合你</div>
        <p style={{ margin: '0 0 8px' }}>{model.fitFor}</p>
        <ul>
          {item.strengths.map((s) => (
            <li key={s.axisId}>
              <b style={{ fontWeight: 600 }}>{s.label}</b> {s.score} 分 · 你给了它{' '}
              {pct(s.weight)}% 的权重
            </li>
          ))}
        </ul>

        <div className="kicker">要想清楚的地方</div>
        <ul>
          {model.cons.map((con) => (
            <li key={con} className="neg">
              {con}
            </li>
          ))}
        </ul>
        {model.notFor && (
          <p style={{ color: 'var(--muted)', fontSize: 12.5, margin: 0 }}>
            不适合：{model.notFor}
          </p>
        )}
      </div>

      {wanted.length > 0 && (
        <div className="pill-row">
          {wanted.map((id) => {
            const has = model.features.includes(id);
            return (
              <span key={id} className={`pill${has ? ' have' : ''}`}>
                {has ? '✓' : '✗'} {labelOf(category, id)}
              </span>
            );
          })}
        </div>
      )}

      <div className="spec-chips">
        {model.specs.map((spec) => (
          <span key={spec.label}>
            {spec.label} <b>{spec.value}</b>
          </span>
        ))}
      </div>

      <button className="linkless-btn" onClick={onToggleDetail} aria-expanded={detailOpen}>
        {detailOpen ? '收起评分明细 ↑' : '看评分明细 ↓'}
      </button>

      {detailOpen && (
        <div className="detail">
          {item.contributions.map((c) => (
            <div className="axis-row" key={c.axisId}>
              <span>{c.label}</span>
              <span className="track">
                <i
                  className={c.weight >= 0.15 ? 'hot' : ''}
                  style={{ width: `${c.score}%` }}
                />
              </span>
              <span className="val">
                {c.score}
                <span className="w"> /{pct(c.weight)}%</span>
              </span>
            </div>
          ))}
          {item.adjustments.length > 0 && (
            <div className="adj">
              {item.adjustments
                .map((a) => `${a.label} ${a.delta > 0 ? '+' : ''}${a.delta.toFixed(1)}`)
                .join(' · ')}
            </div>
          )}
          <div className="adj">
            加权得分 {item.baseScore}，修正后匹配度 {item.match}。
            {model.sources?.[0] && (
              <>
                {' '}
                参数来源：
                <a href={model.sources[0].url} target="_blank" rel="noreferrer noopener">
                  {model.sources[0].label}
                </a>
              </>
            )}
          </div>
        </div>
      )}

      <button className="compare-pick" aria-pressed={compareSelected} onClick={onToggleCompare}>
        <span className="box" aria-hidden="true">
          {compareSelected ? '✓' : ''}
        </span>
        加入对比
      </button>
    </article>
  );
}
