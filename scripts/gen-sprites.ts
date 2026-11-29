/**
 * scripts/gen-sprites.ts
 * Procedurally generates every sprite in the Asset Manifest (design.md)
 * using only the project palette from art-and-audio.md.
 * Run via:  npm run gen:sprites
 *
 * Output:
 *   public/assets/sprites/**
 *   public/assets/backgrounds/clinic_night.png
 *   docs/previews/sprites_4x.png  (contact sheet, 4× nearest-neighbour)
 */

import { PNG } from "pngjs";
import * as fs from "fs";
import * as path from "path";

// ---------------------------------------------------------------------------
// Palette  (hex strings → {r,g,b})
// ---------------------------------------------------------------------------
const P = {
  ink:    hex("#1a1423"),
  night0: hex("#16213e"),
  night1: hex("#2b2140"),
  night2: hex("#3d2f5c"),
  night3: hex("#574a7d"),
  lilac:  hex("#8f7fc0"),
  white:  hex("#fff7e8"),
  paper:  hex("#e8e0d0"),
  paper2: hex("#c2b6a3"),
  paper3: hex("#8f8270"),
  pale:   hex("#e6e1ef"),
  pale2:  hex("#b9b0cf"),
  pale3:  hex("#8d80b0"),
  red:    hex("#e0435b"),
  red2:   hex("#a8324f"),
  red3:   hex("#6e1f3a"),
  green:  hex("#b8dc6e"),
  green2: hex("#79b04a"),
  green3: hex("#4b7a3c"),
  fur:    hex("#c99560"),
  fur2:   hex("#9c6b3f"),
  fur3:   hex("#6b4a2e"),
  bone:   hex("#f2efe4"),
  bone2:  hex("#cfc8b4"),
  bone3:  hex("#9e967f"),
  yellow: hex("#ffd23f"),
  orange: hex("#f29e4c"),
  blue:   hex("#4cc9f0"),
  blue2:  hex("#2a7fb0"),
  purple: hex("#9b5de5"),
  purple2:hex("#6a3fb0"),
  xbg:    hex("#0d1b2a"),
  xbody:  hex("#13304d"),
  xedge:  hex("#1f4a70"),
  xbone:  hex("#bfe3ff"),
  xbone2: hex("#7fb2d9"),
  xhot:   hex("#ff5577"),
  ecgbg:  hex("#0b2219"),
  ecggrid:hex("#123b2a"),
  ecg:    hex("#5cff9d"),
  transp: { r:0, g:0, b:0, a:0 },   // transparent
} as const;
type Color = { r:number; g:number; b:number; a?:number };

function hex(h: string): Color {
  const v = parseInt(h.slice(1), 16);
  return { r:(v>>16)&0xff, g:(v>>8)&0xff, b:v&0xff, a:255 };
}

// ---------------------------------------------------------------------------
// Canvas helpers
// ---------------------------------------------------------------------------
class Canvas {
  data: Uint8Array;
  constructor(public w: number, public h: number) {
    this.data = new Uint8Array(w * h * 4);
  }
  idx(x:number,y:number){ return (y*this.w+x)*4; }
  set(x:number,y:number,c:Color){
    if(x<0||y<0||x>=this.w||y>=this.h) return;
    const i=this.idx(x,y);
    const a = c.a ?? 255;
    if(a===0){ this.data[i]=0; this.data[i+1]=0; this.data[i+2]=0; this.data[i+3]=0; return; }
    this.data[i]=c.r; this.data[i+1]=c.g; this.data[i+2]=c.b; this.data[i+3]=a;
  }
  get(x:number,y:number):Color{
    if(x<0||y<0||x>=this.w||y>=this.h) return P.transp;
    const i=this.idx(x,y);
    return {r:this.data[i],g:this.data[i+1],b:this.data[i+2],a:this.data[i+3]};
  }
  fill(c:Color){ for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++) this.set(x,y,c); }
  rect(x:number,y:number,w:number,h:number,c:Color){
    for(let dy=0;dy<h;dy++) for(let dx=0;dx<w;dx++) this.set(x+dx,y+dy,c);
  }
  hline(y:number,x0:number,x1:number,c:Color){ for(let x=x0;x<=x1;x++) this.set(x,y,c); }
  vline(x:number,y0:number,y1:number,c:Color){ for(let y=y0;y<=y1;y++) this.set(x,y,c); }
  // Bresenham line
  line(x0:number,y0:number,x1:number,y1:number,c:Color){
    let dx=Math.abs(x1-x0), dy=Math.abs(y1-y0);
    let sx=x0<x1?1:-1, sy=y0<y1?1:-1, err=dx-dy;
    while(true){
      this.set(x0,y0,c);
      if(x0===x1&&y0===y1) break;
      let e2=2*err;
      if(e2>-dy){err-=dy;x0+=sx;}
      if(e2< dx){err+=dx;y0+=sy;}
    }
  }
  // Filled circle
  circleFill(cx:number,cy:number,r:number,c:Color){
    for(let dy=-r;dy<=r;dy++) for(let dx=-r;dx<=r;dx++)
      if(dx*dx+dy*dy<=r*r) this.set(cx+dx,cy+dy,c);
  }
  // Circle outline (Bresenham)
  circleOutline(cx:number,cy:number,r:number,c:Color){
    let x=0,y=r,d=1-r;
    const pts=(px:number,py:number)=>{
      this.set(cx+px,cy+py,c); this.set(cx-px,cy+py,c);
      this.set(cx+px,cy-py,c); this.set(cx-px,cy-py,c);
      this.set(cx+py,cy+px,c); this.set(cx-py,cy+px,c);
      this.set(cx+py,cy-px,c); this.set(cx-py,cy-px,c);
    };
    while(x<=y){ pts(x,y); if(d<0) d+=2*x+3; else {d+=2*(x-y)+5;y--;} x++; }
  }
  // Outline every opaque pixel that borders a transparent pixel with ink
  addOutline(outline: Color = P.ink){
    const copy = new Uint8Array(this.data);
    const isOpaque=(x:number,y:number)=>{
      if(x<0||y<0||x>=this.w||y>=this.h) return false;
      return copy[(y*this.w+x)*4+3]>10;
    };
    for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++){
      if(!isOpaque(x,y)){
        // check 4 neighbours
        if(isOpaque(x-1,y)||isOpaque(x+1,y)||isOpaque(x,y-1)||isOpaque(x,y+1)){
          this.set(x,y,outline);
        }
      }
    }
  }
  toPNG(): PNG {
    const png = new PNG({width:this.w, height:this.h, filterType:-1});
    png.data = Buffer.from(this.data) as unknown as Buffer;
    return png;
  }
  // Scale by integer factor (nearest-neighbour)
  scale(factor:number): Canvas {
    const out = new Canvas(this.w*factor, this.h*factor);
    for(let y=0;y<this.h;y++) for(let x=0;x<this.w;x++){
      const c = this.get(x,y);
      for(let dy=0;dy<factor;dy++) for(let dx=0;dx<factor;dx++)
        out.set(x*factor+dx, y*factor+dy, c);
    }
    return out;
  }
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------
function save(canvas: Canvas, filePath: string){
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, {recursive:true});
  const buf = PNG.sync.write(canvas.toPNG());
  fs.writeFileSync(filePath, buf);
  console.log(`  wrote ${filePath}`);
}

