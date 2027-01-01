# Testy gry z doliną z Blendera

## Jak powtórzyć testy

Po rozpakowaniu obu paczek w jednym katalogu użyj Node.js 24 i npm. Samą grę można uruchomić bez instalacji tych narzędzi.

```sh
cd source/qa
npm ci --ignore-scripts
npm test
```

## Wersja 12 · Ostatnia nuta

- `adventure.mjs` sprawdza trasę świetlików do każdego celu, lot próbny, zmianę wysokości, lądowanie i powrót. Symuluje siedem rozdziałów. Ustawia Iskrę przy wybranych punktach doliny, następnie steruje nią w dodatkowych krainach, na moście i w locie. Sprawdza też błędną kolejność lampionów i nut, drugie wybicie, trzy dzwony, finał, swobodną jazdę, wyścig i odczyt rekordu z zapisu.
- `ride.mjs` prowadzi Iskrę od startu przez wszystkie kryształy bez przenoszenia jej między kryształami. `guard.mjs` testuje różne reakcje duszków. `exits.mjs` powtarza przejazdy po moście w obu kierunkach.
- W Chromium z Playwright sprawdzono renderowanie pięciu dodatkowych lokacji, lot i lądowanie, scenę z Echo, obręcze i zmianę pory dnia. Do podglądu odległych scen służyły przygotowane stany gry i ręczne kroki symulacji w kopii testowej. Publiczna gra uruchamia się ze standardową pętlą animacji.
- Komputer testowy renderuje programowo. Wyniki tej serii dotyczą działania gry. Poniższe pomiary wydajności i wcześniejsze widoki dotyczą poprzednich wydań.

## Poprawki po rozgrywkach testowych

`fixes.mjs` pilnuje błędów znalezionych podczas rozgrywek testowych wersji 12.

- Świetliki prowadzą do każdego skarbu i kryształu. Gwiazdka s14 stoi poza zamkniętym kręgiem skał. Zaklinowana Iskra sama wybiera stronę, w którą może się obrócić.
- Każda skrzynia ma własną ozdobę, także w starszych zapisach.
- Dwie karty łączą postępy. Karta ze starą wyprawą nie nadpisuje nowej gry.
- Strzałka na dużej mapie pokazuje kierunek jazdy, a w stajni widać właściwą nazwę okolicy.
- Duża mapa pokazuje tylko odkryte zadania i bramy, filtruje znaki, a dotknięcie znaku wyznacza drogę, także do stajni.
- Las, łąka, wzgórza i zamek mają własne podłoże, a jego wagi mieszczą się w zakresie na całym terenie. W Chromium z programowym rysowaniem klatka w trybie „Lekka” trwała około 157 ms zamiast 144 ms. Nie mierzono tego na karcie graficznej.
- Melodie kryształów trwają 7,4 s, tło lasu powtarza się co 30 s wewnątrz pliku, a szepty i dzwonki odzywają się rzadko. Brzmienie sprawdzono pomiarami i testami, bez odsłuchu.
- Wszystkie 43 kwestie pochodzą z jednego głosu. Pocięto je w ciszy między zdaniami i sprawdzono dekodowanie, długość oraz głośność, bez odsłuchu.
- W pomiarach bez karty graficznej praca procesora na klatkę w trybie „Lekka” wyniosła około 5 ms przed zmianami i po nich.
- Iskra przepływa Jezioro Luster z 12 kierunków bez cofania, może stanąć na środku, a świetliki prowadzą z wody do najbliższego brzegu.
- Pierwsza nuta powtórzona w pieśni smoka zaczyna nową próbę.
- Lot omija wieże górą, start z tęczy jest blokowany tak samo dla F i dziennika, a wyścig kończy się po odlocie z trasy.

W Chromium obejrzano stajnię, mapę i lot w oknie 1000 × 640 oraz 390 × 780. Renderowanie było programowe, więc próba nie mierzy płynności.

## Nowe materiały i wydajność

### Chromium i wybór karty

Test lokalnej wersji w Chromium 156 z Playwright objął trzy odcinki jazdy. Rozdzielczość okna wynosiła 960 × 600, a sceny 518 × 324 w ustawieniu „Lekka”. Komputer testowy używał procesora przez ANGLE i Mesa llvmpipe. W każdej próbie po pięciu klatkach rozgrzewki zmierzono 20 odstępów między klatkami.

