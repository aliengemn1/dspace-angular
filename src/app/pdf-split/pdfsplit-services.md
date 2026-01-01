# PDF Split Service Documentation

## Overview

The PDF Split Service is a DSpace 9 Angular UI feature that allows administrators to split PDF documents into sections (such as Introduction, Abstract, Table of Contents, Bibliography, Appendix, or Custom sections) and upload them as separate bitstreams to the item's bundles.

## Features

- **Multi-section PDF Splitting**: Split PDFs into predefined or custom sections
- **Page Range Validation**: Real-time validation of page range input
- **Overlap Detection**: Warns when page ranges overlap between sections
- **Preview Before Split**: Preview the split operation before execution
- **Batch Processing**: Split multiple PDFs in one operation
- **Save for Later**: Store page range metadata for deferred splitting
- **Internationalization**: Full support for English and Arabic languages

## File Structure

```
src/app/pdf-split/
├── pdf-split.component.ts      # Main Angular component
├── pdf-split.component.html    # Component template
├── pdf-split.component.scss    # Component styles
├── pdf-split.service.ts        # Service for API communication
├── pdf-split-routing.module.ts # Routing configuration
└── pdfsplit-services.md        # This documentation
```

## Section Types

The service supports the following section types:

| Section Type | Description | Bundle Name |
|--------------|-------------|-------------|
| `introduction` | The opening section that introduces the document's topic, purpose, and scope | INTRODUCTION |
| `abstract` | A brief summary of the document's main points, findings, or conclusions | ABSTRACT |
| `toc` | Table of Contents - listing chapters, sections, and page numbers | TOC |
| `bibliography` | List of references, sources, and citations used in the document | BIBLIOGRAPHY |
| `appendix` | Supplementary material including additional data, charts, or supporting documents | APPENDIX |
| `custom` | Custom section with user-defined page range and description | CUSTOM_SECTIONS |

## Page Range Format

The service accepts various page range formats:

- **Single page**: `1`
- **Range**: `1-5` (pages 1 through 5)
- **Multiple pages**: `1,3,5` (pages 1, 3, and 5)
- **Mixed format**: `1-3,7-9` (pages 1-3 and 7-9)
- **Complex**: `1-3,5,7-9,12` (pages 1-3, 5, 7-9, and 12)

## API Endpoints

The service communicates with the following DSpace REST API endpoints:

### Get PDF Bitstreams
```
GET /api/pdf-split/bitstreams/{itemUuid}
```
Returns list of PDF bitstreams in the item's ORIGINAL bundle.

### Get Page Count
```
GET /api/pdf-split/page-count/{bitstreamUuid}
```
Returns the page count and size of a PDF bitstream.

### Preview Split
```
POST /api/pdf-split/preview
Body: { itemUuid, bitstreamUuid, sections: { sectionType: pageRange } }
```
Preview the split operation without executing it.

### Execute Split
```
POST /api/pdf-split/split
Body: { itemUuid, bitstreamUuid, sections: { sectionType: pageRange } }
```
Execute the split operation and create new bitstreams.

### Get Item Info
```
GET /api/core/items/{itemUuid}
```
Get item title and handle information.

## Component Integration

### Accessing from Item Edit

The PDF Split button is available in the item edit bitstreams page for PDF files:

```html
@if (isPdfBitstream(entry)) {
  <button [routerLink]="['/pdf-split', item.uuid]"
    class="btn btn-outline-info btn-sm"
    title="{{'item.edit.bitstreams.edit.buttons.pdf-split' | translate}}">
    <i class="fas fa-cut fa-fw"></i>
  </button>
}
```

### Routing

The PDF Split component is accessible at:
```
/pdf-split/:itemUuid
```

### Using as a Standalone Component

```typescript
import { PdfSplitComponent } from './pdf-split/pdf-split.component';

@Component({
  imports: [PdfSplitComponent],
  template: `
    <ds-pdf-split
      [itemUuid]="itemUuid"
      (splitCompleted)="onSplitCompleted($event)"
      (saved)="onSaved($event)"
      (error)="onError($event)">
    </ds-pdf-split>
  `
})
export class MyComponent {
  itemUuid = 'item-uuid-here';

  onSplitCompleted(createdBitstreams: CreatedBitstream[]) {
    console.log('Split completed:', createdBitstreams);
  }

  onSaved(success: boolean) {
    console.log('Page ranges saved:', success);
  }

  onError(message: string) {
    console.error('Error:', message);
  }
}
```

## Service Methods

### PdfSplitService

#### `getItemInfo(itemUuid: string): Observable<{ title: string; handle: string }>`
Fetches the item's title and handle.

#### `getPdfBitstreams(itemUuid: string): Observable<BitstreamPdfSplit[]>`
Gets all PDF bitstreams from the item's ORIGINAL bundle.

#### `getPageCount(bitstreamUuid: string): Observable<{ pageCount: number; sizeBytes: number }>`
Gets the page count and file size of a PDF.

#### `validatePageRange(pageRange: string, maxPages?: number): PageRangeValidation`
Validates a page range string and returns parsed pages.

#### `checkOverlap(range1: string, range2: string): boolean`
Checks if two page ranges overlap.

#### `checkAllOverlaps(sections: { [key: string]: string }): Array<[string, string]>`
Checks for overlaps among all sections.

#### `previewSplit(itemUuid, bitstreamUuid, sections): Observable<SplitPreviewResponse>`
Previews the split operation.

#### `executeSplit(itemUuid, bitstreamUuid, sections): Observable<SplitExecuteResponse>`
Executes the split operation.

