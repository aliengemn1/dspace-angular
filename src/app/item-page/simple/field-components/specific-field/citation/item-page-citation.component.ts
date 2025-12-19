/**
 * The contents of this file are subject to the license and copyright
 * detailed in the LICENSE and NOTICE files at the root of the source
 * tree and available online at
 *
 * http://www.dspace.org/license/
 */
import { CommonModule } from '@angular/common';
import { Component, Input, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';
import { TranslateModule } from '@ngx-translate/core';

import { Item } from '../../../../../core/shared/item.model';
import { MetadataFieldWrapperComponent } from '../../../../../shared/metadata-field-wrapper/metadata-field-wrapper.component';
import { CitationService, CitationStyle } from './citation.service';

export type CitationFormat = 'text' | 'bibtex' | 'ris' | 'endnote';
export type FontStyle = 'default' | 'serif' | 'monospace';

@Component({
  selector: 'ds-item-page-citation',
  templateUrl: './item-page-citation.component.html',
  styleUrls: ['./item-page-citation.component.scss'],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslateModule,
    MetadataFieldWrapperComponent,
  ],
})
export class ItemPageCitationComponent implements OnInit {

  @Input() item: Item;

  // Citation styles (APA, MLA, Chicago, Harvard)
  citationStyles: CitationStyle[] = ['APA', 'MLA', 'Chicago', 'Harvard'];
  selectedStyle: CitationStyle = 'APA';

  // Library export formats
  citationFormats: { value: CitationFormat; label: string }[] = [
    { value: 'text', label: 'item.page.citation.format.text' },
    { value: 'bibtex', label: 'item.page.citation.format.bibtex' },
    { value: 'ris', label: 'item.page.citation.format.ris' },
    { value: 'endnote', label: 'item.page.citation.format.endnote' },
  ];
  selectedFormat: CitationFormat = 'text';

  // Font styles
  fontStyles: { value: FontStyle; label: string }[] = [
    { value: 'default', label: 'item.page.citation.font.default' },
    { value: 'serif', label: 'item.page.citation.font.serif' },
    { value: 'monospace', label: 'item.page.citation.font.monospace' },
  ];
  selectedFont: FontStyle = 'default';

  citation: SafeHtml = '';
  rawCitation: string = '';
  copySuccess: boolean = false;

  constructor(
    private citationService: CitationService,
    private sanitizer: DomSanitizer,
  ) {}

  ngOnInit(): void {
    this.generateCitation();
  }

  selectStyle(style: CitationStyle): void {
    this.selectedStyle = style;
    this.generateCitation();
  }

  onFormatChange(): void {
    this.generateCitation();
  }

  onFontChange(): void {
    // Font change doesn't need regeneration, just re-renders
  }

  private generateCitation(): void {
    if (this.selectedFormat === 'text') {
      this.rawCitation = this.citationService.generateCitation(this.item, this.selectedStyle);
      this.citation = this.sanitizer.bypassSecurityTrustHtml(this.rawCitation);
    } else if (this.selectedFormat === 'bibtex') {
      this.rawCitation = this.generateBibTeX();
      this.citation = this.sanitizer.bypassSecurityTrustHtml(`<pre>${this.escapeHtml(this.rawCitation)}</pre>`);
    } else if (this.selectedFormat === 'ris') {
      this.rawCitation = this.generateRIS();
      this.citation = this.sanitizer.bypassSecurityTrustHtml(`<pre>${this.escapeHtml(this.rawCitation)}</pre>`);
    } else if (this.selectedFormat === 'endnote') {
      this.rawCitation = this.generateEndNote();
      this.citation = this.sanitizer.bypassSecurityTrustHtml(`<pre>${this.escapeHtml(this.rawCitation)}</pre>`);
    }
  }

  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private getMetadataValue(fields: string[]): string {
    for (const field of fields) {
      const values = this.item.metadata[field];
      if (values && values.length > 0) {
        return values[0].value;
      }
    }
    return '';
  }

  private getMetadataValues(fields: string[]): string[] {
    for (const field of fields) {
      const values = this.item.metadata[field];
      if (values && values.length > 0) {
        return values.map(v => v.value);
      }
    }
    return [];
  }

  private generateBibTeX(): string {
    const authors = this.getMetadataValues(['dc.contributor.author', 'dc.creator']);
    const title = this.getMetadataValue(['dc.title']);
    const year = this.extractYear(this.getMetadataValue(['dc.date.issued', 'dc.date']));
    const publisher = this.getMetadataValue(['dc.publisher']);
    const journal = this.getMetadataValue(['dc.relation.ispartof', 'journal.title']);
    const volume = this.getMetadataValue(['dc.bibliographicCitation.volume']);
    const pages = this.getMetadataValue(['dc.bibliographicCitation.startPage']);
    const doi = this.getMetadataValue(['dc.identifier.doi']);
    const uri = this.getMetadataValue(['dc.identifier.uri']);

    const key = this.generateCiteKey(authors, year);
    const type = journal ? 'article' : 'misc';

    let bibtex = `@${type}{${key},\n`;
    if (authors.length > 0) {
      bibtex += `  author = {${authors.join(' and ')}},\n`;
    }
    bibtex += `  title = {${title}},\n`;
    bibtex += `  year = {${year}},\n`;
    if (journal) {
      bibtex += `  journal = {${journal}},\n`;
    }
    if (volume) {
      bibtex += `  volume = {${volume}},\n`;
    }
    if (pages) {
      bibtex += `  pages = {${pages}},\n`;
    }
    if (publisher) {
      bibtex += `  publisher = {${publisher}},\n`;
    }
    if (doi) {
      bibtex += `  doi = {${doi}},\n`;
    }
    if (uri) {
      bibtex += `  url = {${uri}},\n`;
    }
    bibtex += `}`;

    return bibtex;
  }

