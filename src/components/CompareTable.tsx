import type { Category, Model } from '../types';

interface Props {
  category: Category;
  models: Model[];
  onClose: () => void;
}

export function CompareTable({ category, models, onClose }: Props) {
  if (models.length === 0) return null;

  const bestOf = (pick: (m: Model) => number) => Math.max(...models.map(pick));

  return (
    <div className="overlay" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <h3>横向对比</h3>
        <div className="table-wrap">
          <table className="cmp">
            <thead>
              <tr>
                <th>项目</th>
                {models.map((m) => (
                  <th key={m.id}>{m.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>参考价</th>
                {models.map((m) => (
                  <td key={m.id} className={m.price === Math.min(...models.map((x) => x.price)) ? 'best' : ''}>
                    ¥{m.price.toLocaleString()}
                  </td>
                ))}
              </tr>
              {category.axes.map((axis) => {
                const best = bestOf((m) => m.scores[axis.id] ?? 0);
                return (
                  <tr key={axis.id}>
                    <th>{axis.label}</th>
                    {models.map((m) => {
                      const value = m.scores[axis.id] ?? 50;
                      return (
                        <td key={m.id} className={value === best ? 'best' : ''}>
                          {value}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              <tr>
                <th>适合谁</th>
                {models.map((m) => (
                  <td key={m.id}>{m.fitFor}</td>
                ))}
              </tr>
              <tr>
                <th>注意事项</th>
                {models.map((m) => (
                  <td key={m.id}>{m.cons[0]}</td>
                ))}
              </tr>
              <tr>
                <th>上市时间</th>
                {models.map((m) => (
                  <td key={m.id}>{m.released}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
        <div className="actions">
          <button className="btn btn-secondary" onClick={onClose} style={{ flex: 1 }}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
