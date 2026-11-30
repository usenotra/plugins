export const themeEditorUrl = (shop: string, apiKey: string) =>
  `https://${shop}/admin/themes/current/editor?context=apps&activateAppId=${apiKey}/notra-tracker`;
