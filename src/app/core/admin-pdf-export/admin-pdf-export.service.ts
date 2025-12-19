import { HttpClient, HttpHeaders } from '@angular/common/http';
import {
  Inject,
  Injectable,
} from '@angular/core';
import {
  Observable,
  of,
} from 'rxjs';
import {
  catchError,
  map,
  switchMap,
  take,
} from 'rxjs/operators';

import {
  APP_CONFIG,
  AppConfig,
} from '../../../config/app-config.interface';
import { AdminPdfExportConfig } from '../../../config/admin-pdf-export-config.interface';
import { AuthService } from '../auth/auth.service';
import { AuthorizationDataService } from '../data/feature-authorization/authorization-data.service';
import { FeatureID } from '../data/feature-authorization/feature-id';
import { DSONameService } from '../breadcrumbs/dso-name.service';
import { CookieService } from '../services/cookie.service';
import { XSRF_COOKIE, XSRF_REQUEST_HEADER } from '../xsrf/xsrf.constants';
import { EPerson } from '../eperson/models/eperson.model';
import { Bitstream } from '../shared/bitstream.model';
import { Item } from '../shared/item.model';

/**
 * Export request model
 */
export interface PdfExportRequest {
  itemUuid: string;
  bitstreamUuid: string;
  exportType: 'first_25_percent' | 'custom_pages';
  pagesRequested?: string;
  nationalId: string;
}

/**
 * Service for handling admin PDF export functionality
 */
@Injectable({ providedIn: 'root' })
export class AdminPdfExportService {
  private config: AdminPdfExportConfig;

  constructor(
    @Inject(APP_CONFIG) protected appConfig: AppConfig,
    protected authService: AuthService,
    protected authorizationService: AuthorizationDataService,
    protected http: HttpClient,
    protected dsoNameService: DSONameService,
    protected cookieService: CookieService,
  ) {
    this.config = this.appConfig.adminPdfExport || {
      enabled: false,
      allowedGroups: ['Administrator'],
      maxCustomPagesPercentage: 0.25,
      percentageToExport: 0.25,
    };
  }

  /**
   * Check if the admin PDF export feature is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Get the configuration
   */
  getConfig(): AdminPdfExportConfig {
    return this.config;
  }

  /**
   * Check if a bitstream is a PDF file based on filename
   * Note: We only check filename since format is an Observable that requires async handling
   */
  isPdfBitstream(bitstream: Bitstream): boolean {
    if (!bitstream) {
      return false;
    }
    const name = this.dsoNameService.getName(bitstream) || '';
    return name.toLowerCase().endsWith('.pdf');
  }

  /**
   * Check if the current user is in one of the allowed admin groups
   * Uses AuthorizationDataService for reliable admin check
   */
  isUserInAllowedGroup(): Observable<boolean> {
    if (!this.config.enabled) {
      return of(false);
    }

    // Use the authorization service to check if user is a site administrator
    return this.authorizationService.isAuthorized(FeatureID.AdministratorOf).pipe(
      take(1),
      catchError(() => of(false)),
    );
  }

  /**
   * Get the current authenticated user
   */
  getCurrentUser(): Observable<EPerson | null> {
    return this.authService.getAuthenticatedUserFromStoreIfAuthenticated();
  }

  /**
   * Calculate the number of pages to export for first 25% option
   */
  calculateFirst25PercentPages(totalPages: number): number {
    return Math.max(1, Math.ceil(totalPages * this.config.percentageToExport));
  }

  /**
   * Parse custom page range string and validate
   * @param pageRange Page range string like "1-5,10,15-20"
   * @param totalPages Total number of pages in the document
   * @returns Array of page numbers or null if invalid
   */
  parsePageRange(pageRange: string, totalPages: number): number[] | null {
    if (!pageRange || !pageRange.trim()) {
      return null;
    }

    const pages = new Set<number>();
    const parts = pageRange.split(',').map(p => p.trim());

    for (const part of parts) {
      if (part.includes('-')) {
        const [start, end] = part.split('-').map(n => parseInt(n.trim(), 10));
        if (isNaN(start) || isNaN(end) || start < 1 || end > totalPages || start > end) {
          return null;
        }
        for (let i = start; i <= end; i++) {
          pages.add(i);
        }
      } else {
        const page = parseInt(part, 10);
        if (isNaN(page) || page < 1 || page > totalPages) {
          return null;
        }
        pages.add(page);
      }
    }

    const pageArray = Array.from(pages).sort((a, b) => a - b);

    // Check max pages limit (percentage of total pages)
    const maxAllowedPages = Math.max(1, Math.ceil(totalPages * this.config.maxCustomPagesPercentage));
    if (pageArray.length > maxAllowedPages) {
      return null;
    }

    return pageArray;
  }

  /**
   * Submit a PDF export request to the backend
   */
  submitExportRequest(
    item: Item,
    bitstream: Bitstream,
    exportType: 'first_25_percent' | 'custom_pages',
    nationalId: string,
    pagesRequested?: string,
  ): Observable<Blob> {
    const restUrl = `${this.appConfig.rest.ssl ? 'https' : 'http'}://${this.appConfig.rest.host}:${this.appConfig.rest.port}${this.appConfig.rest.nameSpace}`;

    const requestBody: PdfExportRequest = {
      itemUuid: item.uuid,
      bitstreamUuid: bitstream.uuid,
      exportType,
      nationalId,
      pagesRequested,
    };

    // First fetch CSRF token, then make the request
    return this.http.get(`${restUrl}/api/security/csrf`, { withCredentials: true }).pipe(
      switchMap(() => this.authService.getShortlivedToken()),
      switchMap((token: string) => {
        let headers = new HttpHeaders();
        if (token) {
          headers = headers.set('Authorization', `Bearer ${token}`);
        }

        // Add CSRF token from cookie
        const xsrfToken = this.cookieService.get(XSRF_COOKIE);
        if (xsrfToken) {
          headers = headers.set(XSRF_REQUEST_HEADER, xsrfToken);
        }

        return this.http.post(
          `${restUrl}/api/admin-pdf-export`,
          requestBody,
          {
            headers,
            responseType: 'blob',
            withCredentials: true,
          },
        );
      }),
    );
  }
}
