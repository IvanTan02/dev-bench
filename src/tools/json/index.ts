import { lazy } from 'react';
import { Braces } from 'lucide-react';
import type { ToolManifest } from '@/tools/types';

const manifest: ToolManifest = {
  id: 'json',
  name: 'JSON',
  description: 'Format, validate and explore JSON.',
  category: 'data',
  keywords: [
    'format',
    'prettify',
    'beautify',
    'minify',
    'validate',
    'lint',
    'sort keys',
    'tree',
    'path',
    'jsonpath',
  ],
  icon: Braces,
  component: lazy(() => import('./Tool').then((m) => ({ default: m.Tool }))),
};

export default manifest;
