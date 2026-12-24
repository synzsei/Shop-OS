/** Loads a page afresh, so that nothing this tab kept from before signing in, signing out or registering can be seen. */
export function startAfreshAt(path: '/' | '/sell') {
  window.location.assign(path)
}
