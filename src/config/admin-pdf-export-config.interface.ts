/**
 * Configuration interface for Admin PDF Export feature
 */
export interface AdminPdfExportConfig {
  /**
   * Whether the feature is enabled
   */
  enabled: boolean;

  /**
   * List of group names that are allowed to use admin PDF export
   * Users must be a member of at least one of these groups
   */
  allowedGroups: string[];

  /**
   * Maximum percentage of pages that can be exported with custom pages option (0.25 = 25%)
   * This is calculated based on total pages in the PDF
   */
  maxCustomPagesPercentage: number;

  /**
   * Percentage of pages to export in "first 25%" mode (0.25 = 25%)
   */
  percentageToExport: number;
}
