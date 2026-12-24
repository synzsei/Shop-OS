/** Loads a page afresh, so that nothing kept in the browser from before signing in or out can be seen after. */
export function startAfreshAt(path: '/' | '/sell') {
  window.location.assign(path)
}
