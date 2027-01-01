import { inject, InjectionToken, Provider, SecurityContext } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { UploadResponse } from './angular-editor.service';
import { HttpEvent } from '@angular/common/http';
import { Observable } from 'rxjs';

export type AeSanitizeFn = (html: string) => string;

export const AE_SANITIZER = new InjectionToken<AeSanitizeFn>('AE_SANITIZER', {
  providedIn: 'root',
  factory: () => {
    const domSanitizer = inject(DomSanitizer);
    return (html: string) => domSanitizer.sanitize(SecurityContext.HTML, html) ?? '';
  },
});

export function provideEditorSanitizer(sanitizeFn: AeSanitizeFn): Provider {
  return { provide: AE_SANITIZER, useValue: sanitizeFn };
}

/**
 * Custom class configuration for applying styles to selected content.
 *
 * @example
 * // Basic usage (inline span)
 * { name: 'Red Text', class: 'text-red' }
 *
 * // Block-level class (applies to each paragraph)
 * { name: 'Highlight', class: 'highlight', mode: 'block' }
 *
 * // Auto mode (smart detection)
 * { name: 'Quote', class: 'quote', mode: 'auto', tag: 'div' }
 */
export interface CustomClass {
  /** Display name shown in dropdown */
  name: string;
  /** CSS class to apply */
  class: string;
  /** HTML tag to use for wrapping (default: 'span') */
  tag?: string;
  /**
   * Application mode:
   * - 'inline': Always wrap selection in a single element (legacy behavior)
   * - 'block': Apply class to each block element in selection
   * - 'auto': Smart detection - inline for single block, block for multiple (default)
   */
  mode?: 'inline' | 'block' | 'auto';
}

export interface Font {
  name: string;
  class: string;
}

export interface EditorFormattingState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeThrough: boolean;
  subscript: boolean;
  superscript: boolean;
  justifyLeft: boolean;
  justifyCenter: boolean;
  justifyRight: boolean;
  justifyFull: boolean;
  insertUnorderedList: boolean;
  insertOrderedList: boolean;
  indent: boolean;
  link: boolean;
  block: string;
  fontName: string;
  fontSize: string;
  foreColor: string;
  backColor: string;
  linkSelected: boolean;
  customClassId: string;
}

export const DEFAULT_FORMATTING_STATE: EditorFormattingState = {
  bold: false,
  italic: false,
  underline: false,
  strikeThrough: false,
  subscript: false,
  superscript: false,
  justifyLeft: false,
  justifyCenter: false,
  justifyRight: false,
  justifyFull: false,
  insertUnorderedList: false,
  insertOrderedList: false,
  indent: false,
  link: false,
  block: 'default',
  fontName: '',
  fontSize: '3',
  foreColor: '',
  backColor: '',
  linkSelected: false,
  customClassId: '-1',
};

export const TOGGLE_COMMANDS = [
  'bold', 'italic', 'underline', 'strikeThrough',
  'subscript', 'superscript',
  'justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull',
  'insertUnorderedList', 'insertOrderedList',
] as const;

export const BLOCK_TAGS = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'P', 'PRE', 'DIV'];

export interface AngularEditorConfig {
  editable?: boolean;
  spellcheck?: boolean;
  height?: 'auto' | string;
  minHeight?: '0' | string;
  maxHeight?: 'auto' | string;
  width?: 'auto' | string;
  minWidth?: '0' | string;
  translate?: 'yes' | 'now' | string;
  enableToolbar?: boolean;
  showToolbar?: boolean;
  placeholder?: string;
  defaultParagraphSeparator?: string;
  defaultFontName?: string;
  defaultFontSize?: '1' | '2' | '3' | '4' | '5' | '6' | '7' | string;
  uploadUrl?: string;
  upload?: (file: File) => Observable<HttpEvent<UploadResponse>>;
  uploadWithCredentials?: boolean;
  fonts?: Font[];
  customClasses?: CustomClass[];
  sanitize?: boolean;
  toolbarPosition?: 'top' | 'bottom';
  outline?: boolean;
  toolbarHiddenButtons?: string[][];
  rawPaste?: boolean;
  textDirection?: 'ltr' | 'rtl' | 'auto';
  outputFormat?: 'html' | 'markdown';
  pasteMarkdown?: boolean;
  stopPropagationOnEditorMouseDown?: boolean;
}

export interface MarkdownConverter {
  toMarkdown(html: string): string;
  toHtml(markdown: string): string;
}

export const AE_MARKDOWN_CONVERTER = new InjectionToken<MarkdownConverter>(
  'AE_MARKDOWN_CONVERTER'
);

export const angularEditorConfig: AngularEditorConfig = {
  editable: true,
  spellcheck: true,
  height: 'auto',
  minHeight: '0',
  maxHeight: 'auto',
  width: 'auto',
  minWidth: '0',
  translate: 'yes',
  enableToolbar: true,
  showToolbar: true,
  placeholder: 'Enter text here...',
  defaultParagraphSeparator: '',
  defaultFontName: '',
  defaultFontSize: '',
  fonts: [
    {class: 'arial', name: 'Arial'},
    {class: 'times-new-roman', name: 'Times New Roman'},
    {class: 'calibri', name: 'Calibri'},
    {class: 'comic-sans-ms', name: 'Comic Sans MS'}
  ],
  uploadUrl: 'v1/image',
  uploadWithCredentials: false,
  sanitize: true,
  toolbarPosition: 'top',
  stopPropagationOnEditorMouseDown: false,
  outline: true,
  /*toolbarHiddenButtons: [
    ['bold', 'italic', 'underline', 'strikeThrough', 'superscript', 'subscript'],
    ['heading', 'fontName', 'fontSize', 'color'],
    ['justifyLeft', 'justifyCenter', 'justifyRight', 'justifyFull', 'indent', 'outdent'],
    ['cut', 'copy', 'delete', 'removeFormat', 'undo', 'redo'],
    ['paragraph', 'blockquote', 'removeBlockquote', 'horizontalLine', 'orderedList', 'unorderedList'],
    ['link', 'unlink', 'image', 'video']
  ]*/
};
