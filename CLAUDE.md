# Portfolio Matteo Fain – fainmatteo.com

## Contesto
- Portfolio di Matteo Fain, videomaker ed editor freelance con base a Zurigo (corporate, eventi, contenuti social).
- Sito statico pubblicato con GitHub Pages dal branch `main` (cartella root) sul dominio fainmatteo.com.
- I video sono ospitati su Vimeo.
- Il restyling si fa SOLO sul branch `redesign`. Non fare mai commit o push su `main` senza che io lo chieda esplicitamente. Non usare mai `push --force`.

## Obiettivo del restyling
Sostituire il sito attuale (index / work / about / contact separati) con **un'unica pagina a scorrimento** (`index.html`), con filtri per categoria sui lavori, senza cambiare pagina.

## Decisioni prese
- Lingua del sito: **inglese** (come il vecchio sito). Questo file è in italiano, ma tutti i testi del sito sono in inglese.
- Progetti: **tenere tutti i progetti** presenti nell'attuale `work.html`, nello stesso ordine.
- Filtri: **le stesse categorie del vecchio sito** (Corporate, Start-up, Social, ecc.: ricavarle dall'attuale `work.html`).
- Testi: **riprendere i testi del vecchio sito** (index, work, about, contact), adattandoli alla nuova struttura senza riscriverli.
- Funzioni: **le stesse del vecchio sito**, in particolare:
  - i video partono in autoplay muto quando sono visibili;
  - **al click su un video si attiva l'audio**;
  - i video fuori dallo schermo vengono messi in pausa e quelli lontani non vengono caricati (ottimizzazione).
- **Carosello dei loghi clienti**: mantenerlo (cartella `logos clients`), migliorandolo nell'aspetto (scorrimento continuo e fluido, loghi tutti bianchi e della stessa altezza visiva).

## Struttura della pagina (dall'alto in basso)
1. **Apertura (hero)**: video a tutto schermo in autoplay, muto e in loop, con il logo MF grande e centrato sopra. Menu minimale con link interni alle sezioni (Lavori, Come lavoro, About, Contatti). Showreel provvisorio: usare il primo video presente nell'attuale `index.html` come segnaposto, facile da sostituire.
2. **Lavori**: barra filtri per categoria (es. Tutti / Corporate / Eventi / Social: ricava le categorie esistenti dall'attuale `work.html`). La barra resta visibile (sticky) mentre si scorre i lavori. Filtrare nasconde/mostra i progetti nella stessa pagina, con una transizione morbida, senza ricaricare. Ogni progetto: video Vimeo che parte in autoplay muto quando entra nello schermo e si ferma quando esce; sotto, un carosello di stills del progetto (scorrevole con swipe su mobile e frecce/trascinamento su desktop, come nel vecchio sito); poi titolo, breve descrizione e logo del cliente. Le stills si caricano solo quando il progetto si avvicina allo schermo (lazy loading), per non appesantire la pagina.
3. **Come lavoro**: 3-4 step numerati (01, 02, 03…), ciascuno con titolo breve, una frase e 2-3 punti elenco. Testi in `_brief/come-lavoro.md`.
4. **About**: breve presentazione e foto (`assets/prof-pic.webp`).
5. **Contatti**: email, Instagram, Vimeo, eventualmente un form semplice.

## Dati dei progetti
- Tutti i progetti stanno in `projects.json` (titolo, cliente, categoria, ID Vimeo, descrizione, file logo, miniatura, lista delle stills). La griglia viene generata da questo file via JavaScript.
- Aggiungere un progetto = aggiungere un oggetto a `projects.json`. Niente blocchi HTML ripetuti a mano.
- Miniature come immagini statiche in `assets/`, non richieste a Vimeo dal browser.

## Estetica
- Dal branch `nuova-estetica`: aspetto da videomaker/studio creativo, non da sito tech. Cambiano forme, colori e font; impaginazione, struttura e funzioni restano quelle già costruite.
- Riferimento per palette, font e grafica dei pulsanti: 1stdecember.com. Riferimento per le foto dei collaboratori: le polaroid di paragonproductions.co. Prendere lo *stile*, non copiare codice, testi o asset.
- Palette (variabili in `style.css`): nero caldo `#151412` (fondo principale; niente grigi freddi o bluastri), crema `#F1EDE4` (testi sul fondo scuro e fondo delle sezioni chiare), verde bottiglia `#1F3B30` (solo fondo di About, con testi panna), giallo `#FFC800` (accento: pulsanti, categoria attiva, etichette di sezione).
- Sul giallo solo testo scuro. Mai testo giallo sul crema (contrasto insufficiente).
- Niente riquadri attorno ai testi sul fondo scuro. La scheda del progetto non ha bordo: un filo giallo verticale a sinistra, crediti in stile titoli di coda (ruolo piccolo maiuscolo spaziato, nome sotto). Il form dei contatti è una frase da completare con spazi sottolineati (linea che diventa gialla quando si scrive). Niente blocchi crema pieni accanto ai video: gli unici elementi chiari pieni sul nero sono le polaroid.
- Colori pieni: niente pannelli trasparenti o sfocati, con un'eccezione voluta da Matteo: il menu in alto e la barra delle categorie, quando si scorre, hanno un fondo velato e sfocato (`backdrop-filter`) che compare piano piano. I fondi hanno una grana ben visibile e un chiaroscuro morbido (macchie di luce e bordi in ombra, riferimento jjettas.com; token `--shade-spots`, `--shade-sides`, `--shade-vignette` per ogni contesto). Grana e chiaroscuro solo sui fondi, non su riquadri, schede e polaroid.
- How I work: gli step sono fogli chiari a zig-zag, appena inclinati, collegati da un sentiero tratteggiato che si disegna scorrendo, con il quadratino giallo in testa (riferimento: gravelleduparc.com). Tutto in JS nostro, senza librerie.
- Forme squadrate: nessun `border-radius` (pulsanti, campi, pannelli e schede sono rettangoli).
- Sezioni alternate: apertura, Lavori, Collaboration, Clienti e Contatti sul fondo scuro; Services/How I work su crema; About su verde bottiglia.
- Font (self-hosted): Anton per i titoli (maiuscolo, stretto e pesante, sullo stile dei titoli di paragonproductions.co), Albert Sans per testi, pulsanti ed etichette (queste in maiuscolo grassetto), come alternativa libera al Roobert di Paragon.
- Polaroid (collaboratori e foto di Matteo in About, classe `.polaroid`): cornice di carta spessa con bordo del cartoncino visibile, striscia larga sotto con il nome scritto a mano (font Reenie Beanie, self-hosted, usato solo lì), inclinate; i collaboratori sparsi uno sull'altro.
- Pulsante principale: rettangolo giallo pieno con un quadratino davanti al testo.
- Menu (riferimento: weisslameraner.com): barra in alto con logo a sinistra, voci in fila al centro e "Let's talk" a destra; sotto la barra una linea che avanza con lo scorrimento. Su telefono e tablet le voci sono nel menu a tutto schermo.
- Carosello loghi: i loghi sfumano ai due bordi laterali. Due file con loghi diversi (ogni cliente sta in una sola fila, scritta in `index.html`), in ordine di importanza: i più noti per primi, così sono quelli visibili all'arrivo.
- Dal vecchio sito mantenere: autoplay dei video, carosello di stills, descrizioni e loghi clienti.
- Logo: `assets/logo/mf-logo-white.webp` (bianco; sulle sezioni chiare viene scurito via CSS). Grande nell'apertura e piccolo nel menu.

## Qualità del design
- Il sito è il mio biglietto da visita come videomaker: deve sembrare fatto da uno studio, non da un template.
- Cura tipografia (gerarchie chiare, spaziature generose, maiuscole/tracking dove serve), ritmo verticale e allineamenti.
- Animazioni sobrie e cinematografiche: comparse morbide allo scroll, transizioni lente. Niente effetti vistosi. Le animazioni sono sempre complete: per scelta di Matteo il sito NON segue l'impostazione "riduci movimento" (`prefers-reduced-motion`).
- Prima di costruire una sezione, proponimi la direzione visiva a parole (o 2 alternative). Dopo averla costruita, fai uno screenshot desktop e mobile, valuta tu stesso cosa non funziona e correggilo prima di mostrarmela.

## Privacy (Svizzera / UE)
- Embed Vimeo sempre con il parametro `dnt=1` (niente cookie di tracciamento Vimeo).
- Font self-hosted nella repo (cartella `assets/fonts/`), non caricati da Google Fonts, così il browser del visitatore non contatta Google.
- Statistiche solo con Umami Cloud (senza cookie, nessun IP salvato), quindi niente banner cookie. Gli eventi (click su email/social/Let's talk, video, categorie, foto, form, sezioni raggiunte) passano dalla funzione `track()` in `main.js`. Nessun altro analytics e nessun cookie di terze parti.
- Aggiungere una pagina `privacy.html` semplice (in inglese) linkata nel footer; il testo lo fornisco io in `_brief/privacy.md`.
- Nel footer: nome, città ed email di contatto.

## Regole tecniche
- HTML + CSS + JavaScript semplici. Niente framework, niente step di build, niente Tailwind CDN.
- Un solo file CSS (`style.css`), con colori e font definiti come variabili.
- Mobile first: deve funzionare bene da telefono.
- Immagini: mai aggiungere PNG originali pesanti alla repo. Solo versioni compresse (WebP o JPG, lato lungo max ~2000 px). Gli originali restano fuori dalla repo.
- La cartella `_brief/` contiene materiale di riferimento, non fa parte del sito.
- Prima di modifiche grandi, proponi un piano e aspetta la mia conferma.
- Lavora a passi piccoli e committa sul branch `redesign` dopo ogni passo, con messaggi chiari in italiano.
