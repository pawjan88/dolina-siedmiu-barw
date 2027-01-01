# Lila i Iskra – Dolina Siedmiu Barw

**[Zagraj w przeglądarce bez logowania](https://pawjan88.github.io/dolina-siedmiu-barw/)** · [Poprzednia wersja na Sites](https://lila-i-iskra-gra.przestrze-ro-0078.chatgpt.site/) · [Sterowanie](#sterowanie) · [Testy](TESTY.md) · [Licencje](licenses/ZASOBY.md)

[![Lila i Iskra w Dolinie Siedmiu Barw](dist/projekt/jazda.webp)](https://pawjan88.github.io/dolina-siedmiu-barw/)

Przygodowa gra 3D po polsku. Z Łąki Motyli możesz pojechać do Szepczącego Lasu, nad Jezioro Luster, na Kryształowe Wzgórza lub do Zamku Siedmiu Barw. Możesz jechać na przełaj, przepłynąć Jezioro Luster z każdej strony i w każdej chwili zawrócić. Gra korzysta z WebGL 2 i Three.js r180. Zasoby, w tym dźwięk, znajdują się w projekcie. W trakcie gry serwer dostarcza jedynie pliki statyczne.

## Wersja 12 · Ostatnia nuta

Wiatr uciszył Echo, siostrę Iskry. Lila szuka jej głosu w siedmiu rozdziałach. Wybierz **Dziennik** lub naciśnij **J**, aby przeczytać podpowiedzi i wyznaczyć drogę. Świetliki na ziemi pokazują trasę wokół przeszkód. Strzałka przy celu wskazuje jego kierunek w linii prostej.

- Pomóż trollowi, znajdź trzy nasiona i zasadź je tęczą na polanie. Odszukaj chochlika i dąb. W Lesie Księżycowym zapal trzy lampiony w kolejności liczby iskierek.
- Po spotkaniu z Migotkiem odwiedź smoka. Powtórz jego melodię na kolorowych kryształach. W labiryncie otwórz dwie bramy, odnajdź Kalinę, a potem zajrzyj do biblioteki.
- Znajdź pieczęcie przy bocznych księgach. Za tajnymi drzwiami kryje się wskazówka, która prowadzi do Lodowego Królestwa i Zatopionego Miasta.
- Siedem kryształów doliny można zebrać w dowolnym momencie. Przejedź przez tęczę do końca, aby odblokować skrzydła. Komplet 21 gwiazdek pozwala wystartować wcześniej. Do spotkania z Echo potrzebujesz także nut z obu krain i przejazdu przez most.
- Zagraj przy dzwonach na Wyspie Wiatru, Wyspie Zorzy i Wyspie Sióstr. Po ukończeniu pozostałych rozdziałów zagraj jeszcze raz na Wyspie Sióstr. Po finale możesz dalej podróżować.

### Pierwszy lot

W dzienniku wybierz **Wypróbuj lot**. Iskra wystartuje naprzeciwko pierwszej wyspy. Leć prosto, zwolnij nad łąką wyspy i naciśnij **F**, aby wylądować. Próbny lot nie zalicza dzwonów. Po odblokowaniu skrzydeł możesz wybrać w dzienniku wyspę, żeby ustawić kierunek lotu. Leć przez wir nad doliną, by nabrać prędkości. W wyścigu liczy się przelot przez sześć złotych obręczy po kolei.

W dzienniku znajdziesz też liczbę gwiazdek w każdej okolicy, drogę do kolejnej gwiazdki i wybór pogody. Nagrody za 4, 8, 12, 16 i 21 gwiazdek to wianek, szybszy galop, podwójny skok, świetlista grzywa i skrzydła zorzy. Podwójnego skoku uczy też smok. Domyślny sześciominutowy cykl łączy dzień, deszcz, tęczę, zachód i noc.

Gra zachowuje dotychczasowe zapisy z tego samego adresu i profilu przeglądarki. Po odświeżeniu wracasz do ostatniej bezpiecznej pozycji w dolinie. Odkrycia z dodatkowych krain, dzwony i rekord wyścigu pozostają w zapisie.

## Uruchomienie

Po sklonowaniu repozytorium lub rozpakowaniu archiwum z GitHuba masz wszystkie pliki, w tym modele, dźwięki i tekstury 4K. Uruchom serwer w katalogu głównym projektu. Wystarczy Python 3.

```sh
python3 -m http.server 3000 --directory dist
```

Otwórz http://localhost:3000 w aktualnej przeglądarce z WebGL 2 i obsługą DecompressionStream. Żeby zagrać na tablecie w tej samej sieci, otwórz adres IP komputera z dopiskiem `:3000`. Zapis gry jest lokalny w przeglądarce. GitHub Pages i zapasowa strona na Sites mają osobne zapisy. Aby kontynuować wyprawę, wróć na stronę, na której ją rozpoczęto.

## Wersja dla graczy

GitHub Pages udostępnia grę z katalogu głównego gałęzi `gh-pages`. Pełny kod, galeria i pliki do pobrania są dostępne w publicznej gałęzi `main`. Aby przygotować stronę dla graczy, uruchom poniższe polecenie w katalogu głównym repozytorium.

```sh
python3 source/public_game.py public-game
python3 -m http.server 3000 --directory public-game
```

Skrypt wymaga nowego lub pustego katalogu docelowego. Kopiuje pliki gry i dodaje licencje. Aby opublikować nową wersję, skopiuj zawartość `public-game/` do katalogu głównego gałęzi `gh-pages`, zachowaj plik `.nojekyll` i wypchnij zmiany na GitHub. Zapasową stronę na Sites aktualizuje się osobno.

## Wróżka Lila i dźwięki doliny

Lila ma tęczowy warkocz przepleciony złotymi kwiatami i skrzydła, które poruszają się w rytm jazdy. Kolory wybierane w stajni dotyczą Iskry.

W Szepczącym Lesie słychać wiatr, odległą sowę i niski, tajemniczy akord. Co jakiś czas odzywają się szepty, szklane dzwonki albo zagubiony flet. Zbliż się do kryształu, aby usłyszeć początek melodii. Odczaruj duszka i podjedź bliżej, a usłyszysz całą, siedmiosekundową melodię. Cichnie ona, gdy mówi Lila. Rytm kopyt zależy od prędkości, a ich brzmienie od podłoża. Iskra rży, gdy odrywa się od ziemi. Głośnik na ekranie startowym i przełącznik w menu pauzy włączają lub wyciszają dźwięk.

## Nowa gra i powrót do zapisu

Przy pierwszym uruchomieniu wybierz „Nowa gra”. Jeśli masz już zapis, „Graj dalej” wznawia wyprawę. Możesz też wybrać „Nowa gra” i potwierdzić przyciskiem „Zacznij od nowa”. Iskra wróci na Łąkę Motyli, a nowy zapis zastąpi dotychczasowe skarby, ozdoby i postępy w zadaniach. Ustawienia dźwięku i grafiki zostaną zachowane. „Anuluj” i Esc zamykają pytanie bez zmian w zapisie.

Z doliny wrócisz do tego menu przez pauzę i przycisk „Ekran startowy”.

## Sterowanie

| Funkcja | Komputer | Tablet |
| --- | --- | --- |
| Jazda i skręt | WASD lub strzałki | Joystick |
| Galop od razu | Shift z kierunkiem jazdy | – |
| Skok | Spacja | Przycisk ze skokiem |
| Tęcza | E lub lewy przycisk myszy na widoku gry | Przycisk z tęczą |
| Pauza i ustawienia jakości | Esc lub ikona pauzy | Ikona pauzy |
| Stajnia i ozdoby | Ikona domku | Ikona domku |
| Dziennik i lot próbny | J | Dziennik |
| Start lub lądowanie | F | Leć lub Ląduj |
| Wznoszenie i opadanie | Przytrzymaj spację lub Q | W górę lub W dół |
| Wyjście z dodatkowej krainy | F | Wróć |
| Powrót z lotu do doliny | J i Wróć do doliny | Dziennik i Wróć do doliny |

Klawisz ↑ lub W prowadzi Iskrę do przodu, a ↓ lub S pozwala cofać. Skręcaj za pomocą ← i → lub A i D. Na komputerze możesz też przytrzymać myszą jeden z przycisków kierunku w lewym dolnym rogu.

Naciśnij spację, aby skoczyć z miejsca albo podczas jazdy. Jeden nacisk to jeden skok. Przed następnym skokiem puść spację. W otwartym menu spacja obsługuje wybraną opcję. Wróć do jazdy klawiszem Esc.

## Stajnia i wygląd Iskry

Wybierz ikonę domku. W stajni zobaczysz Iskrę z boku. W rzędach „Grzywa” i „Ogon” możesz wybrać dwa różne kolory. Pierwsze kółko przywraca naturalny odcień, a tęczowe kółko z plusem pozwala dobrać własny kolor.

Dotknij każdej ozdoby, którą chcesz założyć. Możesz połączyć wszystkie dziewięć. Trzy z nich czekają w skrzyniach: naszyjnik z dzwonków, tęczowy pióropusz i sakwy odkrywcy. Ponowne dotknięcie zdejmuje tylko tę ozdobę. „Zdejmij wszystkie” zachowuje kolory. Przy zablokowanych dodatkach znajdziesz wskazówki. Pomoc smokowi lub zebranie trzech pereł odblokowuje liliowe pasemka, które można nałożyć na dowolną grzywę.

Gra od razu zapisuje zmiany. Przy pierwszym wczytaniu dawnego zapisu zachowuje założoną ozdobę. Jeśli poprzednio wybrano liliową grzywę, grzywa i ogon zachowają ten odcień. Możesz je teraz zmieniać niezależnie.

## Pierwsza wyprawa

1. Naciśnij przycisk z trójkątem i rusz w stronę gwiazdki. Zbierzesz ją, gdy tylko do niej podjedziesz. Tak samo zbiera się perły, podkowy i skrzynie. Złota gwiazdka w lewym górnym rogu pokazuje liczbę zebranych gwiazdek i ich łączną liczbę, np. 4 / 21.
2. Skieruj Iskrę w stronę trolla i dotknij tęczy, żeby odzyskał kolory. Przytrzymaj przycisk, aby przedłużyć działanie czaru. Mocy zawsze wystarczy. Gdy w pobliżu nie ma celu, na ziemi wyrastają kwiaty.
3. Minimapa w prawym górnym rogu pokazuje położenie Iskry i kierunek jazdy. Dotknij jej, żeby powiększyć mapę. Zobaczysz na niej zadania, otwarte bramy krain, kryształy, brakujące gwiazdki i stajnię. Przyciski nad mapą pokazują lub ukrywają każdy rodzaj znaków. Różowa obwódka wyróżnia następny krok przygody, a dotknięcie znaku włącza świetliki. Wybierz brakujący kryształ na mapie lub na liście u góry ekranu. Świetliki pokażą drogę. Wybierz ten sam kryształ ponownie, żeby je ukryć.
4. Każdego kryształu pilnuje skrzydlaty duszek. Przeczytaj podpowiedź na ekranie. Jednemu wystarczy pojedynczy czar, do drugiego trzeba się zbliżyć. Duszek echa wymaga dwóch osobnych czarów, a duszek wiatru reaguje na tęczę podczas skoku. Duszek odzyska kolor, a bańka zniknie. Podjedź do kryształu. Możesz też najpierw podjechać do bańki i dopiero wtedy dotknąć tęczy.
5. Po zebraniu siedmiu kryształów otwórz mapę lub listę i wybierz „Wjedź na wielką tęczę”. Iskra stanie przy wjeździe. Przytrzymaj ↑ lub W aż do zjazdu na ziemię. Iskra sama podąży za łukiem. Od strony wodospadu ustaw się przodem do tęczy i tak samo wróć przez bramę zamku.

Gra zapisuje nagrody, ozdoby i ostatnie bezpieczne miejsce w pamięci lokalnej przeglądarki. Jeśli gra jest otwarta w dwóch kartach, odkrycia z obu trafiają do wspólnego zapisu. Używaj tego samego adresu, urządzenia i profilu. Jeśli w zapisanym miejscu Iskra nachodzi na drzewo, żywopłot lub ścianę, gra poszuka w pobliżu wolnego miejsca. Przy wczytywaniu zapisu sprzed wprowadzenia obecnego terenu wróci na łąkę. W obu przypadkach zachowa nagrody.

Gra pamięta odczarowane duszki, nawet jeśli odjedziesz przed zebraniem kryształu. Wcześniej zebrane kryształy nie wymagają ponownego odblokowania.

## Labirynt przy zamku

Na wschód od zamku znajdziesz ogród o wymiarach 30 × 30 m. Wjedź między kolumny z niebieskimi kryształami od strony zamku, łąki lub wzgórz. Kamera sama się uniesie. Żywopłoty mają 3,8 m wysokości i Iskra nie może na nie wskoczyć. Wybierz Szafir na mapie, jeśli chcesz, by świetliki pokazały drogę. W bocznych korytarzach poszukaj dwóch gwiazdek i skrzyni.

W wąskim przejściu puść ↑ lub W, a następnie przytrzymaj ← lub → albo A lub D. Iskra obróci się w miejscu. Na ekranie dotykowym przesuń joystick w bok. Gdy zobaczysz wolną drogę, jedź do przodu. Żeby się wycofać, przytrzymaj ↓ lub S.

## Karta graficzna i płynność

Otwórz pauzę klawiszem Esc. Pod wyborem jakości zobaczysz, czy przeglądarka używa GPU, czy rysuje scenę na procesorze. Gra podaje też rozdzielczość sceny 3D. Jeśli przeglądarka ukrywa nazwę urządzenia graficznego, zobaczysz komunikat o nierozpoznanym urządzeniu.

Gra prosi przeglądarkę o wydajną kartę przy otwieraniu WebGL 2. Ostateczny wybór zależy od systemu i przeglądarki. Jeśli widzisz „Renderowanie programowe (CPU)”, sprawdź w ustawieniach przeglądarki, czy akceleracja grafiki jest włączona. Po zmianie uruchom przeglądarkę ponownie. Na komputerze z dwiema kartami możesz w ustawieniach grafiki systemu przypisać przeglądarce tryb wysokiej wydajności.

Wybierz „Wysoka”, żeby utrzymać pełną szczegółowość i tekstury 4K. Przy wykrytym GPU gra zachowuje poziom szczegółów również w trakcie jazdy z ustawieniem automatycznym. W pauzie odświeża scenę po zmianach, na przykład po założeniu ozdoby.

## Jak zmierzyć płynność na swoim urządzeniu

Przy słabej wydajności wybierz jakość „Lekka”. Gra ograniczy zasięg drobnej roślinności, złożoność koron drzew i rozdzielczość sceny 3D. Mapa, tekst i przyciski pozostaną ostre. Na urządzeniach z wykrytym renderowaniem programowym tryb automatyczny wybiera te ustawienia.

W pauzie wybierz „Zmierz płynność · 20 s”. Jedź przez interesujący Cię fragment doliny. Pomiar pokaże średnią liczbę klatek na sekundę i czas, w którym zmieściło się 95% klatek. Krótszy czas oznacza płynniejszy obraz. Wynik znajdziesz również w menu pauzy do zamknięcia strony lub następnego pomiaru. Przerwy w menu i w ukrytej karcie nie wliczają się do testu. Wynik pozostaje na urządzeniu.

## Pliki gry

- `dist/riding.js` sprawdza sylwetkę Iskry podczas skrętów, skoków i jazdy. `dist/branches.js` buduje gałęzie na podstawie rozmieszczenia drzew w świecie z Blendera.
- `source/make_foliage.cjs` tworzy tekstury liści i igieł. Do ich ponownego wygenerowania służą Node.js i `@napi-rs/canvas` w wersji 1.2.1.
- `source/bake_coat.py` oblicza cieniowanie postaci w Blenderze. Po uruchomieniu `source/make_models.py` wykonaj `blender -b --python-exit-code 1 -P source/bake_coat.py -- dist/assets/lila-i-iskra.glb dist/assets/lila-i-iskra.glb` tylko raz na świeżym eksporcie.
- `source/garden.py` buduje labirynt w Blenderze. `dist/garden.js` korzysta z jego planu do sprawdzania kolizji i rysowania obu map.
- `dist/guardians.js` tworzy strażników i ich osłony. `dist/minimap.js` rysuje mapę. `dist/performance.js` mierzy czas pomiędzy klatkami.
- `dist/game.js` obsługuje jazdę, kamerę, animacje, sterowanie, stworzenia i postęp.
- `dist/valley.js` oblicza wysokość terenu, obsługuje kolizje i zapis. `dist/trail.js` wyznacza trasę świetlików.
- `dist/world.js` i `dist/scenery.js` rysują świat. `dist/terrain-data.js`, `dist/landmarks.js` i `dist/assets/valley.bin` zawierają dane wyeksportowane z Blendera.
- `dist/adventure.js` steruje lotem, zagadkami i finałem. `dist/story.js` opisuje rozdziały i nagrody, a `dist/journal.js` tworzy dziennik.
- `dist/art.js`, `dist/realms.js` i `dist/wonders.js` budują skrzydła, wyspy, dodatkowe krainy i pogodę w Three.js.
- `dist/effects.js`, `dist/audio.js` i `dist/interface.js` odpowiadają za efekty, dźwięk i interfejs.
- `source/make_models.py` generuje modele GLB i animacje szkieletowe w Blenderze. `source/make_materials.py` tworzy mapy sierści i tkaniny przy użyciu NumPy i Pillow. `source/make_ground.py` rysuje wzory podłoża krain (igliwie, koniczynę ze stokrotkami i żwir), a `dist/ground.js` je koloruje. `source/cut_voices.py` przygotowuje polskie nagrania przy użyciu NumPy i FFmpeg.
- `licenses/` zawiera informacje o źródłach i licencjach. Wyniki testów znajdziesz w `TESTY.md`.

## Model wróżki i dźwięki

Gra zawiera gotowe pliki. Aby ponownie wygenerować modele i animacje w Blenderze 4.3, uruchom poniższe polecenia w kopii projektu. Drugi krok zapisuje cienie i tęczowy gradient w kolorach wierzchołków modelu. Plik wejściowy musi być świeżym eksportem. Generator faktury skrzydeł korzysta z pakietu npm `@napi-rs/canvas`.

```sh
blender -b --factory-startup --python-exit-code 1 -P source/make_models.py
blender -b --python-exit-code 1 -P source/bake_coat.py -- dist/assets/lila-i-iskra.glb dist/assets/lila-i-iskra.glb
blender -b --factory-startup --python-exit-code 1 -P source/make_models.py -- --echo
node source/make_wings.cjs
```

Skrypt dźwiękowy wymaga NumPy, SciPy i FFmpeg. Pobierz nagranie rżenia wskazane w `licenses/ZASOBY.md` i podaj jego ścieżkę. Bez niej skrypt odtworzy tylko las i kryształy.

```sh
python3 source/make_sounds.py Wiehern.ogg
```

Wszystkie 43 kwestie Lili nagrano głosem „Hanna” z ElevenLabs. Surowe nagrania są w `source/takes`, a polecenie `python3 source/cut_voices.py` tnie je na pliki gry. Skrypty `source/make_audio.py` i `source/voices12.py` tworzą wcześniejszy głos Piper i nadpisują obecne nagrania.

## Edycja świata w Blenderze

[Otwórz scenę doliny z labiryntem](art/blender/Dolina-Siedmiu-Barw.blend) w Blenderze 4.3. Zachowaj oryginał. Po edycji zapisz kopię w folderze `blender-output` pod nazwą `Dolina-Siedmiu-Barw.blend`.

Jeśli chcesz wygenerować scenę od początku, pobierz mapy Poly Haven i uruchom generator z katalogu głównego projektu.

```sh
python3 source/photos.py
blender -b --factory-startup -P source/build_world.py
```

Po edycji sceny wykonaj poniższe polecenie, aby zastąpić dane świata w `dist`. Przed eksportem zachowaj kopię gotowej gry.

```sh
blender -b blender-output/Dolina-Siedmiu-Barw.blend -P source/export_valley.py
```

## Nowe materiały

W folderze `dist/assets` znajdziesz 22 grafiki WebP z nazwami zaczynającymi się od `m-`. Siedem z nich odpowiada kryształom. Pozostałe służą do wykończenia postaci, siodła, grzywy, stajni, bram, fontanny i skarbów. Pliki te są już gotowe do gry. Podczas gry przeglądarka nie łączy się z Meshy.

Repozytorium zawiera [22 obrazy źródłowe PNG](art/meshy). Aby odtworzyć z nich tekstury, użyj `node source/pack_meshy.cjs art/meshy`. Własne próbki PNG można przygotować poleceniem `node source/pack_meshy.cjs ścieżka/do/próbek` z zainstalowanym ImageMagick. Przykładowo plik `cap.png` odpowiada materiałowi `m-cap.webp`. Skrypt pomija brakujące próbki. Plik `dist/surfaces.js` dobiera kolory i połysk powierzchni. Plik `dist/shadows.js` obsługuje bufor cieni nieruchomych obiektów.

## Grafika i wydajność

Las, łąka, wzgórza i okolice zamku mają własne podłoże, a plamy koloru ukrywają powtarzanie się tekstury trawy z daleka. Gra łączy fotograficzne materiały podłoża, skał, murów, kory i nieba z baśniowymi modelami postaci. Grzywa i ogon są animowane szkieletowo. Wysoka jakość udostępnia wybrane tekstury do 4K. Gra używa KTX2 i WebP. Skrypt `source/material_depth.py` pakuje do kanałów czerwonego, zielonego i niebieskiego odpowiednio okluzję otoczenia, chropowatość i wysokość. Mapy te odpowiadają za cieniowanie zagłębień i subtelną paralaksę blisko kamery. Tryb lekki wyłącza paralaksę. Jeżeli przeglądarka nie zdoła rozpakować KTX2, część materiałów może być mniej szczegółowa.

Podstawowy model doliny wczytuje się przy starcie. Podczas jazdy gra zmienia szczegółowość drzew i zasięg widocznej roślinności. Woda odbija kolor nieba obliczany w shaderze. Przy słabszej płynności zmień jakość w menu pauzy.
