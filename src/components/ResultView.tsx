import { useState } from 'react';
import type { Answers, Category, Recommendation, RecommendResult } from '../types';
import { freshness } from '../data';
import { hasStreetPrice, priceBasis, priceLabel, type PriceBasis } from '../engine/effective-price';
import { budgetLimit, verdict } from '../engine/recommend';
import { usedPriceHint } from '../engine/used-price';
import { explainWhyNot } from '../engine/why-not';
import { CompareTable } from './CompareTable';
import { CategoryIcon } from './CategoryIcon';

interface Props {
  category: Category;
  answers: Answers;
  result: RecommendResult;
  demo?: boolean;
  onAdjust: () => void;
  onRestart: () => void;
}

const pct = (weight: number) => Math.round(weight * 100);
const MAX_COMPARE = 3;
type SortOrder = 'recommended' | 'price' | 'match';

function labelOf(category: Category, id: string) {
  return category.features.find((feature) => feature.id === id)?.label ?? id;
}

export function ResultView({ category, answers, result, demo, onAdjust, onRestart }: Props) {
  const [openDetail, setOpenDetail] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('recommended');

  const fresh = freshness(category);
  const profileLabels = answers.profiles
    .map((id) => category.profiles.find((profile) => profile.id === id)?.label ?? id)
    .join('、');
  const mode = answers.purchaseMode;
  const rows = result.picked.map((item, rank) => ({ item, rank, price: priceBasis(item.model, mode) }));
  if (sortOrder === 'price') rows.sort((a, b) => a.price.value - b.price.value);
  if (sortOrder === 'match') rows.sort((a, b) => b.item.match - a.item.match);
  const compareItems = rows.filter(({ item }) => compareIds.includes(item.model.id)).map(({ item }) => item);
  const budget = `¥${answers.budget.toLocaleString()}`;
  const limit = budgetLimit(answers.budget, answers.allowOverBudget);
  const budgetPolicy = limit > answers.budget ? `可放宽至 ¥${limit.toLocaleString()}` : '严格上限';
  const modeLabel = mode === 'used' ? '只看二手' : mode === 'any' ? '全新与二手都看' : '只看全新';

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((value) => value !== id);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, id];
    });
  };

  return (
    <div className="result-page">
      <header className="result-head">
        <h1 id="screen-heading" tabIndex={-1}>
          {result.picked.length ? `${category.name}选购建议` : verdict(result)}
        </h1>
        <p className="result-meta">
          {demo && '预设示例 · '}
          共检查 {category.models.length} 款机型，推荐 {result.picked.length} 款
          {result.screenedOut > 0 && `，${result.screenedOut} 款因条件不符被排除`}
          {sortOrder === 'recommended' && answers.brands.length > 0 && !result.brandFallback && '，优先展示偏好品牌'}。
        </p>
      </header>

      <aside className="result-summary" aria-labelledby="result-criteria">
        <div className="summary-head">
          <h2 id="result-criteria">本次条件</h2>
          <button className="ghost-btn" onClick={onAdjust}>修改条件</button>
        </div>
        <dl>
          <div><dt>预算</dt><dd><strong>{budget}</strong> · {budgetPolicy}</dd></div>
          {profileLabels && <div><dt>用途</dt><dd>{profileLabels}</dd></div>}
          <div><dt>购买方式</dt><dd>{modeLabel}</dd></div>
          {answers.features.length > 0 && (
            <div><dt>硬性要求</dt><dd>{answers.features.map((id) => labelOf(category, id)).join('、')}</dd></div>
          )}
          {answers.brands.length > 0 && <div><dt>品牌偏好</dt><dd>{answers.brands.join('、')}</dd></div>}
        </dl>
      </aside>

      <div className="result-body">
        {result.brandFallback && (
          <p className="brand-fallback">
            当前条件下，「{result.brandFallback.requested.join('、')}」没有合格的机型。
            {result.brandFallback.cheapest
              ? `所选品牌最便宜的是 ${result.brandFallback.cheapest.name}，参考价 ¥${result.brandFallback.cheapest.price.toLocaleString()}${
                  result.brandFallback.cheapest.gap > 0
                    ? `，超出预算 ¥${result.brandFallback.cheapest.gap.toLocaleString()}`
                    : '，其余条件未全部满足'
                }。`
              : mode === 'used' ? '所选品牌暂无可用的二手报价。' : '清单暂无所选品牌的机型。'}
            {result.picked.length > 0 && '下面是其他品牌的结果。'}
          </p>
        )}
        {result.profileRequirement && (
          <p className="scene-note">
            {result.profileRequirement.applied
              ? `「${profileLabels}」只看${result.profileRequirement.labels.join('、')}的机型。`
              : `「${profileLabels}」通常需要${result.profileRequirement.labels.join('、')}。当前预算内没有符合条件的机型，下面按现有选项排序。`}
          </p>
        )}
        {fresh.stale > 0 && (
          <p className="data-note">
            清单中有 {fresh.stale} / {fresh.total} 款机型的价格待复核，下单前请查看实时价。
          </p>
        )}

        {result.picked.length === 0 ? (
          <div className="empty">
            <p>{mode === 'used'
              ? '可以试试「都看」，或放宽预算和硬性要求。'
              : '放宽预算或减少硬性要求后，可以重新筛选。'}</p>
            <button className="btn btn-primary" onClick={onAdjust}>调整选购条件</button>
          </div>
        ) : (
          <section className="recommendations" aria-labelledby="recommendations-heading">
            <div className="recommendations-head">
              <h2 id="recommendations-heading">推荐机型</h2>
              {rows.length > 1 && (
                <select
                  className="result-sort"
                  aria-label="推荐排序"
                  value={sortOrder}
                  onChange={(event) => setSortOrder(event.target.value as SortOrder)}
                >
                  <option value="recommended">推荐顺序</option>
                  <option value="price">价格从低到高</option>
                  <option value="match">匹配度从高到低</option>
                </select>
              )}
            </div>
            <ol className="recommendation-list" role="list">
              {rows.map(({ item, rank, price }) => (
                <li key={item.model.id}>
                  <ModelRow
                    item={item}
                    price={price}
                    isTop={rank === 0}
                    category={category}
                    answers={answers}
                    detailOpen={openDetail === item.model.id}
                    onToggleDetail={() => setOpenDetail((current) => current === item.model.id ? null : item.model.id)}
                    compareSelected={compareIds.includes(item.model.id)}
                    compareDisabled={compareIds.length >= MAX_COMPARE && !compareIds.includes(item.model.id)}
                    onToggleCompare={() => toggleCompare(item.model.id)}
                    top={rank > 0 ? result.picked[0] : null}
                  />
                </li>
              ))}
            </ol>
          </section>
        )}

        {result.nearMiss.length > 0 && (
          <section className="nearmiss" aria-labelledby="near-miss-heading">
            <h2 id="near-miss-heading">差一点就入选的</h2>
            {result.nearMiss.map(({ model, reason }) => {
              const price = mode === 'used' && !model.usedPrice ? null : priceBasis(model, mode);
              return (
                <div key={model.id} className="nm-item">
                  <div>
                    <strong>{model.name}</strong>
                    {price && <small>{priceLabel(model, price.basis)} ¥{price.value.toLocaleString()}</small>}
                  </div>
                  <span className="reason">{reason}</span>
                </div>
              );
            })}
          </section>
        )}

        <div className="result-actions">
          <button className="btn btn-secondary" onClick={onAdjust}>改条件重选</button>
          <button className="btn btn-secondary" onClick={onRestart}>换个品类</button>
        </div>
      </div>

      {compareIds.length > 0 && (
        <div className="compare-bar">
          <span aria-live="polite">
            已选 {compareIds.length} / {MAX_COMPARE} 款
            {compareIds.length === 1 && ' · 再选一款'}
          </span>
          <button disabled={compareIds.length < 2} onClick={() => setShowCompare(true)}>开始对比</button>
        </div>
      )}

      {showCompare && (
        <CompareTable category={category} items={compareItems} purchaseMode={mode} onClose={() => setShowCompare(false)} />
      )}
    </div>
  );
}

