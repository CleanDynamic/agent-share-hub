import "@testing-library/jest-dom";

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// jsdom ships Blob without arrayBuffer/text, which the platform has had for
// years. NS-P20 sniffs a dropped file's first four bytes to tell an archive
// from text, so without these the intake tests exercise a path no browser runs.
for (const [name, read] of [
  ["arrayBuffer", (buffer: ArrayBuffer) => buffer],
  ["text", (buffer: ArrayBuffer) => new TextDecoder().decode(buffer)],
] as const) {
  if (typeof (Blob.prototype as unknown as Record<string, unknown>)[name] !== "function") {
    Object.defineProperty(Blob.prototype, name, {
      configurable: true,
      writable: true,
      value(this: Blob) {
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(read(reader.result as ArrayBuffer));
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(this);
        });
      },
    });
  }
}

/* jsdom 20 has no PointerEvent, so `fireEvent.pointerDown(el, { button: 0 })` made a plain Event that lost `button`, `ctrlKey` and the rest,
   and a Radix menu (which opens on a left-button pointer down) never opened. A MouseEvent carries those fields; this adds the pointer ones. */
if (typeof window !== "undefined" && typeof (window as unknown as { PointerEvent?: unknown }).PointerEvent === "undefined") {
  class PointerEventStandIn extends MouseEvent {
    pointerId: number;
    pointerType: string;
    isPrimary: boolean;
    width: number;
    height: number;
    pressure: number;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 0;
      this.pointerType = init.pointerType ?? "";
      this.isPrimary = init.isPrimary ?? false;
      this.width = init.width ?? 1;
      this.height = init.height ?? 1;
      this.pressure = init.pressure ?? 0;
    }
  }
  Object.defineProperty(window, "PointerEvent", { configurable: true, writable: true, value: PointerEventStandIn });
}
