import {
  computed,
  effect,
  Injectable,
  OnDestroy,
  OnInit,
  signal,
} from "@angular/core";
import { toObservable } from "@angular/core/rxjs-interop";
import {
  debounceTime,
  distinctUntilChanged,
  fromEvent,
  map,
  Observable,
  Subject,
  Subscription,
  tap,
  throttleTime,
} from "rxjs";

@Injectable()
export class ScrollService implements OnDestroy {
  private readonly _threshold = 100;
  private _isBottomSub?: Subscription;
  private _shouldShowButtonSub?: Subscription;

  private _el?: HTMLElement; //chatView
  private _contentEl?: HTMLElement; //chatContent

  private _resizeObserver!: ResizeObserver;

  private _isBottomWS = signal<boolean>(true);
  private _hasScrollBarWS = signal<boolean>(false);
  private _showScrollBottomBtnWS = signal<boolean>(false);

  isBottomSignal = this._isBottomWS.asReadonly();
  hasScrollBarSignal = this._hasScrollBarWS.asReadonly();
  // 合併為 signal 的組合邏輯
  shouldShowButtonSignal = computed(() => {
    const isBottom = this.isBottomSignal();
    const hasScrollBar = this.hasScrollBarSignal();
    // console.log("isBottom:", isBottom, "hasScrollBar:", hasScrollBar);
    return !isBottom && hasScrollBar;
  });

  showScrollBottomBtnSignal = this._showScrollBottomBtnWS.asReadonly();

  constructor() {
    if (!!this._shouldShowButtonSub) this._shouldShowButtonSub.unsubscribe();
    this._shouldShowButtonSub = toObservable(this.shouldShowButtonSignal)
      .pipe(
        distinctUntilChanged(), // 僅在值變化時才觸發
        debounceTime(200)
      )
      .subscribe((show) => {
        // console.log("shouldShowButtonSignal changed:", show);
        this._showScrollBottomBtnWS.set(show);
      });
  }

  private _isBottom$(el: HTMLElement): Observable<boolean> {
    return fromEvent(el, "scroll").pipe(
      // tap(() => console.log("Scroll event detected")),
      // throttleTime(50),
      map(() => this.isAtBottom(el)),
      distinctUntilChanged()
    );
  }

  private _hasScrollbarResizeObserver(el: HTMLElement) {
    if (!!this._resizeObserver) this._resizeObserver.disconnect();
    this._resizeObserver = new ResizeObserver(() => {
      if (!this._contentEl || !this._el) return;
      const hasVerticalScrollbar =
        this._contentEl.scrollHeight > this._el.clientHeight;
      // console.log("垂直滾輪是否出現：", hasVerticalScrollbar);
      this._hasScrollBarWS.set(hasVerticalScrollbar);
    });

    this._resizeObserver.observe(el);
  }

  setEl(el: HTMLElement) {
    this._el = el;
    if (this._isBottomSub) this._isBottomSub.unsubscribe();
    this._isBottomSub = this._isBottom$(el).subscribe((isBottom) => {
      // const isBottom = this.isAtBottom(el);
      // console.log("isBottom:", isBottom);
      this._isBottomWS.set(isBottom);
    });
  }

  watchScrollContent(el: HTMLElement): void {
    this._contentEl = el;
    this._hasScrollbarResizeObserver(el);
  }

  isAtBottom(el: HTMLElement): boolean {
    return el.scrollHeight - el.scrollTop - el.clientHeight < this._threshold;
  }

  scrollToBottom(el: HTMLElement): void {
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }

  ngOnDestroy(): void {
    if (this._isBottomSub) this._isBottomSub.unsubscribe();
    if (!!this._shouldShowButtonSub) this._shouldShowButtonSub.unsubscribe();
    if (!!this._resizeObserver) this._resizeObserver.disconnect();
  }
}
