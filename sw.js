'use strict';
const CACHE='divine-game-shell-account-v505',PREFIX='divine-game-shell-',ROOT=new URL('./',self.location.href);
const ASSETS=['manifest.webmanifest','icon-192.png','icon-512.png'].map(p=>new URL(p,ROOT).href);
const OFFLINE='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Divine Game</title><body style="background:#111817;color:#e7e5d7;font:16px system-ui;padding:2rem"><h1>The Divine Game</h1><p>An internet connection is required to verify your account and load your latest save. Your saved game is not deleted.</p><button onclick="location.reload()">Reconnect</button></body></html>';
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(PREFIX)&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 const req=e.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==ROOT.origin||!u.pathname.startsWith(ROOT.pathname))return;
 if(req.mode==='navigate'){e.respondWith((async()=>{try{return await fetch(req,{cache:'no-store'})}catch{return new Response(OFFLINE,{status:503,headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store'}})}})());return}
 if(ASSETS.includes(u.href)){e.respondWith((async()=>{try{const res=await fetch(req,{cache:'no-store'});if(res.ok){try{const c=await caches.open(CACHE);await c.put(req,res.clone())}catch{}}return res}catch{return await caches.match(req)||Response.error()}})())}
});