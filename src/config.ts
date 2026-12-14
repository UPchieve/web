interface Config {
  mainWebsiteUrl: string
  serverRoot: string
  appRoot: string
  socketAddress: string
  websocketRoot: string
  zwibblerCollabServerRoot: string
  zwibblerUrl: string
  posthogToken: string
  gleapSdkKey: string | undefined
  devtools: string | undefined
  nodeEnv: string | undefined
  customVolunteerPartnerOrgs: string[]
  googleRecaptchaKey: string
  langfusePublicKey: string | undefined
  langfuseBaseUrl: string | undefined
  partnerKeysThatRequirePhotoId: string[]
  coachCircleCommunity: string
  nths: {
    presidentCircleCommunity: string
    membersOnlyCircleCommunity: string
  }
}

const config: Config = {
  mainWebsiteUrl: import.meta.env.VUE_APP_MAIN_WEBSITE_URL,
  serverRoot: import.meta.env.VUE_APP_SERVER_ROOT,
  appRoot: import.meta.env.VUE_APP_ROOT,
  socketAddress: import.meta.env.VUE_APP_WEBSOCKET_ADDRESS,
  websocketRoot: import.meta.env.VUE_APP_MAIN_WEBSOCKET_ROOT,
  zwibblerCollabServerRoot:
    import.meta.env.VUE_APP_ZWIBBLER_COLLAB_SERVER_ROOT ||
    `${import.meta.env.VUE_APP_MAIN_WEBSOCKET_ROOT}/graffiti`,
  zwibblerUrl: import.meta.env.VUE_APP_ZWIBBLER_URL,
  posthogToken: import.meta.env.VUE_APP_POSTHOG_TOKEN,
  gleapSdkKey: import.meta.env.VUE_APP_GLEAP_SDK_KEY,
  devtools: import.meta.env.VUE_APP_DEVTOOLS,
  nodeEnv: import.meta.env.NODE_ENV,
  customVolunteerPartnerOrgs: (
    import.meta.env.SUBWAY_CUSTOM_VOLUNTEER_PARTNER_ORGS || 'bogus'
  ).split(','),
  googleRecaptchaKey: import.meta.env.VUE_APP_GOOGLE_RECAPTCHA_KEY,
  langfusePublicKey: import.meta.env.VUE_APP_LANGFUSE_PUBLIC_KEY,
  langfuseBaseUrl: import.meta.env.VUE_APP_LANGFUSE_BASEURL,
  partnerKeysThatRequirePhotoId: (
    import.meta.env.VUE_APP_PARTNER_KEYS_THAT_REQUIRE_PHOTO_ID || ''
  ).split(','),
  coachCircleCommunity:
    'https://upchieve-coach-community.circle.so/join?invitation_token=20929743c5bb3d92b5b78cf914b0c362dc0e2846-06a2b8a3-597a-448d-bfc8-8c45427c37b4', // betterleaks:allow
  nths: {
    presidentCircleCommunity:
      'https://upchieve-coach-community.circle.so/join?invitation_token=c0540e4ef459d5ba80d725363ed1ca422d66128c-519f02f3-e383-4689-b32a-4775442e5fe6', // betterleaks:allow
    membersOnlyCircleCommunity:
      'https://upchieve-coach-community.circle.so/join?invitation_token=b87ccd893a90fdf6e51d41445c599f4c1e1494c0-832e2990-a047-4247-ac5a-063f3eacf5fb', // betterleaks:allow
  },
}

export default config
