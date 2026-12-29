"""Original soundtrack for a demo video, synthesised from nothing (so no licensing), plus UI sounds placed from cues.json.
Reads config.json (duration), music.json (mood, tempo, sections) and timeline.json (scene starts, written by render.mjs cues/all).
Writes music.wav and prints levels. Needs numpy + scipy. About 20-30 s for a 60 s track."""
import json, os, wave, numpy as np
from functools import lru_cache
from scipy.signal import butter, sosfilt, fftconvolve
load=lambda f,d:json.load(open(f,encoding='utf8')) if os.path.exists(f) else d
CFG=load('config.json',{}); M=load('music.json',{}); SC=load('timeline.json',[]); CUES=load('cues.json',[])
SR=48000; DUR=float(CFG['duration']); N=int(SR*DUR); BPM=float(M.get('bpm',120)); B=60/BPM; BAR=4*B; rng=np.random.default_rng(M.get('seed',11)); TR=int(M.get('transpose',0)); MOOD=M.get('mood','bright')
END=float(M['end']) if M.get('end','auto')!='auto' else float(SC[-1][0] if SC else DUR-4)
# chords (4 bars), bass roots, melody [(beat, note)] per bar, lead, drum weight, home chord for the ending
MOODS={
 'bright':dict(ch=[([57,61,64,66,69],38),([57,59,62,66,69],35),([55,59,62,66,69],31),([57,59,62,64,69],33)],mel=[[(0,78),(.75,76),(1.5,74),(2.5,69),(3,71),(3.5,74)],[(0,76),(.75,74),(1.5,71),(2.5,69),(3.25,66)],[(0,74),(.75,71),(1.5,74),(2.5,78),(3,76),(3.5,74)],[(0,76),(1,74),(1.5,76),(2.5,81),(3.25,78)]],lead='marimba',kick=1.,clap=1.,hats=1.,root=38,home=[50,57,61,64,66,69],run=[62,66,69,73,76,78]),
 'warm':dict(ch=[([53,57,60,64,67],41),([52,55,59,62,67],40),([50,53,57,60,64],38),([50,55,58,60,65],36)],mel=[[(0,72),(1.5,69),(2,67),(3,64)],[(0,67),(1,71),(2.5,74)],[(0,72),(1.5,69),(2.5,65),(3.25,69)],[(0,70),(1,67),(2.5,72)]],lead='keys',kick=.7,clap=.45,hats=.6,root=41,home=[53,57,60,64,67,72],run=[65,69,72,76,79,81]),
 'driven':dict(ch=[([57,60,64,67,71],45),([53,57,60,64,69],41),([55,59,60,64,67],36),([55,59,62,66,69],43)],mel=[[(0,76),(.5,79),(1.5,76),(2,74),(2.75,71),(3.5,72)],[(0,72),(.5,76),(1.5,72),(2,69),(3,72)],[(0,76),(.5,79),(1.5,83),(2.5,79),(3.25,76)],[(0,74),(.75,78),(1.5,74),(2.5,71),(3.25,74)]],lead='pluck',kick=1.1,clap=1.,hats=1.2,root=45,home=[57,60,64,67,71,76],run=[69,72,76,79,83,84]),
 'bold':dict(ch=[([55,59,62,66,71],40),([52,55,59,62,64],36),([55,59,62,64,69],43),([54,57,62,64,69],38)],mel=[[(0,76),(.5,79),(1,83),(2.5,81),(3.25,79)],[(0,79),(.75,76),(1.5,74),(2.5,76)],[(0,83),(.5,81),(1.5,79),(2.5,74),(3,76)],[(0,78),(.75,81),(1.5,78),(2.5,74),(3.25,76)]],lead='pluck',kick=1.15,clap=1.,hats=1.1,root=43,home=[55,59,62,66,69,74],run=[67,71,74,78,81,83]),
 'calm':dict(ch=[([55,59,62,66,69],43),([52,55,59,62,66],40),([48,55,59,62,64],36),([54,57,59,62,66],38)],mel=[[(0,74),(2,71)],[(0,69),(2.5,66)],[(0,71),(2,74),(3,76)],[(0,74),(2.5,69)]],lead='marimba',kick=0.,clap=0.,hats=.35,root=43,home=[55,59,62,66,69,74],run=[67,71,74,78,81,83]),
}
X=MOODS[MOOD]; NB=int(np.ceil(DUR/BAR))
def sections():
    s=M.get('sections','auto')
    if s!='auto': return s                                   # [[startBar,"intro|light|full|break|soft"], ...]
    st=[int(round(a/BAR)) for a,_ in SC] or [0]; e=int(END//BAR); out=[[0,'intro']]; mid=[b for b in st[1:-1] if b<e]
    if not mid: return out+[[min(2,max(1,e//4)),'full']]
    out.append([mid[0],'light']); 
    if len(mid)>1: out.append([mid[1],'full'])
    if len(mid)>3: k=mid[len(mid)//2]; out+= [[k-1,'break'],[k,'full']]   # one bar of air before the middle scene
    if len(mid)>2: out.append([mid[-1],'soft'])
    return sorted(out,key=lambda x:x[0])
SEC=sections(); kind=lambda b:[k for a,k in SEC if a<=b][-1]
hz=lambda m:440*2**((m+TR-69)/12); T=lambda d:np.arange(int(SR*d))/SR
def memo(f): g=lru_cache(None)(f); return lambda *a:g(*[tuple(x) if isinstance(x,list) else x for x in a])
def filt(x,f,k='low',o=2): return sosfilt(butter(o,f,k,fs=SR,output='sos'),x,axis=0)
bus=lambda:np.zeros((N+SR*8,2))
def put(b,t,x,g=1.,pan=0.):
    i=int(round(t*SR))
    if i<0 or i>=len(b): return
    if x.ndim==1: a=(pan+1)*np.pi/4; x=np.column_stack((x*np.cos(a),x*np.sin(a)))*1.414
    n=min(len(x),len(b)-i); b[i:i+n]+=x[:n]*g
# ---- instruments
@memo
def marimba(m,v=1.):
    t=T(1.1); f=hz(m); d=.42*(60/m)**1.2; x=np.sin(2*np.pi*f*t)*np.exp(-t/d)+.30*np.sin(2*np.pi*3.93*f*t)*np.exp(-t/(d*.22))*v+.10*np.sin(2*np.pi*9.6*f*t)*np.exp(-t/.02)*v
    return (x+.12*filt(rng.standard_normal(len(t)),[500,3000],'band')*np.exp(-t/.008))*np.minimum(1,t/.0015)*v*.5
# saw via one wavetable per harmonic count: summing sines per note made this script take minutes
TB={}
def saw(f,t,ph=0.):
    n=max(1,min(13,int(4999.999//f)))
    if n not in TB: q=2*np.pi*np.arange(16385)/16384; TB[n]=sum(np.sin(k*q)/k for k in range(1,n+1))
    u=((f*t+ph/(2*np.pi))%1.)*16384; i=u.astype(int); w=u-i; g=TB[n]; return g[i]*(1-w)+g[i+1]*w
@memo
def pluck(m,v=1.): t=T(.7); f=hz(m); x=saw(f,t)+saw(f*1.004,t,1.); return (filt(x,900)*.6+filt(x,4200)*np.exp(-t/.05))*np.exp(-t/.19)*np.minimum(1,t/.002)*.27*v
@memo
def keys(ms,d,v=1.):
    t=T(d+.6); o=np.zeros((len(t),2)); env=np.minimum(1,t/.006)*np.exp(-t/(d*1.1))*np.clip((d+.55-t)/.5,0,1)
    for i,m in enumerate(ms):
        f=hz(m); mod=np.sin(2*np.pi*f*t)*(1.1*np.exp(-t/.35)+.25)*v+np.sin(2*np.pi*14*f*t)*.10*np.exp(-t/.05); x=np.sin(2*np.pi*f*1.0015*t+mod)+np.sin(2*np.pi*f*.9985*t+mod*.8); p=.5+.6*(i/max(1,len(ms)-1)-.5); tr=.12*np.sin(2*np.pi*4.2*t); o[:,0]+=x*(1-p+tr*.5); o[:,1]+=x*(p-tr*.5)
    return filt(o*env[:,None],3800)*.13*v
@memo
def pad(ms,d,c0,c1):
    t=T(d+.8); o=np.zeros((len(t),2))
    for m in ms:
        for dt in(-.11,-.04,.05,.12): x=saw(hz(m+dt),t,rng.uniform(0,6)); p=.5+dt*3.4; o[:,0]+=x*(1-p); o[:,1]+=x*p
    a=filt(o,c0); b=filt(o,c1); w=np.clip(t/d,0,1)[:,None]; e=np.clip(t/.35,0,1)*np.clip((d+.75-t)/.7,0,1); return (a*(1-w)+b*w)*e[:,None]*.032
@memo
def bass(m,d,v=1.): t=T(d+.05); f=hz(m); x=np.sin(2*np.pi*f*t)+.35*filt(saw(f,t),420)*np.exp(-t/.25)+.20*np.sin(4*np.pi*f*t)*np.exp(-t/.15); return np.tanh(x*1.2)*np.minimum(1,t/.005)*np.clip((d+.04-t)/.05,0,1)*.42*v
def kick(): t=T(.42); f=47+115*np.exp(-t/.032); x=np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.15)+.22*filt(rng.standard_normal(len(t)),[1500,6000],'band')*np.exp(-t/.004); return np.tanh(x*1.5)*.85*np.clip((.42-t)/.05,0,1)
def clap(): t=T(.32); n=filt(rng.standard_normal((len(t),2)),[900,7500],'band'); e=sum(np.where(t>=o,np.exp(-(t-o)/.007),0) for o in(0,.010,.021))*.6+np.where(t>.028,np.exp(-(t-.028)/.075),0); return n*e[:,None]*.36
def hat(d=.035,g=1.): t=T(.25); return filt(rng.standard_normal(len(t)),7500,'high')*np.exp(-t/d)*.16*g
def shaker(g=1.): t=T(.12); return filt(rng.standard_normal(len(t)),[4500,11000],'band')*np.minimum(1,t/.018)*np.exp(-t/.030)*.17*g
def riser(d): t=T(d); return filt(rng.standard_normal((len(t),2)),[600,9000],'band')*((t/d)**2.6)[:,None]*.13
LEAD={'marimba':lambda m,v:marimba(m,v),'keys':lambda m,v:keys([m],.9,v)*2.6,'pluck':lambda m,v:pluck(m,v)}[X['lead']]
KD,CL=kick(),clap(); kb,pb,bb,db,mb,fx=[bus() for _ in range(6)]; duck=np.ones(N+SR*8)
def k_at(t,g=1.):
    if X['kick']<=0: return
    put(db,t,KD,g*min(1.1,X['kick'])); i=int(t*SR); n=int(.26*SR); u=np.arange(n)/n; s=duck[i:i+n]; duck[i:i+n]=np.minimum(s,1-.62*g*(1-u[:len(s)])**1.6)
# ---- arrangement
fulls=0
for bar in range(NB):
    t0=bar*BAR
    if t0>=END-.01: put(pb,max(t0,END),pad(X['home'][1:],BAR,700,900),.85); continue
    ch,ro=X['ch'][bar%4]; k=kind(bar); intro,brk,soft,full=(k==z for z in('intro','break','soft','full')); fulls+=full; d=min(BAR,END-t0)
    put(pb,t0,pad(ch,d,*((350,900) if intro else (1100,1700) if full else (700,900))),1.15 if intro or brk else .85)
    if intro or brk: put(kb,t0,keys(ch,.85*d,.6),.8)
    else:
        for s,dd,v in [(0,.55,.85),(1.5,.3,.65),(2.5,.5,.8),(3.5,.2,.5)]:
            if s*B<d: put(kb,t0+s*B,keys(ch,dd,v),.85)
    if not intro:
        for s,dd,o,v in ([(0,.8*d,0,.8)] if brk else [(0,.84*B,0,1),(1.5,.4*B,0,.8),(2,.72*B,0,.95),(3,.36*B,12,.65),(3.5,.4*B,7,.75)]):
            if s*B<d: put(bb,t0+s*B,bass(ro+o,dd,v))
    if not intro and not brk:
        for q in range(4):
            if q*B<d and not(soft and q in(1,3)): k_at(t0+q*B,.95 if q%2==0 else .8)
            if q in(1,3) and q*B<d: put(db,t0+q*B,CL,(.9 if full else .55)*X['clap'])
        for e in range(8):
            if e*B/2>=d: break
            put(db,t0+e*B/2+(.014 if e%2 else 0),shaker(1. if e%2 else .6),.9*X['hats'],.35)
            if full and e%2: put(db,t0+e*B/2,hat(.05),.9*X['hats'],-.25)
        if full:
            for e in(3,7,11,14):
                if e*B/4<d: put(db,t0+e*B/4+.010,hat(.018,.6),.8*X['hats'],-.4)
        if bar%4==3 and X['clap']>0:
            for e,g in((13,.45),(14,.6),(15,.8)):
                if e*B/4<d: put(db,t0+e*B/4,CL,g*.5*X['clap'])
    arp=[ch[i]+12 for i in(0,2,3,1,4,2,3,2)]
    if bar>=1:
        for e,m in enumerate(arp):
            if e*B/2<d: put(mb,t0+e*B/2+rng.uniform(0,.004),marimba(m,.3 if intro else .42),.75,.45*np.sin(e*1.9))
    if brk:
        for e in range(16):
            if e*B/4<d: put(mb,t0+e*B/4,marimba(arp[(e*3)%8]+(12 if e%4==2 else 0),.26),.7,.6*np.sin(e*2.3))
    if full or soft:
        for b,m in X['mel'][bar%4]:
            if b*B<d: put(mb,t0+b*B,LEAD(m,.95),1.0,-.08)
            if b*B<d and full and fulls>12: put(mb,t0+b*B,marimba(m+12,.4),.55,.3)   # octave double keeps a long middle from going flat
for a,_ in SC[1:]: put(fx,a-1.0,riser(1.0),.75)
# ending: lands with the logo, then rings out (decaying bass, so nothing stops dead)
for i,m in enumerate(X['run']): put(mb,END+i*.0625,marimba(m,.9),1.)
tail=max(1.5,DUR-END-.6); put(kb,END,keys(X['home'],tail,.95),1.3); y=bass(X['root'],tail,.95); put(bb,END,y*np.exp(-np.arange(len(y))/SR/1.1)); k_at(END,.9); put(db,END,CL,.6*X['clap'])
for i,m in enumerate([X['run'][-2]-2+0,X['run'][-1]]): put(mb,END+1.5+i*.125,marimba(X['run'][-1] if i else X['run'][2]+12,.6),.9,.3)
# ---- interface sounds, tuned to the key
r0=X['run'][0]; NOTE=X['run'][:4]
def tone(f0,f1,d,dec): t=T(d); f=f1+(f0-f1)*np.exp(-t/.02); return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/dec)*np.minimum(1,t/.001)
def sweep(d,a,b,g): t=T(d); n=rng.standard_normal((len(t),2)); lo=filt(n,[a,a*3],'band'); hi=filt(n,[b,min(b*2.5,16000)],'band'); u=(t/d)[:,None]; return (lo*(1-u)+hi*u)*(np.sin(np.pi*u)**1.6)*g
def bell(ms,gap,d,dec,g): return np.sum([np.pad(tone(hz(m),hz(m),d,dec)*g,(int(i*gap*SR),0))[:int(d*SR)] for i,m in enumerate(ms)],0)
def ui_sound(k,x):
    t=T(.06)
    if k=='tap': return tone(900,420,.09,.022)*.42
    if k=='click': return tone(2600,1500,.04,.006)*.38
    if k in('key','key2'): return (filt(rng.standard_normal(len(t)),[1400,5200],'band')*np.exp(-t/.007)*.5+np.sin(2*np.pi*230*t)*np.exp(-t/.012)*.25)*(.24 if k=='key' else .8)*rng.uniform(.8,1.1)
    if k=='whoosh': return sweep(.85,350,2600,.42)
    if k=='whoosh2': return sweep(1.0,2600,350,.32)
    if k=='swish': return sweep(.42,1200,4200,.24)
    if k=='pop': return tone(320,760,.12,.035)*.26
    if k=='drop': t=T(.22); f=500+900*(t/.22)**.6; return np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t/.05)*np.minimum(1,t/.003)*.34
    if k=='shutter': t=T(.16); c=lambda o:np.where(t>=o,np.exp(-(t-o)/.009),0); return filt(rng.standard_normal(len(t)),[900,7000],'band')*(c(0)+.8*c(.075))*.75
    if k=='note': return marimba((NOTE+[X['run'][-1]])[int(x or 0)%5]+12*(X['run'][0]<64),1.)*1.1
    if k=='ding': return bell([r0+19,r0+24],.11,.9,.28,.16)
    if k=='chime': return bell([r0+12,X['run'][2]+12],.06,1.1,.30,.11)
    if k=='success': return bell([r0+12,X['run'][1]+12,X['run'][2]+12,r0+24],.07,1.3,.35,.12)
    raise SystemExit(f'unknown cue sound: {k}')
ui=bus()
for t,k,x in CUES: put(ui,t-(.02 if k in('whoosh','swish','whoosh2') else 0),ui_sound(k,x))
# ---- space and mix
def ir(d,dec,lo,hi): t=T(d); n=rng.standard_normal((len(t),2))*np.exp(-t/dec)[:,None]*np.clip(t/.012,0,1)[:,None]; n=filt(filt(n,hi),lo,'high'); return n/np.sqrt((n**2).sum(0))
R=ir(2.4,.55,250,6500)
rev=lambda x,g:np.column_stack([fftconvolve(x[:,c],R[:,c])[:len(x)] for c in(0,1)])*g
def delay(x,d,g):
    o=np.zeros_like(x); s=x; n=int(d*SR)
    for _ in range(4): s=np.vstack((np.zeros((n,2)),s[:-n]))[:,::-1]*g; o+=s
    return filt(o,3800)
D=duck[:,None]; mel=mb+delay(mb,.75*B,.30)*.55
mix=pb*D*1.35+filt(kb,140,'high')*(.35+.65*D)+bb*D*1.02+db*.80+mel*.88*(.6+.4*D); mix+=rev(kb*.5+mb*.55+pb*.35+db*.10,.30)+fx*.9; mix+=ui*float(M.get('ui',.8))+rev(ui,.12)
mix=filt(mix,28,'high')[:N]; mix=mix+filt(mix,3000,'high',1)*.75-filt(mix,95,'low',1)*.34   # brighter and lighter in the sub: people watch on laptops and phones
a,b=int(SR*DUR*.3),int(SR*END); mix/=np.sqrt((mix[a:b]**2).mean())/.150; mix=np.tanh(mix*1.02)/np.tanh(1.02)*.98
f=np.ones(N); n=int(.02*SR); f[:n]=np.linspace(0,1,n); z=int(min(1.4,DUR*.1)*SR); f[-z:]=np.linspace(1,0,z)**1.4; mix*=f[:,None]; mix*=.89/np.abs(mix).max()
if not np.isfinite(mix).all() or np.abs(mix).max()<.1: raise SystemExit('bad audio')
db_=lambda a,b:round(float(20*np.log10(np.sqrt((mix[int(a*SR):int(b*SR)]**2).mean())+1e-9)),1)
print(MOOD,'sections',SEC,'end',END); print('level per scene (dB):',[db_(a,min(b,DUR)) for a,b in SC] or db_(0,DUR)); s=mix.mean(1); F=np.abs(np.fft.rfft(s))**2; fq=np.fft.rfftfreq(len(s),1/SR)
print('tone balance (dB):',{f'{a}-{b}':round(float(10*np.log10(F[(fq>=a)&(fq<b)].sum()/F.sum())),1) for a,b in((20,80),(80,500),(500,2000),(2000,6000),(6000,20000))})
with wave.open('music.wav','wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix*32767).astype('<i2').tobytes())
