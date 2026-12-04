// Serves the ANIN site (the /anin folder) at the root of anin.heaveventures.com.
// All other hosts fall through to the normal static site, except that the old
// heaveventures.com/anin/* paths redirect to the subdomain, and the old
// heaveventures.com/slush26 page redirects to the Slush event on ANIN.

const ANIN_HOST = 'anin.heaveventures.com';
const MAIN_HOSTS = ['heaveventures.com', 'www.heaveventures.com'];

export async function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const host = url.hostname.toLowerCase();

  if (host === ANIN_HOST) {
    let path = url.pathname;

    // Pretty URLs: /events.html -> /events, /index.html -> /
    if (path.endsWith('.html')) {
      path = path.slice(0, -5);
      if (path.endsWith('/index')) path = path.slice(0, -5);
      return Response.redirect(url.origin + (path || '/') + url.search, 308);
    }

    // Earlier misspelling of the Vaasa event URL.
    if (path === '/events/vasaa27') return Response.redirect(url.origin + '/events/vaasa27' + url.search, 301);

    const target = new URL(url);
    target.pathname = '/anin' + (path === '/' ? '/' : path);
    const res = await env.ASSETS.fetch(new Request(target.toString(), request));

    // Never leak the internal /anin prefix through redirects.
    const loc = res.headers.get('Location');
    if (res.status >= 300 && res.status < 400 && loc) {
      const l = new URL(loc, url);
      if (l.pathname === '/anin' || l.pathname.startsWith('/anin/')) {
        l.pathname = l.pathname.slice('/anin'.length) || '/';
      }
      l.protocol = url.protocol;
      l.host = url.host;
      return Response.redirect(l.toString(), res.status);
    }
    return res;
  }

  if (MAIN_HOSTS.includes(host) && (url.pathname === '/anin' || url.pathname.startsWith('/anin/'))) {
    const rest = (url.pathname.slice('/anin'.length) || '/').replace(/\.html$/, '').replace(/\/index$/, '/');
    return Response.redirect('https://' + ANIN_HOST + rest + url.search, 301);
  }

  // The former Slush 2026 page now lives under ANIN.
  if (MAIN_HOSTS.includes(host) && (url.pathname === '/slush26' || url.pathname.startsWith('/slush26/'))) {
    return Response.redirect('https://' + ANIN_HOST + '/events#slush-2026', 301);
  }

  return next();
}
