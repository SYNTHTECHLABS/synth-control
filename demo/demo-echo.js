#!/usr/bin/env node
'use strict';
// Neutraler Demo-Dienst: Echo. Keine Abhängigkeiten.
const http = require('http');
const PORT = Number(process.env.PORT || 39002);
http.createServer((req, res) => {
  let body = '';
  req.on('data', d => { body += d; if (body.length > 10000) req.destroy(); });
  req.on('end', () => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ service: 'demo-echo', method: req.method, path: req.url, youSent: body.slice(0, 500), pid: process.pid }));
  });
}).listen(PORT, '127.0.0.1', () => console.log('demo-echo on ' + PORT));
