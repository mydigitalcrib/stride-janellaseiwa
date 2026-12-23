export const CONTRACT: number;
export const REPORT_FORMAT: string;
export const SNAPSHOT_FORMAT: string;
export const REPORT_TYPES: string[];
export const BRAND_STATUSES: string[];
export const TALKING: string[];
export const IN_NEGOTIATION: string[];
export const WON: string[];
export const PUBLIC_FIELDS: Record<string, string[]>;
export interface Problem { at: string; message: string }
export function isDay(text: unknown): boolean;
export function schemaErrors(value: unknown, schema: any, root?: any, at?: string): Problem[];
export function checkReport(report: any, schema: any): { errors: Problem[]; warnings: Problem[] };
export function canonical(value: unknown): string;
export function checksumOf(value: unknown): Promise<string>;
export function seriesOf(report: any): string;
export function identityOf(report: any): string;
export function leaksIn(snapshot: any): string[];
