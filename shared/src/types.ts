export const CATEGORIES = {
  biscuit: 'Biscuits and cookies',
  malt: 'Health and malt drinks',
  drink: 'Juices and soft drinks',
  bar: 'Protein and snack bars',
  ghee: 'Ghee and cooking fats',
  noodles: 'Instant noodles',
  snack: 'Chips and namkeen',
  cereal: 'Breakfast cereals',
  dairy: 'Dairy',
  other: 'Other',
} as const;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as Category[];

/** Per 100 g, or per 100 ml when the product is a drink. */
export interface Nutrients {
  kcal: number;
  sugar: number;
  sat: number;
  trans: number;
  /** Sodium in milligrams. */
  na: number;
  fibre: number;
  protein: number;
}

export type Source = 'seed' | 'off' | 'user' | 'label';

export interface ProductInput {
  barcode?: string | null;
  name: string;
  brand?: string | null;
  category: Category;
  drink: boolean;
  n: Nutrients;
  /** Serving size in g or ml. */
  serving?: number | null;
  ingredients: string;
  claims: string;
}

export interface Product extends ProductInput {
  id: number;
  source: Source;
  score: number;
  scans: number;
  createdAt: string;
  updatedAt: string;
}

export type Persona = 'all' | 'kid' | 'dia' | 'gym' | 'bp';
export const PERSONAS: Record<Persona, string> = {
  all: 'Everyone',
  kid: 'My child',
  dia: 'Diabetes',
  gym: 'Gym',
  bp: 'BP and heart',
};
