export default defineContentScript({
  matches: ['https://example.com/*'],
  main() {
    console.log('[Vineland Helper] content script active');

    let focusNextTimer: ReturnType<typeof setTimeout> | null = null;
    let lastPageState = '';
    let navDebounce: ReturnType<typeof setTimeout> | null = null;

    const TEXT_INPUT_TYPES = new Set([
      'text',
      'search',
      'url',
      'email',
      'password',
      'tel',
      'number',
    ]);

    function isTextInput(el: Element | null): boolean {
      if (!(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      if (el.tagName === 'TEXTAREA') return true;
      if (el.tagName === 'INPUT') {
        return TEXT_INPUT_TYPES.has((el as HTMLInputElement).type.toLowerCase());
      }
      return false;
    }

    function getRadioByValue(value: string): HTMLInputElement | null {
      return document.querySelector(
        `mat-radio-group input.mdc-radio__native-control[value="${value}"]`,
      );
    }

    function selectRadio(value: '0' | '1' | '2'): boolean {
      const input = getRadioByValue(value);
      if (!input) return false;
      if (!input.checked) input.click();
      return true;
    }

    function getEstimatedCheckbox(): HTMLInputElement | null {
      return document.querySelector(
        'form-checkbox input.mdc-checkbox__native-control',
      );
    }

    function toggleEstimated(): boolean {
      const cb = getEstimatedCheckbox();
      if (!cb) return false;
      cb.click();
      return true;
    }

    function findNavButton(direction: 'next' | 'back'): HTMLButtonElement | null {
      const arrows = direction === 'next' ? '>>' : '<<';
      const buttons = document.querySelectorAll<HTMLButtonElement>(
        'psn-item-content button.mat-mdc-raised-button',
      );
      for (const btn of buttons) {
        if (btn.textContent && btn.textContent.includes(arrows)) return btn;
      }
      if (buttons.length === 0) return null;
      return direction === 'next'
        ? buttons[buttons.length - 1]
        : buttons[0];
    }

    const getNextButton = () => findNavButton('next');
    const getBackButton = () => findNavButton('back');

    function hasQuestion(): boolean {
      return document.querySelector('mat-radio-group') !== null;
    }

    function isSectionBreak(): boolean {
      return !hasQuestion();
    }

    function computePageState(): string {
      const radioGroup = document.querySelector('mat-radio-group');
      const qid = radioGroup?.getAttribute('data-qid') ?? '';
      const matrixId =
        document.querySelector('form-matrix')?.id ?? '';
      return `${hasQuestion()}:${qid}:${matrixId}`;
    }

    function cancelFocusNext(): void {
      if (focusNextTimer !== null) {
        clearTimeout(focusNextTimer);
        focusNextTimer = null;
      }
    }

    function scheduleFocusNext(): void {
      cancelFocusNext();
      focusNextTimer = setTimeout(() => {
        focusNextTimer = null;
        getNextButton()?.focus();
      }, 400);
    }

    function onKeydown(e: KeyboardEvent): void {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTextInput(document.activeElement)) return;

      const key = e.key.toLowerCase();

      if (key === '0' || key === '1' || key === '2') {
        if (selectRadio(key)) {
          e.preventDefault();
          scheduleFocusNext();
        }
        return;
      }

      if (key === 'e') {
        if (toggleEstimated()) e.preventDefault();
        return;
      }

      if (key === 'n') {
        const btn = getNextButton();
        if (btn) {
          e.preventDefault();
          btn.click();
        }
        return;
      }

      if (key === 'b') {
        const btn = getBackButton();
        if (btn) {
          e.preventDefault();
          btn.click();
        }
        return;
      }
    }

    function handleNavigation(): void {
      cancelFocusNext();
      const state = computePageState();
      if (state === lastPageState) return;
      lastPageState = state;

      if (isSectionBreak()) {
        getNextButton()?.focus();
      }
    }

    function onMutation(): void {
      if (navDebounce !== null) clearTimeout(navDebounce);
      navDebounce = setTimeout(() => {
        navDebounce = null;
        handleNavigation();
      }, 250);
    }

    document.addEventListener('keydown', onKeydown, true);

    const observer = new MutationObserver(onMutation);
    observer.observe(document.body, { childList: true, subtree: true });

    handleNavigation();
  },
});