| Odcinek | Klatki na sekundę | Mediana czasu klatki |
| --- | ---: | ---: |
| Łąka | 2,68 | 350 ms |
| Las | 2,98 | 333 ms |
| Zamek | 3,64 | 267 ms |

Ten komputer nie zapewnia płynnej gry. W próbie wstępnej na łące z ustawieniem „Wysoka” przy 960 × 600 uzyskano 0,22 kl./s. Było to przed ostatnią zmianą filtrowania grzywy i przy równoległych pracach graficznych. Tę próbę zakończono po pierwszym odcinku. Nie służy do porównania wersji. Brak sprzętowego GPU w środowisku testowym oznacza, że nie zmierzono wydajności na fizycznej karcie gracza.

Po zatrzymaniu jazdy gra nie narysowała dodatkowej klatki 3D podczas 12 odświeżeń przeglądarki. Po wznowieniu sprawdzono przejazdy i zmianę ustawienia z lekkiego na wysokie i z powrotem. Nie było błędów WebGL, brakujących zasobów ani wyjątków JavaScript. W menu widniał poprawny tryb procesorowy. Osobny test wykrywania układów graficznych obejmuje także ukryte nazwy.

### Kontrolowane porównanie trybu wysokiego

Na tym samym serwerze wykonano kolejno dwa przejazdy testowe w Node.js z WebGL 2 przez ANGLE i Mesa llvmpipe. Pierwsza wersja pochodziła z rewizji `a14c6ac`. Druga zawiera nowe materiały i optymalizacje. Dla każdej lokalizacji podano ten sam kierunek, punkt startu, krok 1/30 s i 45 klatek po sześciu klatkach rozgrzewki. Zastosowano tę samą rozdzielczość 900 × 555, tryb „Wysoka”, pełne rozmiary tekstur i odczyt piksela synchronizujący koniec renderowania. Wynik obejmuje symulację oraz renderowanie sceny. Pomija wyświetlanie elementów HTML w przeglądarce.

Wszystkie wartości w tabeli podano w milisekundach. Mniej oznacza szybciej. Kolumny P95 opisują czas, w którym zmieściło się 95% klatek.

| Trasa | Średnia przed | Średnia po | Mediana przed | Mediana po | P95 przed | P95 po |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Łąka | 279,8 | 250,6 | 273 | 236 | 356 | 338 |
| Las | 451,6 | 290,2 | 442 | 271 | 527 | 407 |
| Zamek | 201,7 | 189,7 | 199 | 187 | 231 | 229 |
| Labirynt | 171,3 | 158,3 | 171 | 159 | 196 | 178 |

Średnia z czterech tras zmieniła się z 276,1 do 222,2 ms. Test objął 360 mierzonych klatek bez błędu WebGL na końcu odcinków. To krótka próba na jednym komputerze. Wynik zależy od trasy i obciążenia maszyny.

Sprawdzono też dwie pary ujęć w lesie przy 1100 × 690. Dla każdej pary porównano piksele po pełnym obliczeniu cieni i po ponownym użyciu bufora przy tej samej kamerze i pozycji modeli. Różnica wyniosła zero bajtów. W kontroli z bliska wykryto czarne punkty na wąskich pasmach grzywy. Na tych pasmach włączono filtrowanie trójliniowe. Ujęcie kontrolne potwierdziło usunięcie artefaktu.

### Powtarzanie pomiaru w przeglądarce

Uruchom serwer zgodnie z instrukcją poniżej, a następnie w drugim terminalu wykonaj `python3 source/qa/gpu.py`. Skrypt wymaga Chromium i Playwright, a wyniki umieszcza w katalogu `graphics-results`. Domyślnie używa jakości wysokiej i pozostawia wybór sterownika przeglądarce. Na serwerze bez GPU wykonano `RIDE_MESA=1 LP_NUM_THREADS=3 RIDE_LEVEL=light python3 source/qa/gpu.py`. Dla własnego komputera najlepiej zmierzyć płynność przyciskiem w pauzie.

## Przejazdy i animacja w Chromium

