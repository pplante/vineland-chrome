export default defineContentScript({
  matches: ['https://qosa.pearsonassessments.com/*'],
  main() {
    console.log('[Vineland Helper] content script active');

    let nextClickTimer: ReturnType<typeof setTimeout> | null = null;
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

    function getAnswerInputs(): HTMLInputElement[] {
      const radios = document.querySelectorAll<HTMLInputElement>(
        'mat-radio-group input.mdc-radio__native-control',
      );
      if (radios.length > 0) return Array.from(radios);
      // Conners-style single-select rendered as checkboxes. Estimated boxes
      // live inside form-matrix, so exclude those.
      const all = document.querySelectorAll<HTMLInputElement>(
        'form-checkbox input.mdc-checkbox__native-control',
      );
      return Array.from(all).filter((el) => !el.closest('form-matrix'));
    }

    function selectAnswer(index: number): boolean {
      const inputs = getAnswerInputs();
      const target = inputs[index];
      if (!target) return false;
      if (target.checked) return true;
      const isCheckbox = target.type.toLowerCase() === 'checkbox';
      if (isCheckbox) {
        for (const el of inputs) {
          if (el !== target && el.checked) el.click();
        }
      }
      if (!target.checked) target.click();
      return true;
    }

    const HINT_MARKER = 'data-vineland-hint';

    function addHint(host: HTMLElement, key: number): void {
      if (host.querySelector(`[${HINT_MARKER}]`)) return;
      const hint = document.createElement('div');
      hint.setAttribute(HINT_MARKER, '');
      hint.textContent = String(key);
      hint.style.cssText = [
        'text-align:center',
        'font-size:11px',
        'font-weight:600',
        'color:#666',
        'margin-top:2px',
        'pointer-events:none',
        'user-select:none',
      ].join(';');
      host.appendChild(hint);
    }

    function renderHints(): void {
      const radioBtns = document.querySelectorAll<HTMLElement>(
        'mat-radio-group mat-radio-button',
      );
      radioBtns.forEach((btn, i) => {
        if (i + 1 > 9) return;
        addHint(btn, i + 1);
      });
      // Hints for checkbox answers (radios are covered above). Matched
      // by index to survive DOM nesting.
      if (radioBtns.length === 0) {
        const inputs = getAnswerInputs();
        inputs.slice(0, 9).forEach((input, i) => {
          const host = input.closest('mat-checkbox') as HTMLElement | null;
          if (host) addHint(host, i + 1);
        });
      }
    }

    function getEstimatedCheckbox(): HTMLInputElement | null {
      return document.querySelector(
        'form-matrix form-checkbox input.mdc-checkbox__native-control',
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
      if (document.querySelector('mat-radio-group') !== null) return true;
      return getAnswerInputs().length > 0;
    }

    function isSectionBreak(): boolean {
      return !hasQuestion();
    }

    function computePageState(): string {
      const radioGroup = document.querySelector('mat-radio-group');
      const firstAnswer = getAnswerInputs()[0];
      // data-qid sits on the mat-checkbox wrapper, not the input.
      const answerQid =
        firstAnswer?.closest('mat-checkbox')?.getAttribute('data-qid') ??
        firstAnswer?.getAttribute('data-qid') ??
        '';
      const qid = radioGroup?.getAttribute('data-qid') ?? answerQid;
      const matrixId =
        document.querySelector('form-matrix')?.id ?? '';
      return `${hasQuestion()}:${qid}:${matrixId}`;
    }

    function cancelNextClick(): void {
      if (nextClickTimer !== null) {
        clearTimeout(nextClickTimer);
        nextClickTimer = null;
      }
    }

    function scheduleNextClick(): void {
      cancelNextClick();
      nextClickTimer = setTimeout(() => {
        nextClickTimer = null;
        getNextButton()?.click();
      }, 400);
    }

    function onKeydown(e: KeyboardEvent): void {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTextInput(document.activeElement)) return;

      const key = e.key.toLowerCase();

      if (key >= '1' && key <= '9') {
        if (selectAnswer(Number(key) - 1)) {
          e.preventDefault();
          scheduleNextClick();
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
      cancelNextClick();
      const state = computePageState();
      if (state === lastPageState) return;
      lastPageState = state;

      if (isSectionBreak()) {
        getNextButton()?.focus();
      } else {
        renderHints();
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
