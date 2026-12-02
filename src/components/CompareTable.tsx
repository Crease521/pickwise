import { useLayoutEffect, useRef } from 'react';
import type { Category, PurchaseMode, Recommendation } from '../types';
import { priceBasis, priceLabel } from '../engine/effective-price';

interface Props {
  category: Category;
  items: Recommendation[];
  purchaseMode?: PurchaseMode;
  onClose: () => void;
}

export function CompareTable({ category, items, purchaseMode, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const columns = items.map(({ model, match }) => ({ model, match, price: priceBasis(model, purchaseMode) }));
  const lowest = Math.min(...columns.map(({ price }) => price.value));
  const close = () => dialogRef.current?.close();

  return (
    <dialog
      className="compare-dialog"
      data-columns={columns.length}
      ref={dialogRef}
      aria-labelledby="compare-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="sheet">
        <div className="compare-head">
          <h2 id="compare-title">横向对比</h2>
          <button className="ghost-btn" onClick={close}>关闭</button>
        </div>
        <p className="compare-scroll-hint">左右滑动查看完整对比</p>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="机型对比表">
          <table className="cmp">
            <thead>
              <tr>
                <th scope="col">项目</th>
                {columns.map(({ model }) => (
                  <th scope="col" key={model.id}>{model.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">参考价</th>
                {columns.map(({ model, price }) => (
                  <td key={model.id} className={price.value === lowest ? 'best' : ''}>
                    ¥{price.value.toLocaleString()}
                    <small>{priceLabel(model, price.basis)}</small>
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">匹配度</th>
                {columns.map(({ model, match }) => <td key={model.id}>{match}%</td>)}
              </tr>
              {category.axes.map((axis) => {
                const best = Math.max(...columns.map(({ model }) => model.scores[axis.id] ?? 50));
                return (
                  <tr key={axis.id}>
                    <th scope="row">{axis.label}</th>
                    {columns.map(({ model }) => {
                      const value = model.scores[axis.id] ?? 50;
                      return (
                        <td key={model.id} className={value === best ? 'best' : ''}>
                          {value}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr>
                <th scope="row">适合谁</th>
                {columns.map(({ model }) => (
                  <td key={model.id}>{model.fitFor}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">注意事项</th>
                {columns.map(({ model }) => (
                  <td key={model.id}>{model.cons[0]}</td>
                ))}
              </tr>
              <tr>
                <th scope="row">上市时间</th>
                {columns.map(({ model }) => (
                  <td key={model.id}>{model.released}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </dialog>
  );
}
