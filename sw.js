
const C='courses-v19';

self.addEventListener('install',e=>
    e.waitUntil(caches.open(C).then(c=>c.addAll([
        './',
        'index.html',
        'style.css',
        'app.js?v=19',
        'theme.js',
        'catalogue.json',
        'manifest.json',
        'icon-192.png',
        'icon-512.png'
    ])))
);

self.addEventListener('fetch',e=>{
    if(new URL(e.request.url).origin===location.origin
        &&e.request.method==='GET')
        e.respondWith(
            fetch(e.request).catch(()=>caches.match(e.request))
        )
});

self.addEventListener('install',()=>self.skipWaiting());

self.addEventListener('activate',e=>
    e.waitUntil(Promise.all([
        self.clients.claim(),
        caches.keys().then(keys=>Promise.all(
            keys.filter(k=>k.startsWith('courses-v')&&k!==C)
                .map(k=>caches.delete(k))
        ))
    ]))
);
