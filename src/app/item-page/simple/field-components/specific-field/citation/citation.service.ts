/**
 * The contents of this file are subject to the license and copyright
 * detailed in the LICENSE and NOTICE files at the root of the source
 * tree and available online at
 *
 * http://www.dspace.org/license/
 */
import { Injectable } from '@angular/core';
import { Item } from '../../../../../core/shared/item.model';
import { MetadataValue } from '../../../../../core/shared/metadata.models';

export type CitationStyle = 'APA' | 'MLA' | 'Chicago' | 'Harvard';

@Injectable({
  providedIn: 'root'
})
export class CitationService {

  /**
   * Generate a citation for an item in the specified style
   * @param item The DSpace item
   * @param style The citation style (APA, MLA, Chicago, Harvard)
   * @returns Formatted citation string
   */
  generateCitation(item: Item, style: CitationStyle): string {
    const authors = this.getAuthors(item);
    const title = this.getTitle(item);
    const date = this.getDate(item);
    const year = this.getYear(date);
    const publisher = this.getPublisher(item);
    const uri = this.getUri(item);
    const journal = this.getJournal(item);
    const volume = this.getVolume(item);
    const issue = this.getIssue(item);
    const pages = this.getPages(item);
    const doi = this.getDoi(item);

    switch (style) {
      case 'APA':
        return this.formatAPA(authors, year, title, publisher, uri, journal, volume, issue, pages, doi);
      case 'MLA':
        return this.formatMLA(authors, title, publisher, year, uri, journal, volume, issue, pages);
      case 'Chicago':
        return this.formatChicago(authors, title, publisher, year, uri, journal, volume, issue, pages);
      case 'Harvard':
        return this.formatHarvard(authors, year, title, publisher, uri, journal, volume, issue, pages);
      default:
        return this.formatAPA(authors, year, title, publisher, uri, journal, volume, issue, pages, doi);
    }
  }

  private getMetadataValue(item: Item, fields: string[]): string {
    for (const field of fields) {
      const values = item.metadata[field];
      if (values && values.length > 0) {
        return values[0].value;
      }
    }
    return '';
  }

  private getMetadataValues(item: Item, fields: string[]): MetadataValue[] {
    for (const field of fields) {
      const values = item.metadata[field];
      if (values && values.length > 0) {
        return values;
      }
    }
    return [];
  }

  private getAuthors(item: Item): string[] {
    const authorFields = ['dc.contributor.author', 'dc.creator'];
    const values = this.getMetadataValues(item, authorFields);
    return values.map(v => v.value);
  }

  private getTitle(item: Item): string {
    return this.getMetadataValue(item, ['dc.title']);
  }

  private getDate(item: Item): string {
    return this.getMetadataValue(item, ['dc.date.issued', 'dc.date.created', 'dc.date']);
  }

  private getYear(date: string): string {
    if (!date) return 'n.d.';
    const match = date.match(/\d{4}/);
    return match ? match[0] : 'n.d.';
  }

  private getPublisher(item: Item): string {
    return this.getMetadataValue(item, ['dc.publisher']);
  }

  private getUri(item: Item): string {
    return this.getMetadataValue(item, ['dc.identifier.uri']);
  }

  private getJournal(item: Item): string {
    return this.getMetadataValue(item, ['dc.relation.ispartof', 'journal.title']);
  }

  private getVolume(item: Item): string {
    return this.getMetadataValue(item, ['dc.bibliographicCitation.volume', 'journalvolume.identifier.name']);
  }

  private getIssue(item: Item): string {
    return this.getMetadataValue(item, ['dc.bibliographicCitation.issue']);
  }

  private getPages(item: Item): string {
    const startPage = this.getMetadataValue(item, ['dc.bibliographicCitation.startPage']);
    const endPage = this.getMetadataValue(item, ['dc.bibliographicCitation.endPage']);
    if (startPage && endPage) {
      return `${startPage}-${endPage}`;
    }
    return startPage || this.getMetadataValue(item, ['dc.format.extent']);
  }

  private getDoi(item: Item): string {
    return this.getMetadataValue(item, ['dc.identifier.doi', 'dc.identifier']);
  }

