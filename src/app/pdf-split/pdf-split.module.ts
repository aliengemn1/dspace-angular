/**
 * PDF Split Module for DSpace 9 Angular UI
 * Place this file in: src/app/pdf-split/pdf-split.module.ts
 */
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterModule, Routes } from '@angular/router';

import { PdfSplitComponent } from './pdf-split.component';
import { PdfSplitService } from './pdf-split.service';

const routes: Routes = [
  {
    path: '',
    component: PdfSplitComponent
  }
];

@NgModule({
  declarations: [
    PdfSplitComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule.forChild(routes)
  ],
  exports: [
    PdfSplitComponent
  ],
  providers: [
    PdfSplitService
  ]
})
export class PdfSplitModule { }