interface RowProps {
  item: Recommendation;
  price: PriceBasis;
  isTop: boolean;
  category: Category;
  answers: Answers;
  detailOpen: boolean;
  onToggleDetail: () => void;
  compareSelected: boolean;
  compareDisabled: boolean;
  onToggleCompare: () => void;
  top: Recommendation | null;
}

function ModelRow({
  item, price, isTop, category, answers, detailOpen, onToggleDetail, compareSelected, compareDisabled, onToggleCompare, top,
}: RowProps) {
  const { model } = item;
  const whyNot = top ? explainWhyNot(top, item, answers.purchaseMode) : null;
  const overBudget = price.value - answers.budget;
  const offer = price.basis === 'used' ? model.usedPrice : model.streetPrice;
  const checkedAt = offer?.checkedAt ?? model.priceCheckedAt;
  const priceNote = price.basis === 'used' ? model.usedPrice?.grade : model.streetPrice?.note ?? model.priceNote;
  const hint = usedPriceHint(model);
  const detailsId = `model-detail-${model.id}`;

  const overview = (
    <>
      {hint && <p className={`used-hint ${hint.tone}`}>{hint.text}</p>}
      <div className="why">
        <section>
          <h4>为什么适合你</h4>
          <p>{model.fitFor}</p>
          <ul>
            {item.strengths.map((strength) => (
              <li key={strength.axisId}>
                <strong>{strength.label}</strong> {strength.score} 分 · 权重 {pct(strength.weight)}%
              </li>
            ))}
          </ul>
        </section>
        <section className="tradeoffs">
          <h4>需要取舍的地方</h4>
          <ul>{model.cons.map((con) => <li key={con}>{con}</li>)}</ul>
          {model.notFor && <p>不适合 {model.notFor}</p>}
        </section>
      </div>
      {answers.features.length > 0 && (
        <div className="pill-row">
          {answers.features.map((id) => <span key={id} className="pill">✓ {labelOf(category, id)}</span>)}
        </div>
      )}
      <dl className="spec-chips">
        {model.specs.map((spec) => (
          <div key={spec.label}><dt>{spec.label}</dt><dd>{spec.value}</dd></div>
        ))}
      </dl>
    </>
  );

  return (
    <article className="model-row" aria-labelledby={`model-${model.id}`}>
      <div className="model-row-main">
        <CategoryIcon category={category} />
        <div className="model-main">
          <div className="model-title">
            <h3 className="model-name" id={`model-${model.id}`}>{model.name}</h3>
            {isTop && <span className="model-first">首选</span>}
          </div>
          <p className="model-fit">{model.fitFor}</p>
        </div>
        <div className="model-quote">
          <strong className="model-price">¥{price.value.toLocaleString()}</strong>
          <span className="model-price-label">{priceLabel(model, price.basis)}</span>
          <span className="model-match">匹配度 <b>{item.match}%</b></span>
        </div>
        {overBudget > 0 && <p className="over-budget">超预算 ¥{overBudget.toLocaleString()}</p>}
        <div className="model-actions">
          <button
            className="linkless-btn"
            onClick={onToggleDetail}
            aria-expanded={detailOpen}
            aria-controls={detailsId}
            aria-label={`${detailOpen ? '收起详情' : '查看详情'} · ${model.name}`}
          >
            {detailOpen ? '收起详情' : '查看详情'} <span aria-hidden="true">{detailOpen ? '↑' : '↓'}</span>
          </button>
          <button
            className="compare-pick"
            aria-label={`对比 ${model.name}`}
            aria-pressed={compareSelected}
            disabled={compareDisabled}
            onClick={onToggleCompare}
          >
            <span className="box" aria-hidden="true">{compareSelected ? '✓' : '+'}</span>
            {compareSelected ? '已加入对比' : '加入对比'}
          </button>
        </div>
      </div>

      <div id={detailsId} className="model-details" hidden={!detailOpen}>
        {detailOpen && (
          <>
            <div className="price-meta">
              {priceNote && <div>{priceNote}</div>}
              {checkedAt && `${checkedAt} 核价 · `}{model.released} 上市
              {price.basis === 'new' && hasStreetPrice(model) && ` · 标价 ¥${model.price.toLocaleString()}`}
              {offer?.source && (
                <>{' · '}<a href={offer.source} target="_blank" rel="noreferrer noopener">报价来源</a></>
              )}
            </div>
            {whyNot && <p className="why-not">{whyNot.text}</p>}
            {overview}
            <div className="detail">
              <h4>各项评分与权重</h4>
              {item.contributions.map((contribution) => (
                <div className="axis-row" key={contribution.axisId}>
                  <span>{contribution.label}</span>
                  <span className="track" aria-hidden="true"><i style={{ width: `${contribution.score}%` }} /></span>
                  <span className="val">{contribution.score}<span className="w"> / {pct(contribution.weight)}%</span></span>
                </div>
              ))}
              {item.adjustments.length > 0 && (
                <p className="adj">
                  {item.adjustments.map(({ label, delta }) => `${label} ${delta > 0 ? '+' : ''}${delta.toFixed(1)}`).join(' · ')}
                </p>
              )}
              <p className="adj">加权得分 {item.baseScore}，修正后匹配度 {item.match}。</p>
              {model.sources?.[0] && (
                <a className="adj" href={model.sources[0].url} target="_blank" rel="noreferrer noopener">
                  参数来源 · {model.sources[0].label}
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </article>
  );
}
