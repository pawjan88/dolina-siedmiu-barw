"""Rebuild game audio with numpy, scipy and ffmpeg. See licenses/ZASOBY.md for the inputs.

Without arguments it rebuilds the forest and the crystals. Pass the recording of
the horse to rebuild the neigh and the hooves as well.
"""
import subprocess as sp
from pathlib import Path
import sys
import numpy as np
from scipy.signal import butter,sosfilt,fftconvolve

root=Path(__file__).resolve().parents[1]/'dist'
out=root/'assets'
sr=32000
rng=np.random.default_rng(349)
tau=np.pi*2
def clock(s): return np.arange(round(sr*s))/sr
def rms(x): return np.sqrt(np.mean(x*x))
def bp(x,a,b):
    return sosfilt(butter(3,[a,b],fs=sr,btype='bandpass',output='sos'),x,axis=0)
def read(f,start,duration,ch):
    data=sp.check_output(['ffmpeg','-v','error','-ss',str(start),'-i',str(f),'-t',str(duration),
                          '-ar',str(sr),'-ac',str(ch),'-f','f32le','-'])
    return np.frombuffer(data,dtype='<f4').reshape(-1,ch).astype(float)
def encode(name,x,rate=80):
    ch=1 if x.ndim==1 else x.shape[1]
    sp.run(['ffmpeg','-y','-v','error','-f','f32le','-ar',str(sr),'-ac',str(ch),'-i','-',
            '-map_metadata','-1','-codec:a','libmp3lame','-b:a',str(rate)+'k',str(name)+'.mp3'],
           input=x.astype('<f4').tobytes(),check=True)
    print(name.name,round(len(x)/sr,2),'s',round(20*np.log10(rms(x)),2),'dB RMS')
def fade(x,fadein,fadeout):
    for segment,n in [(x,fadein),(x[::-1],fadeout)]:
        ramp=np.sin(np.linspace(0,np.pi/2,round(n*sr)))**2
        segment[:len(ramp)]*=ramp if x.ndim==1 else ramp[:,None]
    return x
def normalize(x,level=.83):
    return x*(level/np.max(np.abs(x)))
def wind(lo,hi,n):
    x=bp(rng.standard_normal(n),lo,hi)
    return x/rms(x)
def stereo(x,pan=0):
    return x[:,None]*np.column_stack((np.sqrt(1-pan),np.sqrt(1+pan)))

# A dusk forest. Every added layer repeats after exactly LOOP seconds, and the
# file carries a margin on both sides, so that the game can loop inside it.
LOOP,MARGIN=30,.25
def hall(x,seconds,decay,wet,wrap=False):
    t=clock(seconds)
    y=x.copy()
    for c in range(2):
        response=wind(220,4200,len(t))*np.exp(-t*decay)*np.minimum(1,t/.05)
        if wrap:
            echo=np.fft.irfft(np.fft.rfft(x[:,c])*np.fft.rfft(response,len(x)),len(x))
        else:echo=fftconvolve(x[:,c],response)[:len(x)]
        y[:,c]+=wet*rms(x[:,c])*echo/rms(echo)
    return y
def grove(path):
    n=LOOP*sr
    x=read(path,0,LOOP+.04,2)
    x=np.pad(x,((0,max(0,n-len(x))),(0,0)))[:n]
    x=.8*x/rms(x)
    t=np.arange(n)/sr
    # A slow, hollow chord. Its upper notes survive on small speakers.
    pad=np.zeros((n,2))
    for j,(hz,loud,turns) in enumerate([(73.4,.30,1),(110,.24,2),(146.8,.24,3),(220,.17,2),(261.6,.10,1),(349.2,.09,3)]):
        for c in range(2):
            f=round((hz*(1+.0021*(c-.5)))*LOOP)/LOOP
            swell=.55+.45*np.sin(tau*turns*t/LOOP+j*1.9+c*.7)
            pad[:,c]+=np.sin(tau*f*t+j)*swell*loud
    # A few glassy notes far between the trees.
    glass=np.zeros((n,2))
    for j,(at,hz) in enumerate([(3.4,1174.7),(3.95,1396.9),(13.2,880),(13.9,1318.5),(22.3,1046.5),(22.75,1174.7),(23.6,698.5)]):
        v=clock(3.2)
        note=(np.sin(tau*hz*v)+.3*np.sin(tau*hz*2.76*v)*np.exp(-5*v))*np.exp(-1.7*v)*(1-np.exp(-60*v))
        s=int(at*sr);glass[s:s+len(v)]+=stereo(note*.17,.75*np.sin(2.4*j))
    x+=hall(pad*.9,3,1.2,.5,True)+hall(glass,4,1.0,1.1,True)
    x=np.tanh(x*.115/rms(x)*1.15)
    m=round(MARGIN*sr)
    return np.concatenate((x[-m:],x,x[:m]))

