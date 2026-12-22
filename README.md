# Dziennik trenera i podopiecznego

Podopieczny wpisuje kalorie, białko, wagę i pomiary na telefonie. Trener widzi to od razu i analizuje. Zamiast wspólnego arkusza.

**Demo** (przykładowe dane, bez logowania): [obie strony naraz](https://skywaved.github.io/raport-treningowy/#/demo) · [podopieczny](https://skywaved.github.io/raport-treningowy/#/demo/podopieczny) · [trener](https://skywaved.github.io/raport-treningowy/#/demo/trener)

## Jak to działa

- Trener zakłada konto e-mailem i hasłem, dodaje podopiecznego i wysyła mu link albo kod QR.
- Podopieczny otwiera link i jest zalogowany. Bez hasła. Link można w każdej chwili wymienić, wtedy stary przestaje działać.
- Trener czyta wpisy i ustawia plan. Wpisów podopiecznego nie zmienia.
- To dziennik, nie komunikator: w aplikacji nie ma wiadomości. Podopieczny może dopisać uwagi do podsumowania tygodnia.
- Każdy trener widzi tylko swoich podopiecznych. Pilnuje tego baza (Row Level Security w `schema.sql`), nie strona.
- Bez internetu można dalej wpisywać. Zmiany wyślą się po powrocie sieci.

## Posiłki

- Przepis składa się raz ze składników (tabela w `food.js`, z orientacyjnymi wartościami, albo wartości z etykiety) i wagi gotowego dania.
- Potem wystarczy zważyć porcję: „418 g carbonary” samo dodaje kalorie i białko do dnia.
- Wpisany posiłek zapamiętuje swoje wartości. Późniejsza zmiana przepisu nie zmienia historii.
- Trener widzi przy każdym dniu, co i ile było zjedzone, razem z przepisem.

## Włączenie kont

Bez tego działają dema i dziennik „bez trenera” zapisany tylko w przeglądarce.

1. Załóż projekt na [supabase.com](https://supabase.com), region w UE.
2. **SQL Editor**: wklej cały `schema.sql` i uruchom raz.
3. **Authentication → Sign In / Providers**: włącz *Allow anonymous sign-ins* (tak loguje się podopieczny z linku) i wyłącz *Confirm email*.
4. **Project Settings → API Keys**: skopiuj adres projektu i klucz *publishable* do `config.js`. Klucza *secret* nie wolno tu wpisywać.

## Kod

Czysty HTML, CSS i JavaScript, bez budowania. Lokalnie: `python -m http.server`, potem `http://localhost:8000`.

| Plik | Co robi |
|---|---|
| `app.js` | linki, logowanie, ekran startowy, demo obok siebie |
| `klient.js` / `trener.js` | strona podopiecznego / panel trenera |
| `posilki.js` / `food.js` | przepisy i ważenie porcji / tabela produktów |
| `figure.js` | sylwetka 3D (WebGL2, bez bibliotek) |
| `model.js` | liczby, tygodnie, trendy, dane demo |
| `store.js` / `cloud.js` | stan aplikacji / konta i synchronizacja |
| `schema.sql` | tabele i reguły dostępu |