const ASSETS = path.resolve("public/assets");
const SP = (sub:string) => path.join(ASSETS,"sprites",sub);
const BG = (name:string) => path.join(ASSETS,"backgrounds",name);

// ---------------------------------------------------------------------------
// Shared silhouette mask helpers for X-ray sprites
// The normal sprite is drawn, then we build an X-ray on the same silhouette.
// ---------------------------------------------------------------------------
function xraySilhouette(normal: Canvas): Canvas {
  // Start with fully-transparent canvas; for every opaque pixel in normal, fill with xbody
  const xr = new Canvas(normal.w, normal.h);
  for(let y=0;y<normal.h;y++) for(let x=0;x<normal.w;x++){
    const c = normal.get(x,y);
    if((c.a??255)>10) xr.set(x,y,P.xbody);
  }
  return xr;
}

// draw a small skeleton bone segment inside the x-ray silhouette
function boneH(c:Canvas,x:number,y:number,w:number,col:Color=P.xbone){
  c.rect(x,y,w,2,col);
  c.set(x,y,P.xbone2); c.set(x+w-1,y,P.xbone2);
}
function boneV(c:Canvas,x:number,y:number,h:number,col:Color=P.xbone){
  c.rect(x,y,2,h,col);
  c.set(x,y,P.xbone2); c.set(x,y+h-1,P.xbone2);
}

// ---------------------------------------------------------------------------
// 1. PATIENT SPRITES  48×48
// ---------------------------------------------------------------------------

// ── Helper: draw a generic skeleton frame used by multiple xray sprites ──
function drawSkeletonFrame(c:Canvas, cx:number){
  // skull
  c.circleFill(cx,10,5,P.xbone);
  c.circleOutline(cx,10,5,P.xbone2);
  // eye sockets (dark holes)
  c.set(cx-2,10,P.xbg); c.set(cx+2,10,P.xbg);
  // spine (centre)
  for(let y=16;y<36;y+=3){ c.rect(cx-1,y,2,2,P.xbone); }
  // clavicles
  boneH(c,cx-9,15,8);
  boneH(c,cx+2,15,8);
  // ribcage
  for(let rib=0;rib<3;rib++){
    const ry=18+rib*4;
    c.hline(ry,cx-7,cx-2,P.xbone);
    c.hline(ry,cx+2,cx+7,P.xbone);
  }
  // pelvis rough
  c.hline(36,cx-5,cx+5,P.xbone);
  c.set(cx-5,37,P.xbone); c.set(cx+5,37,P.xbone);
  // upper arm bones
  boneV(c,cx-9,18,10);
  boneV(c,cx+8,18,10);
  // lower arms
  boneV(c,cx-8,29,7);
  boneV(c,cx+7,29,7);
  // legs
  boneV(c,cx-4,38,8);
  boneV(c,cx+3,38,8);
}

// ── vampire  ─────────────────────────────────────────────────────────────
function makeVampire(): Canvas {
  const c = new Canvas(48,48);
  const cx=24, cy=20;
  // cape (behind body)
  c.rect(cx-10,cy-2,20,28,P.red3);
  c.rect(cx-11,cy,2,20,P.red3);
  c.rect(cx+9,cy,2,20,P.red3);
  // collar
  c.rect(cx-7,cy+6,14,5,P.red);
  c.set(cx,cy+6,P.pale); // dip
  // body / shirt (black)
  c.rect(cx-6,cy+6,12,10,P.ink);
  // head
  c.circleFill(cx,cy,9,P.pale);
  // widow's peak hair
  c.rect(cx-9,cy-9,18,5,P.ink);
  c.circleFill(cx,cy-6,3,P.ink);
  c.set(cx,cy-7,P.ink);
  // tired eyes (red with dark circles)
  c.rect(cx-4,cy-1,3,2,P.pale3); c.set(cx-3,cy-1,P.red);
  c.rect(cx+2,cy-1,3,2,P.pale3); c.set(cx+3,cy-1,P.red);
  // dark circles
  c.hline(cy+1,cx-5,cx-2,P.pale2);
  c.hline(cy+1,cx+2,cx+5,P.pale2);
  // tiny fangs
  c.set(cx-2,cy+3,P.bone); c.set(cx+2,cy+3,P.bone);
  // arms
  c.rect(cx-10,cy+10,3,10,P.pale2);
  c.rect(cx+8,cy+10,3,10,P.pale2);
  // hands
  c.rect(cx-10,cy+20,4,3,P.pale);
  c.rect(cx+7,cy+20,4,3,P.pale);
  // legs
  c.rect(cx-5,cy+16,4,10,P.ink);
  c.rect(cx+2,cy+16,4,10,P.ink);
  c.addOutline();
  return c;
}

function makeVampireXray(normal: Canvas): Canvas {
  const c = xraySilhouette(normal);
  const cx=24, cy=20;
  drawSkeletonFrame(c,cx);
  c.addOutline(P.xedge);
  return c;
}

// ── mummy  ───────────────────────────────────────────────────────────────
function makeMummy(): Canvas {
  const c = new Canvas(48,48);
  const cx=24, cy=20;
  // body bandages (paper tone)
  c.rect(cx-7,cy-10,14,36,P.paper);
  // head (bandaged circle)
  c.circleFill(cx,cy-4,9,P.paper);
  // bandage strips on head
  for(let i=0;i<4;i++) c.hline(cy-7+i*3,cx-8,cx+7,P.paper2);
  c.hline(cy-9,cx-6,cx+5,P.paper);
  // eye slit (yellow eyes in dark gap)
  c.rect(cx-5,cy-5,10,2,P.ink);
  c.set(cx-3,cy-5,P.yellow); c.set(cx+2,cy-5,P.yellow);
  // body strips
  for(let i=0;i<5;i++) c.hline(cy+i*5+6,cx-7,cx+6,P.paper2);
  // right arm normal
  c.rect(cx+7,cy-2,3,16,P.paper);
  for(let i=0;i<3;i++) c.hline(cy-1+i*4,cx+7,cx+9,P.paper2);
  // LEFT arm – sling (blue)
  c.rect(cx-10,cy-2,3,16,P.paper);
  c.rect(cx-11,cy+6,5,8,P.blue);
  c.hline(cy+6,cx-11,cx-6,P.blue2);
  c.hline(cy+13,cx-11,cx-6,P.blue2);
  // legs
  c.rect(cx-6,cy+24,5,10,P.paper);
  c.rect(cx+2,cy+24,5,10,P.paper);
  c.addOutline();
  return c;
}

