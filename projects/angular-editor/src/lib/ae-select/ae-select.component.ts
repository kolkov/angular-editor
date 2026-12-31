import {
  Component,
  ElementRef,
  EventEmitter,
  forwardRef,
  HostBinding,
  HostListener,
  inject,
  Input,
  OnInit,
  Output,
  Renderer2,
  ViewChild,
} from '@angular/core';
import {ControlValueAccessor, NG_VALUE_ACCESSOR} from '@angular/forms';
import {isDefined} from '../utils';

let nextListId = 0;

export interface SelectOption {
  label: string;
  value: string;
}

@Component({
    selector: 'ae-select',
    templateUrl: './ae-select.component.html',
    styleUrls: ['./ae-select.component.scss'],
    //encapsulation: ViewEncapsulation.None,
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => AeSelectComponent),
            multi: true,
        }
    ],
    standalone: false
})
export class AeSelectComponent implements OnInit, ControlValueAccessor {
  @Input() options: SelectOption[] = [];
  @Input() ariaLabel = 'Select';
  readonly listId = 'ae-picker-' + nextListId++;
  // eslint-disable-next-line @angular-eslint/no-input-rename
  @Input('hidden') isHidden: boolean = false;

  selectedOption!: SelectOption;
  disabled = false;
  optionId = 0;

  get label(): string {
    return this.selectedOption && Object.prototype.hasOwnProperty.call(this.selectedOption, 'label') ? this.selectedOption.label : 'Select';
  }

  opened = false;

  get value(): string {
    return this.selectedOption.value;
  }

  @HostBinding('style.display') hidden = 'inline-block';

  // eslint-disable-next-line @angular-eslint/no-output-native, @angular-eslint/no-output-rename
  @Output('change') changeEvent = new EventEmitter();

  @ViewChild('labelButton', {static: true}) labelButton!: ElementRef;

  private elRef = inject(ElementRef);
  private r = inject(Renderer2);

  ngOnInit() {
    this.selectedOption = this.options[0];
    if (isDefined(this.isHidden) && this.isHidden) {
      this.hide();
    }
  }

  hide() {
    this.hidden = 'none';
  }

  optionSelect(option: SelectOption, event: MouseEvent | KeyboardEvent) {
    if (this.disabled || !option || ('buttons' in event && event.buttons !== 1)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.setValue(option.value);
    this.onChange(this.selectedOption.value);
    this.changeEvent.emit(this.selectedOption.value);
    this.onTouched();
    this.opened = false;
  }

  toggleOpen(event: MouseEvent) {
    if (this.disabled) {
      return;
    }
    if (this.opened) {
      this.close();
    } else {
      this.optionId = Math.max(0, this.options.findIndex(item => item.value === this.selectedOption?.value));
      this.opened = true;
    }
  }

  @HostListener('document:click', ['$event'])
  onClick($event: MouseEvent) {
    if (!this.elRef.nativeElement.contains($event.target)) {
      this.close();
    }
  }

  close() {
    this.opened = false;
  }

  get isOpen(): boolean {
    return this.opened;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  writeValue(value: any) {
    if (!value || typeof value !== 'string') {
      return;
    }
    this.setValue(value);
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setValue(value: any) {
    let index = 0;
    const selectedEl = this.options.find((el, i) => {
      index = i;
      return el.value === value;
    });
    if (selectedEl) {
      this.selectedOption = selectedEl;
      this.optionId = index;
    }
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onChange: any = () => {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  onTouched: any = () => {};

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerOnChange(fn: any) {
    this.onChange = fn;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerOnTouched(fn: any) {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.labelButton.nativeElement.disabled = isDisabled;
    const div = this.labelButton.nativeElement;
    const action = isDisabled ? 'addClass' : 'removeClass';
    this.r[action](div, 'disabled');
    this.disabled = isDisabled;
  }

  @HostListener('keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent) {
    if (!this.opened || this.disabled || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    switch (event.key) {
      case 'ArrowDown':
        if (this.optionId < this.options.length - 1) {
          this.optionId++;
        }
        break;
      case 'ArrowUp':
        if (this.optionId > 0) {
          this.optionId--;
        }
        break;
      case 'Home':
        this.optionId = 0;
        break;
      case 'End':
        this.optionId = Math.max(0, this.options.length - 1);
        break;
      case ' ':
      case 'Enter':
        this.optionSelect(this.options[this.optionId], event);
        return;
      case 'Tab':
        this.close();
        return;
      case 'Escape':
        this.close();
        break;
      default:
        return;
    }
    event.preventDefault();
    event.stopPropagation();
    // Focus stays on the combobox, so the browser won't scroll the option for us.
    if (this.opened) {
      const list = this.elRef.nativeElement.querySelector('.ae-picker-options');
      list.children[this.optionId]?.scrollIntoView?.({block: 'nearest'});
    }
  }
}
