// Cloudflare Worker: MCP (Streamable HTTP) <-> RMation app
export default {
  async fetch(req, env) {
    const m = new URL(req.url).pathname.match(/^\/(mcp|app)\/([a-f0-9]{32,64})(\/poll|\/result)?$/);
    if (!m) return new Response('Not found', { status: 404 });
    return env.ROOM.get(env.ROOM.idFromName(m[2])).fetch(req);
  }
};
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const str = { type: 'string' }, num = { type: 'number' }, vec = { type: 'array', items: num, minItems: 3, maxItems: 3 };
const tool = (name, description, properties = {}, required = []) => ({ name, description, inputSchema: { type: 'object', properties, required } });
const TOOLS = [
  { ...tool('get_scene', 'Rig joints, keyframes, effects, objects and the available preset/effect names. Call first. Animation is 30 fps; rotations are degrees; character faces -Z, +X is its right.'), annotations: { readOnlyHint: true } },
  tool('set_keyframes', 'Add or replace keyframes', { length: num, keys: { type: 'array', items: { type: 'object', properties: { frame: num, joint: str, rotation: vec, position: vec }, required: ['frame', 'joint'] } } }, ['keys']),
  tool('delete_keyframes', 'Delete one keyframe, or every keyframe if frame and joint are omitted', { frame: num, joint: str }),
  tool('apply_preset', 'Replace the animation with a preset', { name: str }, ['name']),
  tool('add_effect', 'Add an SFX or VFX marker', { frame: num, name: str, joint: str }, ['frame', 'name', 'joint']),
  tool('add_object', 'Insert Part, Ball, Cylinder, Wedge or PointLight, optionally attached to a joint', { kind: str, joint: str, position: vec, size: vec, color: str }, ['kind']),
  tool('playback', 'Play or pause, or jump to a frame', { playing: { type: 'boolean' }, frame: num }),
  tool('load_avatar', 'Load a Roblox avatar by username', { username: str }, ['username'])
];
export class Room {
  constructor() { this.queue = []; this.pending = new Map(); this.seen = 0; this.wake = null; }
  async fetch(req) {
    const path = new URL(req.url).pathname;
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (path.startsWith('/app/')) {
      this.seen = Date.now();
      if (path.endsWith('/result')) { const r = await req.json(); this.pending.get(r.id)?.(r); return json({}); }
      if (!this.queue.length) await new Promise(ok => { this.wake = ok; setTimeout(ok, 20000); });
      return json(this.queue.shift() || {});
    }
    if (req.method !== 'POST') return new Response(null, { status: 405, headers: cors });
    const msg = await req.json().catch(() => null);
    if (!msg) return json({ error: 'bad JSON' }, 400);
    if (msg.id === undefined) return new Response(null, { status: 202, headers: cors });
    const ok = result => json({ jsonrpc: '2.0', id: msg.id, result });
    if (msg.method === 'initialize') return ok({ protocolVersion: msg.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'RMation', version: '1.0' } });
    if (msg.method === 'ping') return ok({});
    if (msg.method === 'tools/list') return ok({ tools: TOOLS });
    if (msg.method !== 'tools/call') return json({ jsonrpc: '2.0', id: msg.id, error: { code: -32601, message: 'Unknown method' } });
    const reply = (text, isError = false) => ok({ content: [{ type: 'text', text }], isError });
    if (Date.now() - this.seen > 30000) return reply('RMation is not connected. Open the app and tap AI > Connect.', true);
    const id = crypto.randomUUID();
    const done = new Promise(res => { this.pending.set(id, res); setTimeout(() => res({ error: 'The app did not answer in time' }), 25000); });
    this.queue.push({ id, name: msg.params.name, args: msg.params.arguments || {} }); this.wake?.();
    const r = await done; this.pending.delete(id);
    return reply(r.error || JSON.stringify(r.result), !!r.error);
  }
}
