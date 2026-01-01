/**
 * PDF Split Service for DSpace 9 Angular UI
 * Place this file in: src/app/pdf-split/pdf-split.service.ts
 *
 * This service handles communication with the DSpace REST API
 * for PDF split operations including preview and execution.
 */
import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, of, forkJoin } from 'rxjs';
import { catchError, map, switchMap, timeout } from 'rxjs/operators';
import { environment } from '../../environments/environment';

// HTTP request timeout in milliseconds (30 seconds)
const HTTP_TIMEOUT = 30000;

/**
 * Section type constants
 */
export const SECTION_TYPES = {
  INTRODUCTION: 'introduction',
  ABSTRACT: 'abstract',
  TOC: 'toc',
  BIBLIOGRAPHY: 'bibliography',
  APPENDIX: 'appendix',
  CUSTOM: 'custom'
};

/**
 * Section labels for display
 */
export const SECTION_LABELS: { [key: string]: string } = {
  introduction: 'Introduction',
  abstract: 'Abstract',
  toc: 'Table of Contents',
  bibliography: 'Bibliography',
  appendix: 'Appendix',
  custom: 'Custom Section'
};

/**
 * PDF Split configuration interface
 */
export interface PdfSplitConfig {
  sectionTypes: string[];
  sectionLabels: { [key: string]: string };
  sectionBundles: { [key: string]: string };
}

/**
 * Bitstream with PDF split metadata
 */
export interface BitstreamPdfSplit {
  uuid: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  pageCount: number;
  lastModified: number;
  existingSections: { [key: string]: string };
}

/**
 * Section form data for a bitstream
 */
export interface SectionFormData {
  sectionType: string;
  pageRange: string;
  validation: PageRangeValidation;
}

/**
 * Page range validation result
 */
export interface PageRangeValidation {
  isValid: boolean;
  parsedPages: number[];
  error?: string;
}

/**
 * Section preview info
 */
export interface SectionPreview {
  sectionType: string;
  pageRange: string;
  pages: number[];
  pageCount: number;
  estimatedSizeBytes: number;
  bundleName: string;
  fileName: string;
  valid: boolean;
  errorMessage?: string;
}

/**
 * Split preview response
 */
export interface SplitPreviewResponse {
  bitstreamUuid: string;
  bitstreamName: string;
  totalPages: number;
  totalSizeBytes: number;
  sectionPreviews: { [key: string]: SectionPreview };
  valid: boolean;
  errors: string[];
}

/**
 * Created bitstream info
 */
export interface CreatedBitstream {
  uuid: string;
  name: string;
  sectionType: string;
  bundleName: string;
  sizeBytes: number;
}

/**
 * Split execution response
 */
export interface SplitExecuteResponse {
  success: boolean;
  message: string;
  createdBitstreams: CreatedBitstream[];
  errors: string[];
}

// Default configuration
export const DEFAULT_PDF_SPLIT_CONFIG: PdfSplitConfig = {
  sectionTypes: [
    SECTION_TYPES.INTRODUCTION,
    SECTION_TYPES.ABSTRACT,
    SECTION_TYPES.TOC,
    SECTION_TYPES.BIBLIOGRAPHY,
    SECTION_TYPES.APPENDIX,
    SECTION_TYPES.CUSTOM
  ],
  sectionLabels: SECTION_LABELS,
  sectionBundles: {
    introduction: 'INTRODUCTION',
    abstract: 'ABSTRACT',
    toc: 'TOC',
    bibliography: 'BIBLIOGRAPHY',
    appendix: 'APPENDIX',
    custom: 'CUSTOM_SECTIONS'
  }
};

@Injectable({
  providedIn: 'root'
})
export class PdfSplitService {

  private baseUrl: string;
  private config: PdfSplitConfig = DEFAULT_PDF_SPLIT_CONFIG;

  constructor(private http: HttpClient) {
    this.baseUrl = environment?.rest?.baseUrl || 'http://localhost:8080/server';
  }

  /**
   * Get item information (title, handle)
   * @param itemUuid Item UUID
   * @returns Observable with item info
   */
  getItemInfo(itemUuid: string): Observable<{ title: string; handle: string }> {
    return this.http.get<any>(`${this.baseUrl}/api/core/items/${itemUuid}`)
      .pipe(
        timeout(HTTP_TIMEOUT),
        map(response => ({
          title: response.metadata?.['dc.title']?.[0]?.value || response.name || '',
          handle: response.handle || ''
        })),
        catchError(() => of({ title: '', handle: '' }))
      );
  }