function makeMummyXray(normal: Canvas): Canvas {
  const c = xraySilhouette(normal);
  const cx=24, cy=20;
  drawSkeletonFrame(c,cx);
  // LEFT upper-arm fracture: gap + offset ring
  // Left upper arm is at x≈cx-9, y 18..27
  const fx=cx-9, fy=22;
  // Clear the left arm bone area and redraw with gap
  c.rect(fx,18,2,4,P.xbone);       // upper segment
  c.rect(fx,fy+2,2,5,P.xbone2);    // lower segment, offset by 1 px
  // gap: 2px blank between them (already xbody)
  c.rect(fx,fy,2,2,P.xbody);
  // circle marker around fracture
  c.circleOutline(fx+1,fy+1,4,P.xhot);
  c.addOutline(P.xedge);
  return c;
}

// ── werewolf  ─────────────────────────────────────────────────────────────
function makeWerewolf(): Canvas {
  const c = new Canvas(48,48);
  const cx=24, cy=20;
  // body fur
  c.rect(cx-7,cy+4,14,20,P.fur);
  // head
  c.circleFill(cx,cy,10,P.fur);
  // ears (pointed)
  c.line(cx-10,cy-8,cx-6,cy-14,P.fur); c.line(cx-6,cy-14,cx-4,cy-8,P.fur);
  c.rect(cx-9,cy-13,4,6,P.fur2);
  c.line(cx+10,cy-8,cx+6,cy-14,P.fur); c.line(cx+6,cy-14,cx+4,cy-8,P.fur);
  c.rect(cx+5,cy-13,4,6,P.fur2);
  // snout (pale)
  c.rect(cx-3,cy+3,6,4,P.paper2);
  c.circleFill(cx,cy+3,3,P.paper2);
  // nose
  c.set(cx,cy+2,P.fur3);
  // eyes (yellow)
  c.set(cx-3,cy-1,P.yellow); c.set(cx+3,cy-1,P.yellow);
  c.set(cx-3,cy,P.fur2);     c.set(cx+3,cy,P.fur2);
  // flushed red cheeks
  c.set(cx-5,cy+2,P.red); c.set(cx-6,cy+2,P.red);
  c.set(cx+5,cy+2,P.red); c.set(cx+6,cy+2,P.red);
  // sweat drop
  c.set(cx+7,cy-3,P.blue); c.set(cx+7,cy-2,P.blue);
  // purple plaid shirt (colour bands)
  for(let y=cy+4;y<cy+22;y+=4) c.hline(y,cx-7,cx+6,P.purple2);
  for(let x=cx-7;x<cx+7;x+=4) c.vline(x,cy+4,cy+22,P.purple2);
  c.rect(cx-7,cy+4,14,3,P.purple);
  // arms
  c.rect(cx-10,cy+5,3,12,P.fur2);
  c.rect(cx+8,cy+5,3,12,P.fur2);
  // hands/claws
  c.rect(cx-11,cy+16,4,3,P.fur);
  c.set(cx-11,cy+18,P.fur3); c.set(cx-9,cy+19,P.fur3); c.set(cx-7,cy+18,P.fur3);
  c.rect(cx+8,cy+16,4,3,P.fur);
  c.set(cx+8,cy+18,P.fur3); c.set(cx+10,cy+19,P.fur3); c.set(cx+12,cy+18,P.fur3);
  // legs
  c.rect(cx-5,cy+22,4,10,P.fur2);
  c.rect(cx+2,cy+22,4,10,P.fur2);
  c.addOutline();
  return c;
}

function makeWerewolfXray(normal: Canvas): Canvas {
  const c = xraySilhouette(normal);
  const cx=24,cy=20;
  drawSkeletonFrame(c,cx);
  // keep ear silhouette hint (darker xedge)
  c.rect(cx-9,cy-13,4,6,P.xedge);
  c.rect(cx+5,cy-13,4,6,P.xedge);
  c.addOutline(P.xedge);
  return c;
}

// ── frank (Frankenstein)  ─────────────────────────────────────────────────
function makeFrank(): Canvas {
  const c = new Canvas(48,48);
  const cx=24, cy=20;
  // dark jacket
  c.rect(cx-7,cy+5,14,20,P.night1);
  c.rect(cx-9,cy+5,2,15,P.night1);
  c.rect(cx+8,cy+5,2,15,P.night1);
  // green flat-top head
  c.rect(cx-9,cy-10,18,20,P.green);
  c.rect(cx-7,cy-14,14,6,P.green2); // flat top
  // stitched scar across forehead
  for(let x=cx-7;x<=cx+6;x+=3){ c.set(x,cy-10,P.ink); c.set(x+1,cy-11,P.ink); }
  // neck bolts
  c.rect(cx-11,cy+2,2,4,P.paper3);
  c.rect(cx+10,cy+2,2,4,P.paper3);
  // eyes (dark, small)
  c.rect(cx-5,cy-2,3,3,P.ink); c.set(cx-4,cy-2,P.bone);
  c.rect(cx+3,cy-2,3,3,P.ink); c.set(cx+4,cy-2,P.bone);
  // mouth (stitched)
  for(let x=cx-4;x<=cx+4;x+=2) c.set(x,cy+3,P.ink);
  c.hline(cy+3,cx-3,cx+3,P.green2);
  // lightning pin on lapel
  c.set(cx-3,cy+9,P.yellow); c.set(cx-2,cy+10,P.yellow); c.set(cx-3,cy+11,P.yellow);
  // legs
  c.rect(cx-5,cy+22,4,10,P.night2);
  c.rect(cx+2,cy+22,4,10,P.night2);
  c.addOutline();
  return c;
}

function makeFrankXray(normal: Canvas): Canvas {
  const c = xraySilhouette(normal);
  const cx=24,cy=20;
  drawSkeletonFrame(c,cx);
  // neck bolts visible
  c.rect(cx-11,cy+2,2,4,P.xbone2);
  c.rect(cx+10,cy+2,2,4,P.xbone2);
  c.addOutline(P.xedge);
  return c;
}