Lokalną kopię gry uruchomiono w Chromium 156 z Playwright w osobnym profilu. Skrypt ustawia pozycje startowe i używa klawiatury w przeglądarce. Nie korzysta z zapisu gracza. Narzędzia pomiarowe istnieją tylko w karcie testowej.

- Przytrzymanie W wystarczyło, by zjechać z obu końców tęczy. Na ziemi Iskra przejechała jeszcze 5,07 m przy wodospadzie oraz 4,89 m przy zamku. Przy każdej z trzech bram labiryntu wykonała obrót strzałką w bok i przejechała dalej ponad 2,65 m.
- W trakcie jazdy, skoku ze spacji i lądowania zmieniało się położenie skrzydła i tułowia wróżki. Przy 820 × 520 pikselach w trybie „Lekka” renderowanie programowe ANGLE i Mesa llvmpipe dało 1,93 kl./s. Zmierzono 64 odstępy między klatkami w ciągu 33,1 s. Mediana wyniosła 500 ms, a 95. percentyl 1033 ms. Obraz na tej maszynie nie był płynny. Wynik dotyczy lokalnej sesji z rejestracją ruchu i audio. Nie sprawdzono fizycznego telefonu ani komputera z akceleracją sprzętową.
- Web Audio zarejestrowało sygnał po regulacji głośności każdego z 13 efektów. Są to cztery nagrania kopyt, rżenie, tło lasu i siedem melodii. Las wyciszył się po włączeniu pauzy i wrócił po wznowieniu gry. Dodatkowy test wyjścia miksera sprawdza osobno lądowanie, każdą zapowiedź i zebranie każdego kryształu, ciszę po wyłączeniu dźwięku i powrót sygnału po jego włączeniu. To pomiar sygnału w przeglądarce. Nie mierzy głośności głośników.
- Skrypt `exits.mjs` poza przeglądarką sprawdza 18 przejazdów po tęczy, uwzględniając oba kierunki, trzy pozycje startowe i 15, 30 lub 60 kroków symulacji na sekundę. Sprawdza też 12 obrotów w trzech bramach oraz 10 wyjazdów z pięciu ciasnych korytarzy. W osobnej próbie zmian chodu, skoku, lądowania i zatrzymania maksymalna zmiana kąta skrzydła między krokami wyniosła 7,08° przy 30 Hz oraz 4,38° przy 60 Hz. Dla tułowia było to 3,20° oraz 1,86°. Częstotliwości symulacji nie mierzą tempa wyświetlania obrazu.
- Osobny test WebGL 2 w Node.js w trybie wysokim wyrenderował stajnię, zachodnią bramę zamku i bramę labiryntu w rozdzielczości 900 × 555 bez błędu WebGL. Sprawdzono wygląd stroju Lili, nawierzchni i żywopłotów.

Aby powtórzyć testy przeglądarkowe, użyj Pythona 3 z pakietem Playwright i zainstalowanym Chromium. W głównym katalogu projektu uruchom serwer.

```sh
python3 -m http.server 3000 --directory dist
```

W drugim terminalu, w tym samym katalogu, uruchom skrypty.

```sh
LP_NUM_THREADS=3 python3 source/qa/browser.py
python3 source/qa/mix.py
```

Pierwszy skrypt zapisze zdjęcia, czasy klatek i pomiary dźwięku w katalogu `browser-results`. Drugi uruchomi w Chromium sam moduł dźwięku i wypisze poziomy sygnału po miksowaniu.

## Wróżka, jazda i dźwięk

