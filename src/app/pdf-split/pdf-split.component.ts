/**
 * PDF Split Component for DSpace 9 Angular UI
 * Place this file in: src/app/pdf-split/pdf-split.component.ts
 *
 * This component provides the UI for splitting PDF files into sections
 * like introduction, abstract, table of contents, etc.
 * Supports preview before split and direct upload.
 */
import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, Validators, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import {
  PdfSplitService,
  BitstreamPdfSplit,
  PageRangeValidation,
  SplitPreviewResponse,
  SplitExecuteResponse,
  SectionPreview,
  CreatedBitstream,
  SECTION_TYPES,
  SECTION_LABELS
} from './pdf-split.service';

interface SectionFormData {
  sectionType: string;
  label: string;
  pageRange: string;
  validation: PageRangeValidation;
  enabled: boolean;
}

interface BitstreamFormData {
  uuid: string;
  name: string;
  sizeBytes: number;
  pageCount: number;
  lastModified: number;
  sections: { [key: string]: SectionFormData };
  overlaps: Array<[string, string]>;
  expanded: boolean;
}

interface PreviewModalData {
  isOpen: boolean;
  isLoading: boolean;
  bitstreamUuid: string;
  bitstreamName: string;
  totalPages: number;
  totalSizeBytes: number;
  sectionPreviews: SectionPreview[];
  valid: boolean;
  errors: string[];
}

interface SplitResultModalData {
  isOpen: boolean;
  success: boolean;
  message: string;
  createdBitstreams: CreatedBitstream[];
  errors: string[];
}

@Component({
  selector: 'ds-pdf-split',
  templateUrl: './pdf-split.component.html',
  styleUrls: ['./pdf-split.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TranslateModule,
    RouterLink
  ],
  providers: [PdfSplitService]
})
export class PdfSplitComponent implements OnInit {

  @Input() itemUuid: string = '';
  @Output() saved = new EventEmitter<boolean>();
  @Output() error = new EventEmitter<string>();
  @Output() splitCompleted = new EventEmitter<CreatedBitstream[]>();

  pdfBitstreams: BitstreamPdfSplit[] = [];
  bitstreamForms: BitstreamFormData[] = [];
  sectionTypes: string[] = [];
  sectionLabels: { [key: string]: string } = SECTION_LABELS;

  // Item information
  itemTitle: string = '';
  itemHandle: string = '';

  isLoading = false;
  isSaving = false;
  isSplitting = false;
  errorMessage = '';
  successMessage = '';

  // Preview modal
  previewModal: PreviewModalData = {
    isOpen: false,
    isLoading: false,
    bitstreamUuid: '',
    bitstreamName: '',
    totalPages: 0,
    totalSizeBytes: 0,
    sectionPreviews: [],
    valid: false,
    errors: []
  };

  // Split result modal
  resultModal: SplitResultModalData = {
    isOpen: false,
    success: false,
    message: '',
    createdBitstreams: [],
    errors: []
  };

  constructor(
    private fb: FormBuilder,
    private pdfSplitService: PdfSplitService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Get itemUuid from route params if not provided as input
    this.route.paramMap.subscribe(params => {
      const routeItemUuid = params.get('itemUuid');
      if (routeItemUuid) {
        this.itemUuid = routeItemUuid;
      }
      this.loadSectionTypes();
      if (this.itemUuid) {
        this.loadItemInfo();
        this.loadBitstreams();
      }
    });
  }

  /**
   * Load item information (title, handle)
   */
  loadItemInfo(): void {
    this.pdfSplitService.getItemInfo(this.itemUuid).subscribe({
      next: (itemInfo) => {
        this.itemTitle = itemInfo.title || '';
        this.itemHandle = itemInfo.handle || '';
      },
      error: () => {
        // Silently fail - item title is optional
        this.itemTitle = '';
        this.itemHandle = '';
      }
    });
  }

  /**
   * Navigate back to item edit bitstreams page
   */
  goBackToItemEdit(): void {
    this.router.navigate(['/items', this.itemUuid, 'edit', 'bitstreams']);
  }

  /**
   * Navigate to item view page
   */
  goToItemView(): void {
    this.router.navigate(['/items', this.itemUuid]);
  }

