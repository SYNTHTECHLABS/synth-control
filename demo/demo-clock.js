#!/usr/bin/env node
'use strict';
// Neutraler Demo-Dienst: HTTP-Uhr. Keine Abhängigkeiten.
const http = require('http');
const PORT = Number(process.env.PORT || 39001);
http.createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ service: 'demo-clock', now: new Date().toISOString(), pid: process.pid }));
}).listen(PORT, '127.0.0.1', () => console.log('demo-clock on ' + PORT));
