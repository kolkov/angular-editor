
import {
  AfterViewInit,
  Attribute,
  ChangeDetectorRef,
  Component,
  ContentChild,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostBinding,
  HostListener,
  inject,
  Input,
  OnDestroy,
  OnInit,
  Output,
  Renderer2,
  TemplateRef,
  ViewChild,
  ViewEncapsulation,
  DOCUMENT
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {AeToolbarComponent} from '../ae-toolbar/ae-toolbar.component';
import {AngularEditorService} from '../angular-editor.service';
import {AE_SANITIZER, AE_MARKDOWN_CONVERTER, AngularEditorConfig, angularEditorConfig} from '../config';
import type {MarkdownConverter} from '../config';
import {isDefined} from '../utils';

@Component({
    selector: 'angular-editor',
    templateUrl: './angular-editor.component.html',
    styleUrls: ['./angular-editor.component.scss'],
    encapsulation: ViewEncapsulation.None,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => AngularEditorComponent),
            multi: true
        },
        AngularEditorService
    ],
    standalone: false
})
export class AngularEditorComponent implements OnInit, ControlValueAccessor, AfterViewInit, OnDestroy {

  private onChange: ((value: string) => void) | undefined;
  private onTouched: (() => void) | undefined;

  modeVisual = true;
  showPlaceholder = false;
  disabled = false;
  focused = false;
  touched = false;
  changed = false;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  focusInstance: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  blurInstance: any;

  @Input() id = '';

  @Input() config: AngularEditorConfig = angularEditorConfig;

  private pendingValue: string | undefined;
  private viewInitialized = false;
  @Input() placeholder = '';
  @Input() tabIndex: number | null = null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @Output() html: EventEmitter<any> = new EventEmitter<any>();

  @ViewChild('editor', {static: true}) textArea!: ElementRef;
  @ViewChild('editorWrapper', {static: true}) editorWrapper!: ElementRef;
  @ViewChild('editorToolbar') editorToolbar!: AeToolbarComponent;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  @ContentChild("customButtons") customButtonsTemplateRef?: TemplateRef<any>;
  executeCommandFn = this.executeCommand.bind(this);

  @Output() viewMode = new EventEmitter<boolean>();

  /** emits `blur` event when focused out from the textarea */
    // eslint-disable-next-line @angular-eslint/no-output-native, @angular-eslint/no-output-rename
  @Output('blur') blurEvent: EventEmitter<FocusEvent> = new EventEmitter<FocusEvent>();

  /** emits `focus` event when focused in to the textarea */
    // eslint-disable-next-line @angular-eslint/no-output-rename, @angular-eslint/no-output-native
  @Output('focus') focusEvent: EventEmitter<FocusEvent> = new EventEmitter<FocusEvent>();

  @HostBinding('attr.tabindex') tabindex = -1;

  @HostListener('focus')
  onFocus() {
    this.focus();
  }

  private r = inject(Renderer2);
  private editorService = inject(AngularEditorService);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private doc: any = inject(DOCUMENT);
  private sanitizeFn = inject(AE_SANITIZER);
  private markdownConverter: MarkdownConverter | null = inject(AE_MARKDOWN_CONVERTER, {optional: true});
  private cdRef = inject(ChangeDetectorRef);

  @Output() contentChanged = new EventEmitter<{html: string; markdown?: string; text: string}>();

  private get isMarkdownOutput(): boolean {
    return this.config.outputFormat === 'markdown' && this.markdownConverter !== null;
  }

  private sanitizeHtml(html: string): string {
    if (this.config.sanitize === false) {
      return html;
    }
    return this.sanitizeFn(html);
  }

  getHtml(): string {
    return this.textArea.nativeElement.innerHTML;
  }

  getMarkdown(): string {
    if (!this.markdownConverter) {
      throw new Error('AE_MARKDOWN_CONVERTER must be provided to use getMarkdown(). Import provideMarkdownConverter() from @kolkov/angular-editor/markdown.');
    }
    const html = this.sanitizeHtml(this.textArea.nativeElement.innerHTML);
    return this.markdownConverter.toMarkdown(html);
  }