  /**
   * Load supported section types
   */
  loadSectionTypes(): void {
    this.pdfSplitService.getSupportedSections().subscribe({
      next: (config) => {
        this.sectionTypes = config.sectionTypes;
        this.sectionLabels = config.sectionLabels;
      },
      error: () => {
        // Use defaults
        this.sectionTypes = Object.values(SECTION_TYPES);
        this.sectionLabels = SECTION_LABELS;
      }
    });
  }

  /**
   * Load PDF bitstreams from the item (sorted by last modified)
   */
  loadBitstreams(): void {
    this.isLoading = true;
    this.errorMessage = '';

    this.pdfSplitService.getPdfBitstreams(this.itemUuid).subscribe({
      next: (bitstreams) => {
        this.pdfBitstreams = bitstreams;
        this.initializeForms();
        this.isLoading = false;
      },
      error: (err) => {
        this.errorMessage = err.message || 'Failed to load PDF files';
        this.isLoading = false;
      }
    });
  }

  /**
   * Initialize form data for each bitstream
   */
  private initializeForms(): void {
    this.bitstreamForms = this.pdfBitstreams.map(bitstream => {
      const sections: { [key: string]: SectionFormData } = {};

      for (const sectionType of this.sectionTypes) {
        const existingValue = bitstream.existingSections?.[sectionType] || '';
        sections[sectionType] = {
          sectionType,
          label: this.sectionLabels[sectionType] || sectionType,
          pageRange: existingValue,
          validation: this.pdfSplitService.validatePageRange(existingValue, bitstream.pageCount),
          enabled: !!existingValue
        };
      }

      const formData: BitstreamFormData = {
        uuid: bitstream.uuid,
        name: bitstream.name,
        sizeBytes: bitstream.sizeBytes,
        pageCount: bitstream.pageCount,
        lastModified: bitstream.lastModified,
        sections,
        overlaps: [],
        expanded: true
      };

      this.checkOverlaps(formData);
      return formData;
    });
  }

  /**
   * Handle section page range input change
   */
  onPageRangeChange(formData: BitstreamFormData, sectionType: string, value: string): void {
    const section = formData.sections[sectionType];
    section.pageRange = value;
    section.validation = this.pdfSplitService.validatePageRange(value, formData.pageCount);
    section.enabled = !!value.trim();
    this.checkOverlaps(formData);
  }

  /**
   * Toggle section enabled state
   */
  toggleSection(formData: BitstreamFormData, sectionType: string): void {
    const section = formData.sections[sectionType];
    section.enabled = !section.enabled;
    if (!section.enabled) {
      section.pageRange = '';
      section.validation = { isValid: true, parsedPages: [] };
    }
    this.checkOverlaps(formData);
  }

  /**
   * Check for page overlaps between sections
   */
  private checkOverlaps(formData: BitstreamFormData): void {
    const sections: { [key: string]: string } = {};
    for (const [sectionType, sectionData] of Object.entries(formData.sections)) {
      if (sectionData.pageRange && sectionData.pageRange.trim()) {
        sections[sectionType] = sectionData.pageRange;
      }
    }
    formData.overlaps = this.pdfSplitService.checkAllOverlaps(sections);
  }

  /**
   * Check if a section has overlap with another
   */
  hasOverlap(formData: BitstreamFormData, sectionType: string): boolean {
    return formData.overlaps.some(([s1, s2]) => s1 === sectionType || s2 === sectionType);
  }

  /**
   * Get overlap warning text
   */
  getOverlapWarning(formData: BitstreamFormData, sectionType: string): string {
    const overlappingWith = formData.overlaps
      .filter(([s1, s2]) => s1 === sectionType || s2 === sectionType)
      .map(([s1, s2]) => s1 === sectionType ? s2 : s1)
      .map(s => this.sectionLabels[s] || s);

    if (overlappingWith.length > 0) {
      return `Overlaps with: ${overlappingWith.join(', ')}`;
    }
    return '';
  }

  /**
   * Check if form data is valid for a bitstream
   */
  isFormValid(formData: BitstreamFormData): boolean {
    const hasSections = Object.values(formData.sections)
      .some(s => s.enabled && s.pageRange.trim());

    if (!hasSections) return true; // No sections is valid (nothing to do)

    const allSectionsValid = Object.values(formData.sections)
      .filter(s => s.enabled && s.pageRange.trim())
      .every(s => s.validation.isValid);

    return allSectionsValid && formData.overlaps.length === 0;
  }

