import { lazy } from 'react';
import { KeyRound } from 'lucide-react';
import type { ToolManifest } from '@/tools/types';

const manifest: ToolManifest = {
  id: 'jwt',
  name: 'JWT',
  description: 'Decode tokens and verify signatures without leaving your Mac.',
  category: 'security',
  keywords: [
    'jwt',
    'json web token',
    'token',
    'decode',
    'verify',
    'signature',
    'jws',
    'bearer',
    'claims',
    'hs256',
    'rs256',
    'es256',
    'jwk',
    'pem',
  ],
  icon: KeyRound,
  component: lazy(() => import('./Tool').then((m) => ({ default: m.Tool }))),
};

export default manifest;
