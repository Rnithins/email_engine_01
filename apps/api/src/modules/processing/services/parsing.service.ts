import { Injectable } from '@nestjs/common';
import csvParser from 'csv-parser';
import ExcelJS from 'exceljs';
import { Readable } from 'node:stream';

export interface ParsedRow {
  rowNumber: number;
  values: Record<string, unknown>;
}

@Injectable()
export class ParsingService {
  async preview(
    stream: Readable,
    fileName: string,
    mimeType: string,
    sampleSize = 12,
  ): Promise<{ headers: string[]; rows: ParsedRow[] }> {
    if (mimeType.includes('sheet') || fileName.toLowerCase().endsWith('.xlsx')) {
      return this.previewXlsx(stream, sampleSize);
    }

    return this.previewCsv(stream, sampleSize);
  }

  async *parse(
    stream: Readable,
    fileName: string,
    mimeType: string,
  ): AsyncGenerator<ParsedRow> {
    if (mimeType.includes('sheet') || fileName.toLowerCase().endsWith('.xlsx')) {
      yield* this.parseXlsx(stream);
      return;
    }

    yield* this.parseCsv(stream);
  }

  private async *parseCsv(stream: Readable): AsyncGenerator<ParsedRow> {
    let rowNumber = 1;
    const parser = stream.pipe(csvParser());

    for await (const row of parser) {
      rowNumber += 1;
      yield {
        rowNumber,
        values: row as Record<string, unknown>,
      };
    }
  }

  private async previewCsv(stream: Readable, sampleSize: number) {
    let rowNumber = 1;
    let headers: string[] = [];
    const rows: ParsedRow[] = [];
    const parser = stream.pipe(csvParser());

    parser.on('headers', (nextHeaders: string[]) => {
      headers = nextHeaders.map((header) => String(header ?? '').trim());
    });

    for await (const row of parser) {
      rowNumber += 1;
      rows.push({
        rowNumber,
        values: row as Record<string, unknown>,
      });

      if (rows.length >= sampleSize) {
        break;
      }
    }

    return { headers, rows };
  }

  private async *parseXlsx(stream: Readable): AsyncGenerator<ParsedRow> {
    const workbook = new ExcelJS.stream.xlsx.WorkbookReader(stream as any, {
      worksheets: 'emit',
      sharedStrings: 'cache',
      styles: 'ignore',
      hyperlinks: 'ignore',
    });

    let headers: string[] = [];

    for await (const worksheet of workbook as any) {
      for await (const row of worksheet) {
        const values = Array.isArray(row.values) ? row.values.slice(1) : [];
        if (!headers.length) {
          headers = values.map((value: unknown) => String(value ?? '').trim());
          continue;
        }

        const mapped: Record<string, unknown> = {};
        headers.forEach((header, index) => {
          mapped[header] = values[index] ?? '';
        });

        yield {
          rowNumber: row.number,
          values: mapped,
        };
      }

      if (headers.length) {
        break;
      }
    }
  }

  private async previewXlsx(stream: Readable, sampleSize: number) {
    const workbook = new ExcelJS.stream.xlsx.WorkbookReader(stream as any, {
      worksheets: 'emit',
      sharedStrings: 'cache',
      styles: 'ignore',
      hyperlinks: 'ignore',
    });

    let headers: string[] = [];
    const rows: ParsedRow[] = [];

    for await (const worksheet of workbook as any) {
      for await (const row of worksheet) {
        const values = Array.isArray(row.values) ? row.values.slice(1) : [];
        if (!headers.length) {
          headers = values.map((value: unknown) => String(value ?? '').trim());
          continue;
        }

        const mapped: Record<string, unknown> = {};
        headers.forEach((header, index) => {
          mapped[header] = values[index] ?? '';
        });

        rows.push({
          rowNumber: row.number,
          values: mapped,
        });

        if (rows.length >= sampleSize) {
          return { headers, rows };
        }
      }

      if (headers.length) {
        break;
      }
    }

    return { headers, rows };
  }
}