  /**
   * Get supported section types from the API
   */
  getSupportedSections(): Observable<PdfSplitConfig> {
    return this.http.get<any>(`${this.baseUrl}/api/pdf-split/sections`)
      .pipe(
        timeout(HTTP_TIMEOUT),
        map(response => ({
          sectionTypes: response.sections || [],
          sectionLabels: response.labels || SECTION_LABELS,
          sectionBundles: response.bundles || {}
        })),
        catchError(() => of(this.config))
      );
  }

  /**
   * Get PDF bitstreams from an item's ORIGINAL bundle
   * Sorted by last modified date (newest first)
   * @param itemUuid Item UUID
   * @returns Observable with list of PDF bitstreams
   */
  getPdfBitstreams(itemUuid: string): Observable<BitstreamPdfSplit[]> {
    return this.http.get<BitstreamPdfSplit[]>(`${this.baseUrl}/api/pdf-split/bitstreams/${itemUuid}`)
      .pipe(
        timeout(HTTP_TIMEOUT),
        catchError(error => {
          console.error('Error loading bitstreams:', error);
          return of([]);
        })
      );
  }

  /**
   * Get page count for a specific bitstream
   * @param bitstreamUuid Bitstream UUID
   * @returns Observable with page count info
   */
  getPageCount(bitstreamUuid: string): Observable<{ pageCount: number; sizeBytes: number }> {
    return this.http.get<any>(`${this.baseUrl}/api/pdf-split/page-count/${bitstreamUuid}`)
      .pipe(
        timeout(HTTP_TIMEOUT),
        map(response => ({
          pageCount: response.pageCount || 0,
          sizeBytes: response.sizeBytes || 0
        })),
        catchError(error => {
          console.error('Error getting page count:', error);
          return of({ pageCount: 0, sizeBytes: 0 });
        })
      );
  }

  /**
   * Preview PDF split operation without saving
   * @param itemUuid Item UUID
   * @param bitstreamUuid Bitstream UUID
   * @param sections Map of section type to page range
   * @returns Observable with preview response
   */
  previewSplit(
    itemUuid: string,
    bitstreamUuid: string,
    sections: { [key: string]: string }
  ): Observable<SplitPreviewResponse> {
    const requestBody = {
      itemUuid,
      bitstreamUuid,
      sections
    };

    return this.http.post<SplitPreviewResponse>(
      `${this.baseUrl}/api/pdf-split/preview`,
      requestBody,
      { headers: this.getHeaders() }
    ).pipe(
      timeout(HTTP_TIMEOUT),
      catchError(error => {
        console.error('Error previewing split:', error);
        return of({
          bitstreamUuid,
          bitstreamName: '',
          totalPages: 0,
          totalSizeBytes: 0,
          sectionPreviews: {},
          valid: false,
          errors: [error.message || 'Failed to preview split']
        });
      })
    );
  }

  /**
   * Execute PDF split and upload resulting files
   * @param itemUuid Item UUID
   * @param bitstreamUuid Bitstream UUID
   * @param sections Map of section type to page range
   * @returns Observable with execution response
   */
  executeSplit(
    itemUuid: string,
    bitstreamUuid: string,
    sections: { [key: string]: string }
  ): Observable<SplitExecuteResponse> {
    const requestBody = {
      itemUuid,
      bitstreamUuid,
      sections
    };

    return this.http.post<SplitExecuteResponse>(
      `${this.baseUrl}/api/pdf-split/split`,
      requestBody,
      { headers: this.getHeaders() }
    ).pipe(
      timeout(60000), // Longer timeout for split operation
      catchError(error => {
        console.error('Error executing split:', error);
        return of({
          success: false,
          message: error.message || 'Failed to split PDF',
          createdBitstreams: [],
          errors: [error.message || 'Split operation failed']
        });
      })
    );
  }

  /**
   * Get bitstream metadata including page range settings
   * @param bitstreamUuid Bitstream UUID
   * @returns Observable with bitstream metadata
   */
  getBitstreamMetadata(bitstreamUuid: string): Observable<any> {
    return this.http.get<any>(`${this.baseUrl}/api/core/bitstreams/${bitstreamUuid}`)
      .pipe(
        timeout(HTTP_TIMEOUT),
        catchError(error => {
          console.error('Error loading bitstream metadata:', error);
          return of(null);
        })
      );
  }

