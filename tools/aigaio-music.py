"""Render the original Αιγαίο score and cues. Run from the repo with NumPy, SciPy and ffmpeg."""
from functools import cache
from pathlib import Path
import subprocess
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

out = Path('aigaio/audio')
out.mkdir(exist_ok=True)
rate = 32000
rng = np.random.default_rng(410)
tau = np.pi*2
pulse = .26  # 7/8, grouped 3 + 2 + 2
bar = pulse*7

def noise(t, low, high):
    return sosfilt(butter(2, (low, high), fs=rate, btype='bandpass', output='sos'), rng.normal(size=len(t)))

@cache
def string(key, kind, up):
    """A pair of slightly detuned courses for the lead, single strings for accompaniment."""
    lead = kind == 'lead'
    bass = kind == 'bass'
    t = np.arange(int(rate*1.65))/rate
    f = 440*2**((key-69)/12)
    x = np.zeros_like(t)
    for cents in ([-3.8, 3.8] if lead else [0]):
        onset = .005 if cents > 0 else 0
        u = np.maximum(t-onset, 0)
        # Initial pitch transient, very slight vibrato, progressively damped upper partials.
        cycles = f*(2**(cents/1200)*u + .00019*(1-np.exp(-u*46)))
        if lead:
            cycles += .000103*f*np.sin(tau*5.6*u)*np.minimum(1, u*3)
        wave = np.zeros_like(t)
        for n in range(1, min(22, int(14000/f))):
            weight = np.sin(np.pi*n*(.136 if up else .174))/(n**(.86 if lead else 1.46))
            resonance = 1+.32*np.cos(f*n/151)+.47*np.exp(-((f*n-1230)/590)**2)
            decay = (2.6 if lead else 3.3)+n*(.67 if lead else 1.24)
            wave += weight*resonance*np.exp(-decay*u)*np.sin(tau*n*cycles*(1+.000017*n*n))
        x += wave*(1-np.exp(-680*u))
    x /= np.max(abs(x))
    x += (.135 if lead else .044)*noise(t, 1450, 9600)*np.exp(-115*t)
    return x