- Test `wardrobe.mjs` sprawdza paletę obu materiałów włosów, animacje lewego i prawego skrzydła w pięciu klipach oraz przypisanie butów do kości poruszającej siodło. Zmiana grzywy i ogona nie zmienia kolorów włosów Lili. W sześciu rozmiarach ekranu postać mieści się w kadrze stajni.
- Test `sound.mjs` uruchamia grę z symulacją Web Audio i rejestruje wywołania odtwarzania. Sprawdza cztery warianty stukotu, ciszę podczas postoju i w locie, lądowanie, rżenie przy skoku ze spacji i dotyku, wyjście z lasu, pauzę, wyciszenie i zmianę aktywnego okna. Sprawdza też siedem zapowiedzi i siedem melodii po odblokowaniu oraz zebraniu kryształów.
- W osobnym teście biblioteka `node-web-audio-api` zdekodowała wszystkie 13 nowych plików MP3. Kod gry złożył z nich 22 sekundy dźwięku stereo przy 32 kHz. Maksymalna wartość bezwzględna próbki wyniosła 0,499 lub mniej przy limicie 1. Odsłuch obejmował las, jazdę, skok i wszystkie kryształy bez narracji.
- Ujęcia z modelu 3D wykonano w WebGL 2 w rozdzielczości 1360 × 850. Oceniono widok od tyłu, twarz, sylwetkę z boku, galop i skok. Podgląd Sites przekroczył czas oczekiwania. Testy w Chromium przeprowadzono na lokalnym serwerze.

## Testy danych i mechaniki

Wszystkie 10 testów z `node source/check.mjs` zakończyło się powodzeniem.

| Zakres | Co sprawdzono |
| --- | --- |
| Krainy i kryształy | Pięć krain i siedem różnych kolorów, symboli oraz dźwięków |
| Teren | Dostęp z łąki do krain, przedmiotów i obu końców tęczy na siatce co dwie jednostki |
| Tęcza | Wysokość i ciągłość pomostu w 201 punktach w każdą stronę |
| Celowanie | Wybór trolla, pomijanie celu z tyłu lub za przeszkodą |
| Zapis | Odtworzenie kryształu, nagrody, ozdoby i pozycji |
| Zasoby lokalne | Materiały i 20 polskich wskazówek głosowych |
| Modele | Cztery pliki GLB, ich szkielety i animacje |
| Starszy zapis | Zachowanie nagród i powrót na łąkę po zmianie terenu |
| Eksport z Blendera | Poprawność indeksów i współrzędnych geometrii |
| Moduły | Dostępność wszystkich lokalnych plików importowanych przez grę |

## Trzy symulacje rozgrywki

Wszystkie trzy scenariusze przeszły pomyślnie. Uruchomiono kod gry i załadowano modele GLB w Node.js. Do obsługi strony użyto happy-dom. Zdarzenia klawiatury i dotyku były symulowane, a renderer i dźwięk zastąpiono atrapami.

- `play.mjs` sprawdził galop, licznik od 0 do 21 gwiazdek, osłony kryształów, odblokowanie wianka, ruch znacznika minimapy, pauzowanie pomiaru płynności, skok i lądowanie, równoczesną obsługę joysticka i tęczy, odczarowanie trolla, kokardę, zmianę ozdoby, zapis oraz przejezdność tras z przeszkodami.
- `missions.mjs` sprawdził stworzenia, lampiony na dębie, muzyczne kryształy, fontannę, skok nad sianem, mostek, koronę w grocie, przepłynięcie jeziora, pauzę i ustawienia jakości.
- `ride.mjs` poprowadził Iskrę za świetlikami przy użyciu wirtualnego joysticka. Bez przenoszenia postaci pomiędzy kryształami odczarowano tęczą siedmiu strażników i zebrano wszystkie kryształy. Po użyciu przycisku wjazdu na tęczę Iskra przejechała od zamku do wodospadu.

## Stajnia, kolory i kolizje

- `wardrobe.mjs` sprawdza założenie dziewięciu ozdób, zdjęcie jednej, zdjęcie całości, blokadę niezdobytej nagrody i import starszego zapisu. Porównuje kolory wierzchołków przypisanych do grzywy, ogona i brwi, w tym po użyciu pola własnego koloru. Sprawdza też, czy model mieści się w wolnej części widoku w sześciu symulowanych rozmiarach ekranu od 360 × 640 do 1280 × 800.
- `contacts.mjs` sprawdza dojazd do wszystkich 179 pni znajdujących się w granicach gry, z krokiem ruchu do 0,79 m. Dla dziewięciu drzew odtwarza dojazd przodem i tyłem, skok oraz skręt. W czterech punktach labiryntu kontroluje skręty w obie strony. Łącznie sprawdza 1990 pozycji w ruchu i próbkuje wierzchołki animowanego modelu.
- `maze.mjs` sprawdza dodatkowo rzeczywisty zasięg modelu w locie i po lądowaniu. Po zmianie marginesu prowadzenia przez świetliki `ride.mjs` ukończył całą wyprawę.
- W osobnym teście WebGL 2 w Node.js sprawdzono ujęcia stajni, labiryntu i lasu w poziomie oraz pionie. Na poziomych ujęciach użyto profilu wysokiej jakości. Na pionowych użyto profilu lekkiego i zmniejszonych tekstur. Nie stwierdzono błędów WebGL. Podgląd Sites nie uzyskał połączenia z przeglądarką. Symulacje nie weryfikują wyglądu natywnego okna wyboru koloru na konkretnym urządzeniu.