  /**
   * Format citation in APA style (7th edition)
   * Author, A. A. (Year). Title of work. Publisher. URL or DOI
   */
  private formatAPA(authors: string[], year: string, title: string, publisher: string,
                    uri: string, journal: string, volume: string, issue: string,
                    pages: string, doi: string): string {
    let citation = '';

    // Authors
    if (authors.length > 0) {
      citation += this.formatAuthorsAPA(authors);
    }

    // Year
    citation += ` (${year}). `;

    // Title (italicized for books, regular for articles)
    if (journal) {
      citation += `${title}. `;
      citation += `<em>${journal}</em>`;
      if (volume) {
        citation += `, <em>${volume}</em>`;
        if (issue) {
          citation += `(${issue})`;
        }
      }
      if (pages) {
        citation += `, ${pages}`;
      }
      citation += '. ';
    } else {
      citation += `<em>${title}</em>. `;
      if (publisher) {
        citation += `${publisher}. `;
      }
    }

    // DOI or URL
    if (doi && doi.startsWith('10.')) {
      citation += `https://doi.org/${doi}`;
    } else if (uri) {
      citation += uri;
    }

    return citation;
  }

  private formatAuthorsAPA(authors: string[]): string {
    if (authors.length === 0) return '';
    if (authors.length === 1) {
      return this.formatSingleAuthorAPA(authors[0]);
    }
    if (authors.length === 2) {
      return `${this.formatSingleAuthorAPA(authors[0])} & ${this.formatSingleAuthorAPA(authors[1])}`;
    }
    if (authors.length <= 20) {
      const formatted = authors.slice(0, -1).map(a => this.formatSingleAuthorAPA(a)).join(', ');
      return `${formatted}, & ${this.formatSingleAuthorAPA(authors[authors.length - 1])}`;
    }
    // More than 20 authors
    const first19 = authors.slice(0, 19).map(a => this.formatSingleAuthorAPA(a)).join(', ');
    return `${first19}, ... ${this.formatSingleAuthorAPA(authors[authors.length - 1])}`;
  }

  private formatSingleAuthorAPA(author: string): string {
    // Handle "Last, First" format
    if (author.includes(',')) {
      const parts = author.split(',').map(p => p.trim());
      const lastName = parts[0];
      const firstName = parts[1] || '';
      const initials = firstName.split(' ').map(n => n.charAt(0).toUpperCase() + '.').join(' ');
      return `${lastName}, ${initials}`;
    }
    // Handle "First Last" format
    const parts = author.split(' ');
    if (parts.length >= 2) {
      const lastName = parts[parts.length - 1];
      const initials = parts.slice(0, -1).map(n => n.charAt(0).toUpperCase() + '.').join(' ');
      return `${lastName}, ${initials}`;
    }
    return author;
  }

  /**
   * Format citation in MLA style (9th edition)
   * Author. "Title." Container, Publisher, Year.
   */
  private formatMLA(authors: string[], title: string, publisher: string, year: string,
                    uri: string, journal: string, volume: string, issue: string, pages: string): string {
    let citation = '';

    // Authors
    if (authors.length > 0) {
      citation += this.formatAuthorsMLA(authors) + '. ';
    }

    // Title
    if (journal) {
      citation += `"${title}." `;
      citation += `<em>${journal}</em>`;
      if (volume) {
        citation += `, vol. ${volume}`;
      }
      if (issue) {
        citation += `, no. ${issue}`;
      }
      citation += `, ${year}`;
      if (pages) {
        citation += `, pp. ${pages}`;
      }
      citation += '. ';
    } else {
      citation += `<em>${title}</em>. `;
      if (publisher) {
        citation += `${publisher}, `;
      }
      citation += `${year}. `;
    }

    // URL
    if (uri) {
      citation += uri;
    }

    return citation;
  }

  private formatAuthorsMLA(authors: string[]): string {
    if (authors.length === 0) return '';
    if (authors.length === 1) {
      return this.formatSingleAuthorMLA(authors[0]);
    }
    if (authors.length === 2) {
      return `${this.formatSingleAuthorMLA(authors[0])}, and ${authors[1]}`;
    }
    return `${this.formatSingleAuthorMLA(authors[0])}, et al`;
  }

  private formatSingleAuthorMLA(author: string): string {
    // MLA uses "Last, First" format
    if (author.includes(',')) {
      return author;
    }
    const parts = author.split(' ');
    if (parts.length >= 2) {
      const lastName = parts[parts.length - 1];
      const firstName = parts.slice(0, -1).join(' ');
      return `${lastName}, ${firstName}`;
    }
    return author;
  }

