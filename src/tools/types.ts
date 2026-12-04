import type { ComponentType, LazyExoticComponent } from 'react';
import type { LucideIcon } from 'lucide-react';

export type { Result } from '@/lib/result';

export type Category = 'time' | 'data' | 'encoding' | 'security' | 'generators' | 'text' | 'web';

/** Sidebar and palette order. */
export const CATEGORIES: readonly Category[] = [
  'time',
  'data',
  'encoding',
  'security',
  'generators',
  'text',
  'web',
];

export const CATEGORY_LABEL: Record<Category, string> = {
  time: 'Time',
  data: 'Data',
  encoding: 'Encoding',
  security: 'Security',
  generators: 'Generators',
  text: 'Text',
  web: 'Web',
};

export interface ToolManifest {
  /** kebab-case, equals the folder name. Ids starting with "_" are ignored. */
  id: string;
  /** Sentence case, shown in the sidebar and palette. */
  name: string;
  /** One line, shown under the tool title. */
  description: string;
  category: Category;
  /** Extra ⌘K search terms. */
  keywords: string[];
  /** Lucide icon component, e.g. `Braces` from lucide-react. */
  icon: LucideIcon;
  component: LazyExoticComponent<ComponentType>;
}
