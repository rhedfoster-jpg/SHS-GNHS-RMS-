function qrMatrix(value){
 const bytes=[...new TextEncoder().encode(value)];
 if(bytes.length>17)throw Error('QR identifier too long');
 const bits=[]; const put=(v,n)=>{for(let i=n-1;i>=0;i--)bits.push((v>>>i)&1);};
 put(4,4);put(bytes.length,8);bytes.forEach(b=>put(b,8));put(0,Math.min(4,152-bits.length));
 while(bits.length%8)bits.push(0);
 const data=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
 for(let i=0;data.length<19;i++)data.push(i%2?17:236);
 const mul=(x,y)=>{let z=0;while(y){if(y&1)z^=x;y>>>=1;x<<=1;if(x&256)x^=285;}return z;};
 let gen=[1],root=1;
 for(let i=0;i<7;i++){const next=Array(gen.length+1).fill(0);gen.forEach((v,j)=>{next[j]^=v;next[j+1]^=mul(v,root);});gen=next;root=mul(root,2);}
 const rem=[...data,...Array(7).fill(0)];
 for(let i=0;i<19;i++){const f=rem[i];for(let j=0;j<gen.length;j++)rem[i+j]^=mul(gen[j],f);}
 const stream=[];for(const b of [...data,...rem.slice(19)])for(let i=7;i>=0;i--)stream.push((b>>>i)&1);
 const n=21, a=Array.from({length:n},()=>Array(n).fill(null));
 const set=(x,y,v)=>{if(x>=0&&y>=0&&x<n&&y<n)a[y][x]=!!v;};
 for(const [cx,cy] of [[3,3],[17,3],[3,17]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(cx+dx,cy+dy,d!==2&&d!==4);}
 for(let i=8;i<13;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 const fmt=0x77c4, bit=i=>(fmt>>>i)&1;
 for(let i=0;i<=5;i++)set(8,i,bit(i));
 set(8,7,bit(6));set(8,8,bit(7));set(7,8,bit(8));
 for(let i=9;i<15;i++)set(14-i,8,bit(i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(i));
 for(let i=8;i<15;i++)set(8,n-15+i,bit(i));
 set(8,n-8,1);
 let k=0,up=true;
 for(let right=n-1;right>=1;right-=2){if(right===6)right=5;
 for(let j=0;j<n;j++){const y=up?n-1-j:j;for(let dx=0;dx<2;dx++){const x=right-dx;if(a[y][x]===null){set(x,y,(stream[k++]||0)^((x+y)%2===0?1:0));}}}up=!up;}
 return a;
}
function qrSvg(value){const a=qrMatrix(value);let d='';a.forEach((row,y)=>row.forEach((v,x)=>{if(v)d+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';}));return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 29 29" role="img" aria-label="QR code" shape-rendering="crispEdges"><path fill="white" d="M0 0h29v29H0z"/><path fill="#102a36" d="'+d+'"/></svg>';}
if(typeof module!=='undefined')module.exports={qrMatrix,qrSvg};
