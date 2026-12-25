import { type LocalizedText } from './localization';

export interface Lesson {
  uuid: string;
  name: string;
  description?: string;
  content?: ContentBlock[];
  estimatedMinutes?: number;
}

/** A block of lesson content, whose fields depend on its type. */
export type ContentBlock =
  | { type: 'heading'; content?: LocalizedText; properties?: HeadingProperties }
  | { type: 'paragraph'; content?: LocalizedText }
  | { type: 'list'; items?: LocalizedText[]; properties?: ListProperties }
  | { type: 'alert'; content?: LocalizedText; properties?: AlertProperties }
  | { type: 'image'; properties?: MediaProperties }
  | { type: 'video'; properties?: MediaProperties }
  | { type: 'audio'; properties?: MediaProperties }
  | { type: 'file'; properties?: FileProperties }
  | { type: 'table'; properties?: TableProperties };

export type AlertKind = 'error' | 'info' | 'success' | 'warning';

export interface HeadingProperties {
  level: 1 | 2 | 3 | 4 | 5 | 6;
}

export interface ListProperties {
  ordered: boolean;
}

export interface AlertProperties {
  variant: AlertKind;
  title?: LocalizedText;
}

/** An uploaded file, by its uuid, or one linked by its address. */
export interface MediaSource {
  uuid?: string;
  url?: string;
}

/** A file with the ones to show instead in other languages, such as a screenshot of O3 in French. */
export interface LocalizedMedia extends MediaSource {
  /** By language, such as "fr" or "pt-BR". */
  languages?: Record<string, MediaSource>;
}

export interface MediaProperties extends LocalizedMedia {
  alt?: LocalizedText;
  caption?: LocalizedText;
  /** WebVTT files that a video or audio player offers as captions, at most one per language. */
  captionFiles?: CaptionFile[];
}

export interface CaptionFile {
  /** A two-letter language, such as "fr". */
  language: string;
  uuid: string;
}

/** A file for students to open or download, such as a PDF, uploaded through the training media endpoint. */
export interface FileProperties extends LocalizedMedia {
  /** Without it, students see the file name. */
  title?: LocalizedText;
}

export interface TableProperties {
  headers: LocalizedText[];
  rows: LocalizedText[][];
  caption?: LocalizedText;
}
