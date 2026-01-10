// Type definitions for VirtualKeyboard API
// Reference: https://developer.mozilla.org/en-US/docs/Web/API/VirtualKeyboard_API

interface VirtualKeyboard extends EventTarget {
  overlaysContent: boolean;
  boundingRect: DOMRect;
  show(): void;
  hide(): void;
  addEventListener(
    type: 'geometrychange',
    listener: (this: VirtualKeyboard, ev: Event) => void,
    options?: boolean | AddEventListenerOptions
  ): void;
  removeEventListener(
    type: 'geometrychange',
    listener: (this: VirtualKeyboard, ev: Event) => void,
    options?: boolean | EventListenerOptions
  ): void;
}

interface Navigator {
  virtualKeyboard?: VirtualKeyboard;
}

