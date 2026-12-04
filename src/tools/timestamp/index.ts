import { lazy } from 'react';
import { Clock } from 'lucide-react';
import type { ToolManifest } from '@/tools/types';

const manifest: ToolManifest = {
  id: 'timestamp',
  name: 'Timestamp',
  description: 'Convert Unix timestamps to readable dates and back.',
  category: 'time',
  keywords: [
    'unix',
    'epoch',
    'date',
    'time',
    'convert',
    'iso 8601',
    'rfc 2822',
    'time zone',
    'milliseconds',
  ],
  icon: Clock,
  component: lazy(() => import('./Tool').then((m) => ({ default: m.Tool }))),
};

export default manifest;