## Nowa gra

Test `play.mjs` sprawdza pierwsze uruchomienie. Test `restart.mjs` wczytuje osobny zapis ze wszystkimi gwiazdkami i kryształami. Sprawdza anulowanie przyciskiem, klawiszem Esc, krzyżykiem i kliknięciem tła, a potem powrót do gry przez „Graj dalej”.

Po dwóch kolejnych restartach sprawdzono zapis w pamięci, pozycję Iskry, liczniki, ozdoby, stan zadań, ustawienia dźwięku i grafiki oraz zachowanie innych danych w pamięci przeglądarki. Za każdym razem można było ponownie zebrać pierwszą gwiazdkę, pomóc trollowi, odczarować siedmiu strażników i uruchomić tęczowy most. Testy wykonano w Node.js z happy-dom. Podgląd Sites nie połączył się z przeglądarką.

## Labirynt przy zamku

Test `maze.mjs` symulował przyspieszenie i skok w galopie z obu stron każdego sześciometrowego odcinka. Iskra wykonała 64 skoki wzdłuż 19 ścian. Za każdym razem wylądowała po tej samej stronie i w żadnej klatce nie znalazła się w żywopłocie. Nadal można przeskoczyć siano, co sprawdza `missions.mjs`.

Iskra wjechała przez każdą z trzech bram, a kamera uniosła się ponad ściany. Z każdej bramy wyznaczono drogi do Szafiru, dwóch gwiazdek i skrzyni. Sprawdzono prześwit na wszystkich 12 trasach. Starszy zapis w miejscu nowej ściany zachował kierunek jazdy, zebrany kryształ oraz gwiazdkę. Iskra pojawiła się w wolnym miejscu w odległości poniżej 2 m. Zapis na wolnej ścieżce zachował dokładne położenie.

W osobnym teście WebGL 2 w Node.js sprawdzono pięć widoków z jazdy i dwa ujęcia z góry. Wszystkie wyrenderowano bez błędów WebGL. Podgląd Sites nie połączył się z przeglądarką, więc sprawdzenie sterowania opiera się na symulacjach.

## Strzałki i spacja

Test `keyboard.mjs` odtworzył problem z pomijaniem spacji po ustawieniu fokusu na przycisku mapy. Po poprawce sprawdzono skok z miejsca, skok w galopie przy wciśniętej strzałce w górę, powrót z mapy i pauzy, obsługę menu, zdarzenia bez fizycznego kodu klawisza oraz przytrzymanie spacji. Każda strzałka dała taką samą trasę jak odpowiadający jej klawisz WASD. Sprawdzono również równoczesną jazdę i skręt, wciśnięcie i anulowanie przycisku ekranowego oraz zatrzymanie sterowania po utracie fokusu.

Wysokość skoku i lądowanie sprawdzono przy symulacji z krokiem 1/15, 1/30, 1/60 i 1/120 sekundy. W osobnym teście WebGL 2 w Node.js wyrenderowano pięć ujęć przed skokiem, w powietrzu i po lądowaniu. Nie stwierdzono błędów WebGL. Klawiaturę i fokus okna symulowano. Podgląd Sites nie połączył się z przeglądarką.

## Testy granic doliny

Dodatkowy test `perimeter.mjs` sprawdził granicę w 720 kierunkach. We wszystkich punktach gra odrzuciła próbę jazdy poza obszar mapy, a pozycja Iskry mieściła się na minimapie. Sprawdzono 88 145 wierzchołków i współrzędnych tekstur. Oba poziomy szczegółowości 48 części terenu zachowały pełne pokrycie powierzchni oraz wszystkie odcinki wspólnych krawędzi. Test objął też zachowanie przyjaznego strażnika przy wczytaniu starszego zapisu.