  private generateRIS(): string {
    const authors = this.getMetadataValues(['dc.contributor.author', 'dc.creator']);
    const title = this.getMetadataValue(['dc.title']);
    const year = this.extractYear(this.getMetadataValue(['dc.date.issued', 'dc.date']));
    const publisher = this.getMetadataValue(['dc.publisher']);
    const journal = this.getMetadataValue(['dc.relation.ispartof', 'journal.title']);
    const volume = this.getMetadataValue(['dc.bibliographicCitation.volume']);
    const startPage = this.getMetadataValue(['dc.bibliographicCitation.startPage']);
    const endPage = this.getMetadataValue(['dc.bibliographicCitation.endPage']);
    const abstract = this.getMetadataValue(['dc.description.abstract']);
    const doi = this.getMetadataValue(['dc.identifier.doi']);
    const uri = this.getMetadataValue(['dc.identifier.uri']);

    let ris = `TY  - ${journal ? 'JOUR' : 'GEN'}\n`;
    authors.forEach(author => {
      ris += `AU  - ${author}\n`;
    });
    ris += `TI  - ${title}\n`;
    ris += `PY  - ${year}\n`;
    if (journal) {
      ris += `JO  - ${journal}\n`;
    }
    if (volume) {
      ris += `VL  - ${volume}\n`;
    }
    if (startPage) {
      ris += `SP  - ${startPage}\n`;
    }
    if (endPage) {
      ris += `EP  - ${endPage}\n`;
    }
    if (publisher) {
      ris += `PB  - ${publisher}\n`;
    }
    if (abstract) {
      ris += `AB  - ${abstract}\n`;
    }
    if (doi) {
      ris += `DO  - ${doi}\n`;
    }
    if (uri) {
      ris += `UR  - ${uri}\n`;
    }
    ris += `ER  - \n`;

    return ris;
  }

  private generateEndNote(): string {
    const authors = this.getMetadataValues(['dc.contributor.author', 'dc.creator']);
    const title = this.getMetadataValue(['dc.title']);
    const year = this.extractYear(this.getMetadataValue(['dc.date.issued', 'dc.date']));
    const publisher = this.getMetadataValue(['dc.publisher']);
    const journal = this.getMetadataValue(['dc.relation.ispartof', 'journal.title']);
    const volume = this.getMetadataValue(['dc.bibliographicCitation.volume']);
    const pages = this.getMetadataValue(['dc.bibliographicCitation.startPage']);
    const abstract = this.getMetadataValue(['dc.description.abstract']);
    const uri = this.getMetadataValue(['dc.identifier.uri']);

    let endnote = `%0 ${journal ? 'Journal Article' : 'Generic'}\n`;
    authors.forEach(author => {
      endnote += `%A ${author}\n`;
    });
    endnote += `%T ${title}\n`;
    endnote += `%D ${year}\n`;
    if (journal) {
      endnote += `%J ${journal}\n`;
    }
    if (volume) {
      endnote += `%V ${volume}\n`;
    }
    if (pages) {
      endnote += `%P ${pages}\n`;
    }
    if (publisher) {
      endnote += `%I ${publisher}\n`;
    }
    if (abstract) {
      endnote += `%X ${abstract}\n`;
    }
    if (uri) {
      endnote += `%U ${uri}\n`;
    }

    return endnote;
  }

  private generateCiteKey(authors: string[], year: string): string {
    let key = 'item';
    if (authors.length > 0) {
      const firstAuthor = authors[0];
      const lastName = firstAuthor.includes(',')
        ? firstAuthor.split(',')[0].trim()
        : firstAuthor.split(' ').pop() || 'unknown';
      key = lastName.toLowerCase().replace(/[^a-z]/g, '');
    }
    return `${key}${year}`;
  }

  private extractYear(date: string): string {
    if (!date) return 'n.d.';
    const match = date.match(/\d{4}/);
    return match ? match[0] : 'n.d.';
  }

  copyToClipboard(): void {
    // Strip HTML tags for plain text copy
    const plainText = this.rawCitation.replace(/<[^>]*>/g, '');
    navigator.clipboard.writeText(plainText).then(() => {
      this.copySuccess = true;
      setTimeout(() => {
        this.copySuccess = false;
      }, 2000);
    });
  }

  downloadCitation(): void {
    const plainText = this.rawCitation.replace(/<[^>]*>/g, '');
    let filename = 'citation';
    let mimeType = 'text/plain';

    switch (this.selectedFormat) {
      case 'bibtex':
        filename = 'citation.bib';
        mimeType = 'application/x-bibtex';
        break;
      case 'ris':
        filename = 'citation.ris';
        mimeType = 'application/x-research-info-systems';
        break;
      case 'endnote':
        filename = 'citation.enw';
        mimeType = 'application/x-endnote-refer';
        break;
      default:
        filename = 'citation.txt';
    }

    const blob = new Blob([plainText], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    window.URL.revokeObjectURL(url);
  }

  getFontClass(): string {
    switch (this.selectedFont) {
      case 'serif':
        return 'font-serif';
      case 'monospace':
        return 'font-monospace';
      default:
        return 'font-default';
    }
  }
}
