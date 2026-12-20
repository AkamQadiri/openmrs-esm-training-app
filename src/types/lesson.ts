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

/** A media block shows either a file uploaded through the training media endpoint, by uuid, or an external URL. */
export interface MediaProperties {
  uuid?: string;
  url?: string;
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
export interface FileProperties {
  uuid?: string;
  /** Without it, students see the file name. */
  title?: LocalizedText;
}

export interface TableProperties {
  headers: LocalizedText[];
  rows: LocalizedText[][];
  caption?: LocalizedText;
}
