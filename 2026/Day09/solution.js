export function solve(input, part) {
  const rows = input.trim().split(/\r?\n/), h = rows.length, w = rows[0].length, n = w*h, stride = w+1;
  const shapes = [5,10,6,12,3,9], costs = [2,3,5,7,11,13], symbols = '|-F7LJ';
  const board = new Int8Array(n), steps = [-w,1,w,-1];
  function neighbor(i,d) {
    if (d===1 && i%w===w-1 || d===3 && i%w===0) return -1;
    return i+steps[d];
  }
  const queue=[];
  for(let i=0;i<n;i++) {
    const c=rows[Math.floor(i/w)][i%w]; board[i]=c==='#'?0:c==='.'?-1:shapes[symbols.indexOf(c)];
    if(board[i]<0) queue.push(i);
  }
  while(queue.length) {
    const i=queue.pop(); if(board[i]>=0) continue;
    let must=0, may=0;
    for(let d=0;d<4;d++) {
      const b=board[neighbor(i,d)];
      if(b<0) may|=1<<d; else if(b & (1<<(d^2))) must|=1<<d;
    }
    const mask=shapes.includes(must)?must:may|must;
    if(!shapes.includes(mask)) continue;
    board[i]=mask;
    for(let d=0;d<4;d++) {const j=neighbor(i,d); if(board[j]<0) queue.push(j);}
  }
  function score() {
    let sum=0n;
    for(let i=0;i<n;i++) if(board[i]>0) sum+=BigInt(costs[shapes.indexOf(board[i])]*(1+Math.floor(i/w)+1000*(i%w)));
    return sum;
  }
  if(+part===1) return score();
  const faceCount=stride*(h+1), parent=new Int32Array(faceCount).fill(-1), parity=new Uint8Array(faceCount);
  function root(i) {
    const p=parent[i]; if(p<0) return i;
    const r=root(p); parity[i]^=parity[p]; return parent[i]=r;
  }
  function join(a,b,value) {
    let u=root(a),v=root(b); if(u===v) return false;
    value^=parity[a]^parity[b]; if(parent[u]>parent[v]) [u,v]=[v,u];
    parent[u]+=parent[v]; parent[v]=u; parity[v]=value; return true;
  }
  for(let x=0;x<=w;x++) {join(0,x,0);join(0,h*stride+x,0);}
  for(let y=0;y<=h;y++) {join(0,y*stride,0);join(0,y*stride+w,0);}
  const corners=i=>{const a=i+Math.floor(i/w);return [a,a+1,a+stride+1,a+stride];};
  let count=0;
  for(let i=0;i<n;i++) {
    if(board[i]!==0) count++;
    if(board[i]<0) continue;
    const f=corners(i); for(let d=0;d<4;d++) join(f[d],f[(d+1)%4],board[i]>>d&1);
  }
  const pairs=[[0,1],[1,2],[2,3],[3,0],[0,2],[1,3]];
  const patterns=shapes.map(m=>m|(((m^(m>>1))&1)<<4)|((((m>>1)^(m>>2))&1)<<5));
  const group=new Int32Array(n);
  function leader(i) {while(group[i]>=0) {if(group[group[i]]>=0) group[i]=group[group[i]]; i=group[i];}return i;}
  function link(i,j) {let a=leader(i),b=leader(j); if(a===b)return; if(group[a]>group[b])[a,b]=[b,a];group[a]+=group[b];group[b]=a;}
  let changed=true;
  while(changed) {
    changed=false; group.fill(-1);
    for(let i=0;i<n;i++) {
      const f=corners(i);
      if(board[i]<0) {
        let known=0, value=0;
        for(let k=0;k<6;k++) {const [a,b]=pairs[k]; if(root(f[a])===root(f[b])) {known|=1<<k;value|=(parity[f[a]]^parity[f[b]])<<k;}}
        let any=0,all=63; for(const p of patterns) if((p&known)===value) {any|=p;all&=p;}
        if(any===all) board[i]=all&15;
        for(let k=0;k<6;k++) if(!((known|any^all)&(1<<k))) {const [a,b]=pairs[k]; if(join(f[a],f[b],all>>k&1)) changed=true;}
      }
      for(let d=1;d<=2;d++) if(root(f[d])===root(f[d+1]) && parity[f[d]]!==parity[f[d+1]]) link(i,i+steps[d]);
    }
    for(let i=0;i<n;i++) if(board[i]<0) {
      const f=corners(i), a=leader(i); if(-group[a]===count) continue;
      for(let d=1;d<=2;d++) if(root(f[d])!==root(f[d+1]) && leader(i+steps[d])===a) {join(f[d],f[d+1],0);changed=true;}
    }
  }
  if(!board.includes(-1)) return score();
  let vars=1; const keys=new Map(),edges=new Int32Array(4*n);
  for(let i=0;i<n;i++) {
    const f=corners(i);
    for(let d=0;d<4;d++) {
      const a=f[d],b=f[(d+1)%4],u=root(a),v=root(b),flip=parity[a]^parity[b];
      let lit=flip?1:-1;
      if(u!==v) {const key=Math.min(u,v)+','+Math.max(u,v); if(!keys.has(key)) keys.set(key,++vars);lit=keys.get(key)*(flip?-1:1);}
      edges[4*i+d]=lit;
    }
  }
  const value=new Int8Array(vars+1),phase=new Int8Array(vars+1),level=new Int32Array(vars+1),reason=Array(vars+1),trail=[],limits=[];
  const watches=Array.from({length:2*vars+2},()=>[]), index=l=>2*Math.abs(l)+(l<0), val=l=>l>0?value[l]:-value[-l];
  const heap=[0],pos=new Int32Array(vars+1),activity=new Float64Array(vars+1);
  let increment=1, head=0;
  function rise(v,k) {while(k>1 && activity[heap[k>>1]]<activity[v]) {heap[k]=heap[k>>1];pos[heap[k]]=k;k>>=1;}heap[k]=v;pos[v]=k;}
  function insert(v) {if(!pos[v]) rise(v,heap.length);}
  function take() {const v=heap[1],last=heap.pop();pos[v]=0;if(heap.length>1){let k=1;while(2*k<heap.length){let j=2*k;if(j+1<heap.length && activity[heap[j+1]]>activity[heap[j]])j++;if(activity[last]>=activity[heap[j]])break;heap[k]=heap[j];pos[heap[k]]=k;k=j;}heap[k]=last;pos[last]=k;}return v;}
  for(let v=2;v<=vars;v++) insert(v);
  function assign(l,c) {const v=Math.abs(l);value[v]=phase[v]=l>0?1:-1;level[v]=limits.length;reason[v]=c;trail.push(l);}
  assign(1,null);
  function attach(c) {if(c.length>1){watches[index(c[0])].push(c);watches[index(c[1])].push(c);}}
  function add(raw) {const set=new Set();for(const l of raw){if(val(l)>0||set.has(-l))return;if(!val(l))set.add(l);}const c=[...set];if(!c.length)throw Error('No circuit');if(c.length===1)assign(c[0],null);else attach(c);}
  for(let i=0;i<n;i++) if(board[i]<0) for(let d=0;d<4;d++) {const c=[1,2,3].map(k=>edges[4*i+(d+k)%4]);add(c);add(c.map(l=>-l));}
  function propagate() {
    while(head<trail.length){const bad=-trail[head++],list=watches[index(bad)];
      for(let j=0;j<list.length;j++){const c=list[j];if(c[0]===bad)[c[0],c[1]]=[c[1],c[0]];if(val(c[0])>0)continue;
        let k=2;while(k<c.length && val(c[k])<0)k++;
        if(k<c.length){c[1]=c[k];c[k]=bad;watches[index(c[1])].push(c);list[j]=list[list.length-1];list.pop();j--;}
        else if(val(c[0])<0)return c;else assign(c[0],c);
      }
    }return null;
  }
  function cancel(depth) {if(limits.length<=depth)return;while(trail.length>limits[depth]){const v=Math.abs(trail.pop());value[v]=0;insert(v);}limits.length=depth;head=Math.min(head,trail.length);}
  const seen=new Uint8Array(vars+1);
  function model() {let conflicts=0;for(;;){let c=propagate();if(c){if(!limits.length)throw Error('No circuit');
      const learned=[0];let pending=0,t=trail.length,p=0,back=0;
      do {for(const l of c){const v=Math.abs(l);if(v===Math.abs(p)||seen[v]||!level[v])continue;seen[v]=1;activity[v]+=increment;if(pos[v])rise(v,pos[v]);if(level[v]===limits.length)pending++;else learned.push(l);}
        do {p=trail[--t];}while(!seen[Math.abs(p)]);seen[Math.abs(p)]=0;c=reason[Math.abs(p)];
      }while(--pending);learned[0]=-p;
      for(let j=1;j<learned.length;j++){const v=Math.abs(learned[j]);seen[v]=0;if(level[v]>back){back=level[v];[learned[1],learned[j]]=[learned[j],learned[1]];}}
      cancel(back);attach(learned);assign(-p,learned);increment*=1.05;if(increment>1e90){increment*=1e-90;for(let v=2;v<=vars;v++)activity[v]*=1e-90;}
      if(++conflicts%512===0)cancel(0);
    }else{let v=0;while(heap.length>1 && !v){const candidate=take();if(!value[candidate])v=candidate;}if(!v)return;limits.push(trail.length);assign(phase[v]>0?v:-v,null);}}
  }
  for(;;){model();group.fill(-1);for(let i=0;i<n;i++) for(let d=1;d<=2;d++) if(val(edges[4*i+d])>0)link(i,i+steps[d]);
    const cuts=new Map();for(let i=0;i<n;i++) if(board[i]!==0){const a=leader(i);if(-group[a]===count){for(let j=0;j<n;j++)if(board[j]<0){let m=0;for(let d=0;d<4;d++)if(val(edges[4*j+d])>0)m|=1<<d;board[j]=m;}return score();}
      if(!cuts.has(a))cuts.set(a,[[],[]]);const cut=cuts.get(a)[(Math.floor(i/w)+i%w)%2];for(let d=0;d<4;d++){const l=edges[4*i+d],j=neighbor(i,d);if(Math.abs(l)>1 && leader(j)!==a)cut.push(l);}
    }cancel(0);for(const pair of cuts.values())for(const c of pair)add(c);
  }
}