// ── skeleton (Grandma Bonnie)  ───────────────────────────────────────────
function makeSkeleton(): Canvas {
  const c = new Canvas(48,48);
  const cx=24, cy=20;
  // body (bone tone, full skeleton visible)
  c.rect(cx-7,cy+4,14,20,P.bone2);
  // skull
  c.circleFill(cx,cy-2,9,P.bone);
  // grey hair bun
  c.circleFill(cx,cy-10,5,P.paper3);
  c.rect(cx-3,cy-14,6,5,P.paper3); // bun top
  // reading glasses
  c.circleOutline(cx-4,cy-2,3,P.paper3); c.circleOutline(cx+4,cy-2,3,P.paper3);
  c.hline(cy-2,cx-1,cx+1,P.paper3);
  c.hline(cy-2,cx-7,cx-7,P.paper3); c.hline(cy-2,cx+7,cx+7,P.paper3);
  // eyes (dark sockets)
  c.circleFill(cx-4,cy-2,2,P.ink); c.circleFill(cx+4,cy-2,2,P.ink);
  // mouth (stitched grin)
  c.hline(cy+4,cx-4,cx+4,P.ink);
  for(let x=cx-3;x<=cx+3;x+=2) c.set(x,cy+5,P.ink);
  // purple shawl
  c.rect(cx-10,cy+3,20,8,P.purple2);
  c.rect(cx-9,cy+10,18,4,P.purple);
  // ribcage visible through body
  for(let rib=0;rib<3;rib++){
    c.hline(cy+6+rib*4,cx-6,cx-2,P.bone2);
    c.hline(cy+6+rib*4,cx+2,cx+6,P.bone2);
  }
  // arms
  c.rect(cx-11,cy+3,4,16,P.bone2);
  c.rect(cx+8,cy+3,4,16,P.bone2);
  // legs
  c.rect(cx-5,cy+22,4,10,P.bone);
  c.rect(cx+2,cy+22,4,10,P.bone);
  c.addOutline();
  return c;
}

function makeSkeletonXray(normal: Canvas): Canvas {
  // SAME silhouette, bones dimmer, dotted/porous texture
  const c = xraySilhouette(normal);
  const cx=24, cy=20;
  // draw porous skeleton: bones with dotted gaps every 2 px
  drawSkeletonFrame(c,cx);
  // Now apply porous texture: every other pixel in the bone areas is left as xbody (darker)
  for(let y=0;y<48;y++) for(let x=0;x<48;x++){
    const col=c.get(x,y);
    if(col.r===P.xbone.r&&col.g===P.xbone.g&&col.b===P.xbone.b){
      // porous: skip every other pixel in a checkerboard pattern
      if((x+y)%2===0) c.set(x,y,P.xbone2);
    }
  }
  c.addOutline(P.xedge);
  return c;
}

// ── ghost (stretch)  ─────────────────────────────────────────────────────
function makeGhost(): Canvas {
  const c = new Canvas(48,48);
  const cx=24, cy=22;
  // ghost body (pale, wavy bottom)
  for(let dy=-16;dy<=14;dy++) for(let dx=-10;dx<=10;dx++){
    if(dx*dx+dy*dy<=100) c.set(cx+dx,cy+dy,{...P.pale,a:220});
  }
  c.rect(cx-10,cy+2,20,12,{...P.pale,a:220});
  // wavy bottom
  for(let x=cx-10;x<=cx+9;x++) c.set(x,cy+14+((x+2)%4<2?0:1),{...P.pale,a:200});
  // eyes (pale blue)
  c.circleFill(cx-3,cy,2,P.blue); c.circleFill(cx+3,cy,2,P.blue);
  c.set(cx-3,cy,P.ink); c.set(cx+3,cy,P.ink);
  // blue scarf
  c.rect(cx-9,cy+5,18,3,P.blue); c.rect(cx-9,cy+5,18,1,P.blue2);
  // shiver marks
  c.line(cx+9,cy-5,cx+11,cy-3,P.pale3); c.line(cx+11,cy-3,cx+9,cy-1,P.pale3);
  c.line(cx-9,cy-5,cx-11,cy-3,P.pale3); c.line(cx-11,cy-3,cx-9,cy-1,P.pale3);
  c.addOutline();
  return c;
}

function makeGhostXray(normal: Canvas): Canvas {
  const c = xraySilhouette(normal);
  // empty silhouette with ???
  c.fill(P.transp);
  // faint silhouette outline only
  for(let y=0;y<48;y++) for(let x=0;x<48;x++){
    const n=normal.get(x,y);
    if((n.a??0)>10) c.set(x,y,{...P.xbody,a:60});
  }
  // ??? text (tiny pixel font, 3×5 chars)
  const qmark = [
    [0,1,1],[1,0,0],[0,1,0],[0,0,0],[0,1,0],
  ];
  const drawChar=(sx:number,sy:number)=>{
    for(let r=0;r<5;r++) for(let cl=0;cl<3;cl++)
      if(qmark[r][cl]) c.set(sx+cl,sy+r,P.xbone2);
  };
  drawChar(16,20); c.set(19,20,P.xbone2);
  drawChar(21,20); c.set(24,20,P.xbone2);
  drawChar(26,20);
  c.addOutline(P.xedge);
  return c;
}

// ---------------------------------------------------------------------------
// 2. TOOL ICONS  16×16
// ---------------------------------------------------------------------------

