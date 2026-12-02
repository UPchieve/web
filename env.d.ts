/// <reference types="vite-svg-loader" />
/// <reference types="vite/client" />

// Screen Capture API types
declare global {
  interface ImportMetaEnv {
    readonly NODE_ENV?: string
    readonly SUBWAY_CUSTOM_VOLUNTEER_PARTNER_ORGS?: string
    readonly VUE_APP_MAIN_WEBSITE_URL: string
    readonly VUE_APP_SERVER_ROOT: string
    readonly VUE_APP_ROOT: string
    readonly VUE_APP_WEBSOCKET_ADDRESS: string
    readonly VUE_APP_MAIN_WEBSOCKET_ROOT: string
    readonly VUE_APP_ZWIBBLER_COLLAB_SERVER_ROOT?: string
    readonly VUE_APP_ZWIBBLER_URL: string
    readonly VUE_APP_POSTHOG_TOKEN: string
    readonly VUE_APP_GLEAP_SDK_KEY?: string
    readonly VUE_APP_DEVTOOLS?: string
    readonly VUE_APP_GOOGLE_RECAPTCHA_KEY: string
    readonly VUE_APP_LANGFUSE_PUBLIC_KEY?: string
    readonly VUE_APP_LANGFUSE_BASEURL?: string
    readonly VUE_APP_PARTNER_KEYS_THAT_REQUIRE_PHOTO_ID?: string
  }

  interface Navigator {
    msSaveBlob?: (blob: Blob, defaultName?: string) => boolean
  }

  interface CaptureController {
    setFocusBehavior(focusBehavior: 'focus-capturing-application' | 'no-focus-change'): void;
  }

  interface DisplayMediaStreamOptions {
    controller?: CaptureController;
  }

  var CaptureController: {
    prototype: CaptureController;
    new(): CaptureController;
  };
}

export {};
