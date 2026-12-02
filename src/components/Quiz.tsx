import type { Dispatch, SetStateAction } from 'react';
import type { Answers, Category, PurchaseMode } from '../types';
import { brandsOf, hasUsedData } from '../data';
import { BUDGET_TOLERANCE, budgetLimit } from '../engine/recommend';
import { CategoryIcon } from './CategoryIcon';

export const QUIZ_STEPS = ['budget', 'profiles', 'requirements'] as const;
const stepLabels = ['预算', '用途', '选购条件'];
const MAX_PROFILES = 2;
const MAX_FEATURES = 3;
const MAX_BUDGET = 999_999;

const purchaseOptions: [PurchaseMode, string][] = [
  ['any', '都看'],
  ['new', '只要全新'],
  ['used', '只看二手'],
];

interface Props {
  category: Category;
  step: (typeof QUIZ_STEPS)[number];
  answers: Answers;
  onChange: Dispatch<SetStateAction<Answers>>;
  onNext: () => void;
  onBack: () => void;
  onSubmit: () => void;
}

export function Quiz({ category, step, answers, onChange, onNext, onBack, onSubmit }: Props) {
  const { budget, allowOverBudget, profiles, features, brands, purchaseMode } = answers;
  const stepIndex = QUIZ_STEPS.indexOf(step);
  const budgetValid = Number.isInteger(budget) && budget > 0 && budget <= MAX_BUDGET;
  const canNext = budgetValid && (step === 'budget' || profiles.length > 0);
  const usedAvailable = hasUsedData(category);

  const update = (changes: Partial<Answers>) => onChange((prev) => ({ ...prev, ...changes }));
  const toggle = (key: 'profiles' | 'features' | 'brands', id: string, max = Infinity) => {
    onChange((prev) => {
      const selected = prev[key];
      if (selected.includes(id)) return { ...prev, [key]: selected.filter((value) => value !== id) };
      if (selected.length >= max) return prev;
      return { ...prev, [key]: [...selected, id] };
    });
  };

  return (
    <div className="quiz-shell">
      <aside className="quiz-nav" aria-label="问答进度">
        <button className="ghost-btn" onClick={onBack}>
          <span aria-hidden="true">←</span> {step === 'budget' ? '返回品类' : '上一步'}
        </button>
        <div className="quiz-category">
          <CategoryIcon category={category} />
          <strong>{category.name}选购</strong>
        </div>
        <ol className="quiz-steps" aria-label={`${category.name}选购步骤`}>
          {stepLabels.map((label, index) => (
            <li
              key={label}
              aria-current={index === stepIndex ? 'step' : undefined}
              className={index < stepIndex ? 'done' : undefined}
            >
              <span aria-hidden="true">{index < stepIndex ? '✓' : index + 1}</span>{label}
            </li>
          ))}
        </ol>
      </aside>

      <div className="quiz-workspace">
        {step === 'budget' && (
          <section className="question">
            <h1 id="screen-heading" tabIndex={-1}>你大概想花多少钱？</h1>
            <p className="sub">输入预算上限，或者用滑块和快捷金额调整。</p>
            <div className="budget-panel">
              <label className="budget-label" htmlFor="budget-amount">预算上限</label>
              <div className="budget-entry">
                <span aria-hidden="true">¥</span>
                <input
                  type="number"
                  id="budget-amount"
                  inputMode="numeric"
                  min={1}
                  max={MAX_BUDGET}
                  step={1}
                  required
                  value={budget || ''}
                  onChange={(event) => update({ budget: Number(event.target.value) })}
                  aria-invalid={!budgetValid}
                  aria-describedby={!budgetValid ? 'budget-error' : undefined}
                />
              </div>
              {!budgetValid && <p id="budget-error" className="budget-error">请输入 1 到 999,999 之间的整数金额。</p>}
              <input
                type="range"
                min={category.budget.min}
                max={category.budget.max}
                step={category.budget.step}
                value={budget}
                onChange={(event) => update({ budget: Number(event.target.value) })}
                aria-label="常用预算区间"
              />
              <div className="range-ends">
                <span>¥{category.budget.min.toLocaleString()}</span>
                <span>¥{category.budget.max.toLocaleString()}</span>
              </div>
              <div className="chips" aria-label="快捷金额" role="group">
                {category.budget.presets.map((preset) => (
                  <button
                    key={preset.value}
                    className="chip"
                    aria-pressed={budget === preset.value}
                    onClick={() => update({ budget: preset.value })}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="budget-policy">
              <input
                type="checkbox"
                checked={allowOverBudget === true}
                onChange={(event) => update({ allowOverBudget: event.target.checked })}
              />
              <span>
                <strong>也看略超预算的机型</strong>
                <small>
                  {allowOverBudget && budgetValid
                    ? `最多选到 ¥${budgetLimit(budget).toLocaleString()}，超出金额会标在结果中。`
                    : `默认严格按预算筛选。开启后最多上浮 ${BUDGET_TOLERANCE * 100}%。`}
                </small>
              </span>
            </label>
          </section>
        )}

        {step === 'profiles' && (
          <section className="question">
            <h1 id="screen-heading" tabIndex={-1}>你主要拿它干什么？</h1>
            <p className="sub">请选择 1 至 2 个用途。用途会决定推荐时更看重哪些能力。</p>
            <div className="profile-grid">
              {category.profiles.map((profile) => {
                const active = profiles.includes(profile.id);
                return (
                  <button
                    key={profile.id}
                    className="profile-card"
                    aria-pressed={active}
                    disabled={!active && profiles.length >= MAX_PROFILES}
                    onClick={() => toggle('profiles', profile.id, MAX_PROFILES)}
                  >
                    <span className="check" aria-hidden="true">{active ? '✓' : ''}</span>
                    <span>
                      <span className="label">{profile.label}</span>
                      <span className="desc">{profile.desc}</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="selection-note" aria-live="polite">
              已选 {profiles.length} / {MAX_PROFILES}
              {profiles.length === MAX_PROFILES && ' · 取消一个后可以换选'}
            </p>
          </section>
        )}

        {step === 'requirements' && (
          <section className="question">
            <h1 id="screen-heading" tabIndex={-1}>有哪些选购条件？</h1>
            <p className="sub">硬性要求和品牌偏好均可跳过。</p>

            <section className="field-block" aria-labelledby="feature-heading">
              <h2 id="feature-heading">硬性要求</h2>
              <p className="sub">缺少任一项的机型会被排除。已选 {features.length} / {MAX_FEATURES}。</p>
              <div className="chips">
                {category.features.map((feature) => {
                  const active = features.includes(feature.id);
                  return (
                    <button
                      key={feature.id}
                      className="chip"
                      aria-pressed={active}
                      onClick={() => toggle('features', feature.id, MAX_FEATURES)}
                      disabled={!active && features.length >= MAX_FEATURES}
                    >
                      {feature.label}
                      {feature.hint && <span className="hint">{feature.hint}</span>}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="field-block" aria-labelledby="purchase-heading">
              <h2 id="purchase-heading">购买方式</h2>
              <p className="sub">
                {usedAvailable
                  ? '选「都看」时，每款按全新参考价和二手估价上限中较低的金额计算。'
                  : '这个品类暂未收录二手报价，按全新参考价计算。'}
              </p>
              <div className="chips purchase-options">
                {purchaseOptions.map(([id, label]) => (
                  <button
                    key={id}
                    className="chip"
                    aria-pressed={purchaseMode === id}
                    disabled={id === 'used' && !usedAvailable}
                    onClick={() => update({ purchaseMode: id })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            <section className="field-block" aria-labelledby="brand-heading">
              <h2 id="brand-heading">品牌偏好</h2>
              <p className="sub">符合条件的偏好品牌会优先显示。</p>
              <div className="chips">
                {brandsOf(category).map((brand) => (
                  <button
                    key={brand}
                    className="chip"
                    aria-pressed={brands.includes(brand)}
                    onClick={() => toggle('brands', brand)}
                  >
                    {brand}
                  </button>
                ))}
              </div>
            </section>
          </section>
        )}

        {step !== 'budget' && !budgetValid && <p className="budget-error">请返回预算步骤填写有效金额。</p>}
        {step === 'requirements' && profiles.length === 0 && <p className="budget-error">请返回上一步选择用途。</p>}
        <div className="actions-dock">
          <div className="actions">
            <button
              className="btn btn-primary"
              disabled={!canNext}
              onClick={step === 'requirements' ? onSubmit : onNext}
            >
              {step === 'requirements' ? '看推荐结果' : `下一步 · ${stepLabels[stepIndex + 1]}`} <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
