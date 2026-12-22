"""Rebuild local Polish narration. Pass the pl_PL-gosia-medium.onnx Piper model."""
import sys,wave,subprocess,tempfile
from pathlib import Path
from piper_tts import PiperVoice
lines={
 'call':'Lila, słyszysz? To Echo, siostra Iskry! Uciszył ją wiatr. Otwórz dziennik i pomóż nam odnaleźć ostatnią nutę.',
 'seeds':'Trollu, co zgubiłeś? Trzy nasiona! Kiedy zakwitną, pokażą ci sekretne przejście.',
 'grown':'Spójrz, Iskro! Kwiaty prowadzą do bramy. Za nią śpi Las Księżycowy.',
 'forest12':'Chochliku, oddaj lampiony! Zapal je tęczą, od najmniejszej gwiazdki do największej. Słuchaj, skąd dobiega szept.',
 'guide12':'Idę z wami! Jestem Migotek. Znam pieśń, którą pamięta smok.',
 'notes':'Smoku, dlaczego nie latasz? Wiatr zabrał mi trzy dźwięki. Zagraj je na śpiewających kryształach.',
 'song':'Znów mogę latać! Iskro, nauczę cię skakać drugi raz w powietrzu.',
 'stair':'Pod ogrodem ukryto komnatę! Odnajdź błękitne schody, zanim zamkną się żywopłoty.',
 'princess':'Tu Kalina! Tęcza rozbije moją klątwę. Zapal dwa lustra po obu stronach komnaty.',
 'key':'Jestem wolna! Weź klucz. W zamkowej bibliotece znajdziesz księgę o siostrze Iskry.',
 'book':'Znalazłam jej ślady! Echo ukryła swój głos w lodzie i w morzu. Odnajdź oba fragmenty.',
 'ice':'Ostrożnie, lód jest śliski. Wjedź do groty i obudź trzy śnieżne kwiaty.',
 'sea':'Popłyńmy między wieżami. W świetle trzech pereł usłyszymy pieśń zatopionego miasta.',
 'cross':'Siedem barw wróciło do doliny. Ale w pieśni brakuje ostatniej nuty! Iskro, rozłóż skrzydła!',
 'firstFlight':'Spójrz na swoje skrzydła! Wznieś się nad dolinę i odszukaj trzy podniebne wyspy.',
 'callEcho':'Iskro! Tu Echo! Zagraj ostatnią nutę przy dzwonie na Wyspie Sióstr.',
 'finale':'Iskro, odnalazłaś mnie! Od dziś, gdy pobiegniemy razem, nasza pieśń będzie budzić wszystkie kolory doliny.',
 'wish':'Dwadzieścia jeden gwiazdek! Niebo podarowało Iskrze skrzydła zorzy.',
 'bells':'Dzwony odpowiedziały! Wróć do księgi i sprawdź, których nut jeszcze brakuje.',
 'secret':'Regał się przesuwa! Za nim ukryto księgę ze skrzydłami.',
 'race':'Leć przez złote obręcze. Złap wiatr i pobij swój rekord!',
 'icewin':'Lód śpiewa! Pod kryształem ukryła się srebrna nuta.',
 'seawin':'Słyszysz, jak perły nucą? To błękitna nuta Echa.'
}
out=Path(__file__).resolve().parents[1]/'dist/assets'
voice=PiperVoice.load(sys.argv[1])
with tempfile.TemporaryDirectory() as td:
 for name,text in lines.items():
    if sys.argv[2:] and name not in sys.argv[2:]: continue
    f=Path(td)/'line.wav'
    with wave.open(str(f),'wb') as w: voice.synthesize_wav(text,w)
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(f),'-af','afade=t=in:d=0.035,volume=1.35','-q:a','5',str(out/f'voice-{name}.mp3')],check=True)
    print(name,flush=True)
