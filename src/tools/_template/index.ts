import { lazy } from 'react';
import { Wrench } from 'lucide-react';
import type { ToolManifest } from '@/tools/types';

// Copied by `npm run new-tool <id>`. Folders starting with "_" are not registered.
const manifest: ToolManifest = {
  id: '_template',
  name: 'Template tool',
  description: 'Describe what this tool does in one line.',
  category: 'text',
  keywords: ['example'],
  icon: Wrench,
  component: lazy(() => import('./Tool').then((m) => ({ default: m.Tool }))),
};

export default manifest;
