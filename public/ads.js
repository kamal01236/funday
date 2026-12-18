// Google AdSense side rails. Does nothing unless the server set ADSENSE_CLIENT (it adds the meta tags).
// Only on wide screens, and only when the page was opened on the home screen, so a room code
// in the address (/ABCDE) is not sent to Google with the first ad request.
const client = document.querySelector('meta[name="ads-client"]')?.content;
const slots = (document.querySelector('meta[name="ads-slots"]')?.content || '').split(',');
if (client && location.pathname === '/' && matchMedia('(min-width: 1440px)').matches) {
  window.fundayAds = true; // app.js then enters rooms with a full page load, so no ad script sees /CODE
  const s = document.createElement('script');
  s.async = true; s.crossOrigin = 'anonymous';
  s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
  document.head.append(s);
  ['left', 'right'].forEach((side, i) => {
    if (!slots[i]) return;
    const rail = document.createElement('aside');
    rail.className = `ad-rail ${side}`; rail.setAttribute('aria-label', 'Advertisement');
    const ins = document.createElement('ins');
    ins.className = 'adsbygoogle'; ins.dataset.adClient = client; ins.dataset.adSlot = slots[i];
    rail.append(ins); document.body.append(rail);
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  });
}