function makeTool(name:string): Canvas {
  const c = new Canvas(16,16);
  c.fill(P.transp);
  if(name==="xray"){
    // X-ray machine icon: rectangle with X inside
    c.rect(2,3,12,10,P.xbody);
    c.line(4,5,12,11,P.xbone); c.line(12,5,4,11,P.xbone);
    c.hline(2,2,13,P.xedge); c.hline(12,2,13,P.xedge);
    c.rect(6,13,4,2,P.paper3);
  } else if(name==="stethoscope"){
    // S-curve tube + circle
    c.circleFill(10,11,3,P.paper2);
    c.circleOutline(10,11,3,P.paper3);
    c.set(10,11,P.ink);
    c.line(4,3,7,6,P.paper2);
    c.line(7,6,10,8,P.paper2);
    c.set(3,3,P.bone); c.set(5,3,P.bone);
    c.line(4,3,4,7,P.paper2);
    c.set(4,7,P.paper3); c.set(5,3,P.paper3);
  } else if(name==="thermometer"){
    // Thin stick + bulb
    c.rect(7,2,2,10,P.bone);
    c.circleFill(8,13,2,P.red);
    c.rect(7,8,2,5,P.red);
    c.hline(2,4,10,P.paper3);
    c.hline(5,4,10,P.paper3);
    c.hline(8,4,10,P.paper3);
  } else if(name==="microscope"){
    // Scope silhouette
    c.rect(6,2,4,6,P.paper2);  // eyepiece
    c.rect(5,7,6,2,P.paper3);  // stage connection
    c.rect(4,8,8,2,P.paper2);  // arm
    c.rect(5,10,6,4,P.paper3); // base
    c.rect(7,8,2,2,P.bone);    // lens
    c.circleFill(8,5,2,P.blue);
  } else if(name==="chart"){
    // Clipboard
    c.rect(2,2,12,13,P.paper);
    c.rect(5,1,6,2,P.paper3); // clip
    // lines (chart)
    c.hline(5,3,12,P.ink);
    c.hline(7,3,12,P.ink);
    c.hline(9,3,8,P.ink);
    c.hline(11,3,10,P.ink);
    // mini bar chart
    c.rect(4,8,2,5,P.green2);
    c.rect(7,10,2,3,P.blue);
    c.rect(10,9,2,4,P.red2);
  }
  c.addOutline();
  return c;
}

// ---------------------------------------------------------------------------
// 3. BLOOD SMEARS  64×64
// ---------------------------------------------------------------------------

function makeBlood(view:"normal"|"anemia"|"infection"): Canvas {
  const c = new Canvas(64,64);
  c.fill(P.ink);
  // slide background (purple-blue circle)
  c.circleFill(32,32,30,P.pale3);
  c.circleFill(32,32,28,{r:0x1a,g:0x14,b:0x40});

  if(view==="normal"){
    // many red blood cell discs with pale centres
    const positions=[[20,20],[32,15],[44,20],[16,32],[26,30],[38,28],[48,33],[20,44],[34,42],[46,45]];
    for(const [x,y] of positions){
      c.circleFill(x,y,5,P.red);
      c.circleFill(x,y,2,P.pale);
    }
  } else if(view==="anemia"){
    // fewer, smaller, paler discs
    const positions=[[22,22],[38,20],[18,38],[42,36],[30,32]];
    for(const [x,y] of positions){
      c.circleFill(x,y,4,{r:0xc0,g:0x70,b:0x80});
      c.circleFill(x,y,2,P.pale2);
    }
    // even smaller ones
    const small=[[28,18],[46,28],[14,28],[34,46]];
    for(const [x,y] of small){
      c.circleFill(x,y,2,{r:0xb0,g:0x68,b:0x78});
    }
  } else { // infection
    // normal red cells + white cells with nucleus
    const rbc=[[18,18],[30,14],[42,20],[16,30],[26,28],[44,30],[48,42],[20,44],[36,44]];
    for(const [x,y] of rbc){
      c.circleFill(x,y,4,P.red); c.circleFill(x,y,1,P.pale);
    }
    // white blood cells (larger, purple nucleus)
    const wbc=[[32,32],[44,20],[20,42]];
    for(const [x,y] of wbc){
      c.circleFill(x,y,6,P.pale2);
      c.circleFill(x,y,2,P.purple);
    }
  }
  // circular frame outline
  c.circleOutline(32,32,30,P.ink);
  c.circleOutline(32,32,29,P.night2);
  return c;
}

// ---------------------------------------------------------------------------
// 4. ECG STRIPS
// ---------------------------------------------------------------------------
// 96×24 (normal/fast/slow), 192×24 (irregular)
// Green trace on dark grid, tileable horizontally.

function makeECG(rhythm:"normal"|"fast"|"slow"|"irregular"): Canvas {
  const isIrregular = rhythm==="irregular";
  const W = isIrregular ? 192 : 96;
  const H = 24;
  const c = new Canvas(W,H);
  c.fill(P.ecgbg);
  // grid
  for(let x=0;x<W;x+=8) c.vline(x,0,H-1,P.ecggrid);
  for(let y=0;y<H;y+=8) c.hline(y,0,W-1,P.ecggrid);
  const baseline = 16;
  // draw ECG waveform based on rhythm
  const drawBeat=(c:Canvas,sx:number)=>{
    // flat, tiny dip, P-wave, QRS spike, T-wave, flat
    const pts:[number,number][]=[
      [sx,baseline],[sx+4,baseline],[sx+6,baseline-1],[sx+8,baseline],
      [sx+10,baseline+1],[sx+12,baseline-8],[sx+14,baseline+3],
      [sx+16,baseline],[sx+18,baseline-2],[sx+22,baseline],[sx+28,baseline],
    ];
    for(let i=0;i<pts.length-1;i++) c.line(pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1],P.ecg);
    return sx+28;
  };

  if(rhythm==="normal"){
    // 3 beats in 96px, evenly spaced
    let sx=4; for(let i=0;i<3;i++) sx=drawBeat(c,sx)+4;
    c.hline(baseline,0,W-1,{...P.ecg,a:60}); // faint baseline
  } else if(rhythm==="fast"){
    // beats closer together
    const drawFastBeat=(c:Canvas,sx:number)=>{
      const pts:[number,number][]=[
        [sx,baseline],[sx+3,baseline],[sx+5,baseline-6],[sx+7,baseline+2],
        [sx+9,baseline-1],[sx+13,baseline],
      ];
      for(let i=0;i<pts.length-1;i++) c.line(pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1],P.ecg);
      return sx+16;
    };
    let sx=2; for(let i=0;i<6;i++) sx=drawFastBeat(c,sx);
  } else if(rhythm==="slow"){
    // 2 beats in 96px, wide
    const drawSlowBeat=(c:Canvas,sx:number)=>{
      const pts:[number,number][]=[
        [sx,baseline],[sx+8,baseline],[sx+10,baseline-1],[sx+12,baseline],
        [sx+14,baseline-10],[sx+16,baseline+4],[sx+18,baseline],
        [sx+22,baseline-3],[sx+30,baseline],[sx+44,baseline],
      ];
      for(let i=0;i<pts.length-1;i++) c.line(pts[i][0],pts[i][1],pts[i+1][0],pts[i+1][1],P.ecg);
      return sx+44;
    };
    let sx=2; for(let i=0;i<2;i++) sx=drawSlowBeat(c,sx);
  } else {
    // irregular: uneven spacing in 192px
    const gaps=[30,20,45,25,38,22,52];
    let sx=4;
    for(const gap of gaps){
      sx=drawBeat(c,sx)+(gap-28);
      if(sx>W-30) break;
    }
  }
  c.hline(baseline,0,W-1,{r:P.ecg.r,g:P.ecg.g,b:P.ecg.b,a:30});
  return c;
}