  /**
   * Format citation in Chicago style (17th edition - Author-Date)
   * Author. Year. "Title." Journal Volume (Issue): Pages. URL.
   */
  private formatChicago(authors: string[], title: string, publisher: string, year: string,
                        uri: string, journal: string, volume: string, issue: string, pages: string): string {
    let citation = '';

    // Authors
    if (authors.length > 0) {
      citation += this.formatAuthorsChicago(authors) + '. ';
    }

    // Year
    citation += `${year}. `;

    // Title
    if (journal) {
      citation += `"${title}." `;
      citation += `<em>${journal}</em>`;
      if (volume) {
        citation += ` ${volume}`;
      }
      if (issue) {
        citation += ` (${issue})`;
      }
      if (pages) {
        citation += `: ${pages}`;
      }
      citation += '. ';
    } else {
      citation += `<em>${title}</em>. `;
      if (publisher) {
        citation += `${publisher}. `;
      }
    }

    // URL
    if (uri) {
      citation += uri;
    }

    return citation;
  }

  private formatAuthorsChicago(authors: string[]): string {
    if (authors.length === 0) return '';
    if (authors.length === 1) {
      return this.formatSingleAuthorChicago(authors[0]);
    }
    if (authors.length <= 3) {
      const formatted = authors.slice(0, -1).map((a, i) =>
        i === 0 ? this.formatSingleAuthorChicago(a) : a
      ).join(', ');
      return `${formatted}, and ${authors[authors.length - 1]}`;
    }
    return `${this.formatSingleAuthorChicago(authors[0])} et al`;
  }

  private formatSingleAuthorChicago(author: string): string {
    // Chicago uses "Last, First" format for first author
    if (author.includes(',')) {
      return author;
    }
    const parts = author.split(' ');
    if (parts.length >= 2) {
      const lastName = parts[parts.length - 1];
      const firstName = parts.slice(0, -1).join(' ');
      return `${lastName}, ${firstName}`;
    }
    return author;
  }

  /**
   * Format citation in Harvard style
   * Author (Year) Title. Publisher. Available at: URL
   */
  private formatHarvard(authors: string[], year: string, title: string, publisher: string,
                        uri: string, journal: string, volume: string, issue: string, pages: string): string {
    let citation = '';

    // Authors
    if (authors.length > 0) {
      citation += this.formatAuthorsHarvard(authors);
    }

    // Year
    citation += ` (${year}) `;

    // Title
    if (journal) {
      citation += `'${title}', `;
      citation += `<em>${journal}</em>`;
      if (volume) {
        citation += `, ${volume}`;
      }
      if (issue) {
        citation += `(${issue})`;
      }
      if (pages) {
        citation += `, pp. ${pages}`;
      }
      citation += '. ';
    } else {
      citation += `<em>${title}</em>. `;
      if (publisher) {
        citation += `${publisher}. `;
      }
    }

    // URL
    if (uri) {
      citation += `Available at: ${uri}`;
    }

    return citation;
  }

  private formatAuthorsHarvard(authors: string[]): string {
    if (authors.length === 0) return '';
    if (authors.length === 1) {
      return this.formatSingleAuthorHarvard(authors[0]);
    }
    if (authors.length === 2) {
      return `${this.formatSingleAuthorHarvard(authors[0])} and ${this.formatSingleAuthorHarvard(authors[1])}`;
    }
    if (authors.length <= 3) {
      const formatted = authors.slice(0, -1).map(a => this.formatSingleAuthorHarvard(a)).join(', ');
      return `${formatted} and ${this.formatSingleAuthorHarvard(authors[authors.length - 1])}`;
    }
    return `${this.formatSingleAuthorHarvard(authors[0])} et al.`;
  }

  private formatSingleAuthorHarvard(author: string): string {
    // Harvard uses "Last, F." format
    if (author.includes(',')) {
      const parts = author.split(',').map(p => p.trim());
      const lastName = parts[0];
      const firstName = parts[1] || '';
      const initial = firstName.charAt(0).toUpperCase();
      return `${lastName}, ${initial}.`;
    }
    const parts = author.split(' ');
    if (parts.length >= 2) {
      const lastName = parts[parts.length - 1];
      const initial = parts[0].charAt(0).toUpperCase();
      return `${lastName}, ${initial}.`;
    }
    return author;
  }
}