  constructor(
    @Attribute('tabindex') defaultTabIndex: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    @Attribute('autofocus') private autoFocus: any
  ) {
    const parsedTabIndex = Number(defaultTabIndex);
    this.tabIndex = (parsedTabIndex || parsedTabIndex === 0) ? parsedTabIndex : null;
  }

  ngOnInit() {
    this.config.toolbarPosition = this.config.toolbarPosition ? this.config.toolbarPosition : angularEditorConfig.toolbarPosition;
    if (this.config.outputFormat === 'markdown' && !this.markdownConverter) {
      throw new Error(
        'outputFormat "markdown" requires AE_MARKDOWN_CONVERTER. ' +
        'Import provideMarkdownConverter() from @kolkov/angular-editor/markdown.'
      );
    }
  }

  ngAfterViewInit() {
    this.viewInitialized = true;
    if (this.pendingValue !== undefined) {
      this.applyValue(this.pendingValue);
      this.pendingValue = undefined;
    }
    if (isDefined(this.autoFocus)) {
      this.focus();
    }
  }

  onPaste(event: ClipboardEvent): string | undefined {
    if (this.config.rawPaste) {
      event.preventDefault();
      const text = event.clipboardData?.getData('text/plain') ?? '';
      document.execCommand('insertHTML', false, text);
      return text;
    }

    const shouldPasteMarkdown = this.config.pasteMarkdown ?? this.isMarkdownOutput;
    if (shouldPasteMarkdown && this.markdownConverter) {
      const html = event.clipboardData?.getData('text/html') ?? '';
      const text = event.clipboardData?.getData('text/plain') ?? '';
      if (!html && text) {
        event.preventDefault();
        const converted = this.markdownConverter.toHtml(text);
        document.execCommand('insertHTML', false, converted);
        return converted;
      }
    }

    return undefined;
  }

  /**
   * Executed command from editor header buttons
   * @param command string from triggerCommand
   * @param value
   */
  executeCommand(command: string, value?: string) {
    const fromToolbar = this.editorToolbar.contains(this.doc.activeElement);
    this.focus();
    const selection = this.editorService.savedSelection;
    if (fromToolbar && this.modeVisual && selection &&
        this.textArea.nativeElement.contains(selection.commonAncestorContainer)) {
      this.editorService.restoreSelection();
    }
    if (command === 'focus') {
      return;
    }
    if (command === 'toggleEditorMode') {
      this.toggleEditorMode(this.modeVisual);
      return;
    }
    if (command !== '') {
      if (command === 'clear') {
        this.editorService.removeSelectedElements(this.getCustomTags());
        this.onContentChange(this.textArea.nativeElement);
      } else if (command === 'default') {
        this.editorService.removeSelectedElements('h1,h2,h3,h4,h5,h6,p,pre');
        this.onContentChange(this.textArea.nativeElement);
      } else {
        this.editorService.executeCommand(command, value);
      }
    }
    this.exec();
  }

  protected onToolbarKey(shortcut?: Event) {
    // WebKit clears the selection before blur when a button receives focus.
    this.editorService.saveSelection();
    if (shortcut) {
      this.editorToolbar.focusToolbar(shortcut);
    }
  }

  /**
   * focus event
   */
  onTextAreaFocus(event: FocusEvent): void {
    if (this.focused) {
      event.stopPropagation();
      return;
    }
    this.focused = true;
    this.focusEvent.emit(event);
    if (!this.touched || !this.changed) {
      this.editorService.executeInNextQueueIteration(() => {
        this.configure();
        this.touched = true;
      });
    }
  }

  /**
   * @description fires when cursor leaves textarea
   */
  public onTextAreaMouseOut(event: MouseEvent): void {
    this.editorService.saveSelection();
  }

  /**
   * blur event
   */
  onTextAreaBlur(event: FocusEvent) {
    const toToolbar = this.editorToolbar.contains(event.relatedTarget);
    if (toToolbar) {
      this.editorService.saveSelection();
    } else {
      this.editorService.executeInNextQueueIteration(this.editorService.saveSelection);
    }

    if (typeof this.onTouched === 'function') {
      (this.onTouched)();
    }

    if (event.relatedTarget !== null && !toToolbar) {
      this.blurEvent.emit(event);
      this.focused = false;
    }
  }

