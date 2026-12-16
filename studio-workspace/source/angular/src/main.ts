import {
  afterNextRender, Component, computed, DestroyRef, ElementRef, inject, Injector, signal, viewChild,
} from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import report from '../../shared/pilot-report.json';
import { invoiceView } from '../../shared/invoice-view.mjs';
import { nok } from '../../shared/money.mjs';
import { panelBridge } from '../../shared/protocol.mjs';
import { readHandoff, compareHandoff, handoffSchedule } from '../../shared/handoff.mjs';

const desk = readHandoff(location.hash, new URLSearchParams(location.search).has('desk'));
window.addEventListener('hashchange', () => location.reload());
const staffViewer = document.querySelector('meta[name="comparison-runtime"]')?.getAttribute('content') === 'staff';
const embedded = window.parent !== window && new URLSearchParams(location.search).get('embedded') === '1';

@Component({
  selector: 'timbre-invoice',
  templateUrl: './panel.html',
})
class InvoicePanel {
  readonly desk = desk;
  readonly embedded = embedded;
  readonly staffViewer = staffViewer;
  readonly schedule = desk.record ? handoffSchedule(desk.record) : null;
  readonly comparisonResult = desk.record ? compareHandoff(desk.record) : null;
  readonly bookings = desk.record || desk.error ? [] : report.bookings;
  readonly id = signal<string | null>(embedded ? null : (this.bookings[0]?.booking_id ?? null));
  readonly simulated = signal(false);
  readonly view = computed(() => invoiceView(report, this.id(), this.simulated()));
  readonly nok = nok;
  private readonly injector = inject(Injector);
  private readonly comparison = viewChild<ElementRef<HTMLHeadingElement>>('comparison');
  private bridge?: ReturnType<typeof panelBridge>;

  constructor() {
    const component = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => {
      const main = component.nativeElement.querySelector('main');
      if (main) this.bridge = panelBridge(main, (id: string) => this.select(id));
    });
    inject(DestroyRef).onDestroy(() => this.bridge?.close());
  }

  amountDifference(invoice: number, booking: number) {
    const delta = invoice - booking;
    return `The invoice is ${nok(Math.abs(delta))} ${delta > 0 ? 'above' : 'below'} the booking amount.`;
  }

  selectDirect(id: string, source: HTMLButtonElement) {
    const moveFocus = document.activeElement === source;
    if (!this.select(id)) return;
    this.bridge?.select(id);
    if (!moveFocus) return;

    // The selection button leaves the DOM when the comparison renders.
    afterNextRender({ write: () => {
      const focused = document.activeElement;
      if (this.id() === id && document.hasFocus() && (focused === source || focused === document.body)) {
        this.comparison()?.nativeElement.focus();
      }
    } }, { injector: this.injector });
  }

  private select(id: string) {
    if (!this.bookings.some(row => row.booking_id === id)) return false;
    if (this.id() !== id) this.simulated.set(false);
    this.id.set(id);
    return true;
  }
}

bootstrapApplication(InvoicePanel).catch(error => console.error('Invoice panel failed to start.', error));

