import { useMemo, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import type { Answers, Category, PurchaseMode } from '../types';
import { brandsOf, hasUsedData } from '../data';

interface Props {
  category: Category;
  onSubmit: (answers: Answers) => void;
  onBack: () => void;
  /** 从结果页退回来时带上上次的作答，直接回到最后一步，不用重答一遍 */
  initial?: Answers | null;
}

const MAX_PROFILES = 2;
const MAX_FEATURES = 3;

export function Quiz({ category, onSubmit, onBack, initial }: Props) {
  const [step, setStep] = useState(initial ? 2 : 0);
  const [budget, setBudget] = useState(initial?.budget ?? category.budget.default);
  const [profiles, setProfiles] = useState<string[]>(initial?.profiles ?? []);
  const [features, setFeatures] = useState<string[]>(initial?.features ?? []);
  const [brands, setBrands] = useState<string[]>(initial?.brands ?? []);
  const usedAvailable = useMemo(() => hasUsedData(category), [category]);
  const [purchaseMode, setPurchaseMode] = useState<PurchaseMode>(
    initial?.purchaseMode === 'used' && !usedAvailable ? 'any' : (initial?.purchaseMode ?? 'any'),
  );

  const brandList = useMemo(() => brandsOf(category), [category]);

  /**
   * 用函数式更新，不要读闭包里的 list。
   * 否则两次点击落在同一个渲染周期时（快速连点、程序化点击）后一次会覆盖前一次，
   * 表现为"明明点了两个场景，只选中了一个"。
   */
  const toggle = (
    setList: Dispatch<SetStateAction<string[]>>,
    id: string,
    max: number,
  ) => {
    setList((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      // 到达上限时挤掉最早选的那项，比直接禁用按钮更不容易让人困惑
      return prev.length >= max ? [...prev.slice(1), id] : [...prev, id];
    });
  };

  const canNext = step === 0 || (step === 1 && profiles.length > 0) || step === 2;
  const isLast = step === 2;

  const submit = () => {
    onSubmit({ budget, profiles, features, brands, purchaseMode });
  };

  return (
    <>
      <div className="quiz-head">
        <button className="ghost-btn" onClick={onBack} aria-label="返回品类选择">
          ←
        </button>
        <div className="progress" role="presentation">
          <i style={{ width: `${((step + 1) / 3) * 100}%` }} />
        </div>
        <span className="step-count">
          {step + 1} / 3
        </span>
      </div>

      {step === 0 && (
        <section className="question">
          <h2>你大概想花多少钱？</h2>
          <p className="sub">
            按「能接受的上限」选就行，不用卡太死。参考价通常有活动空间，我会把略超预算但仍值得考虑的也挑出来。
          </p>
          <div className="budget-value">
            ¥{budget.toLocaleString()}
            <small>以内</small>
          </div>
          <input
            type="range"
            min={category.budget.min}
            max={category.budget.max}
            step={category.budget.step}
            value={budget}
            onChange={(e) => setBudget(Number(e.target.value))}
            aria-label="预算上限"
          />
          <div className="range-ends">
            <span>¥{category.budget.min.toLocaleString()}</span>
            <span>¥{category.budget.max.toLocaleString()}+</span>
          </div>
          <div className="chips">
            {category.budget.presets.map((preset) => (
              <button
                key={preset.value}
                className="chip"
                aria-pressed={budget === preset.value}
                onClick={() => setBudget(preset.value)}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 1 && (
        <section className="question">
          <h2>你主要拿它干什么？</h2>
          <p className="sub">最多选 2 个。场景决定了我在各项能力上给你分配多少权重。</p>
          <div className="profile-grid">
            {category.profiles.map((profile) => {
              const active = profiles.includes(profile.id);
              const blocked = !active && profiles.length >= MAX_PROFILES;
              return (
                <button
                  key={profile.id}
                  className="profile-card"
                  aria-pressed={active}
                  onClick={() => toggle(setProfiles, profile.id, MAX_PROFILES)}
                  style={blocked ? { opacity: 0.55 } : undefined}
                >
                  <span className="check" aria-hidden="true">
                    {active ? '✓' : ''}
                  </span>
                  <span>
                    <span className="label">{profile.label}</span>
                    <span className="desc" style={{ display: 'block' }}>
                      {profile.desc}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="question">
          <h2>有什么是必须的？</h2>
          <p className="sub">最多选 3 个。选了就是硬性条件，不满足的机型会被直接排除。</p>

          <div className="field-block">
            <h3>硬性要求</h3>
            <p className="sub">不确定就都别选，我会按主流水准推荐。</p>
            <div className="chips">
              {category.features.map((feature) => {
                const active = features.includes(feature.id);
                const blocked = !active && features.length >= MAX_FEATURES;
                return (
                  <button
                    key={feature.id}
                    className="chip"
                    aria-pressed={active}
                    onClick={() => toggle(setFeatures, feature.id, MAX_FEATURES)}
                    disabled={blocked}
                    title={feature.hint}
                  >
                    {feature.label}
                    {feature.hint && <span className="hint">{feature.hint}</span>}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field-block">
            <h3>购买方式</h3>
            <p className="sub">
              {usedAvailable
                ? '二手同款通常便宜三到五成，新品有保修。选「都看」时，二手更便宜就按二手价算。'
                : '这个品类暂未收录二手报价，只能按全新推荐。'}
            </p>
            <div className="chips">
              {(
                [
                  ['any', '都看'],
                  ['new', '只要全新'],
                  ['used', '只看二手'],
                ] as [PurchaseMode, string][]
              ).map(([id, label]) => {
                const disabled = id === 'used' && !usedAvailable;
                return (
                  <button
                    key={id}
                    className="chip"
                    aria-pressed={purchaseMode === id}
                    disabled={disabled}
                    onClick={() => setPurchaseMode(id)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field-block">
            <h3>品牌偏好</h3>
            <p className="sub">
              选填。选了就优先推荐这些品牌；如果预算内买不到，会告诉你差多少钱。
            </p>
            <div className="chips">
              {brandList.map((brand) => (
                <button
                  key={brand}
                  className="chip"
                  aria-pressed={brands.includes(brand)}
                  onClick={() =>
                    setBrands(
                      brands.includes(brand)
                        ? brands.filter((b) => b !== brand)
                        : [...brands, brand],
                    )
                  }
                >
                  {brand}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <div className="actions-dock">
      <div className="actions">
        {step > 0 && (
          <button className="btn btn-secondary" onClick={() => setStep(step - 1)}>
            上一步
          </button>
        )}
        <button
          className="btn btn-primary"
          disabled={!canNext}
          onClick={() => (isLast ? submit() : setStep(step + 1))}
        >
          {isLast ? '看推荐结果' : '下一步'}
        </button>
      </div>
      </div>
      {step === 1 && profiles.length === 0 && (
        <p className="sub" style={{ marginTop: 10 }}>
          至少选一个场景，不然我没法判断该看重什么。
        </p>
      )}
    </>
  );
}
