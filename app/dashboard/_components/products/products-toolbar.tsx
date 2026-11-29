'use client';

import React from 'react';
import { SelectOptions } from '@/types/global';
import {
  FilterSelect,
  ResetFiltersButton,
  SearchInput,
  StatusSelect,
  Toolbar,
} from '../shared/toolbar';
import { ProductFilters } from './use-product-filters';

type ProductsToolbarProps = {
  filters: ProductFilters;
  categories: SelectOptions[];
  onChange: (patch: Partial<ProductFilters>) => void;
  onReset: () => void;
  hasActiveFilters: boolean;
};

export const ProductsToolbar = ({
  filters,
  categories,
  onChange,
  onReset,
  hasActiveFilters,
}: ProductsToolbarProps) => (
  <Toolbar>
    <SearchInput
      label="Buscar productos"
      placeholder="Buscar por nombre o código"
      value={filters.search}
      onChange={(search) => onChange({ search })}
    />
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:items-center">
      <FilterSelect label="Categoría" value={filters.category} onChange={(category) => onChange({ category })}>
        <option value="">Todas las categorías</option>
        {categories.map(({ value, label }) => (
          <option key={value} value={String(value)}>
            {label}
          </option>
        ))}
        <option value="none">Sin categoría</option>
      </FilterSelect>
      <StatusSelect value={filters.status} onChange={(status) => onChange({ status })} />
      <FilterSelect
        label="Stock y promoción"
        value={filters.stock}
        onChange={(stock) => onChange({ stock: stock as ProductFilters['stock'] })}
      >
        <option value="all">Stock: todos</option>
        <option value="low_stock">Stock bajo</option>
        <option value="out_of_stock">Agotados</option>
        <option value="promotion">En promoción</option>
      </FilterSelect>
      <FilterSelect
        label="Ordenar por"
        value={filters.sort}
        onChange={(sort) => onChange({ sort: sort as ProductFilters['sort'] })}
      >
        <option value="name">Orden: nombre</option>
        <option value="price_asc">Precio: menor a mayor</option>
        <option value="price_desc">Precio: mayor a menor</option>
        <option value="stock_asc">Stock: menor a mayor</option>
      </FilterSelect>
      {hasActiveFilters ? <ResetFiltersButton onClick={onReset} /> : null}
    </div>
  </Toolbar>
);
