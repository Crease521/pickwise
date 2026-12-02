import type { Category } from '../types';

export function CategoryIcon({ category }: { category: Category }) {
  return (
    <span className="device-icon" data-device={category.id} aria-hidden="true">
      <span>{category.icon}</span>
    </span>
  );
}
