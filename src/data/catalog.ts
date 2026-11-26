import type { Product } from '../domain/model'

// Собственные синтетические SKU. Не являются ассортиментом реального магазина.
export const catalog: Product[] = [
  {
    id: 'p1',
    sku: 'DEMO-001',
    name: 'Гречка ядрица',
    pack: '900 г',
    category: 'grains',
    unitPriceKopecks: 8900,
  },
  {
    id: 'p2',
    sku: 'DEMO-002',
    name: 'Молоко 2,5%',
    pack: '1 л',
    category: 'dairy',
    unitPriceKopecks: 7900,
  },
  {
    id: 'p3',
    sku: 'DEMO-003',
    name: 'Говядина тушёная',
    pack: '325 г',
    category: 'other',
    unitPriceKopecks: 19900,
  },
  {
    id: 'p4',
    sku: 'DEMO-004',
    name: 'Макароны',
    pack: '450 г',
    category: 'grains',
    unitPriceKopecks: 6900,
  },
  {
    id: 'p5',
    sku: 'DEMO-005',
    name: 'Яйца С1',
    pack: '10 шт.',
    category: 'other',
    unitPriceKopecks: 11900,
  },
  {
    id: 'p6',
    sku: 'DEMO-006',
    name: 'Масло подсолнечное',
    pack: '1 л',
    category: 'other',
    unitPriceKopecks: 14900,
  },
]