  /**
   * Check if any bitstream has data to split
   */
  hasAnyData(): boolean {
    return this.bitstreamForms.some(form =>
      Object.values(form.sections).some(s => s.enabled && s.pageRange.trim())
    );
  }

  /**
   * Check if all forms are valid
   */
  allFormsValid(): boolean {
    return this.bitstreamForms.every(form => this.isFormValid(form));
  }

  /**
   * Get enabled sections for a bitstream as a map
   */
  private getEnabledSections(formData: BitstreamFormData): { [key: string]: string } {
    const sections: { [key: string]: string } = {};
    for (const [sectionType, sectionData] of Object.entries(formData.sections)) {
      if (sectionData.enabled && sectionData.pageRange.trim()) {
        sections[sectionType] = sectionData.pageRange;
      }
    }
    return sections;
  }

  /**
   * Preview split for a specific bitstream
   */
  previewSplit(formData: BitstreamFormData): void {
    if (!this.isFormValid(formData)) {
      this.errorMessage = 'Please fix validation errors before previewing';
      return;
    }

    const sections = this.getEnabledSections(formData);
    if (Object.keys(sections).length === 0) {
      this.errorMessage = 'Please specify at least one section to preview';
      return;
    }

    this.previewModal = {
      isOpen: true,
      isLoading: true,
      bitstreamUuid: formData.uuid,
      bitstreamName: formData.name,
      totalPages: formData.pageCount,
      totalSizeBytes: formData.sizeBytes,
      sectionPreviews: [],
      valid: false,
      errors: []
    };

    this.pdfSplitService.previewSplit(this.itemUuid, formData.uuid, sections).subscribe({
      next: (response) => {
        this.previewModal.isLoading = false;
        this.previewModal.totalPages = response.totalPages;
        this.previewModal.totalSizeBytes = response.totalSizeBytes;
        this.previewModal.sectionPreviews = Object.values(response.sectionPreviews);
        this.previewModal.valid = response.valid;
        this.previewModal.errors = response.errors;
      },
      error: (err) => {
        this.previewModal.isLoading = false;
        this.previewModal.valid = false;
        this.previewModal.errors = [err.message || 'Failed to generate preview'];
      }
    });
  }

  /**
   * Close preview modal
   */
  closePreviewModal(): void {
    this.previewModal.isOpen = false;
  }

  /**
   * Execute split from preview modal
   */
  executeSplitFromPreview(): void {
    const formData = this.bitstreamForms.find(f => f.uuid === this.previewModal.bitstreamUuid);
    if (formData) {
      this.closePreviewModal();
      this.executeSplit(formData);
    }
  }

  /**
   * Execute split for a specific bitstream
   */
  executeSplit(formData: BitstreamFormData): void {
    if (!this.isFormValid(formData)) {
      this.errorMessage = 'Please fix validation errors before splitting';
      return;
    }

    const sections = this.getEnabledSections(formData);
    if (Object.keys(sections).length === 0) {
      this.errorMessage = 'Please specify at least one section to split';
      return;
    }

    this.isSplitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.pdfSplitService.executeSplit(this.itemUuid, formData.uuid, sections).subscribe({
      next: (response) => {
        this.isSplitting = false;
        this.resultModal = {
          isOpen: true,
          success: response.success,
          message: response.message,
          createdBitstreams: response.createdBitstreams,
          errors: response.errors
        };

        if (response.success) {
          this.successMessage = response.message;
          this.splitCompleted.emit(response.createdBitstreams);
          // Clear the form data for this bitstream
          this.clearBitstream(formData);
          // Refresh bitstreams list
          this.loadBitstreams();
        }
      },
      error: (err) => {
        this.isSplitting = false;
        this.errorMessage = err.message || 'Failed to split PDF';
        this.error.emit(this.errorMessage);
      }
    });
  }

  /**
   * Close result modal
   */
  closeResultModal(): void {
    this.resultModal.isOpen = false;
  }

