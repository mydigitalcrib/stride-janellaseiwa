import type { RouteObject } from 'react-router';
import { BrandPage, Brands } from './pages/Brands.tsx';
import { Goals } from './pages/Goals.tsx';
import { Meetings } from './pages/Meetings.tsx';
import { NotHere } from './pages/NotHere.tsx';
import { Opportunities, OpportunityPage } from './pages/Opportunities.tsx';
import { Overview } from './pages/Overview.tsx';
import { PdfPage, Reader } from './pages/Reader.tsx';
import { Resources } from './pages/Resources.tsx';
import { Trends } from './pages/Trends.tsx';
import { More, Shell } from './ui/Shell.tsx';

export const routes: RouteObject[] = [
  {
    path: '/', element: <Shell />, children: [
      { index: true, element: <Overview /> },
      { path: 'brands', element: <Brands /> },
      { path: 'brands/:id', element: <BrandPage /> },
      { path: 'opportunities', element: <Opportunities /> },
      { path: 'opportunities/:id', element: <OpportunityPage /> },
      { path: 'trends', element: <Trends /> },
      { path: 'trends/:type/:start', element: <Reader /> },
      { path: 'trends/:type/:start/pdf', element: <PdfPage /> },
      { path: 'goals', element: <Goals /> },
      { path: 'meetings', element: <Meetings /> },
      { path: 'resources', element: <Resources /> },
      { path: 'more', element: <More /> },
      { path: '*', element: <NotHere /> },
    ],
  },
];