#### `setAllSectionPages(bitstreamUuid, sections): Observable<any>`
Saves page range metadata to the bitstream.

## Data Interfaces

### BitstreamPdfSplit
```typescript
interface BitstreamPdfSplit {
  uuid: string;
  name: string;
  sizeBytes: number;
  mimeType: string;
  pageCount: number;
  lastModified: number;
  existingSections: { [key: string]: string };
}
```

### PageRangeValidation
```typescript
interface PageRangeValidation {
  isValid: boolean;
  parsedPages: number[];
  error?: string;
}
```

### SectionPreview
```typescript
interface SectionPreview {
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
```

### CreatedBitstream
```typescript
interface CreatedBitstream {
  uuid: string;
  name: string;
  sectionType: string;
  bundleName: string;
  sizeBytes: number;
}
```

## Translation Keys

All UI text uses translation keys for internationalization. The following key prefixes are used:

- `pdf-split.title` - Main title
- `pdf-split.section.*` - Section type labels
- `pdf-split.description.*` - Section type descriptions
- `pdf-split.form.*` - Form labels and placeholders
- `pdf-split.actions.*` - Action button labels
- `pdf-split.status.*` - Status messages
- `pdf-split.preview.*` - Preview modal content
- `pdf-split.table.*` - Table headers
- `item.edit.bitstreams.edit.buttons.pdf-split` - Button in item edit

### Adding a New Language

To add translations for a new language:

1. Create translations in `src/assets/i18n/{lang}.json5`
2. Add all keys with `pdf-split.*` prefix
3. Add `item.edit.bitstreams.edit.buttons.pdf-split` key

## Backend Requirements

The service requires backend API endpoints that handle:

1. **PDF Page Analysis**: Extract page count from PDF files
2. **PDF Splitting**: Use a PDF library (e.g., PDFBox) to split PDFs by page range
3. **Bitstream Creation**: Create new bitstreams in the appropriate bundles
4. **Metadata Storage**: Store page range metadata in bitstream metadata

### Recommended Backend Implementation

```java
@RestController
@RequestMapping("/api/pdf-split")
public class PdfSplitController {

    @Autowired
    private PdfSplitService pdfSplitService;

    @GetMapping("/bitstreams/{itemUuid}")
    public List<BitstreamPdfSplit> getPdfBitstreams(@PathVariable UUID itemUuid) {
        return pdfSplitService.getPdfBitstreams(itemUuid);
    }

    @GetMapping("/page-count/{bitstreamUuid}")
    public PageCountResponse getPageCount(@PathVariable UUID bitstreamUuid) {
        return pdfSplitService.getPageCount(bitstreamUuid);
    }

    @PostMapping("/preview")
    public SplitPreviewResponse preview(@RequestBody SplitRequest request) {
        return pdfSplitService.preview(request);
    }

    @PostMapping("/split")
    public SplitExecuteResponse execute(@RequestBody SplitRequest request) {
        return pdfSplitService.execute(request);
    }
}
```

## Development Guide

### Setting Up Development Environment

1. Ensure DSpace 9 Angular UI is set up
2. The PDF Split module is located at `src/app/pdf-split/`
3. Run the development server: `npm run serve:ssr:development -- --port 5000`

### Adding New Section Types

1. Add the section type to `SECTION_TYPES` constant:
```typescript
export const SECTION_TYPES = {
  // ... existing types
  CONCLUSION: 'conclusion'
};
```

2. Add the label to `SECTION_LABELS`:
```typescript
export const SECTION_LABELS: { [key: string]: string } = {
  // ... existing labels
  conclusion: 'Conclusion'
};
```

3. Update `DEFAULT_PDF_SPLIT_CONFIG.sectionBundles`:
```typescript
sectionBundles: {
  // ... existing bundles
  conclusion: 'CONCLUSION'
}
```

4. Add translations for the new section type:
```json5
"pdf-split.section.conclusion": "Conclusion",
"pdf-split.description.conclusion": "The final section summarizing the document's main findings"
```

### Testing

1. Navigate to an item with PDF bitstreams
2. Click "Edit Item" > "Bitstreams"
3. Click the scissors icon (PDF Split) on a PDF file
4. Enter page ranges for desired sections
5. Click "Preview" to verify the split
6. Click "Split & Upload" to execute

## Troubleshooting

### Common Issues

1. **"No PDF files found"**: Ensure the item has PDF files in the ORIGINAL bundle
2. **"Invalid page range"**: Check the page range format matches supported patterns
3. **"Page X exceeds document length"**: The entered page number is greater than the PDF's total pages
4. **"Overlapping sections"**: Two or more sections have pages in common

### Debug Mode

Enable debug logging in the service:
```typescript
constructor(private http: HttpClient) {
  this.baseUrl = environment?.rest?.baseUrl || 'http://localhost:8080/server';
  console.log('PdfSplitService initialized with baseUrl:', this.baseUrl);
}
```

## Security Considerations

- The service requires authentication via DSpace's authentication system
- Only users with item edit permissions can access the PDF Split feature
- File operations are performed server-side to prevent client-side manipulation
- Page range validation prevents injection attacks through input validation

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0.0 | 2024-12-30 | Initial release with basic split functionality |
| 1.1.0 | 2024-12-30 | Added Arabic translations and section descriptions |
| 1.2.0 | 2024-12-30 | Added item title display and navigation improvements |

## License

This feature is part of DSpace and is released under the DSpace BSD License.