// ---------------------------------------------------------------------------
// 5. UI SPRITES
// ---------------------------------------------------------------------------

// 24×24 9-slice panel
function makePanel(): Canvas {
  const c = new Canvas(24,24);
  c.fill(P.night2);
  c.rect(1,1,22,22,P.night1);
  c.rect(0,0,24,1,P.night3); c.rect(0,23,24,1,P.night3);
  c.rect(0,0,1,24,P.night3); c.rect(23,0,1,24,P.night3);
  c.set(0,0,P.lilac); c.set(23,0,P.lilac); c.set(0,23,P.lilac); c.set(23,23,P.lilac);
  return c;
}

// 24×16 button
function makeButton(pressed:boolean): Canvas {
  const c = new Canvas(24,16);
  const top = pressed ? P.red2 : P.red;
  const bot = pressed ? P.red3 : P.red2;
  c.rect(1,1,22,13,top);
  c.rect(0,0,24,1,pressed?P.red3:P.lilac);
  c.rect(0,14,24,2,bot);
  c.rect(0,0,1,16,pressed?P.red3:P.lilac);
  c.rect(23,0,1,16,bot);
  c.set(0,15,P.ink); c.set(23,15,P.ink);
  c.set(0,0,P.ink); c.set(23,0,P.ink);
  return c;
}

// ~40×20 CURED stamp
function makeStampCured(): Canvas {
  const c = new Canvas(40,20);
  c.fill(P.transp);
  c.rect(1,1,38,18,{...P.green2,a:200});
  c.rect(0,0,40,2,P.green3); c.rect(0,18,40,2,P.green3);
  c.rect(0,0,2,20,P.green3); c.rect(38,0,2,20,P.green3);
  // "CURED" text in pixel letters (5px tall)
  const letters: Record<string,number[][]> = {
    C:[[0,1,1,0],[1,0,0,0],[1,0,0,0],[1,0,0,0],[0,1,1,0]],
    U:[[1,0,1],[1,0,1],[1,0,1],[1,0,1],[0,1,0]],
    R:[[1,1,0],[1,0,1],[1,1,0],[1,0,1],[1,0,1]],
    E:[[1,1,1],[1,0,0],[1,1,0],[1,0,0],[1,1,1]],
    D:[[1,1,0],[1,0,1],[1,0,1],[1,0,1],[1,1,0]],
  };
  let lx=5;
  for(const ch of "CURED"){
    const rows=letters[ch];
    for(let row=0;row<rows.length;row++){
      for(let col=0;col<rows[row].length;col++){
        if(rows[row][col]) c.set(lx+col,7+row,P.ink);
      }
    }
    lx+=rows[0].length+1;
  }
  c.addOutline(P.green3);
  return c;
}

// 48×48 X-ray lens ring (inner radius 20, ring 4px wide, handle)
function makeXrayLens(): Canvas {
  const c = new Canvas(48,48);
  c.fill(P.transp);
  const cx=22,cy=22;
  // ring
  c.circleOutline(cx,cy,20,P.paper2);
  c.circleOutline(cx,cy,19,P.paper3);
  c.circleOutline(cx,cy,18,P.paper3);
  c.circleOutline(cx,cy,17,P.paper2);
  // handle going bottom-right
  c.line(cx+14,cy+14,cx+20,cy+20,P.paper2);
  c.line(cx+13,cy+15,cx+19,cy+21,P.paper3);
  c.set(cx+20,cy+21,P.paper3);
  c.addOutline();
  return c;
}

// 9×8 hearts
function makeHeart(full:boolean): Canvas {
  const c = new Canvas(9,8);
  c.fill(P.transp);
  const col = full ? P.red : P.night2;
  // heart shape via pixels
  const shape=[
    "0110 0110",
    "1111 1111",
    "1111 1111",
    "0111 1110",
    "0011 1100",
    "0001 1000",
    "0000 1000",
    "0000 0000",
  ];
  for(let row=0;row<8;row++){
    const rowStr=shape[row].replace(" ","");
    for(let col2=0;col2<9;col2++){
      if(rowStr[col2]==="1") c.set(col2,row,col);
    }
  }
  c.addOutline();
  return c;
}