  protected onToolbarFocusOut(event: FocusEvent) {
    const next = event.relatedTarget;
    if (this.focused && next instanceof Node && !this.editorToolbar.contains(next) &&
        !this.editorWrapper.nativeElement.contains(next)) {
      this.blurEvent.emit(event);
      this.focused = false;
    }
  }

  /**
   *  focus the text area when the editor is focused
   */
  focus() {
    if (this.modeVisual) {
      this.textArea.nativeElement.focus();
    } else {
      const sourceText = this.doc.getElementById('sourceText' + this.id);
      sourceText.focus();
      this.focused = true;
    }
  }

  /**
   * Executed from the contenteditable section while the input property changes
   * @param element html element from contenteditable
   */
  onContentChange(element: HTMLElement): void {
    let html: string = this.modeVisual ? element.innerHTML : element.innerText;
    if ((!html || html === '<br>')) {
      html = '';
    }
    if (typeof this.onChange === 'function') {
      const sanitized = this.sanitizeHtml(html);
      const output = this.isMarkdownOutput
        ? this.markdownConverter!.toMarkdown(sanitized)
        : sanitized;
      (this.onChange)(output);

      if (this.contentChanged.observed) {
        const event: {html: string; markdown?: string; text: string} = {
          html: sanitized,
          text: element.innerText,
        };
        if (this.markdownConverter) {
          event.markdown = this.isMarkdownOutput
            ? output
            : this.markdownConverter.toMarkdown(sanitized);
        }
        this.contentChanged.emit(event);
      }

      if ((!html) !== this.showPlaceholder) {
        this.togglePlaceholder(this.showPlaceholder);
      }
    }
    this.changed = true;
  }

  /**
   * Set the function to be called
   * when the control receives a change event.
   *
   * @param fn a function
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerOnChange(fn: any): void {
    this.onChange = (e: string) => (e === '<br>' ? fn('') : fn(e));
  }

  /**
   * Set the function to be called
   * when the control receives a touch event.
   *
   * @param fn a function
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  /**
   * Write a new value to the element.
   *
   * @param value value to be executed when there is a change in contenteditable
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  writeValue(value: any): void {
    if (!this.viewInitialized) {
      this.pendingValue = value;
      return;
    }
    this.applyValue(value);
  }

  private applyValue(value: any): void {
    if ((!value || value === '<br>' || value === '') !== this.showPlaceholder) {
      this.togglePlaceholder(this.showPlaceholder);
    }

    if (value === undefined || value === '' || value === '<br>') {
      value = null;
    }

    if (value && this.isMarkdownOutput) {
      value = this.markdownConverter!.toHtml(value);
    }

    this.refreshView(value);
  }

  /**
   * refresh view/HTML of the editor
   *
   * @param value html string from the editor
   */
  refreshView(value: string): void {
    const normalizedValue = value === null ? '' : value;
    this.r.setProperty(this.textArea.nativeElement, 'innerHTML', this.sanitizeHtml(normalizedValue));

    return;
  }

  /**
   * toggles placeholder based on input string
   *
   * @param value A HTML string from the editor
   */
  togglePlaceholder(value: boolean): void {
    if (!value) {
      this.r.addClass(this.editorWrapper.nativeElement, 'show-placeholder');
      this.showPlaceholder = true;

    } else {
      this.r.removeClass(this.editorWrapper.nativeElement, 'show-placeholder');
      this.showPlaceholder = false;
    }
  }

  /**
   * Implements disabled state for this element
   *
   * @param isDisabled Disabled flag
   */
  setDisabledState(isDisabled: boolean): void {
    const div = this.textArea.nativeElement;
    const action = isDisabled ? 'addClass' : 'removeClass';
    this.r[action](div, 'disabled');
    this.disabled = isDisabled;
  }

  /**
   * toggles editor mode based on bToSource bool
   *
   * @param bToSource A boolean value from the editor
   */
  toggleEditorMode(bToSource: boolean) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let oContent: any;
    const editableElement = this.textArea.nativeElement;

