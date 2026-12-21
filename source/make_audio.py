"""Generate offline Polish voice lines with the Piper pl_PL-gosia-medium voice."""
import subprocess, sys, tempfile, os
from pathlib import Path
lines={
    'start':'To jest Iskra. Jedź, dokąd chcesz!',
    'guide':'Popatrz! Świetliki pokażą ci drogę.',
    'guard':'Duszek pilnuje kryształu. Dotknij tęczy!',
    'star':'Brawo! Złota gwiazdka!',
    'rainbow':'Dotknij tęczy!',
    'troll':'Brawo! Troll odzyskał kolory!',
    'oak':'Dąb rozświetlił lampiony!',
    'crystal':'Posłuchaj, kryształ śpiewa!',
    'chimes':'Posłuchaj melodii wzgórz!',
    'goblin':'Chochlik chce się z tobą bawić!',
    'dragon':'Smok znów widzi słońce!',
    'bridge':'To wielka tęcza! Możesz po niej galopować!',
    'home':'Jesteśmy przy stajni. Wybierz ozdobę!',
    'tickle':'Ale łaskocze!',
    'crown':'Perłowa korona dla Iskry!',
    'meadow':'Łąka Motyli.',
    'forest':'Szepczący Las.',
    'lake':'Jezioro Luster.',
    'hills':'Kryształowe Wzgórza.',
    'castle':'Zamek Siedmiu Barw.'
}
out=Path(__file__).resolve().parents[1] / 'dist' / 'assets'
for name, text in lines.items():
    if len(sys.argv)>3 and name not in sys.argv[3:]:continue
    with tempfile.TemporaryDirectory(dir=sys.argv[2]) as work:
        wav=Path(work)/'line.wav'
        subprocess.run([sys.executable,'-m','piper','-m',sys.argv[1],'-f',str(wav),'--length-scale','1.14'],
                       input=text,text=True,check=True)
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),
                        '-af','afade=t=in:d=0.035,volume=1.6','-c:a','libmp3lame','-q:a','5',
                        str(out/f'voice-{name}.mp3')],check=True)
