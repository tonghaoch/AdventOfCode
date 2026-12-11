export function solve(input, part) {
  let product = 1n;
  for (const block of input.trim().split(/\r?\n\s*\n/)) {
    const rows = block.trim().split(/\r?\n/);
    product *= BigInt(+part === 2 ? broadcast(rows) : individual(rows));
  }
  return product;
}
function individual(rows) {
  const width = rows[0].length, source = rows.length * width, sink = source + 1;
  const graph = Array.from({length: sink + 1}, () => []);
  function link(a, b, cost, capacity) {
    const forward = {to:b, cost, capacity}, back = {to:a, cost:-cost, capacity:0};
    forward.reverse = back; back.reverse = forward;
    graph[a].push(forward); graph[b].push(back);
  }
  let robots = 0;
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < width; x++) {
    const tile = rows[y][x], id = y * width + x;
    if (tile === '#') continue;
    if (tile === '@') { link(source,id,0,1); robots++; }
    if (tile === 'S') link(id,sink,0,1);
    if (x && rows[y][x-1] !== '#') { link(id,id-1,1,Infinity); link(id-1,id,1,Infinity); }
    if (y && rows[y-1][x] !== '#') { link(id,id-width,1,Infinity); link(id-width,id,1,Infinity); }
  }
  let total = 0;
  while (robots--) {
    const distance = new Float64Array(sink+1).fill(Infinity), previous = [], queued = new Uint8Array(sink+1), queue = [source];
    distance[source] = 0;
    for (let i=0; i<queue.length; i++) {
      const node = queue[i]; queued[node] = 0;
      if (node === sink) continue;
      for (const edge of graph[node]) {
        const next = edge.to, value = distance[node]+edge.cost;
        if (!edge.capacity || value >= distance[next]) continue;
        distance[next] = value; previous[next] = edge;
        if (!queued[next]) { queued[next]=1; queue.push(next); }
      }
    }
    total += distance[sink];
    for (let node=sink; node!==source;) {
      const edge=previous[node]; edge.capacity--; edge.reverse.capacity++; node=edge.reverse.to;
    }
  }
  return total;
}
function broadcast(rows) {
  const grid = rows.join('#'), width = rows[0].length+1, steps = [-width,width,-1,1];
  const open = p => grid[p] && grid[p] !== '#';
  const starts = [], rooms = [], occupied = new Set();
  for (let i=0; i<grid.length; i++) if (grid[i]==='@') starts.push(i);
  for (const start of starts) {
    if (occupied.has(start)) return shared(grid, starts, steps, open);
    const cells=[start], ids=new Map([[start,0]]), moves=[], goals=[];
    for (let i=0;i<cells.length;i++) {
      const p=cells[i]; occupied.add(p);
      if (grid[p]==='S') goals.push(i);
      moves.push(steps.map(step=>{
        const q=p+step;
        if (!open(q)) return i;
        if (!ids.has(q)) { ids.set(q,cells.length); cells.push(q); }
        return ids.get(q);
      }));
    }
    const size=cells.length, back=Array.from({length:size},()=>[[],[],[],[]]);
    moves.forEach((row,p)=>row.forEach((q,d)=>back[q][d].push(p)));
    rooms.push({size,moves,back,goals});
  }
  const count=rooms.length, all=rooms.map((_,i)=>i), volume=ids=>ids.reduce((n,i)=>n*rooms[i].size,1);
  function pattern(ids) {
    const group=ids.map(i=>rooms[i]), size=volume(ids), distance=new Int32Array(size).fill(-1), queue=new Int32Array(size);
    let tail=0, depth=0, direction=0;
    const pos=new Int32Array(ids.length);
    function expand(i,key,initial) {
      if (i===group.length) {
        if (distance[key]<0) { distance[key]=depth; queue[tail++]=key; }
        return;
      }
      const room=group[i], base=key*room.size;
      for (const p of initial ? room.goals : room.back[pos[i]][direction]) expand(i+1,base+p,initial);
    }
    expand(0,0,true);
    for (let head=0;head<tail;head++) {
      let key=queue[head]; depth=distance[key]+1;
      if (ids.length===count && key===0) break;
      for (let i=group.length-1;i>=0;i--) { pos[i]=key%group[i].size; key=Math.floor(key/group[i].size); }
      for (direction=0;direction<4;direction++) expand(0,0,false);
    }
    return {ids,distance};
  }
  if (volume(all)<=1000000) return pattern(all).distance[0];
  const sets=[], triples=[];
  for (let i=0;i<count;i++) {
    sets.push([i]);
    for (let j=i+1;j<count;j++) {
      if (volume([i,j])<=1000000) sets.push([i,j]);
      for (let k=j+1;k<count;k++) if (volume([i,j,k])<=500000) triples.push([i,j,k]);
    }
  }
  let budget=4000000;
  for (const ids of triples.sort((a,b)=>volume(a)-volume(b))) {
    if (volume(ids)>budget) break;
    budget-=volume(ids); sets.push(ids);
  }
  const tables=sets.filter(a=>!sets.some(b=>a.length<b.length && a.every(i=>b.includes(i)))).map(pattern);
  function estimate(pos) {
    let h=0;
    for (const {ids,distance} of tables) {
      let key=0;
      for (const i of ids) key=key*rooms[i].size+pos[i];
      if (distance[key]<0) return Infinity;
      h=Math.max(h,distance[key]);
    }
    return h;
  }
  const numeric=Number.isSafeInteger(volume(all));
  const encode=pos=>numeric ? pos.reduce((key,p,i)=>key*rooms[i].size+p,0) : pos.join(',');
  const initial=all.map(()=>0), seen=new Map([[encode(initial),0]]), buckets=[];
  const first=estimate(initial); buckets[first]=[[initial,0]];
  for (let f=first; f<buckets.length; f++) {
    const bucket=buckets[f];
    while (bucket?.length) {
      const [pos,g]=bucket.pop();
      if (g!==seen.get(encode(pos))) continue;
      if (g===f) return g;
      for (let d=0;d<4;d++) {
        const next=pos.map((p,i)=>rooms[i].moves[p][d]), key=encode(next), cost=g+1;
        if ((seen.get(key)??Infinity)<=cost) continue;
        const rank=cost+estimate(next);
        if (rank===Infinity) continue;
        seen.set(key,cost); (buckets[rank]??=[]).push([next,cost]);
      }
    }
  }
  throw Error('No route');
}
function shared(grid, starts, steps, open) {
  let layer=[starts]; const seen=new Set([starts.join(',')]);
  for (let depth=0;layer.length;depth++) {
    const next=[];
    for (const state of layer) {
      if (state.every(p=>grid[p]==='S')) return depth;
      for (const step of steps) {
        const blocked=new Set(), moved=[];
        for (const p of step>0 ? [...state].reverse() : state) {
          const q=p+step, target=open(q)&&!blocked.has(q)?q:p;
          blocked.add(target); moved.push(target);
        }
        moved.sort((a,b)=>a-b); const key=moved.join(',');
        if (!seen.has(key)) { seen.add(key); next.push(moved); }
      }
    }
    layer=next;
  }
  throw Error('No route');
}