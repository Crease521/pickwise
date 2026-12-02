import { useState } from 'react';
import type { Answers, Category, Recommendation, RecommendResult } from '../types';
import { budgetLimit, verdict } from '../engine/recommend';
import { freshness } from '../data';
import { usedPriceHint } from '../engine/used-price';
import { hasStreetPrice, priceBasis, priceLabel } from '../engine/effective-price';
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
const MAX_COMPARE = 3;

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
  const compareItems = result.picked.filter((item) => compareIds.includes(item.model.id));
  const mode = answers.purchaseMode;
  const budget = `¥${answers.budget.toLocaleString()}`;
  const limit = budgetLimit(answers.budget, answers.allowOverBudget);
  const budgetSummary = limit > answers.budget
    ? `预算 ${budget} · 可放宽至 ¥${limit.toLocaleString()}`
    : `预算 ${budget} · 严格上限`;
  const modeLabel = mode === 'used' ? '只看二手' : mode === 'any' ? '全新与二手都看' : '只看全新';

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_COMPARE ? prev : [...prev, id],
    );
  };

  return (
    <>
      <div className="result-head">
        <h2 id="screen-heading" tabIndex={-1}>{verdict(result)}</h2>
        <div className="result-summary">
          <div>
            <strong>{budgetSummary}</strong>
            <p>{profileLabels} · {modeLabel}</p>
          </div>
          <button className="ghost-btn" onClick={onAdjust}>修改条件</button>
        </div>
        <p>
          共检查 {category.models.length} 款机型，推荐 {result.picked.length} 款
          {result.screenedOut > 0 && `，${result.screenedOut} 款因条件不符被排除`}。
          {answers.brands.length > 0 && !result.brandFallback && '符合条件的偏好品牌已优先排列。'}
        </p>
        {result.brandFallback && (
          <div className="brand-fallback">
            你选了「{result.brandFallback.requested.join('、')}」，但
            {result.brandFallback.cheapest
              ? `当前条件下没有合格的机型。所选品牌中最便宜的是 ${result.brandFallback.cheapest.name}，参考价 ¥${result.brandFallback.cheapest.price.toLocaleString()}，${
                  result.brandFallback.cheapest.gap > 0
                    ? `超出预算 ¥${result.brandFallback.cheapest.gap.toLocaleString()}`
                    : '其余条件未全部满足'
                }。`
              : mode === 'used' ? '所选品牌暂无可用的二手报价。' : '清单暂无所选品牌的机型。'}
            {result.picked.length > 0 && '下面是其他品牌的结果。'}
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
            ? '没有二手机型同时符合当前条件。可以考虑放宽预算、减少硬性要求，或试试「都看」。'
            : '可以考虑放宽预算或减少硬性要求，再看一次推荐。'}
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
                setOpenDetail((current) => current === item.model.id ? null : item.model.id)
              }
              compareSelected={compareIds.includes(item.model.id)}
              compareDisabled={compareIds.length >= MAX_COMPARE && !compareIds.includes(item.model.id)}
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

      {compareIds.length > 0 && (
        <div className="compare-bar">
          <span aria-live="polite">
            已选 {compareIds.length} / {MAX_COMPARE} 款
            {compareIds.length === 1 && ' · 再选一款'}
          </span>
          <button disabled={compareIds.length < 2} onClick={() => setShowCompare(true)}>开始对比</button>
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
          items={compareItems}
          purchaseMode={mode}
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
  compareDisabled: boolean;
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
  compareDisabled,
  onToggleCompare,
  top,
}: CardProps) {
  const { model } = item;
  const whyNot = top && rank > 0 ? explainWhyNot(top, item, answers.purchaseMode) : null;
  const price = priceBasis(model, answers.purchaseMode);
  const overBudget = price.value - answers.budget;
  const offer = price.basis === 'used' ? model.usedPrice : model.streetPrice;
  const checkedAt = offer?.checkedAt ?? model.priceCheckedAt;
  const priceNote = price.basis === 'used' ? model.usedPrice?.grade : model.streetPrice?.note ?? model.priceNote;
  const wanted = answers.features;

  return (
    <article className={`card${rank === 0 ? ' top' : ''}`}>
      <div className="card-head">
        <div>
          <div className="rank">{rank === 0 ? '首选' : `备选 ${rank}`}</div>
          <h3 className="model-name">{model.name}</h3>
          <div className="price-line">
            <b>¥{price.value.toLocaleString()}</b>
            <span>{priceLabel(model, price.basis)}</span>
            {overBudget > 0 && <span className="over-budget">超预算 ¥{overBudget.toLocaleString()}</span>}
          </div>
          <div className="price-meta">
            {priceNote && <div>{priceNote}</div>}
            {checkedAt && `${checkedAt} 核价 · `}{model.released} 上市
            {price.basis === 'new' && hasStreetPrice(model) && ` · 标价 ¥${model.price.toLocaleString()}`}
            {offer?.source && (
              <>
                {' · '}
                <a href={offer.source} target="_blank" rel="noreferrer noopener">报价来源</a>
              </>
            )}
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
            {item.match}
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

      <button
        className="compare-pick"
        aria-label={`对比 ${model.name}`}
        aria-pressed={compareSelected}
        disabled={compareDisabled}
        onClick={onToggleCompare}
      >
        <span className="box" aria-hidden="true">
          {compareSelected ? '✓' : ''}
        </span>
        {compareSelected ? '已加入对比' : '加入对比'}
      </button>
    </article>
  );
}
