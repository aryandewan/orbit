const apps = /Instagram|Barcelona|FBA[NV]\/|FB_IAB|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|; wv\)/;

/**
 * Whether a page is open inside another app, such as Instagram. Google turns
 * sign-in away there ("disallowed_useragent").
 */
export const isInsideApp = (userAgent: string) => apps.test(userAgent);