  /**
   * Save all page range metadata without splitting
   */
  saveAll(): void {
    if (!this.allFormsValid()) {
      this.errorMessage = 'Please fix the validation errors before saving';
      return;
    }

    this.isSaving = true;
    this.errorMessage = '';
    this.successMessage = '';

    const savePromises = this.bitstreamForms
      .filter(form => Object.values(form.sections).some(s => s.enabled && s.pageRange.trim()))
      .map(form =>
        firstValueFrom(this.pdfSplitService.setAllSectionPages(
          form.uuid,
          this.getEnabledSections(form)
        ))
      );

    if (savePromises.length === 0) {
      this.successMessage = 'No page ranges to save';
      this.isSaving = false;
      this.saved.emit(true);
      return;
    }

    Promise.all(savePromises)
      .then(() => {
        this.successMessage = 'Page ranges saved successfully! PDF splitting will occur during submission.';
        this.isSaving = false;
        this.saved.emit(true);
        // Navigate back to item edit after successful save
        setTimeout(() => {
          this.goBackToItemEdit();
        }, 1500);
      })
      .catch(err => {
        this.errorMessage = err.message || 'Failed to save page ranges';
        this.isSaving = false;
        this.error.emit(this.errorMessage);
      });
  }

  /**
   * Split all PDFs now
   */
  splitAllNow(): void {
    if (!this.allFormsValid()) {
      this.errorMessage = 'Please fix the validation errors before splitting';
      return;
    }

    const formsWithData = this.bitstreamForms.filter(form =>
      Object.values(form.sections).some(s => s.enabled && s.pageRange.trim())
    );

    if (formsWithData.length === 0) {
      this.errorMessage = 'No sections specified to split';
      return;
    }

    // Split each PDF sequentially
    this.isSplitting = true;
    this.errorMessage = '';
    this.successMessage = '';

    let completed = 0;
    let failed = 0;
    const allCreated: CreatedBitstream[] = [];

    const splitNext = (index: number) => {
      if (index >= formsWithData.length) {
        this.isSplitting = false;
        if (failed === 0) {
          this.successMessage = `Successfully split ${completed} PDF(s)`;
          this.splitCompleted.emit(allCreated);
          this.loadBitstreams();
        } else {
          this.errorMessage = `Completed ${completed} split(s), ${failed} failed`;
        }
        return;
      }

      const formData = formsWithData[index];
      const sections = this.getEnabledSections(formData);

      this.pdfSplitService.executeSplit(this.itemUuid, formData.uuid, sections).subscribe({
        next: (response) => {
          if (response.success) {
            completed++;
            allCreated.push(...response.createdBitstreams);
          } else {
            failed++;
          }
          splitNext(index + 1);
        },
        error: () => {
          failed++;
          splitNext(index + 1);
        }
      });
    };

    splitNext(0);
  }

  /**
   * Clear all section data for a bitstream
   */
  clearBitstream(formData: BitstreamFormData): void {
    for (const section of Object.values(formData.sections)) {
      section.pageRange = '';
      section.validation = { isValid: true, parsedPages: [] };
      section.enabled = false;
    }
    formData.overlaps = [];
  }

  /**
   * Clear all page ranges for all bitstreams
   */
  clearAll(): void {
    this.bitstreamForms.forEach(form => this.clearBitstream(form));
    this.successMessage = '';
    this.errorMessage = '';
  }

  /**
   * Toggle bitstream expanded state
   */
  toggleExpanded(formData: BitstreamFormData): void {
    formData.expanded = !formData.expanded;
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes: number): string {
    return this.pdfSplitService.formatFileSize(bytes);
  }

  /**
   * Get page count text for display
   */
  getPageCountText(validation: PageRangeValidation): string {
    return this.pdfSplitService.formatPageCount(validation.parsedPages);
  }

  /**
   * Format date for display
   */
  formatDate(timestamp: number): string {
    if (!timestamp) return '';
    return new Date(timestamp).toLocaleDateString() + ' ' + new Date(timestamp).toLocaleTimeString();
  }

  /**
   * Get count of enabled sections
   */
  getEnabledSectionCount(formData: BitstreamFormData): number {
    return Object.values(formData.sections).filter(s => s.enabled && s.pageRange.trim()).length;
  }
}