# Rare sounds that the game places between the loops: a whisper that crosses
# from side to side, falling glass and a lost phrase of a wooden flute.
def mist(k):
    x=np.zeros((len(clock([4.6,6.2,6.6][k])),2))
    if k==0:
        for j,(at,length) in enumerate([(.1,1.1),(1.05,.8),(1.75,1.5)]):
            v=clock(length)
            a=wind(1350,3100,len(v))*.5+wind(4300,7200,len(v))*.34+wind(480,900,len(v))*.3
            a*=np.sin(v/length*np.pi)**1.6*(.62+.38*np.sin(tau*(5.1+j)*v)**2)
            s=int(at*sr);p=np.linspace(-.8,.8,len(v))*(-1)**j
            x[s:s+len(v)]+=stereo(a,p)
        return finish(hall(x,2.6,1.6,.9),.075)
    if k==1:
        for j,hz in enumerate([1760,1396.9,1174.7,880,932.3,587.3]):
            v=clock(2.6);at=[0,.31,.66,1.12,1.75,2.3][j]
            note=(np.sin(tau*hz*v)+.35*np.sin(tau*hz*2.01*v)*np.exp(-6*v))*np.exp(-2*v)*(1-np.exp(-90*v))
            s=int((.05+at)*sr);x[s:s+len(v)]+=stereo(note*(1-.09*j),.8*np.sin(1.9*j))
        return finish(hall(x,3.6,1.1,1.0),.085)
    for at,hz,length in [(.1,440,1.25),(1.3,466.2,.75),(2.0,349.2,.9),(2.85,293.7,1.9)]:
        v=clock(length)
        w=tau*hz*v+.05*hz/10*np.sin(tau*4.6*v)*np.minimum(1,v*1.6)*.28
        note=np.sin(w)+.16*np.sin(2*w)+.09*np.sin(3*w)+.10*wind(hz*1.6,hz*4,len(v))
        note*=np.minimum(1,v/.11)*np.minimum(1,(length-v)/.3)
        s=int(at*sr);x[s:s+len(v)]+=stereo(note,-.35)
    return finish(hall(x,3.6,1.2,1.0),.08)
def finish(x,level):
    x=fade(x,.01,1.4)
    return np.tanh(x*level/rms(x))

def horse(path):
    x=bp(read(path,.066,1.71,1)[:,0],210,8650)
    return fade(.85*np.tanh(.20*x/rms(x)),.04,.245)

# Two impacts per shoe. Damped wood and earth resonances, with a shorter
# granular component for contact between hoof and grass.
def hoof(i):
    t=clock(.196)
    pitch=[1.06,.96,1.0,.925][i]
    u=t*pitch
    x=0
    for delay,f,loud,decay in [(0,132,.83,26),(.003,312,.6,62),(.012,733,.28,83),(.015,441,.36,58),(.016,159,.6,35),(.021,1040,.11,88)]:
        v=np.maximum(0,u-delay)
        x+=np.sin(tau*(v*f+.18*(1-np.exp(-130*v))))*np.exp(-decay*v)*loud
    x+=wind(720,4400,len(t))*.27*np.exp(-78*u)
    x+=wind(250,1480,len(t))*.26*np.exp(-35*u)
    x+=wind(1300,6200,len(t))*.065*np.exp(-17*u)
    return normalize(fade(x,.001,.025))