// ---------------------------------------------------------------------------
// 6. CLINIC BACKGROUND  320×180
// ---------------------------------------------------------------------------
function makeBGClinic(): Canvas {
  const c = new Canvas(320,180);
  // wall + floor
  c.fill(P.night1);
  c.rect(0,0,320,120,P.night1);
  // wall trim at top
  c.hline(0,0,319,P.night2); c.hline(1,0,319,P.night2);
  // checker floor
  for(let fy=120;fy<180;fy++) for(let fx=0;fx<320;fx++){
    const tile=((fx>>4)+(fy>>4))%2;
    c.set(fx,fy,tile===0?P.fur3:P.fur2);
  }
  // floor/wall divider
  c.hline(120,0,319,P.fur3); c.hline(121,0,319,P.fur3);
  // wooden desk bottom
  c.rect(0,152,320,28,P.fur);
  c.hline(152,0,319,P.fur2);
  c.hline(153,0,319,P.fur3);

  // LEFT: moonlit window
  c.rect(20,20,50,70,P.night0);
  c.rect(22,22,46,66,{r:0x1a,g:0x2a,b:0x50});
  // moon in window
  c.circleFill(50,40,10,{r:0xf0,g:0xec,b:0xd8});
  c.circleFill(55,38,8,P.night0); // crescent shadow
  // window frame
  c.rect(20,20,50,2,P.fur2); c.rect(20,88,50,2,P.fur2);
  c.rect(20,20,2,70,P.fur2); c.rect(68,20,2,70,P.fur2);
  c.vline(45,20,90,P.fur2); c.hline(55,20,70,P.fur2);

  // CENTRE: hanging lamp
  c.vline(160,0,20,P.fur3); // wire
  // lamp shade
  c.rect(145,20,30,8,P.red2);
  c.rect(143,24,34,2,P.red3);
  c.rect(145,28,30,2,P.red3);
  // light cone
  for(let ly=28;ly<80;ly++){
    const half=Math.floor((ly-28)*0.6);
    c.hline(ly,160-half,160+half,{r:0xff,g:0xf0,b:0xa0,a:Math.max(0,80-ly)});
  }

  // EYE CHART on wall (right of centre)
  c.rect(190,25,30,45,P.bone);
  c.rect(192,27,26,41,P.bone2);
  // E at top (large)
  c.rect(198,30,15,2,P.ink); c.rect(198,33,10,1,P.ink);
  c.rect(198,35,15,1,P.ink); c.rect(198,30,2,7,P.ink);
  // smaller letters below
  c.rect(198,38,8,1,P.ink); c.rect(207,38,5,1,P.ink);
  c.rect(198,40,6,1,P.ink); c.rect(206,40,4,1,P.ink); c.rect(212,40,3,1,P.ink);
  c.rect(198,42,4,1,P.ink); c.rect(203,42,3,1,P.ink); c.rect(207,42,3,1,P.ink);
    c.rect(211,42,4,1,P.ink);

  // RIGHT: wooden cabinet with jars and skull
  c.rect(255,15,55,110,P.fur2);
  c.rect(257,17,51,106,P.fur);
  // cabinet shelves
  c.hline(60,255,309,P.fur3); c.hline(85,255,309,P.fur3); c.hline(110,255,309,P.fur3);
  // skull ornament on top shelf
  c.circleFill(275,45,6,P.bone);
  c.set(272,47,P.ink); c.set(276,47,P.ink); // eye sockets
  c.hline(49,272,278,P.ink); // jaw line
  for(let tooth=0;tooth<3;tooth++) c.set(272+tooth*2,50,P.bone);
  // jars on shelf 2
  for(let j=0;j<3;j++){
    const jx=263+j*14;
    c.rect(jx,67,8,16,{r:0x1a,g:0x3a,b:0x2a});
    c.rect(jx+1,65,6,3,P.fur3); // lid
    c.set(jx+3,72,P.green); // content glow
  }
  // jars shelf 3
  for(let j=0;j<2;j++){
    const jx=270+j*18;
    c.rect(jx,91,10,16,{r:0x2a,g:0x1a,b:0x3a});
    c.rect(jx+1,89,8,3,P.fur3);
    c.set(jx+4,96,P.purple);
  }
  // cabinet outline
  c.rect(255,15,1,110,P.fur3); c.rect(309,15,1,110,P.fur3);
  c.rect(255,15,55,1,P.fur3); c.rect(255,124,55,1,P.fur3);
  return c;
}

// ---------------------------------------------------------------------------
// 7. COVER IMAGE  1280×720
// ---------------------------------------------------------------------------
function makeCover(): Canvas {
  const c = new Canvas(1280,720);
  // deep night gradient
  for(let y=0;y<720;y++){
    const t=y/720;
    const r=Math.round(0x0d+t*(0x2b-0x0d));
    const g=Math.round(0x0a+t*(0x21-0x0a));
    const b=Math.round(0x1a+t*(0x40-0x1a));
    c.hline(y,0,1279,{r,g,b});
  }
  // stars
  const stars=[[100,60],[200,30],[350,80],[500,45],[700,20],[900,55],[1100,35],[1200,70],
    [150,100],[450,70],[650,90],[850,40],[1050,60]];
  for(const [sx,sy] of stars){
    c.set(sx,sy,P.bone); c.set(sx+1,sy,P.yellow); c.set(sx,sy+1,P.bone);
  }
  // ground/floor
  c.rect(0,580,1280,140,P.fur3);
  c.hline(580,0,1279,P.fur2);

  // ── Draw all 5 patients scaled 4× across the cover ──────────────────
  const patients=[makeVampire,makeMummy,makeWerewolf,makeFrank,makeSkeleton];
  const xs=[160,340,520,700,880];
  for(let i=0;i<patients.length;i++){
    const small=patients[i]();
    const big=small.scale(6); // 6× = 288px tall on 720 canvas
    const bx=xs[i]-big.w/2, by=580-big.h+10;
    // blit
    for(let py=0;py<big.h;py++) for(let px=0;px<big.w;px++){
      const col=big.get(px,py);
      if((col.a??0)>10) c.set(Math.round(bx+px),Math.round(by+py),col);
    }
  }

  // Title "MONSTER CLINIC" in large pixel letters
  drawPixelText(c,"MONSTER CLINIC",80,100,10,P.yellow,P.ink);
  // Subtitle
  drawPixelText(c,"NIGHT SHIFT",230,200,6,P.pale,P.night2);
  return c;
}

// Very simple pixel-font text renderer (5×7 font approximation)
const FONT5: Record<string,number[][]> = {
  " ":[[0,0,0,0,0]],
  A:[[0,1,1,0],[1,0,0,1],[1,1,1,1],[1,0,0,1],[1,0,0,1]],
  B:[[1,1,1,0],[1,0,0,1],[1,1,1,0],[1,0,0,1],[1,1,1,0]],
  C:[[0,1,1,1],[1,0,0,0],[1,0,0,0],[1,0,0,0],[0,1,1,1]],
  D:[[1,1,1,0],[1,0,0,1],[1,0,0,1],[1,0,0,1],[1,1,1,0]],
  E:[[1,1,1,1],[1,0,0,0],[1,1,1,0],[1,0,0,0],[1,1,1,1]],
  F:[[1,1,1,1],[1,0,0,0],[1,1,1,0],[1,0,0,0],[1,0,0,0]],
  G:[[0,1,1,1],[1,0,0,0],[1,0,1,1],[1,0,0,1],[0,1,1,1]],
  H:[[1,0,0,1],[1,0,0,1],[1,1,1,1],[1,0,0,1],[1,0,0,1]],
  I:[[1,1,1],[0,1,0],[0,1,0],[0,1,0],[1,1,1]],
  J:[[0,0,1],[0,0,1],[0,0,1],[1,0,1],[0,1,1]],
  K:[[1,0,0,1],[1,0,1,0],[1,1,0,0],[1,0,1,0],[1,0,0,1]],
  L:[[1,0,0],[1,0,0],[1,0,0],[1,0,0],[1,1,1]],
  M:[[1,0,0,0,1],[1,1,0,1,1],[1,0,1,0,1],[1,0,0,0,1],[1,0,0,0,1]],
  N:[[1,0,0,1],[1,1,0,1],[1,0,1,1],[1,0,0,1],[1,0,0,1]],
  O:[[0,1,1,0],[1,0,0,1],[1,0,0,1],[1,0,0,1],[0,1,1,0]],
  P:[[1,1,1,0],[1,0,0,1],[1,1,1,0],[1,0,0,0],[1,0,0,0]],
  Q:[[0,1,1,0],[1,0,0,1],[1,0,1,1],[1,0,0,1],[0,1,1,1]],
  R:[[1,1,1,0],[1,0,0,1],[1,1,1,0],[1,0,1,0],[1,0,0,1]],
  S:[[0,1,1,1],[1,0,0,0],[0,1,1,0],[0,0,0,1],[1,1,1,0]],
  T:[[1,1,1,1,1],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0],[0,0,1,0,0]],
  U:[[1,0,0,1],[1,0,0,1],[1,0,0,1],[1,0,0,1],[0,1,1,0]],
  V:[[1,0,0,0,1],[1,0,0,0,1],[0,1,0,1,0],[0,1,0,1,0],[0,0,1,0,0]],
  W:[[1,0,0,0,1],[1,0,0,0,1],[1,0,1,0,1],[1,1,0,1,1],[1,0,0,0,1]],
  X:[[1,0,0,1],[0,1,1,0],[0,1,1,0],[0,1,1,0],[1,0,0,1]],
  Y:[[1,0,0,1],[1,0,0,1],[0,1,1,0],[0,0,1,0],[0,0,1,0]],
  Z:[[1,1,1,1],[0,0,1,0],[0,1,0,0],[1,0,0,0],[1,1,1,1]],
  "!":[[1],[1],[1],[0],[1]],
};

