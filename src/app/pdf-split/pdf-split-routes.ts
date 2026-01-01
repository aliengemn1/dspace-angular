import { Route } from '@angular/router';
import { PdfSplitComponent } from './pdf-split.component';

export const ROUTES: Route[] = [
  {
    path: ':itemUuid',
    component: PdfSplitComponent,
    data: {
      title: 'PDF Split'
    }
  }
];
