'use client';

import React from 'react';
import { ToggleSwitch } from '@/components/toggle-switch/indext';
import { useConfirmAlert } from '@/hooks/use-confirm-alert';
import { useDeleteProducts } from '@/services/products/useDeleteProduct';
import { usePutProducts } from '@/services/products/usePutProducts';
import { Product } from '@/types/products';
import { formatPrice } from '@/utils/format';
import { finalPrice, LOW_STOCK_THRESHOLD, productToFormValues } from '@/utils/products';
import { Badge, RowActions, Thumbnail } from '../shared/ui';

type ProductsTableProps = {
  products: Product[];
  onEdit: (product: Product) => void;
};

/** Quick actions shared by the desktop row and the mobile card. */
const useRowActions = (product: Product) => {
  const { handleConfirmAlert } = useConfirmAlert();
  const { mutate: updateProduct, isPending: isToggling, variables } = usePutProducts();
  const { mutate: deleteProduct, isPending: isDeleting } = useDeleteProducts();

  // Optimistic value while the request is in flight.
  const enabled = isToggling && variables ? variables.values.enable : product.enable;

  const toggleEnable = (enable: boolean) =>
    updateProduct({
      id: product.id,
      values: { ...productToFormValues(product), enable },
      successMessage: enable ? 'Producto activado' : 'Producto desactivado',
    });

  const remove = () =>
    handleConfirmAlert({
      title: 'Eliminar producto',
      message: `¿Seguro que quieres eliminar "${product.name}"? Esta acción no se puede deshacer.`,
      onclick: async () => deleteProduct(product.id),
    });

  return { enabled, isToggling, isDeleting, toggleEnable, remove };
};

const PriceTag = ({ product }: { product: Product }) => {
  const discounted = finalPrice(product);
  if (discounted === product.price) {
    return <span className="font-medium text-gray-900">{formatPrice(product.price)}</span>;
  }
  return (
    <span className="flex flex-col">
      <span className="font-medium text-gray-900">{formatPrice(discounted)}</span>
      <span className="text-xs text-gray-400 line-through">{formatPrice(product.price)}</span>
    </span>
  );
};

const StockBadge = ({ stock }: { stock: number }) => {
  if (stock === 0) return <Badge tone="red">Agotado</Badge>;
  if (stock <= LOW_STOCK_THRESHOLD) return <Badge tone="amber">Bajo: {stock}</Badge>;
  return <span className="text-gray-700">{stock}</span>;
};

const ProductBadges = ({ product }: { product: Product }) => (
  <>
    {product.promotion ? (
      <Badge tone="pink">
        Promo{product.disccount > 0 ? ` -${product.disccount}%` : ''}
      </Badge>
    ) : null}
    {!product.enable ? <Badge tone="gray">Inactivo</Badge> : null}
  </>
);

const CategoryLabel = ({ product }: { product: Product }) =>
  product.category?.name ? (
    <span className="text-gray-700">{product.category.name}</span>
  ) : (
    <span className="italic text-gray-400">Sin categoría</span>
  );

const ProductRow = ({ product, onEdit }: { product: Product; onEdit: (product: Product) => void }) => {
  const { enabled, isToggling, isDeleting, toggleEnable, remove } = useRowActions(product);
  return (
    <tr className={`transition-colors hover:bg-gray-50 ${product.enable ? '' : 'bg-gray-50/60'}`}>
      <td className="py-3 pl-4 pr-3">
        <div className={`flex items-center gap-3 ${product.enable ? '' : 'opacity-60'}`}>
          <Thumbnail src={product.imagen_url} alt={product.name} />
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => onEdit(product)}
              className="block max-w-xs truncate text-left font-medium text-gray-900 hover:text-secondary hover:underline focus:outline-none focus-visible:underline"
            >
              {product.name}
            </button>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
              <span>#{product.code}</span>
              <ProductBadges product={product} />
            </div>
          </div>
        </div>
      </td>
      <td className="px-3 py-3 text-sm">
        <CategoryLabel product={product} />
      </td>
      <td className="px-3 py-3 text-right text-sm">
        <PriceTag product={product} />
      </td>
      <td className="px-3 py-3 text-right text-sm">
        <StockBadge stock={product.stock} />
      </td>
      <td className="px-3 py-3 text-center">
        <ToggleSwitch
          enabled={enabled}
          onToggle={toggleEnable}
          disabled={isToggling}
          label={`${enabled ? 'Desactivar' : 'Activar'} ${product.name}`}
        />
      </td>
      <td className="py-3 pl-3 pr-4">
        <RowActions name={product.name} onEdit={() => onEdit(product)} onDelete={remove} isDeleting={isDeleting} />
      </td>
    </tr>
  );
};

const ProductCard = ({ product, onEdit }: { product: Product; onEdit: (product: Product) => void }) => {
  const { enabled, isToggling, isDeleting, toggleEnable, remove } = useRowActions(product);
  return (
    <li className="flex gap-3 p-4">
      <div className={product.enable ? '' : 'opacity-60'}>
        <Thumbnail src={product.imagen_url} alt={product.name} />
      </div>
      <div className="min-w-0 flex-1">
        <button
          type="button"
          onClick={() => onEdit(product)}
          className="block w-full truncate text-left font-medium text-gray-900"
        >
          {product.name}
        </button>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
          <span>#{product.code}</span>
          <span aria-hidden>·</span>
          <CategoryLabel product={product} />
          <ProductBadges product={product} />
        </div>
        <div className="mt-2 flex items-center justify-between gap-2 text-sm">
          <PriceTag product={product} />
          <span className="flex items-center gap-1 text-xs text-gray-500">
            Stock: <StockBadge stock={product.stock} />
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-gray-600">
            <ToggleSwitch
              enabled={enabled}
              onToggle={toggleEnable}
              disabled={isToggling}
              label={`${enabled ? 'Desactivar' : 'Activar'} ${product.name}`}
            />
            {enabled ? 'Activo' : 'Inactivo'}
          </span>
          <RowActions name={product.name} onEdit={() => onEdit(product)} onDelete={remove} isDeleting={isDeleting} />
        </div>
      </div>
    </li>
  );
};

export const ProductsTable = ({ products, onEdit }: ProductsTableProps) => (
  <>
    <div className="hidden overflow-x-auto md:block">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50 text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
          <tr>
            <th scope="col" className="py-3 pl-4 pr-3">Producto</th>
            <th scope="col" className="px-3 py-3">Categoría</th>
            <th scope="col" className="px-3 py-3 text-right">Precio</th>
            <th scope="col" className="px-3 py-3 text-right">Stock</th>
            <th scope="col" className="px-3 py-3 text-center">Activo</th>
            <th scope="col" className="py-3 pl-3 pr-4 text-right">
              <span className="sr-only">Acciones</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 bg-surface">
          {products.map((product) => (
            <ProductRow key={product.id} product={product} onEdit={onEdit} />
          ))}
        </tbody>
      </table>
    </div>
    <ul className="divide-y divide-gray-100 md:hidden">
      {products.map((product) => (
        <ProductCard key={product.id} product={product} onEdit={onEdit} />
      ))}
    </ul>
  </>
);