@cache
def drum(name):
    t = np.arange(rate//2)/rate
    if name == 'dum':
        return np.sin(tau*(114*t+.99*(1-np.exp(-70*t))))*np.exp(-14*t)+.17*noise(t,260,2300)*np.exp(-76*t)
    if name == 'tak':
        return .55*np.sin(tau*354*t)*np.exp(-34*t)+.55*noise(t,620,5600)*np.exp(-37*t)
    if name == 'clap':
        return noise(t,850,5100)*sum(np.exp(-42*np.maximum(t-s,0))*(t>=s) for s in [0,.009,.022,.047])
    if name == 'tick':
        return (.65*np.sin(tau*1030*t)+np.sin(tau*1810*t)+noise(t,2500,9800))*np.exp(-145*t)
    return noise(t,5400,13800)*(1-np.exp(-620*t))*np.exp(-34*t)

def play(x, when, note, length, amp, kind='lead', up=False):
    sound = drum(note) if isinstance(note,str) else string(note,kind,up)
    start = round(when*rate)
    count = min(len(x)-start, len(sound), round(length*rate))
    if count<=0: return
    piece = sound[:count]*amp
    fade = min(len(piece), int(.035*rate))
    piece[-fade:] *= np.linspace(1,0,fade)
    x[start:start+count] += piece

def room(x):
    t = np.arange(rate)/rate
    impulse = noise(t,230,6400)*np.exp(-7*t)*(t>.027)
    impulse /= np.linalg.norm(impulse)
    impulse[int(.047*rate)] += .55
    return x+.22*fftconvolve(x,impulse)[:len(x)]

def render(name, data):
    mp3 = name.endswith('mp3')
    cmd = ['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(rate),'-ac','1','-i','-']
    if mp3: cmd += ['-ar','44100','-b:a','112k']
    else: cmd += ['-ar','24000']
    subprocess.run(cmd+[str(out/name)],input=data.astype('<f4').tobytes(),check=True)

# Each row is one bar. Dots hold a note, dashes leave space, pairs split an eighth.
chords = {
 'D': (38, [57,62,66,69]), 'E': (39, [55,58,63,67]), 'g': (43, [55,58,62,67]),
 'c': (36, [55,60,63,67]), 'd': (38, [57,62,65,69]), 'F': (41, [57,60,65,69]),
 'B': (34, [53,58,62,65]), 'A': (33, [52,57,61,67]), 'C': (36, [55,60,64,67])
}
a = [
 'D  69 . 7069 67 66 6366 62', 'E  63 . 66 67 . 70 69',
 'g  67 6970 74 72 70 6967 66', 'D  69 . . 66 . 62 -',
 'D  62 6366 67 69 . 7069 67', 'c  72 . 70 67 63 67 70',
 'E  69 6766 67 63 . 6263 66', 'D  62 . . - 57 61 62',
]
b = [
 'g  74 . 7574 72 70 6970 72', 'D  69 . 67 66 67 69 .',
 'E  70 69 67 63 . 67 70', 'D  69 . 6766 62 . - 69',
 'g  70 72 74 79 . 77 75', 'c  75 . 74 72 70 67 63',
 'E  67 6967 66 63 6263 66 63', 'D  62 . . 69 67 66 63',
]
c = [
 'd  65 . 67 69 . 7270 69', 'F  72 . 74 77 . 76 74',
 'C  72 7472 70 67 . 64 67', 'd  69 . . 65 . 62 -',
 'B  70 . 69 65 62 6567 69', 'g  67 . 69 70 72 74 .',
 'A  76 7473 74 76 70 69 67', 'd  65 64 62 57 . 60 62',
]
score = a+b+c+c+b+a
track = np.zeros(round(rate*(len(score)*bar+2)))
for i,row in enumerate(score):
    at = i*bar
    chord,*notes = row.split()
    root,voicing = chords[chord]
    light = 16<=i<24 or i<2
    for beat in range(7):
        pos = at+beat*pulse+rng.uniform(.001,.012)
        accent = beat in (0,3,5)
        if accent:
            play(track,pos,root+(7 if beat==3 else 0),.42,.33 if beat==0 else .24,'bass')
            play(track,pos,'dum' if beat==0 else 'tak',.3,.33 if beat==0 else .15)
        if beat in (1,3,5) or (beat==6 and not light):
            reverse = beat in (1,6)
            for j,pitch in enumerate(voicing[::-1] if reverse else voicing):
                play(track,pos+j*.011,pitch,.19 if reverse else .36,.078 if reverse else .126,'guitar',reverse)
        if not light:
            play(track,pos,'jingle',.17,.089 if accent else .045)
            if beat in (3,5) and 24<=i<40: play(track,pos,'clap',.3,.085)
            if beat==6 and i%4==3: play(track,pos+.125,'tak',.21,.12)
    for j,group in enumerate(notes):
        if group in ('.','-'): continue
        sustain = 1
        while j+sustain<7 and notes[j+sustain]=='.': sustain+=1
        pitches = [int(group[k:k+2]) for k in range(0,len(group),2)]
        tremolo = sustain>1 and (i//8 in (1,3) or i%4==3)
        if tremolo: pitches *= 2*sustain
        step = pulse*sustain/len(pitches)
        for k,pitch in enumerate(pitches):
            pos = at+j*pulse+k*step+.013+rng.uniform(-.007,.007)
            if j==0 and i%4==2:
                play(track,pos-.058,pitch-1,.079,.19)
            strength = .45 if j in (0,3,5) else .367
            play(track,pos,pitch,step+.108,strength*(.74 if k%2 else 1),up=(k+j)%2)
            if 24<=i<32 or 40<=i<47:
                play(track,pos+.009,pitch-12,step+.07,.135,'guitar')
track = room(track)
# Wrap the last room tail into the first beat for a seamless repeat.
end = round(len(score)*bar*rate)
track[:len(track)-end] += track[end:]
track = np.tanh(track[:end]*1.3)*.87
render('limani.mp3',track)

# Short game cues in the same instrumental palette.
def cue(name,seconds,events):
    x = np.zeros(round(seconds*rate))
    for when, note, gain in events:
        play(x,when,note,.65,gain)
    y = room(x)
    y[-min(len(y),1600):] *= np.linspace(1,0,min(len(y),1600))
    render(name+'.wav',np.tanh(y))
cue('tick',.062,[(0,'tick',.36)])
cue('land',.53,[(0,'dum',.42),(.02,69,.56),(.078,74,.64)])
cue('found',.78,[(0,66,.53),(.09,67,.47),(.18,69,.55),(.29,74,.68),(.29,'jingle',.2)])
cue('miss',.68,[(0,67,.56),(.135,63,.49),(.25,62,.45),(.26,'tak',.19)])
cue('zero',1.04,[(0,'dum',.49),(.03,62,.6),(.17,58,.56),(.35,57,.62),(.54,51,.4),(.62,50,.55)])
cue('buy',.44,[(0,74,.52),(.09,81,.38)])
cue('round',1.07,[(0,62,.55),(.122,66,.61),(.244,69,.5),(.37,67,.45),(.51,66,.59)])
cue('win',2.08,[(i*.113,n,.63 if i%2==0 else .51) for i,n in enumerate([62,63,66,67,69,70,69,67,69,74,74,74,74])]+[(i*.226,'clap',.28) for i in [1,2,4,5,6]]+[(1.36,'dum',.6),(1.39,66,.42),(1.4,69,.4)])