    if (bToSource) {
      let sourceText: string;
      if (this.isMarkdownOutput) {
        sourceText = this.markdownConverter!.toMarkdown(
          this.sanitizeHtml(editableElement.innerHTML)
        );
      } else {
        sourceText = editableElement.innerHTML;
      }

      oContent = this.r.createText(sourceText);
      this.r.setProperty(editableElement, 'innerHTML', '');
      this.r.setProperty(editableElement, 'contentEditable', false);

      const oPre = this.r.createElement('pre');
      this.r.setStyle(oPre, 'margin', '0');
      this.r.setStyle(oPre, 'outline', 'none');

      const oCode = this.r.createElement('code');
      this.r.setProperty(oCode, 'id', 'sourceText' + this.id);
      this.r.setStyle(oCode, 'display', 'block');
      this.r.setStyle(oCode, 'white-space', 'pre-wrap');
      this.r.setStyle(oCode, 'word-break', 'keep-all');
      this.r.setStyle(oCode, 'outline', 'none');
      this.r.setStyle(oCode, 'margin', '0');
      this.r.setStyle(oCode, 'background-color', this.isMarkdownOutput ? '#e8f5e9' : '#fff5b9');
      this.r.setProperty(oCode, 'contentEditable', true);
      this.r.appendChild(oCode, oContent);
      this.focusInstance = this.r.listen(oCode, 'focus', (event) => this.onTextAreaFocus(event));
      this.blurInstance = this.r.listen(oCode, 'blur', (event) => this.onTextAreaBlur(event));
      this.r.appendChild(oPre, oCode);
      this.r.appendChild(editableElement, oPre);

      this.doc.execCommand('defaultParagraphSeparator', false, 'div');

      this.modeVisual = false;
      this.viewMode.emit(false);
      oCode.focus();
    } else {
      const sourceContent = editableElement.innerText;

      if (this.isMarkdownOutput) {
        const html = this.markdownConverter!.toHtml(sourceContent);
        this.r.setProperty(editableElement, 'innerHTML', this.sanitizeHtml(html));
      } else {
        const sanitized = this.sanitizeHtml(sourceContent);
        this.r.setProperty(editableElement, 'innerHTML', sanitized);
      }

      this.r.setProperty(editableElement, 'contentEditable', true);
      this.modeVisual = true;
      this.viewMode.emit(true);
      this.onContentChange(editableElement);
      editableElement.focus();
    }
    this.editorToolbar.setEditorMode(!this.modeVisual);
  }

  /**
   * toggles editor buttons when cursor moved or positioning
   *
   * Send a node array from the contentEditable of the editor
   */
  exec() {
    let userSelection;
    if (this.doc.getSelection) {
      userSelection = this.doc.getSelection();
      this.editorService.executeInNextQueueIteration(this.editorService.saveSelection);
    }

    let a = userSelection?.focusNode;
    const els: Node[] = [];
    while (a && a.id !== 'editor') {
      els.unshift(a);
      a = a.parentNode;
    }

    this.editorService.detectFormattingState(els, this.config.customClasses);
  }

  private configure() {
    this.editorService.uploadUrl = this.config.uploadUrl ?? '';
    this.editorService.uploadWithCredentials = this.config.uploadWithCredentials ?? false;
    if (this.config.defaultParagraphSeparator) {
      this.editorService.setDefaultParagraphSeparator(this.config.defaultParagraphSeparator);
    }
    if (this.config.defaultFontName) {
      this.editorService.setFontName(this.config.defaultFontName);
    }
    if (this.config.defaultFontSize) {
      this.editorService.setFontSize(this.config.defaultFontSize);
    }
  }

  getFonts() {
    const fonts = this.config.fonts ? this.config.fonts : (angularEditorConfig.fonts ?? []);
    return fonts.map(x => {
      return {label: x.name, value: x.name};
    });
  }

  getCustomTags() {
    const tags = ['span'];
    (this.config.customClasses ?? []).forEach(x => {
      if (x.tag !== undefined) {
        if (!tags.includes(x.tag)) {
          tags.push(x.tag);
        }
      }
    });
    return tags.join(',');
  }

  ngOnDestroy() {
    if (this.blurInstance) {
      this.blurInstance();
    }
    if (this.focusInstance) {
      this.focusInstance();
    }
  }

  filterStyles(html: string): string {
    html = html.replace('position: fixed;', '');
    return html;
  }
}
