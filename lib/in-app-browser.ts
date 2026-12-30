const apps = /Instagram|Barcelona|FBA[NV]\/|FB_IAB|TikTok|musical_ly|BytedanceWebview|Snapchat|LinkedInApp|; wv\)/;

/**
 * Whether a page is open inside another app, such as Instagram. Google turns
 * sign-in away there ("disallowed_useragent").
 */
export const isInsideApp = (userAgent: string) => apps.test(userAgent);

/** A script that hides one element inside other apps, before anything is painted. */
export const hideInsideApps = (id: string) => `if(${apps}.test(navigator.userAgent))document.getElementById(${JSON.stringify(id)}).hidden=true`;