  /**
   * Update bitstream metadata with page range for a section
   * @param bitstreamUuid Bitstream UUID
   * @param sectionType Section type
   * @param pageRange Page range string
   * @returns Observable with update result
   */
  setSectionPages(bitstreamUuid: string, sectionType: string, pageRange: string): Observable<any> {
    const metadataField = this.getMetadataFieldForSection(sectionType);
    return this.updateBitstreamMetadata(bitstreamUuid, metadataField, pageRange);
  }

  /**
   * Update all section page ranges for a bitstream
   * @param bitstreamUuid Bitstream UUID
   * @param sections Map of section type to page range
   * @returns Observable with update results
   */
  setAllSectionPages(
    bitstreamUuid: string,
    sections: { [key: string]: string }
  ): Observable<any> {
    const updates: Observable<any>[] = [];

    for (const [sectionType, pageRange] of Object.entries(sections)) {
      if (pageRange && pageRange.trim()) {
        updates.push(this.setSectionPages(bitstreamUuid, sectionType, pageRange));
      }
    }

    if (updates.length === 0) {
      return of({ success: true, message: 'No updates required' });
    }

    return forkJoin(updates).pipe(
      map(() => ({ success: true, message: 'Page ranges saved successfully' })),
      catchError(error => of({ success: false, error: error.message }))
    );
  }

  /**
   * Clear PDF split metadata from a bitstream for a section
   * @param bitstreamUuid Bitstream UUID
   * @param sectionType Section type
   * @returns Observable with result
   */
  clearSectionMetadata(bitstreamUuid: string, sectionType: string): Observable<any> {
    const metadataField = this.getMetadataFieldForSection(sectionType);
    return this.removeMetadata(bitstreamUuid, metadataField);
  }

  /**
   * Clear all PDF split metadata from a bitstream
   * @param bitstreamUuid Bitstream UUID
   * @returns Observable with result
   */
  clearAllSectionMetadata(bitstreamUuid: string): Observable<any> {
    const clearOps = this.config.sectionTypes.map(sectionType =>
      this.clearSectionMetadata(bitstreamUuid, sectionType)
    );

    return forkJoin(clearOps).pipe(
      map(() => ({ success: true })),
      catchError(error => of({ success: false, error: error.message }))
    );
  }

  /**
   * Validate page range format
   * @param pageRange Page range string
   * @param maxPages Maximum number of pages (optional)
   * @returns Validation result
   */
  validatePageRange(pageRange: string, maxPages?: number): PageRangeValidation {
    if (!pageRange || pageRange.trim() === '') {
      return { isValid: true, parsedPages: [] };
    }

    const trimmed = pageRange.replace(/\s/g, '');

    // Check format: supports single pages, ranges, and combinations
    // Examples: "1", "1-5", "1,3,5", "1-3,7-9", "1-3,5,7-9"
    const pattern = /^(\d+(-\d+)?)(,\d+(-\d+)?)*$/;
    if (!pattern.test(trimmed)) {
      return {
        isValid: false,
        parsedPages: [],
        error: 'Invalid format. Use format like "1-5", "1,3,5", or "1-3,5,7-9"'
      };
    }

    // Parse pages using Set for O(1) lookups
    const pagesSet = new Set<number>();
    const ranges = trimmed.split(',');

    // Limit maximum range size to prevent UI hangs
    const MAX_PAGES = 10000;

    for (const range of ranges) {
      if (range.includes('-')) {
        const [startStr, endStr] = range.split('-');
        const start = parseInt(startStr, 10);
        const end = parseInt(endStr, 10);

        if (start <= 0 || end <= 0) {
          return { isValid: false, parsedPages: [], error: 'Page numbers must be positive' };
        }
        if (start > end) {
          return { isValid: false, parsedPages: [], error: `Invalid range: ${start}-${end}` };
        }
        if (maxPages && end > maxPages) {
          return { isValid: false, parsedPages: [], error: `Page ${end} exceeds document length (${maxPages} pages)` };
        }
        if ((end - start) > MAX_PAGES) {
          return { isValid: false, parsedPages: [], error: `Range too large. Maximum ${MAX_PAGES} pages allowed.` };
        }

        for (let i = start; i <= end; i++) {
          pagesSet.add(i);
        }
      } else {
        const page = parseInt(range, 10);
        if (page <= 0) {
          return { isValid: false, parsedPages: [], error: 'Page numbers must be positive' };
        }
        if (maxPages && page > maxPages) {
          return { isValid: false, parsedPages: [], error: `Page ${page} exceeds document length (${maxPages} pages)` };
        }
        pagesSet.add(page);
      }
    }

    return { isValid: true, parsedPages: Array.from(pagesSet).sort((a, b) => a - b) };
  }

