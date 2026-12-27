export const PAGES_APP = "Pages app preview";
export const BROWSER_APP = "Published Pages app";

// The titled frame is the trusted runner. The app itself runs in its nested frame.
export function runningApp(page, title) {
  return page.frameLocator(`iframe[title="${title}"]`).frameLocator("iframe");
}
