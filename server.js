// Сервер игры chilsity: раздаёт игру и пересылает данные между игроками
const http = require('http'), fs = require('fs'), path = require('path');
const { WebSocketServer } = require('ws');
const web = http.createServer((req, res) => {
  fs.readFile(path.join(__dirname, 'chilsity.html'), (err, data) => {
    if (err) { res.writeHead(404); return res.end('chilsity.html not found'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(data);
  });
});
const rooms = new Map(); // имя комнаты -> Map(id, socket)
const send = (ws, m) => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); };
let nextId = 1;
new WebSocketServer({ server: web, maxPayload: 64 * 1024 }).on('connection', (ws, req) => {
  const name = new URL(req.url, 'http://x').searchParams.get('room');
  if (!/^server-[1-4]$/.test(name)) return ws.close();
  const room = rooms.get(name) || rooms.set(name, new Map()).get(name);
  if (room.size >= 16) return ws.close();
  const id = 'p' + Date.now().toString(36) + nextId++;
  room.set(id, ws);
  // первый в комнате управляет зверями
  const boss = () => { const first = room.keys().next().value; room.forEach(s => send(s, { boss: first })); };
  send(ws, { me: id }); boss();
  ws.alive = true; ws.on('pong', () => ws.alive = true);
  ws.on('error', () => {});
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    if (m.ping != null) return send(ws, { pong: m.ping });
    if (!m.g) return;
    // медленному игроку не копим очередь
    room.forEach((s, other) => { if (other !== id && s.bufferedAmount < 3000) send(s, { id, g: m.g }); });
  });
  ws.on('close', () => { room.delete(id); room.forEach(s => send(s, { id, bye: 1 })); boss(); });
  all.add(ws); ws.on('close', () => all.delete(ws));
});
const all = new Set();
setInterval(() => all.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 15000);
web.listen(process.env.PORT || 3000, () => console.log('Сервер запущен'));
