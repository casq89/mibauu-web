'use client';

import React from 'react';
import { ToggleSwitch } from '@/components/toggle-switch/indext';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useDeleteCategory } from '@/services/categories/useDeleteCategory';
import { usePutCategories } from '@/services/categories/usePutCategories';
import { Badge, RowActions, Thumbnail, pluralize } from '../shared/ui';
import { CategoryRow } from './use-category-filters';

type CategoriesTableProps = {
  categories: CategoryRow[];
  onEdit: (category: CategoryRow) => void;
};

/** Warns how many products will be left without category. */
export const deleteCategoryMessage = (category: CategoryRow) => {
  const base = `¿Seguro que quieres eliminar "${category.name}"?`;
  if (!category.productCount) return `${base} Esta acción no se puede deshacer.`;
  return `${base} ${pluralize(category.productCount, 'producto quedará', 'productos quedarán')} sin categoría.`;
};

const useRowActions = (category: CategoryRow) => {
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: updateCategory, isPending: isToggling, variables } = usePutCategories();
  const { mutate: deleteCategory, isPending: isDeleting } = useDeleteCategory();

  // Optimistic value while the request is in flight.
  const enabled = isToggling && variables?.values.enable !== undefined ? variables.values.enable : category.enable;

  const toggleEnable = (enable: boolean) =>
    updateCategory({
      id: category.id,
      values: { enable },
      successMessage: enable ? 'Categoría activada' : 'Categoría desactivada',
    });

  const remove = () =>
    handleConfirmAlert({
      title: 'Eliminar categoría',
      message: deleteCategoryMessage(category),
      onclick: async () => deleteCategory(category.id),
    });

  return { enabled, isToggling, isDeleting, toggleEnable, remove };
};

const ProductCount = ({ count }: { count: number | null }) =>
  count === null ? (
    <span className="text-gray-400">—</span>
  ) : (
    <span className={count === 0 ? 'text-gray-400' : 'text-gray-700'}>{count}</span>
  );

const CategoryTableRow = ({ category, onEdit }: { category: CategoryRow; onEdit: (category: CategoryRow) => void }) => {
  const { enabled, isToggling, isDeleting, toggleEnable, remove } = useRowActions(category);
  return (
    <tr className={`transition-colors hover:bg-gray-50 ${category.enable ? '' : 'bg-gray-50/60'}`}>
      <td className="py-3 pl-4 pr-3">
        <div className={`flex items-center gap-3 ${category.enable ? '' : 'opacity-60'}`}>
          <Thumbnail src={category.image} alt={category.name} />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEdit(category)}
                className="truncate text-left font-medium text-gray-900 hover:text-secondary hover:underline focus:outline-none focus-visible:underline"
              >
                {category.name}
              </button>
              {!category.enable ? <Badge tone="gray">Inactiva</Badge> : null}
            </div>
            <p className="mt-0.5 line-clamp-1 max-w-xl text-sm text-gray-500">
              {category.description || <span className="italic text-gray-400">Sin descripción</span>}
            </p>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-right text-sm">
        <ProductCount count={category.productCount} />
      </td>
      <td className="px-3 py-3 text-center">
        <ToggleSwitch
          enabled={enabled}
          onToggle={toggleEnable}
          disabled={isToggling}
          label={`${enabled ? 'Desactivar' : 'Activar'} ${category.name}`}
        />
      </td>
      <td className="py-3 pl-3 pr-4">
        <RowActions name={category.name} onEdit={() => onEdit(category)} onDelete={remove} isDeleting={isDeleting} />
      </td>
    </tr>
  );
};

const CategoryCard = ({ category, onEdit }: { category: CategoryRow; onEdit: (category: CategoryRow) => void }) => {
  const { enabled, isToggling, isDeleting, toggleEnable, remove } = useRowActions(category);
  return (
    <li className="flex gap-3 p-4">
      <div className={category.enable ? '' : 'opacity-60'}>
        <Thumbnail src={category.image} alt={category.name} />
      </div>
      <div className="min-w-0 flex-1">
        <div className={category.enable ? '' : 'opacity-60'}>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(category)}
              className="truncate text-left font-medium text-gray-900"
            >
              {category.name}
            </button>
            {!category.enable ? <Badge tone="gray">Inactiva</Badge> : null}
          </div>
          {category.description ? (
            <p className="mt-0.5 line-clamp-2 text-sm text-gray-500">{category.description}</p>
          ) : null}
          <p className="mt-1 text-xs text-gray-500">
            Productos: <ProductCount count={category.productCount} />
          </p>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-gray-600">
            <ToggleSwitch
              enabled={enabled}
              onToggle={toggleEnable}
              disabled={isToggling}
              label={`${enabled ? 'Desactivar' : 'Activar'} ${category.name}`}
            />
            {enabled ? 'Activa' : 'Inactiva'}
          </span>
          <RowActions name={category.name} onEdit={() => onEdit(category)} onDelete={remove} isDeleting={isDeleting} />
        </div>
      </div>
    </li>
  );
};

export const CategoriesTable = ({ categories, onEdit }: CategoriesTableProps) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">
              Categoría
            </th>
            <th scope="col" className="px-3 py-3 text-right">
              Productos
            </th>
            <th scope="col" className="px-3 py-3 text-center">
              Activa
            </th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {categories.map((category) => (
            <CategoryTableRow key={category.id} category={category} onEdit={onEdit} />
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {categories.map((category) => (
        <CategoryCard key={category.id} category={category} onEdit={onEdit} />
      ))}
    </ul>
  </>
);