# Seven signatures: warm bells, a plucked harp, a music box, breathy flute,
# rising water drops, bowed crystal and a choir with a bright shower of overtones.
scores=[
 ('ruby',261.63,[(0,1),(.126,1.5),(.29,2),(.48,2.5)]),
 ('amber',293.66,[(0,1),(.088,1.25),(.176,1.5),(.264,2),(.44,3),(.64,2.5)]),
 ('citrine',329.63,[(0,2),(.185,1.5),(.275,1.25),(.47,2),(.57,3)]),
 ('jade',349.23,[(0,1),(.258,1.5),(.58,1.333),(.77,2)]),
 ('aquamarine',392,[(0,1),(.15,2),(.25,1.5),(.445,3),(.564,2.5),(.76,2)]),
 ('sapphire',440,[(0,1),(.058,1.5),(.39,2),(.55,1.5),(.753,1.2)]),
 ('amethyst',493.88,[(0,1),(.06,1.2),(.12,1.5),(.18,2),(.33,3),(.42,2),(.5,2.4),(.614,3),(.82,4)])]
def sound(k,f,t):
    v=tau*f*t
    if k==0:
        x=np.sin(v)+.42*np.sin(2.015*v)*np.exp(-4*t)+.18*np.sin(3.92*v)*np.exp(-7*t)
    elif k==1:
        x=sum(np.sin(v*n)*np.exp(-(n-1)*3.1*t)/n for n in range(1,8))
        x+=wind(880,2350,len(t))*.11*np.exp(-75*t)
    elif k==2:
        x=np.sin(v+.26*np.sin(3.17*v)*np.exp(-14*t))+.22*np.sin(2.76*v)*np.exp(-7*t)
    elif k==3:
        v+=.43*np.sin(30*t)*np.minimum(1,t*3)
        x=(np.sin(v)+.27*np.sin(2*v)+.075*np.sin(3*v)+.075*wind(785,3180,len(t)))*(.75+.25*np.cos(9*t))
    elif k==4:
        b=v*(1-.37*np.exp(-28*t))
        x=np.sin(b)+.37*np.sin(2*b)+.13*np.sin(4.01*b)*np.exp(-3.4*t)
    elif k==5:
        x=(np.sin(v)+np.sin(v*1.004)+.27*np.sin(v*2.013))*(.8+.2*np.sin(t*25))
    else:
        x=(np.sin(v)+np.sin(.996*v)+.51*np.sin(1.995*v)+.29*np.sin(3.006*v))*(.82+.18*np.sin(37*t))
    return x*(1-np.exp(-t/[.004,.003,.001,.046,.006,.118,.053][k]))*np.exp(-t*[1.25,1.5,1.9,1.35,2.1,1.1,1.3][k])
def gem(k):
    # The motif, a slower answer in reverse order, and a last chord
    # that rings out through the valley.
    name,hz,notes=scores[k]
    x=np.zeros((len(clock(7.4)),2))
    phrase=[(at,tone,1) for at,tone in notes]
    begin=notes[-1][0]+.85
    phrase+=[(begin+at*1.7,tone*(.5 if tone>=2 else 1),.72) for at,tone in [(a,b) for (a,_),(_,b) in zip(notes,notes[::-1])]]
    close=begin+notes[-1][0]*1.7+.75
    phrase+=[(close+i*.11,tone,.62) for i,tone in enumerate([.5,1,1.5,2])]
    for j,(at,tone,loud) in enumerate(phrase):
        t=clock(3.4)
        a=fade(sound(k,hz*tone,t),.0005,.6)*loud/tone**.47
        start=int(sr*at);end=min(len(x),start+len(t))
        x[start:end]+=stereo(a,.43*np.sin(2.29*j))[:end-start]
        if j%2==0:
            s=start+int(.052*sr);end=min(len(x),s+len(t))
            x[s:end]+=stereo(np.sin(t*tau*hz*tone*4)*np.exp(-4*t)*(1-np.exp(-100*t))*.11*loud,.5*(-1)**(j//2))[:end-s]
    x=hall(x,3.4,1.5,.42)
    y=x.copy()
    for at,v in [(.161,.21),(.31,.14),(.465,.11)]:
        n=int(sr*at);y[n:]+=x[:-n,::-1]*v
    y=fade(y,.004,2)
    return .82*np.tanh(y*.16/rms(y))

if __name__=='__main__':
    encode(out/'woods',grove(root.parent/'source/takes/forest.mp3'),88)
    for i in range(3):encode(out/('mist-'+str(i)),mist(i),72)
    if len(sys.argv)>1:
        encode(out/'neigh',horse(sys.argv[1]),80)
        for i in range(4):encode(out/('hoof-'+str(i)),hoof(i),64)
    for k,(name,_,_) in enumerate(scores):
        encode(out/('gem-'+name),gem(k),80)
