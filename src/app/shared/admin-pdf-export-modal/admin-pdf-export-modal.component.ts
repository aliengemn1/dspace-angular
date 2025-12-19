import { CommonModule } from '@angular/common';
import {
  Component,
  Inject,
  OnInit,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  NgbActiveModal,
  NgbModal,
} from '@ng-bootstrap/ng-bootstrap';
import { TranslateModule } from '@ngx-translate/core';
import { take } from 'rxjs/operators';

import {
  APP_CONFIG,
  AppConfig,
} from '../../../config/app-config.interface';
import { AdminPdfExportService } from '../../core/admin-pdf-export/admin-pdf-export.service';
import { DSONameService } from '../../core/breadcrumbs/dso-name.service';
import { Bitstream } from '../../core/shared/bitstream.model';
import { Item } from '../../core/shared/item.model';
import { NotificationsService } from '../notifications/notifications.service';

@Component({
  selector: 'ds-admin-pdf-export-modal',
  templateUrl: './admin-pdf-export-modal.component.html',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslateModule,
  ],
})
export class AdminPdfExportModalComponent implements OnInit {
  item: Item;
  bitstream: Bitstream;
  userName = '';
  nationalId = '';
  exportType: 'first_25_percent' | 'custom_pages' = 'first_25_percent';
  pageRange = '';
  pageRangeError: string | null = null;
  errorMessage: string | null = null;
  isSubmitting = false;
  maxCustomPagesPercentage: number;
  maxCustomPagesPercentageDisplay: number;

  constructor(
    public activeModal: NgbActiveModal,
    private adminPdfExportService: AdminPdfExportService,
    private dsoNameService: DSONameService,
    private notificationsService: NotificationsService,
    @Inject(APP_CONFIG) private appConfig: AppConfig,
  ) {
    const config = this.adminPdfExportService.getConfig();
    this.maxCustomPagesPercentage = config.maxCustomPagesPercentage;
    this.maxCustomPagesPercentageDisplay = Math.round(config.maxCustomPagesPercentage * 100);
  }

  ngOnInit(): void {
    // Get the current user name
    this.adminPdfExportService.getCurrentUser().pipe(take(1)).subscribe(user => {
      if (user) {
        this.userName = user.name || user.email || '';
      }
    });
  }

  /**
   * Initialize the modal with item and bitstream
   */
  init(item: Item, bitstream: Bitstream): void {
    this.item = item;
    this.bitstream = bitstream;
  }

  /**
   * Close the modal
   */
  close(): void {
    this.activeModal.dismiss();
  }

  /**
   * Check if the form is valid
   */
  isFormValid(): boolean {
    // National ID must be 10 digits
    if (!this.nationalId || !/^[0-9]{10}$/.test(this.nationalId)) {
      return false;
    }

    // Export type must be selected
    if (!this.exportType) {
      return false;
    }

    // If custom pages, page range must be valid
    if (this.exportType === 'custom_pages') {
      if (!this.pageRange || this.pageRange.trim() === '') {
        return false;
      }
      // Validate page range format
      if (!this.validatePageRange()) {
        return false;
      }
    }

    return true;
  }

  /**
   * Validate page range format
   */
  validatePageRange(): boolean {
    this.pageRangeError = null;

    if (!this.pageRange || this.pageRange.trim() === '') {
      this.pageRangeError = 'admin-pdf-export.page-range-required';
      return false;
    }

    // Simple format validation (numbers, commas, hyphens)
    const validFormat = /^(\d+(-\d+)?)(,\s*\d+(-\d+)?)*$/.test(this.pageRange.trim());
    if (!validFormat) {
      this.pageRangeError = 'admin-pdf-export.page-range-invalid';
      return false;
    }

    // Count total pages requested
    const pages = new Set<number>();
    const parts = this.pageRange.split(',').map(p => p.trim());

    for (const part of parts) {
      if (part.includes('-')) {
        const [start, end] = part.split('-').map(n => parseInt(n.trim(), 10));
        if (isNaN(start) || isNaN(end) || start < 1 || start > end) {
          this.pageRangeError = 'admin-pdf-export.page-range-invalid';
          return false;
        }
        for (let i = start; i <= end; i++) {
          pages.add(i);
        }
      } else {
        const page = parseInt(part, 10);
        if (isNaN(page) || page < 1) {
          this.pageRangeError = 'admin-pdf-export.page-range-invalid';
          return false;
        }
        pages.add(page);
      }
    }

    // Note: The actual page count validation (max 25% of total pages) is done on the backend
    // since we don't know the total pages in the PDF on the frontend

    return true;
  }

  /**
   * Submit the export request
   */
  submit(): void {
    if (!this.isFormValid()) {
      return;
    }

    this.isSubmitting = true;
    this.errorMessage = null;

    const pagesRequested = this.exportType === 'custom_pages' ? this.pageRange : undefined;

    this.adminPdfExportService.submitExportRequest(
      this.item,
      this.bitstream,
      this.exportType,
      this.nationalId,
      pagesRequested,
    ).subscribe({
      next: (blob: Blob) => {
        // Download the PDF
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const fileName = this.dsoNameService.getName(this.bitstream) || 'export.pdf';
        const exportFileName = fileName.replace('.pdf', `_export_${Date.now()}.pdf`);
        link.download = exportFileName;
        link.click();
        window.URL.revokeObjectURL(url);

        this.notificationsService.success(null, 'admin-pdf-export.success');
        this.activeModal.close(true);
      },
      error: (err) => {
        console.error('PDF export error:', err);
        this.errorMessage = err.message || 'admin-pdf-export.error';
        this.isSubmitting = false;
      },
    });
  }
}

/**
 * Helper function to open the admin PDF export modal
 */
export function openAdminPdfExportModal(
  modalService: NgbModal,
  item: Item,
  bitstream: Bitstream,
): void {
  const modalRef = modalService.open(AdminPdfExportModalComponent, {
    size: 'lg',
    centered: true,
  });
  modalRef.componentInstance.init(item, bitstream);
}
