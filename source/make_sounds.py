"""Rebuild game audio with numpy, scipy and ffmpeg. See licenses/ZASOBY.md for the two inputs."""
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

# Bourne Woods CC BY-SA 4.0. Preserve the field stereo image. Wind and breaths
# cross the listener at different periods. Overlap the last two seconds as a seam.
def grove(path):
    x=bp(read(path,260,26,2),220,12000)
    x=.72*x/rms(x)
    t=np.arange(len(x))/sr
    x+=stereo(wind(100,480,len(t))*(.40+.16*np.sin(t*1.63)),np.sin(.81*t)*.38)
    for k in range(2):
        breath=np.sin(t*.63+k*1.5)**4
        x[:,k]+=wind(640,5800,len(t))*(.15+.24*breath)
    for i,at in enumerate([1.3,6.9,12.6,18.3,22.9]):
        v=clock(2.4);p=np.linspace(-.88,.88,len(v))*(-1)**i
        whisper=wind(1500,4100,len(v))*.21+wind(4800,7900,len(v))*.36
        whisper+=wind(510,850,len(v))*.32+wind(1010,1180,len(v))*.18
        whisper*=np.sin(v*np.pi/2.4)**1.9*(.71+.28*np.cos(10*v))
        s=int(at*sr);x[s:s+len(v)]+=stereo(whisper,p)
    n=2*sr;a=np.linspace(0,np.pi/2,n)[:,None]
    x[:n]=np.sin(a)*x[:n]+np.cos(a)*x[-n:]
    return np.tanh(.155*x[:-n])*.89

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
    return x*(1-np.exp(-t/[.004,.003,.001,.046,.006,.118,.053][k]))*np.exp(-t*[2.9,3.8,5.6,3.1,6.5,2.5,2.9][k])
def gem(k):
    name,hz,notes=scores[k]
    x=np.zeros((len(clock(2.65)),2))
    for j,(at,tone) in enumerate(notes):
        t=clock(1.65)
        a=sound(k,hz*tone,t)/tone**.47
        start=int(sr*at)
        x[start:start+len(t)]+=stereo(a,.43*np.sin(2.29*j))
        if j%2==0:
            s=start+int(.052*sr)
            x[s:s+len(t)]+=stereo(np.sin(t*tau*hz*tone*4)*np.exp(-9*t)*(1-np.exp(-100*t))*.13,.5*(-1)**(j//2))
    t=clock(1.7)
    for c in range(2):
        response=wind(250,6000,len(t))*np.exp(-t*3.9)*np.minimum(1,t/.024)
        echo=fftconvolve(x[:,c],response)[:len(x)]
        x[:,c]+=.27*rms(x[:,c])*echo/rms(echo)
    y=x.copy()
    for at,v in [(.161,.21),(.31,.14),(.465,.11)]:
        n=int(sr*at);y[n:]+=x[:-n,::-1]*v
    y=fade(y,.004,.5)
    return .82*np.tanh(y*.18/rms(y))

if __name__=='__main__':
    woods=grove(sys.argv[1]);neigh=horse(sys.argv[2])
    encode(out/'woods',woods,88)
    encode(out/'neigh',neigh,80)
    for i in range(4):encode(out/('hoof-'+str(i)),hoof(i),64)
    for k,(name,_,_) in enumerate(scores):
        encode(out/('gem-'+name),gem(k),96)