  /**
   * Check if two page ranges overlap
   * @param range1 First page range
   * @param range2 Second page range
   * @returns True if ranges overlap
   */
  checkOverlap(range1: string, range2: string): boolean {
    const validation1 = this.validatePageRange(range1);
    const validation2 = this.validatePageRange(range2);

    if (!validation1.isValid || !validation2.isValid) {
      return false;
    }

    const pages1 = new Set(validation1.parsedPages);
    for (const page of validation2.parsedPages) {
      if (pages1.has(page)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check for overlaps among multiple sections
   * @param sections Map of section type to page range
   * @returns Array of overlapping section pairs
   */
  checkAllOverlaps(sections: { [key: string]: string }): Array<[string, string]> {
    const overlaps: Array<[string, string]> = [];
    const sectionTypes = Object.keys(sections).filter(s => sections[s] && sections[s].trim());

    for (let i = 0; i < sectionTypes.length; i++) {
      for (let j = i + 1; j < sectionTypes.length; j++) {
        if (this.checkOverlap(sections[sectionTypes[i]], sections[sectionTypes[j]])) {
          overlaps.push([sectionTypes[i], sectionTypes[j]]);
        }
      }
    }

    return overlaps;
  }

  /**
   * Format page count for display
   * @param parsedPages Array of page numbers
   * @returns Formatted string
   */
  formatPageCount(parsedPages: number[]): string {
    if (parsedPages.length === 0) return 'No pages';
    if (parsedPages.length === 1) return '1 page';
    return `${parsedPages.length} pages`;
  }

  /**
   * Format file size for display
   * @param bytes Size in bytes
   * @returns Formatted string
   */
  formatFileSize(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const safeIndex = Math.min(Math.max(0, i), sizes.length - 1);
    return parseFloat((bytes / Math.pow(k, safeIndex)).toFixed(2)) + ' ' + sizes[safeIndex];
  }

  /**
   * Get section label for display
   * @param sectionType Section type
   * @returns Label string
   */
  getSectionLabel(sectionType: string): string {
    return this.config.sectionLabels[sectionType] || sectionType;
  }

  /**
   * Get metadata field name for a section type
   * @param sectionType Section type
   * @returns Metadata field name
   */
  getMetadataFieldForSection(sectionType: string): string {
    return `local.pdf.${sectionType}-pages`;
  }

  /**
   * Get configuration
   */
  getConfig(): PdfSplitConfig {
    return { ...this.config };
  }

  /**
   * Set configuration
   */
  setConfig(config: Partial<PdfSplitConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get HTTP headers for requests
   */
  private getHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json'
    });
  }

  /**
   * Update bitstream metadata via PATCH
   */
  private updateBitstreamMetadata(
    bitstreamUuid: string,
    metadataField: string,
    value: string
  ): Observable<any> {
    const [schema, element, qualifier] = this.parseMetadataField(metadataField);

    const patchOperations = [
      {
        op: 'add',
        path: `/metadata/${schema}.${element}${qualifier ? '.' + qualifier : ''}`,
        value: [{ value: value }]
      }
    ];

    return this.http.patch(
      `${this.baseUrl}/api/core/bitstreams/${bitstreamUuid}`,
      patchOperations,
      { headers: this.getHeaders() }
    );
  }

  /**
   * Remove metadata from bitstream
   */
  private removeMetadata(bitstreamUuid: string, metadataField: string): Observable<any> {
    const [schema, element, qualifier] = this.parseMetadataField(metadataField);

    const patchOperations = [
      {
        op: 'remove',
        path: `/metadata/${schema}.${element}${qualifier ? '.' + qualifier : ''}`
      }
    ];

    return this.http.patch(
      `${this.baseUrl}/api/core/bitstreams/${bitstreamUuid}`,
      patchOperations,
      { headers: this.getHeaders() }
    ).pipe(
      catchError(() => of(null)) // Ignore errors if metadata doesn't exist
    );
  }

  /**
   * Parse metadata field string into components
   */
  private parseMetadataField(field: string): [string, string, string | null] {
    const parts = field.split('.');
    return [parts[0], parts[1], parts.length > 2 ? parts[2] : null];
  }
}