function drawPixelText(c:Canvas,text:string,x:number,y:number,scale:number,col:Color,shadow:Color){
  let cx=x;
  for(const ch of text.toUpperCase()){
    const glyph=FONT5[ch]??FONT5[" "];
    const rows=glyph.length, cols=glyph[0].length;
    // shadow
    for(let r=0;r<rows;r++) for(let cl=0;cl<cols;cl++)
      if(glyph[r][cl]) c.rect(cx+cl*scale+1,y+r*scale+1,scale,scale,shadow);
    // glyph
    for(let r=0;r<rows;r++) for(let cl=0;cl<cols;cl++)
      if(glyph[r][cl]) c.rect(cx+cl*scale,y+r*scale,scale,scale,col);
    cx+=(cols+1)*scale;
  }
}

// ---------------------------------------------------------------------------
// 8. CONTACT SHEET  (all sprites at 4×, nearest-neighbour)
// ---------------------------------------------------------------------------
function makeContactSheet(allSprites: {label:string; canvas:Canvas}[]): Canvas {
  const scale=4;
  const pad=4;
  const cols=8;
  // measure max cell size
  let maxW=0,maxH=0;
  for(const s of allSprites){
    maxW=Math.max(maxW,s.canvas.w*scale);
    maxH=Math.max(maxH,s.canvas.h*scale);
  }
  const rows=Math.ceil(allSprites.length/cols);
  const totalW=(maxW+pad)*cols+pad;
  const totalH=(maxH+pad+10)*rows+pad; // +10 for label row
  const sheet=new Canvas(totalW,totalH);
  sheet.fill(P.night0);

  for(let i=0;i<allSprites.length;i++){
    const col=i%cols, row=Math.floor(i/cols);
    const ox=pad+col*(maxW+pad);
    const oy=pad+row*(maxH+pad+10);
    const scaled=allSprites[i].canvas.scale(scale);
    // blit
    for(let py=0;py<scaled.h;py++) for(let px=0;px<scaled.w;px++){
      const c=scaled.get(px,py);
      if((c.a??0)>0) sheet.set(ox+px,oy+py,c);
    }
  }
  return sheet;
}

// ---------------------------------------------------------------------------
// MAIN
// ---------------------------------------------------------------------------
console.log("Generating sprites…\n");

const allSprites: {label:string;canvas:Canvas}[] = [];
function emit(canvas:Canvas, filePath:string, label:string){
  save(canvas,filePath);
  allSprites.push({label,canvas});
}

// Patients
const vampire   = makeVampire();
const mummy     = makeMummy();
const werewolf  = makeWerewolf();
const frank     = makeFrank();
const skeleton  = makeSkeleton();
const ghost     = makeGhost();

emit(vampire,   SP("patients/vampire.png"),        "vampire");
emit(mummy,     SP("patients/mummy.png"),           "mummy");
emit(werewolf,  SP("patients/werewolf.png"),        "werewolf");
emit(frank,     SP("patients/frank.png"),           "frank");
emit(skeleton,  SP("patients/skeleton.png"),        "skeleton");
emit(ghost,     SP("patients/ghost.png"),           "ghost");

// X-rays (same silhouette as normal)
emit(makeVampireXray(vampire),   SP("patients/vampire_xray.png"),   "vampire_xray");
emit(makeMummyXray(mummy),       SP("patients/mummy_xray.png"),     "mummy_xray");
emit(makeWerewolfXray(werewolf), SP("patients/werewolf_xray.png"),  "werewolf_xray");
emit(makeFrankXray(frank),       SP("patients/frank_xray.png"),     "frank_xray");
emit(makeSkeletonXray(skeleton), SP("patients/skeleton_xray.png"),  "skeleton_xray");
emit(makeGhostXray(ghost),       SP("patients/ghost_xray.png"),     "ghost_xray");

// Tools
for(const name of ["xray","stethoscope","thermometer","microscope","chart"] as const){
  emit(makeTool(name), SP(`tools/${name}.png`), `tool-${name}`);
}

// Blood
for(const view of ["normal","anemia","infection"] as const){
  emit(makeBlood(view), SP(`blood/${view}.png`), `blood-${view}`);
}

// ECG
for(const r of ["normal","fast","slow","irregular"] as const){
  emit(makeECG(r), SP(`ecg/${r}.png`), `ecg-${r}`);
}

// UI
emit(makePanel(),           SP("ui/panel.png"),          "ui-panel");
emit(makeButton(false),     SP("ui/button.png"),         "ui-button");
emit(makeButton(true),      SP("ui/button_pressed.png"), "ui-button-pressed");
emit(makeStampCured(),      SP("ui/stamp_cured.png"),    "ui-stamp-cured");
emit(makeXrayLens(),        SP("ui/xray_lens.png"),      "ui-xray-lens");
emit(makeHeart(true),       SP("ui/heart_full.png"),     "ui-heart-full");
emit(makeHeart(false),      SP("ui/heart_empty.png"),    "ui-heart-empty");

// Background
emit(makeBGClinic(), BG("clinic_night.png"), "bg-clinic");

// Cover
const cover = makeCover();
save(cover, path.resolve("docs/cover_1280x720.png"));

// Contact sheet
console.log("\nRendering contact sheet…");
const sheet = makeContactSheet(allSprites);
save(sheet, path.resolve("docs/previews/sprites_4x.png"));

console.log(`\nDone! ${allSprites.length} sprites generated.`);