Na podstawie pierwszych ujęć przedłużono roślinność za dostępną granicę, dodano południowe zadrzewienie oraz poprawiono widoczność Iskry między konarami. Skorygowano wzajemną orientację koloru KTX2 i map WebP. Biblioteka Basis z paczki gry zdekodowała wszystkie poziomy mipmap sześciu plików KTX2. W teście renderowania wykorzystano pełny poziom koloru w formacie RGBA i utworzono mipmapy w WebGL. Sprawdzono tekstury w oryginalnej rozdzielczości, w trybie wysokim do 4096 × 4096.

## Wcześniejszy pomiar renderowania na procesorze

Poniższe wyniki pochodzą sprzed zmian w stajni, roślinności i kontakcie kopyt z podłożem.

Uruchomiono Three.js w Node.js z WebGL 2 przez ANGLE i programowy sterownik Mesa llvmpipe. Bufor obrazu miał 800 × 450 pikseli. Osiem tras w trzech ustawieniach jakości dało 24 przejazdy i 720 mierzonych klatek bez błędu WebGL. Po czterech klatkach rozgrzewki na każdym odcinku zmierzono 30 klatek podczas jazdy. Zegar symulacji przesuwano o 1/30 sekundy, a rzeczywisty czas mierzono osobno, aż do zakończenia renderowania przez `gl.finish()`. W trybie automatycznym utrzymano początkową jakość renderowania. Dla każdej trasy zapisano widok na zewnątrz i widok wzdłuż granicy.

W każdej komórce pierwsza liczba to średnia liczba klatek na sekundę, a druga to czas, w którym zmieściło się 95% klatek. Krótszy czas oznacza lepszą płynność.

| Odcinek | Lekka | Automatyczna | Wysoka |
| --- | --- | --- | --- |
| Północ | 11,3 / 117 ms | 9,2 / 175 ms | 7,6 / 163 ms |
| Północny wschód | 14,0 / 85 ms | 10,9 / 120 ms | 8,5 / 169 ms |
| Wschód | 12,2 / 97 ms | 8,7 / 148 ms | 6,7 / 174 ms |
| Południowy wschód | 12,5 / 92 ms | 10,8 / 110 ms | 8,5 / 132 ms |
| Południe | 15,1 / 84 ms | 12,0 / 117 ms | 10,1 / 108 ms |
| Południowy zachód | 13,3 / 85 ms | 10,3 / 121 ms | 9,0 / 127 ms |
| Zachód | 14,3 / 82 ms | 11,2 / 115 ms | 8,4 / 131 ms |
| Północny zachód | 12,1 / 109 ms | 10,4 / 121 ms | 8,1 / 134 ms |

## Pomiary w centrum i ograniczenia

We wcześniejszym pomiarze porównawczym sprawdzono łąkę, las i zamek w tej samej rozdzielczości z pomniejszonymi materiałami. Dla każdego odcinka zmierzono po 24 klatki. Przed zmianami wyniki wynosiły odpowiednio 6,1, 4,7 i 7,7 kl./s. Po wprowadzeniu optymalizacji terenu, drzew i cieni uzyskano 6,6, 6,7 i 10,5 kl./s. Pomiary te poprzedzały końcowe poprawki obrzeży.

W próbach programowych użyto symulowanych zdarzeń i dokumentu HTML. Pomiary obejmują pętlę gry i rysowanie sceny 3D. Nie obejmują wyświetlenia interfejsu HTML, sterownika karty graficznej urządzenia gracza ani odtwarzania dźwięku. Podgląd Sites nie połączył się z przeglądarką, dlatego nie sprawdzono działania na fizycznym tablecie, docelowej kompresji GPU, zapisu po rzeczywistym odświeżeniu ani celów 60 i 30 kl./s na sprzęcie gracza. Test na procesorze nie osiągnął tych wartości.

Pomiar na urządzeniu jest dostępny w menu pauzy pod przyciskiem „Zmierz płynność · 20 s”. Do pomiaru używa rzeczywistych odstępów między wywołaniami `requestAnimationFrame` w czasie gry.
