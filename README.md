# 🏎️ Apex Rush

**Mini gioco di corse F1 visto dall'alto, in HTML5.** Si gioca direttamente nel browser, su telefono e computer. Niente da installare e nessuna dipendenza: solo HTML, CSS e JavaScript.

**24 piste** del calendario 2026 e **11 monoposto in pixel art** di scuderie inventate (in gara ne corrono **22**: ogni scuderia schiera due auto). **Numero di gara:** quando scegli la scuderia (inizio stagione o Prova libera) scegli anche il tuo numero, da 0 a 99, purché non sia di un'altra scuderia; prende il posto, a caso, di uno dei due numeri della scuderia e il compagno tiene l'altro (si salva con la stagione, o per scuderia in Prova libera). Il menu ha quattro sezioni: **HOME**, **F1 CHAMPIONSHIP** (una stagione vera: scegli la scuderia, corri i round uno dopo l'altro e lotta per il titolo), **PROVA LIBERA** (gara di prova e giro libero con qualsiasi auto e pista, senza conseguenze) e **BOX** (il setup della monoposto). Nessuna moneta, nessun negozio: tutte le vetture sono sempre disponibili.

*(English summary below.)*

<p align="center">
  <img src="screenshots/menu-mobile.jpg" alt="Menu a scorrimento su telefono" height="420">
  &nbsp;
  <img src="screenshots/garage-mobile.jpg" alt="BOX su telefono" height="420">
  &nbsp;
  <img src="screenshots/gameplay-mobile.jpg" alt="Apex Rush su telefono" height="420">
</p>
<p align="center">
  <img src="screenshots/garage-desktop.jpg" alt="BOX su desktop" width="640">
  <br>
  <img src="screenshots/gameplay-desktop.jpg" alt="Apex Rush su desktop" width="640">
</p>

## Giocalo

- **Online:** dopo aver attivato GitHub Pages (vedi sotto) il gioco sarà su `https://TUO-UTENTE.github.io/apex-rush/`
- **In locale:** scarica la cartella e apri `index.html` nel browser.
  Se preferisci un server locale: `python3 -m http.server 8000` e poi vai su <http://localhost:8000>

## Comandi

| | Computer | Telefono / tablet |
|---|---|---|
| Scelta scuderia / pista | `←` `→` + `Invio`, frecce ‹ › o clic sulla scheda | scorri e tocca la scheda |
| BOX | `G` per aprirlo, `Esc` per tornare | tab BOX |
| Sterzo | `←` `→` o `A` `D` (muovono lo slider come un volante) | slider orizzontale: trascina il pallino |
| Acceleratore | `↑` o `W` | automatico (si può disattivare dal menu) |
| Freno / retromarcia | `↓`, `S` o `Spazio` | pulsante FRENO |
| Overtake Mode | `O` | pulsante OT (a sinistra del cruscotto) |
| Rallentatore TS (Time Slower) | `T` | pulsante TS (a destra della marcia): attiva/disattiva |
| Modalità motore | `E` (le fa girare) | RISPARMIA / STANDARD / SPINGI |
| Cambio ala ai box | `4` (nel menu gomme) | tasto ALA nel menu gomme |
| Giro di qualifica | `Invio` per partire, `Esc`/`P` per pausa e «Annulla il giro» | pulsante GIRO LANCIATO, tocco sulla minimappa e «Annulla il giro» |
| Pausa | `P` o `Esc` | tocco sulla minimappa (mappa + opzioni) |
| Suono | `M` | pulsante ♪ |

Funziona anche con un gamepad (stick sinistro per sterzare, grilletti per gas e freno).

## Come si gioca

1. In **F1 CHAMPIONSHIP** scegli la scuderia (si fa una volta per stagione), poi la **durata** (5 giri / Mezza gara / Gara completa) e la difficoltà. Il calendario ha 22 round in ordine fisso: si gioca sempre e solo il **prossimo round** (le gare già corse mostrano il tuo piazzamento).
2. Tocca **VIA** (o la scheda): parte la **qualifica** (vedi sotto) e poi il semaforo. Prima di ogni gara passi dal BOX per confermare il setup.
3. Parti dalla posizione che hai conquistato in qualifica, su una griglia di **22 auto** (due per scuderia: tu guidi la prima, il compagno di squadra è la seconda; i numeri sono in `teams.js`: `num` e `num2`): aspetta che i cinque semafori si spengano.
4. Frena prima delle curve. Cordoli e vie di fuga vanno bene, l'erba e la sabbia ti rallentano e le barriere ti fermano.
5. Il tuo miglior giro **per ogni pista** viene salvato nel browser (`localStorage`) e compare sulla scheda.
6. A fine gara guadagni **punti** per il campionato (vedi sotto); con «Prossima gara» passi al round successivo. Non ci sono monete né acquisti.

## Menu: HOME, F1 CHAMPIONSHIP, PROVA LIBERA, BOX, CUSTOM

- **HOME**: giostra 3D delle monoposto. Con una stagione in corso mostra la tua scuderia e il prossimo round; altrimenti ti chiede se iniziare il campionato o fare una prova.
- **F1 CHAMPIONSHIP**: la stagione (vedi sotto). Scuderia scelta all'inizio e bloccata fino a fine stagione, solo il round successivo è giocabile, classifiche piloti e costruttori, titolo mondiale a fine calendario.
- **PROVA LIBERA**: scegli **liberamente** scuderia e circuito (tutte le 11 vetture e tutti i circuiti, sempre). Due modalità:
  - **Gara di prova**: gara completa (qualifica, griglia, strategia, Safety Car, penalità) con le impostazioni di durata e difficoltà del menu, ma **nessun effetto sul campionato**: niente punti, niente round, niente cambio di scuderia.
  - **Giro libero**: entri in pista direttamente, da solo, senza qualifica né semaforo, con giri **illimitati**, nessuna avversaria, nessuna regola di gara (limiti di pista, penalità, Safety Car, radio strategica) e senza usura gomme né consumo carburante. Il pannello mostra giro in corso, ultimo giro e miglior giro della sessione; si esce dal menu pausa.
- **BOX**: il setup della monoposto (vedi sotto). L'etichetta in alto indica per quale contesto stai lavorando: scuderia · CAMPIONATO oppure scuderia · PROVA.
- **Auto indistruttibile**: in Prova libera (gara di prova e giro libero) non esistono guasti né danni per la tua vettura: le gomme **non scoppiano né si forano** (anche con usura e temperatura estreme), gli urti contro muri e auto fanno solo rimbalzare (scintille e scossa, ma nessun danno alla carrozzeria, ala anteriore intatta, nessun ritiro né "YOUR RACE IS OVER"). Nel campionato restano tutti i danni e i guasti.
- **Separazione totale**: il campionato ha scuderia, risultati e punti propri; la scuderia scelta in Prova libera non cambia mai quella del campionato (e viceversa). Il miglior giro per pista è condiviso solo come record personale.

## Menu principale, salvataggi e impostazioni

All'avvio compare il **menu principale** sopra un'**animazione di sfondo** calcolata (non una gara simulata, quindi fluida e leggera per il telefono): le 22 auto scorrono sulla mezzeria della pista vera con un profilo di velocità ricavato dalla curvatura e tarato sul tempo del record (frenate in curva, accelerazioni sui rettilinei), a gruppetti con piccoli sorpassi e corsie diverse; la posizione di auto e camera è una funzione continua del tempo (nessun passo di simulazione, nessuno scatto). Una regia di camera ravvicinata alterna gruppetto, inseguimento, camera fissa in curva e leader; ogni ~2,5 minuti cambia circuito. Non è collegata a carriera, setup o impostazioni. Quattro voci in verticale (con frecce e `Invio` o con il tocco):

- **PLAY**: entra nel menu con le modalità (HOME · F1 CHAMPIONSHIP · PROVA LIBERA · BOX) riprendendo la carriera in corso. Il tasto **‹** in alto a sinistra riporta al menu principale.
- **LOAD GAME**: **10 slot carriera** indipendenti. Ogni slot mostra numero, scuderia e numero di gara, stagione e round (`Season 1 · Round 3/22`), punti e posizione, data e ora dell'ultimo salvataggio; gli slot vuoti sono indicati come `EMPTY SLOT`. Si carica da qualsiasi slot. Se la carriera in corso ha progressi non salvati in nessuno slot, prima di caricare chiede conferma.
- **NEW GAME**: azzera solo la carriera *in corso* (mai gli slot) e porta alla scelta di scuderia e numero con le opzioni del campionato. Senza progressi non salvati non chiede nulla.
- **SETTINGS**: categorie **AUDIO** (volume generale, motori, motori delle altre auto, musica, radio, tutti separati), **GAME PHYSICS** (interruttore generale degli effetti, intensità del tremolio camera, vibrazione sui cordoli, feedback delle collisioni, modello termico gomme NEW/OLD e **effetto della temperatura sull'aderenza** 0–100 %) e **GAME & DATA** (assistenza SC/VSC, backup, azzeramento). Tutto è salvato (`apex.vol.*`, `apex.fx.*`).

**Salvare la carriera**: dal menu, pulsante **SAVE GAME** in basso (o tasto `S`) → scegli **qualsiasi** dei 10 slot, anche diverso da quello caricato. Slot vuoto: salva subito. Slot occupato: compare l'avviso obbligatorio **WARNING: OVERWRITE EXISTING SAVE** con **YES – OVERWRITE SAVE** / **NO – CANCEL** (NO non cambia nulla e torna alla scelta dello slot; Invio non conferma mai la sovrascrittura). Dopo il salvataggio lo slot si aggiorna e compare la conferma. Gli altri slot non vengono mai toccati.

**Tre sistemi di salvataggio separati** (mai mescolati; tutti in `localStorage`, quindi compresi nel Backup):

| Sistema | Chiavi | Contenuto |
|---|---|---|
| **A · Carriera** (10 slot) | `apex.cs.1…10` | campionato, scuderia, numero, stagione/round, scelte della prova libera, durata e difficoltà. **Non** contiene setup né record di pista. |
| **B · Setup permanenti** (5 slot) | `apex.ps.1…5` | nome scelto da te (max 20 caratteri), scuderia e numero, circuito, data, **tutti** i parametri del BOX. Valgono per ogni GP. |
| **C · Setup del GP** (1 per circuito) | `apex.setup.<id>` | il setup del Gran Premio in corso, ricaricato in pre-gara, prove, qualifica e gara. |

Nel **BOX** ci sono tre pulsanti: **LOAD SETUP** (5 slot: scegli e applica tutti i parametri; poi va comunque premuto CONFERMA SETUP), **SAVE** (scegli lo slot → se occupato chiede la sovrascrittura → chiede il nome) e **SAVE SETUP FOR THIS GP** (salva subito il setup del GP corrente, senza schermate né domande, e ripremuto lo aggiorna; non usa né sovrascrive mai i 5 slot). «Azzera tutti i progressi» cancella record e campionato in corso ma **non** gli slot carriera né i setup salvati.

## CUSTOM: pilota, tuta, casco e auto

L'ultima scheda del menu (dopo BOX) è **CUSTOM**. Dentro ci sono quattro sezioni (**DRIVER, SUIT, HELMET, CAR**), un visualizzatore 3D in tempo reale (un dito = orbita, due dita = zoom e sposta, ⟳ rotazione automatica, ◎ reset camera, ＋/－ zoom) e i tasti **SAVE / CANCEL / SLOTS**. Tutto è fatto a cubetti, come le auto della giostra: la "texture" è la griglia di cubetti (il modello e la rete 2D mostrano gli stessi dati, quindi pittura 2D e 3D sono la stessa cosa).

- **DRIVER**: corpo maschile o femminile (forme diverse; la tuta segue il corpo), 18 tonalità di pelle (sottotoni freddo/caldo/olivastro) + regolazione fine, 10 preset del viso per origine (europeo, africano, est asiatico, sud asiatico, mediorientale, latinoamericano, sud-est asiatico, polinesiano, nativo americano, neutro) con 10 cursori (larghezza e lunghezza viso, occhi, distanza e inclinazione, naso, labbra, sopracciglia, mento), colore occhi, 16 tagli di capelli × 4 texture (liscio, ondulato, riccio, afro) con colori naturali + selettore libero, barba/baffi/pizzetto per il corpo maschile.
- **SUIT**: 12 modelli con zone di colore (torso, spalle, maniche, fianchi, gambe, colletto, polsini, guanti, stivali), 4 colori + colore per zona, finitura (opaca / satinata / lucida) e pittura libera sopra al modello o da zero (3D oppure rete 2D davanti/dietro/lati/alto/basso). La pittura è separata per maschio e femmina.
- **HELMET**: ricostruito a cubetti da foto di riferimento di un casco da F1 (calotta a uovo con mentoniera, presa d'aria e feritoie sul mento, 2 sfoghi sopra, piastre laterali con bullone, tappi alle orecchie, piccolo spoiler posteriore). 14 modelli di livrea (tinta unita, banda centrale, doppia banda, onda, metà e metà, calotta, chevron, freccia, fascia a scacchi, diagonale, puntini, anelli, ala, sfumata), 3 colori + colore per zona (calotta, lati, fronte, mento, retro, bordi, piastre, spoiler, tappi), 6 finiture, **visiera** liscia separata (trasparente, fumé, specchiata argento/oro/blu/rosso, iridescente, sfumata) con tinta e riflesso, pittura a mano in 3D oppure sulla rete 2D aperta.
- **CAR**: modello 3D F1 2026 (file FBX fornito) ridotto a cubetti da 2,5 cm (83×213×48, circa 100 mila cubetti di superficie, simmetrico; il casco del pilota è incluso). L'auto è divisa in **20 segmenti**: ala anteriore, paratie anteriori, muso, abitacolo, halo, specchietti, pance, cofano motore, airbox, fondo, diffusore, cambio, ala posteriore, paratie posteriori, sospensioni anteriori e posteriori, gomme anteriori e posteriori, cerchi, casco del pilota (la mappa è nell'intestazione di `cargen.js`). Si sceglie il segmento dalla lista oppure **toccando l'auto**: la camera si avvicina e il resto si scurisce; **Show whole car** torna alla vista intera. Per ogni segmento: colore, finitura (lucida, opaca, metallizzata, perlata, cromata, carbonio), pittura a mano limitata al segmento, copia colore e finitura ai segmenti dello stesso tipo. 14 **livree di serie** (tinta unita, banda centrale, doppia banda, strisce da corsa, pannelli laterali, metà e metà, diagonale, chevron, sfumata, scacchi, anelli, muso e coda, onda delle pance, punta di lancia) su tutta l'auto o su un segmento. **Reset design** torna ai colori della scuderia. Il modello è generato da `tools/car_pipeline/` (vedi sotto).
- **Pittura** (tuta, casco, auto): pennello (dimensione, durezza, opacità), gomma, riempimento (con tolleranza), linea, rettangolo, cerchio, contagocce, adesivi (12 forme), testo/numeri; selettore colore HSV + HEX, tavolozza e colori recenti; annulla/ripeti fino a 60 passi per sezione; **simmetria** con interruttore SYM e piano guida visibile sul modello: lo specchio è calcolato nello spazio 3D (cubetto speculare), non sull'immagine 2D, quindi funziona anche dove la rete non è simmetrica. Se esci con modifiche non salvate il gioco chiede conferma.
- **Salvataggio**: **SAVE** scrive il look nella carriera (finisce in ogni slot di salvataggio e torna con LOAD GAME) e in `localStorage` (`apex.cu.cur`); **SLOTS** è la libreria condivisa fra campionati (`apex.cu.lib`): salva, carica, duplica, rinomina, cancella per pilota, tuta, casco, auto e look completo. **Restore defaults** e **Reset design** per tornare ai valori di partenza. Formato dati versionato (`v:2`; i design auto/casco della v:1 vengono scartati al caricamento perché i modelli sono cambiati): `pilot{gender,skin,skinAdj,face{…},eye,hair{style,tex,color},beard{style,color}}`, `suit{tpl,cols,zc,finish,paint}`, `helmet{tpl,cols,zc,finish,visor{type,tint,refl},paint}`, `car{<teamKey>:{tpl,tc,tscope,segs{<segmentId>:{c,f}},paint,out{vox,n,spr}}}`.
- **Nel gioco**: il pilota personalizzato compare nella **HOME** (gira a 360° con il casco ai piedi); lo si può disattivare da DRIVER → Body → HOME screen. Nella giostra 3D della **Home** tutte le scuderie usano lo stesso modello F1 2026 a cubetti: cambiano solo i colori (`body`, `accent`, `helmet` di `teams.js`, più le campiture di ogni livrea in `LIVERY` di `cargen.js`: blocchi di colore sui pannelli, senza loghi né scritte) e **Reset design** torna a questa livrea. L'auto personalizzata compare nella giostra della Home e **in gara** (la stessa livrea per entrambe le monoposto della scuderia). I setup del BOX sono indipendenti dal design e viceversa. Il resto del gioco (fisica, AI, gara) non cambia.

File: `vox.js` (motore a cubetti, atlante 2D⇄3D, pittura), `voxview.js` (viewer 3D), `chargen.js` (pilota, tuta, casco), `cargen.js` (segmenti e livree dell'auto), `carmodel.js` (modello auto a cubetti, generato: non modificare a mano), `custom.js` (interfaccia, salvataggi, integrazione).

**Come rigenerare `carmodel.js`** (`tools/car_pipeline/`, Python + numpy): `fbx.py` legge l'FBX binario, `scene.py`/`vx.py` triangolano e campionano le mesh, `voxel.py` le converte in cubetti da 4 cm per gruppo di mesh, `seg.py`/`seg2.py` riempiono le cavità e assegnano i segmenti (per nome della mesh e posizione), `export.py` simmetrizza, converte gli assi del gioco e scrive `carmodel.js` (solo metà auto, codifica RLE a varint in base 64). Le texture e il file originale non sono inclusi nel gioco. La dimensione del cubetto si sceglie con la variabile d'ambiente `VS` (metri, es. `VS=0.025 python3 voxel.py && VS=0.025 python3 seg.py …`); le regole delle livree sono in coordinate normalizzate, quindi valgono a qualsiasi risoluzione. Le livree (`LIVERY` in `cargen.js`) hanno anche sfumature a puntini (`g`) e il numero di gara sul muso (`d.num`, cifre 3×5).

## Pit stop, scoppio gomma e ritiro

- **Pit stop:** premi BOX (solo quando l'ingegnere lo consiglia, oppure `B`): si apre il menu delle mescole (la consigliata è ★ e preselezionata). Appena tocchi una mescola la scelta è confermata, il menu si chiude da solo e il tasto BOX passa a "✓ BOX" (nessun doppio tocco accidentale: finché il menu è chiuso i tasti 1-2-3 non fanno nulla). Per cambiare idea premi di nuovo BOX (riapre il menu), la ✕ del menu annulla la sosta. La mescola scelta resta fino al montaggio. L'auto viene presa in carico dalla guida assistita anche se non è sul lato dei box, rallenta al limitatore, percorre tutta la corsia, si ferma sulla piazzola, riparte da sola e ti restituisce il controllo dopo l'uscita. Si muove sempre con posizione e angolo continui (niente teletrasporti).
- **Cambio gomme:** 14 meccanici, cric, pistole. Le gomme vecchie escono e vengono portate via, le nuove si montano sui mozzi. Lo scambio reale (mescola, usura e temperature nuove) avviene a metà sosta (`PitFx.SWAP_AT`), con le ruote scoperte e senza gomme duplicate o fluttuanti.
- **Scoppio:** se ignori i consigli (usura oltre il 100 %, temperature fuori limite) una gomma può cedere (`tyres.js`, sezione `damage`). L'auto riceve uno strattone verso il lato della gomma, deriva e va controsterzata (con una posteriore la coda scappa), la velocità massima cala fino a zero e si ferma: ritiro definitivo.
- **Finale:** camera che si inclina e si avvicina, commissari e camion di recupero da un varco nel muro, l'auto viene spinta fuori pista, buio progressivo, scritta *YOUR RACE IS OVER* / *Retired due to tire failure.* e pulsanti Rigioca / Menu.
- **Radio:** temperatura anomala su una ruota, "box box", gomma danneggiata, foratura e ritiro sono legati a eventi reali (`radio.js`).

## Schianti, danni per zona e auto distrutta

- **Dove si rompe:** l'auto è divisa in 8 zone (muso e ala, angolo anteriore destro/sinistro, fiancata destra/sinistra, angolo posteriore destro/sinistro, coda: destra e sinistra sono quelle del pilota). Un urto contro un muro o un'altra auto va alla zona che ha toccato, in base al punto e alla direzione dell'urto: un lato sinistro contro il muro rovina la parte sinistra, un lato destro la destra, e così via. Le zone vicine prendono il 40 % del danno.
- **Quanto si rompe:** il danno cresce con l'**energia** dell'urto, cioè col quadrato della velocità con cui l'auto va *contro* l'ostacolo (la componente perpendicolare al muro, non la velocità totale: una strisciata a 300 km/h lungo il muro è molto meno grave di una testata a 100). Sotto 12 km/h è solo una strisciata. Ogni zona va da 0 a 100: a 100 è distrutta.
- **Soglia di distruzione: 72 km/h contro il muro.** Dalla ricerca sugli incidenti di F1: le prove d'urto FIA sulla scocca (la parte più resistente) sono a 54 km/h di fronte, 40 dietro, 36 di lato; l'incidente di Grosjean in Bahrain 2020 (192 km/h con un angolo di circa 22°, quindi ≈ 72 km/h contro la barriera, 67 g) ha spezzato l'auto in due; quello di Kubica in Canada 2007 (~290 km/h quasi di testa, 75 g) l'ha distrutta. Quindi: una testata a 120 o 300 km/h distrugge l'auto, una strisciata a 300 km/h con 10° di angolo (≈ 52 km/h contro il muro) la danneggia soltanto. Anche più urti piccoli si sommano: oltre 170 di danno totale l'auto è inservibile. Tutto è in `Crash.CFG` (`crash.js`: `vDestroy`, `vMin`, `spill`, `totalMax`…).
- **Auto distrutta:** i comandi si perdono, l'auto striscia e gira fino a fermarsi, con scintille, fumo e pezzi sull'asfalto (le ruote strappate volano via), poi parte la **stessa regia della gomma scoppiata** (camera, commissari, camion di recupero, buio) con la scritta *Retired: the car was destroyed in the crash.* La gara del giocatore finisce. Le IA distrutte escono di pista come per un guasto: bandiera gialla ed eventuale Safety Car.
- **Auto rotta, non distrutta:** i danni restano e si vedono sullo sprite (pezzi di carrozzeria mancanti, carbonio strappato, strisciate lungo il muro, fumo dalle zone più rovinate). Compare un avviso con la zona e la percentuale. Effetti sulla guida: coda e cambio rovinati = meno velocità massima, muso e anteriori = meno sterzo, un lato rovinato fa tirare l'auto da quella parte. Il muso usa il sistema dell'**ala anteriore** già presente (si cambia ai box, e la sosta ripara anche il muso); il resto della carrozzeria resta com'è.
- **File:** `crash.js` (zone, soglie, disegno dell'auto rotta), `game.js` (`crashHit`, `startWreck`, `wreckStep`, `retireHuman`), `sys.js` (`Sys.wingDamage`). I danni valgono solo in gara (non in qualifica).

## Suono dei motori

Ogni scuderia suona col motore del suo fornitore, con campioni reali ricavati da video onboard di un giro a Bahrain (`assets/audio/engines/`, circa 2 MB):

| motore | scuderie |
|---|---|
| Red Bull Ford | Red Bull, RB Racing |
| Ferrari | Ferrari, Haas, Cadillac |
| Mercedes | Mercedes, McLaren, Williams, Alpine |
| Audi | Audi |
| Honda | Aston Martin |

- **Marce e giri:** il motore segue i giri dell'auto, che dipendono dalla marcia e dalla velocità (cambio a 8 marce del gioco). Salendo di marcia il suono sale di tono e a ogni cambio i giri crollano, come nelle registrazioni; il cambio ha anche un brevissimo stacco di coppia. A gas sollevato il suono è più piano e più scuro.
- **Auto vicine:** oltre al tuo motore (in primo piano) si sentono i motori delle 4 auto più vicine, entro circa 50 metri: sempre più flebili con la distanza, un po' spostati a sinistra o a destra (stereo) e con l'effetto Doppler quando ti passano accanto. Ognuna suona col motore della sua scuderia.
- **Griglia:** durante il conto alla rovescia si sentono il minimo e i colpi di acceleratore.
- **Come è fatto:** ogni motore è un set di loop a giri costanti (da 4.000 a 13.100 giri/min). A ogni istante si mescolano i due loop più vicini ai giri attuali, intonati con `playbackRate = giri / giri del loop`. Finché i campioni non sono caricati suona il vecchio motore sintetico; con l'audio spento non suona niente.
- **File:** `engine.js` (modulo `EngSnd`: mappa scuderia → motore in `ENGINE_OF`, numero di auto vicine `MAX_AI`, portata `RANGE`, volumi), `assets/audio/engines/*.wav` + `engines.json` (loop mono 16 bit a 32 kHz). Si rigenerano con `tools/engine_audio/make_engines.py` dai cinque video (segue il tono del motore nell'audio, ricava finestre pulite per fascia di giri, le porta a giri costanti e chiude i loop).

## Durata della gara, giri veri e usura gomme

- **Giri per circuito** (`laps` in `tracks.js`, distanza = giri × km): Australia 58, Cina 56, Giappone 53, Bahrain 57, Arabia Saudita 50, Miami 57, Canada 70, Monaco 78, Barcellona 66, Austria 71, Gran Bretagna 52, Belgio 44, Ungheria 70, Olanda 72, Italia 53, Madrid 56 (5,474 km × 56 = 306,544 km), Azerbaijan 51, Singapore 62, USA 56, Messico 71, Brasile 71, Las Vegas 50, Qatar 57, Abu Dhabi 58. Bahrain e Arabia Saudita sono gare cancellate: i valori restano, la disponibilità è quella che il gioco già aveva (scheda marcata "GARA CANCELLATA").
- **Tre durate** nel menu, calcolate sul circuito scelto (le etichette mostrano i giri): **5 giri** (sprint di prova), **Mezza gara** (50 % dei giri, arrotondato all'intero più vicino: es. Monaco 39, Australia 29, Giappone 27) e **Gara completa**.
- **Usura proporzionale** (`Tyres.setRace`, `tyres.js`): *completa* = vita standard delle mescole in giri veri, con una calibrazione di gioco (`fullLifeScale` = 1,6 in `tyres.js`) che porta l'IA a 1-2 soste sulla maggior parte dei circuiti (Barcellona, il più severo, ne fa ~4); *mezza* = vita **dimezzata** (metà di quel valore, stesse proporzioni Soft/Medium/Hard e stessa strategia in scala); *5 giri* = **usura, graining, blistering, danni e forature disattivati** (restano grip, finestra termica e differenze fra le mescole: Soft più veloce, Hard più lenta). In 5 giri non c'è sosta obbligatoria né avvisi di usura.
- **Avviso 5 giri:** prima del via compare *ATTENZIONE – MODALITÀ GARA 5 GIRI* e serve confermare (vale anche per "Rigioca").
- **Motori delle altre auto**: in Impostazioni c'è un cursore 0-10 (predefinito 5) per il volume delle auto che ti stanno attorno; 10 = forti quanto il tuo motore quando ti sono accanto. Si sente al massimo il rombo delle 4 più vicine; la scelta è salvata (`apex.nearVol`).
- **Tremolio sui cordoli**: quando le ruote toccano i cordoli rossi/bianchi lo schermo vibra, tanto più quanto vai forte (non per le altre auto, non in pausa). In Impostazioni c'è l'interruttore «Tremolio sui cordoli» (predefinito Sì, salvato in `apex.shake`); gli scossoni degli urti non dipendono da questa opzione.
- **Schede del menu**: rispondono al primo tocco (`pointerdown`) e il tocco vale per la scheda più vicina in orizzontale, con una fascia sensibile alta ~44 px.
- **Musica dei menu**: un tema in loop (`assets/audio/theme.mp3`, `music.js`) suona nelle sezioni del menu (HOME, F1 CHAMPIONSHIP, PROVA LIBERA, BOX, pre-gara) e si ferma con una breve dissolvenza appena parte qualifica, gara, gara di prova o giro libero; tornando al menu riprende da dove era. Parte al primo tocco (regola dei browser). In Impostazioni c'è «Musica nei menu» (Sì/No, `apex.music`); con l'Audio disattivato non suona. La coda del brano è sfumata nell'inizio per un loop senza stacco.
- **Animazione del titolo senza tremolio**: la mezzeria reale della pista ha piccole irregolarità che con la camera ravvicinata facevano "vibrare" le auto (direzione fino a ±2°, velocità ±1,5%, luce dei freni che lampeggiava). Per l'animazione si usa una linea lisciata (gaussiana circolare: posizione σ=4 campioni, direzione σ=3, curvatura σ=5, velocità σ=4; scostamento massimo dalla pista ~2 m): direzione ±0,03°, velocità ±0,1%, freni con isteresi e gas morbido. In gara le auto restano com'erano (si riposizionano davvero sulla traiettoria). I pulsanti del titolo non usano più `backdrop-filter` (sfocatura sopra la canvas animata: faceva saltare frame sui telefoni).
- **Schermata iniziale con i motori**: sotto il titolo l'animazione si sente: le 5 auto più vicine alla camera hanno il loro motore a campioni (`engine.js`, `EngSnd.frameDemo`), con panning secondo la posizione sullo schermo e **effetto Doppler** fisico (velocità del suono 343 m/s, sulla velocità radiale auto/camera; con la camera ferma a bordo pista il tono sale in avvicinamento e scende di colpo al passaggio). La musica scende da sola (fattore 0,8) e i motori sono tenuti più bassi (`DEMO_VOL = 0.74`): musica e motori sono quasi alla pari (la musica di ~1 dB sopra) e si sentono entrambi; lasciando il titolo torna al volume normale. Il suono parte al primo tocco (regola dei browser) e rispetta i volumi di Impostazioni → AUDIO.
- **Impostazioni di default**: Mezza gara · difficoltà **Estrema** · gas automatico **No** (tutte modificabili dal menu e ricordate).
- **Difficoltà**: **NORMAL** (l'IA guida con aderenza e frenata base, e con un elastico leggero rispetto a te), **EXTREME** (l'IA va al limite, non rallenta se resta davanti; è il livello predefinito), **BRO?** (oltre l'Extreme: i più veloci sono ancora ~2-3 % sotto, e chi ti sta dietro non si stacca mai) e **F1 PILOTS**. In **F1 PILOTS** l'IA non ha nessun elastico (non aspetta e non rincorre), i piloti sono molto vicini tra loro e il passo di ogni circuito è **tarato sul record ufficiale** (alvolante.it): il pilota di testa, in aria pulita e su gomme nuove, fa un giro uguale al record di quella pista (±1-3 % nei 24 circuiti; fattori in `f1pace.js`, generati da `tools/tracks/calibrate_f1.py`). Non tutte le auto possono arrivare prime: il giro più veloce della gara è quello della macchina migliore. I vecchi livelli Facile e Normale sono stati rimossi: chi li aveva salvati riparte da NORMAL (che corrisponde al vecchio «Pro»).

## Temperature gomme (modello fisico) e meteo di ogni gara

- **Come si scaldano.** Le gomme usano un modello a due nodi (battistrada + carcassa) di West e Limebeer (2020), in `tyres.js` (`T.west`). Il calore non è più un valore fisso per "curva forte" o "frenata": nasce dalle **forze sulle ruote** calcolate dalla fisica di gioco (velocità, accelerazione longitudinale e laterale reali → carico verticale con trasferimento di carico, forza di frenata/trazione e forza laterale di ogni ruota). Attrito di scorrimento, deformazione del battistrada, conduzione verso carcassa e asfalto, raffreddamento dell'aria (cresce con la velocità e con il vento di faccia) sono termini separati. Derapata, pattinamento, bloccaggio, cordoli, erba e via di fuga aggiungono scorrimento o cambiano la temperatura dell'asfalto sotto la gomma; la sporcizia da traffico raffredda un po'. Un tetto morbido tra 170 e 210 °C impedisce picchi irreali (il giro di riferimento di Barcellona arriva a ~175 °C sulle ruote più sollecitate).
- **Finestre di aderenza** (battistrada): Soft 90-115 °C, Medium 100-125 °C, Hard 105-135 °C (più dura = più calda, come nelle gomme reali). Le temperature tipiche di Barcellona al meteo di riferimento (aria 30 °C, asfalto 50 °C) sono anteriore sinistra ≈ 106, anteriore destra ≈ 67, posteriore sinistra ≈ 118, posteriore destra ≈ 105: la destra anteriore è la più fredda perché il tracciato (orario) ha più curve a destra: le gomme destre sono quelle interne, meno caricate. Nel gioco, al meteo medio di Barcellona, l'auto IA arriva a ≈ 112 / 76 / 118 / 106 °C (stesso ordine, entro ~6 °C). **Senso di marcia del circuito:** le costanti per gomma (`W_P`) sono quelle pubblicate, identificate su Barcellona (circuito orario), dove le gomme sinistre lavorano di più. Le due gomme di uno stesso asse sono lo stesso componente, quindi sugli 8 circuiti antiorari del calendario (Miami, Baku, Singapore, USA, Brasile, Las Vegas, Abu Dhabi, più Arabia Saudita) il gioco scambia le costanti sinistra↔destra (`Tyres.dir`, ricavato dalla curvatura netta della pista in `loadTrack`): lì sono le destre a scaldarsi di più, come riportato da Pirelli. Sui circuiti orari, Barcellona compresa, nulla cambia e la differenza di decine di gradi tra una gomma e l'altra resta realistica.
- **Aderenza e fasce.** L'aderenza segue la temperatura del battistrada **mediata su ~15 s** (`gripTau`), non i picchi di curva; HUD e radio usano la stessa media (il numero in plancia è filtrato a ~2,5 s). Sotto finestra il calo di grip vale metà di prima e il graining parte 12 °C sotto la finestra a velocità 0,4× (`coldMul`, `grainOff`, `grainRate`): una gomma anteriore destra fredda a Barcellona è realistica, ma non deve rovinare la gara. Il setup (camber, pressioni) sposta ancora la temperatura di ogni gomma.
- **Etichette dei numeri**: i parametri della letteratura sono pubblicati; le curve di gara (Barcellona 2026) sono quelle di riferimento; **le scelte di calibrazione sono nostre** (guadagni del modello in `CFG.west.gains`, `heatK`, `slideAlpha`, tetto morbido). **Le temperature non sono misure reali**: sono stime del modello.
- **Interruttore** in Impostazioni → *Tyre heat model*: **NEW** (questo) oppure **OLD** (il vecchio modello a bersaglio con ritardo, con le finestre di prima: Soft 90-120, Medium 105-135, Hard 110-135). Si cambia anche a metà campionato; la scelta è salvata (`apex.tyre`).
- **Meteo diverso a ogni gara** (`Setup.weather` in `setup.js`): aria, asfalto, vento (intensità e direzione) e cielo derivano dalle **mediane delle gare 2026** di quel circuito (tabella `WXB`) con una variazione casuale **plausibile** del giorno; il cielo (sereno, velato, nuvoloso, coperto) dipende dalla differenza asfalto-aria, e le gare in notturna (Singapore, Las Vegas, Bahrain, Abu Dhabi, Qatar, Arabia Saudita) sono fresche di conseguenza. Niente neve o temporali dove non avrebbero senso: **la pioggia non è simulata** (il gioco è sempre su asciutto). **Arabia Saudita**: nessun dato 2026, valori stimati dal clima del luogo. Il meteo cambia ogni volta che si entra in una nuova gara (anche rigiocando dal menu) e compare in pre-gara; asfalto e aria spostano le temperature di regime come nel modello (circa +0,6 °C di gomma per ogni °C di asfalto), il vento di faccia raffredda un po' di più sui rettilinei.

## Direzione gara: Safety Car, VSC, bandiere e penalità

Le regole cambiano davvero la gara (non sono solo grafica):

- **Incidenti**: ogni gara ha un piano di incidenti a caso (circa 0,5 / 1 / 1,5 a gara per 5 giri / metà / completa). Un'auto IA può avere un guasto (perde potenza e si ferma a bordo pista), un'uscita di pista o un'auto ferma in traiettoria. Il giocatore non viene mai scelto.
- **Safety Car**: se c'è un'auto ferma in pista o detriti, esce la SC. Tutti devono stare in colonna dietro la SC (limite ~60% della velocità di gara), niente sorpassi, il distacco si chiude. Si può rientrare ai box: costa meno tempo (la sosta "sotto SC" viene calcolata con un guadagno reale). La SC rientra e il via libera è alla linea del traguardo. La SC è uno sprite pixel art originale (`assets/cars/safetycar.png`, 190×86 px, muso a destra, stessa scala e stesso stile delle monoposto): una GT nera con marcature rosse sul cofano, alettone con striscia LED e barra luminosa sul tetto, senza loghi o marchi reali. Le luci ambra lampeggiano da codice sopra lo sprite; il file si rigenera con `python3 tools/make_safetycar.py`. Se il file manca, il gioco disegna una SC semplice da codice.
- **Virtual Safety Car**: per guasti a bordo pista. Limite di velocità e **delta** per settore da rispettare. Alla fine, 7 secondi di avviso e poi verde.
- **Bandiere gialle**: gialla (rallenta, niente sorpassi nel settore) e doppia gialla (pronto a fermarti, limite ~200 km/h). Le bandiere sono per settore (S1–S3) e si vedono nella barra in alto, a bordo schermo e in minimappa.
- **Penalità da 5 s**: sorpasso irregolare (sotto SC/VSC/gialla/fuori pista), limiti di pista (ogni 3° errore, e il giro viene cancellato per il miglior giro), contatto evitabile, velocità in corsia box, rilascio non sicuro dal box, ignorare 3 bandiere blu. Si scontano **ai box quando è permesso** (fermo, "PENALITÀ x.x") oppure si **sommano al tempo finale**. La regola delle due mescole resta.
- **Bandiere blu**: se un'auto doppiata di un giro arriva dietro di te, devi lasciarla passare (le IA lo fanno).
- **Assistenza direzione gara** (Impostazioni): ON = il gioco limita velocità e blocca i sorpassi quando serve; OFF = nessun limite, ma si applicano i controlli reali e le penalità.
- Dati dichiarati: le penalità per sorpassi e bandiere blu delle IA sono solo contate, non applicate; il contatto penalizza le IA solo se violento.

## Sistemi della vettura

Ogni sistema cambia davvero la fisica e la strategia (e vale anche per le auto IA).

- **Carburante e peso.** Non si fa rifornimento: il serbatoio parte con i litri giusti per la distanza scelta (5 giri, metà o gara intera) più un margine. Più benzina = più peso: meno accelerazione, frenata e tenuta, più usura gomme; a serbatoio vuoto la macchina quasi non va. Sul cruscotto: kg e giri di margine. La radio avvisa quando il margine scende.
- **Batteria e Overtake Mode.** La batteria si ricarica frenando e in rilascio, si scarica accelerando (sulle piste con poche frenate la spesa per giro è proporzionata al recupero). L'Overtake Mode (tasto `O`) è un boost di potenza *limitato dall'energia*, non un DRS: serve batteria ≥ 25%, essere entro 1,5 s dall'auto davanti, bandiera verde, nessun giallo nel settore, velocità sopra 110 km/h; dura al massimo 9 s e poi c'è una pausa di 6 s. Chi è in testa non può usarlo.
- **Modalità motore.** RISPARMIA (consuma ~20% in meno, meno usura, più recupero), STANDARD, SPINGI (più potenza, +14% consumi, più calore e usura, meno recupero).
- **Freni.** Temperatura anteriore/posteriore in base all'energia davvero dissipata e al raffreddamento della pista. Freddi mordono meno, nella finestra rendono al massimo, oltre ~850 °C vanno in fading e gli spazi di frenata si allungano.
- **Ala anteriore.** Un contatto frontale veloce la rovina: meno carico, più usura delle gomme anteriori (circa +0,4 s/giro al 40%, +2 s/giro al 100%). Ai box si può cambiare (+4,2 s fermo): è preselezionato solo se nei giri rimasti conviene, e lo si può togliere (tasto `4`).

## Qualifiche: giro lanciato e griglia dai tempi

Non c'è più una posizione di partenza fissa: ogni gara comincia con una sessione di qualifica (`game.js`, sezione QUALIFICHE).

- **Giro lanciato**: scegli la mescola (Morbida / Media / Dura, con il ritardo stimato rispetto alla morbida) e parti con una rincorsa sul rettilineo: il cronometro scatta al traguardo e si ferma al giro dopo. Il giro lanciato dura quanto un giro in gara a gomme e carburante equivalenti (verificato: scarto < 0,05 s).
- **Tentativi**: 1 con la gara da 5 giri, 2 con la mezza gara, 3 con la gara completa; ogni tentativo parte con gomme nuove già in temperatura e vale il migliore. «Annulla il giro» dalla pausa lo conta come tentativo senza tempo. **Guida l'ingegnere** fa fare il giro all'IA con il livello della difficoltà scelta (usa un tentativo).
- **Limiti di pista**: quattro ruote fuori per più di ~0,2 s a velocità di giro cancellano il tempo («TEMPO CANCELLATO», radio).
- **Le altre scuderie** girano da sole con la fisica vera della gara (stessa `update()`: gomme, sistemi vettura, grip, limiti di pista), con carburante per un solo giro, batteria carica e mappa motore massima: il tempo dipende da vettura, mescola, pilota e condizioni della pista. Una piccola forma del giorno e un errore occasionale mescolano l'ordine; un giro cancellato si ripete. Le qualità del pilota emerse in qualifica restano le stesse in gara.
- Effetti misurati: media +0,35…0,57 s e dura +0,87…1,28 s sulla morbida; il pieno di carburante costa ~+1,4 s, la mappa motore RISPARMIA ~+1,6…2,4 s.
- **Durante il giro**: tempo, distacco in tempo reale dal giro di riferimento (32 settori interpolati), classifica provvisoria, radio a ⅓ e ⅔ di giro (avanti/indietro di quanto), tempo e posizione al traguardo, «pole provvisoria».
- **Griglia**: ordine dei tempi (chi non ha un tempo valido parte ultimo); la radio dice la posizione di partenza e chi hai davanti e dietro.

## F1 Championship: stagione, punti e titolo

`champ.js` tiene la stagione e `game.js` la mostra. Ogni gara conclusa è un **round** e viene salvata nel browser (`apex.champ`), quindi i punti restano fra una gara e l'altra.

- **Inizio stagione**: scegli la scuderia (scheda con statistiche) e conferma. La scelta è bloccata per tutta la stagione: la monoposto con cui corri ogni round è quella.
- **Calendario**: 22 round (le piste non cancellate, in ordine fisso). Si può giocare solo il **prossimo round**; i round già corsi mostrano posizione e punti, quelli futuri sono «IN ATTESA». Fino a fine calendario non si saltano gare.
- **Punti**: Gran Premio (mezza gara e gara completa) 25-18-15-12-10-8-6-4-2-1, gara da 5 giri 8-7-6-5-4-3-2-1 come la Sprint; nessun punto per il giro veloce. Le penalità di tempo (tracciato, SC/VSC, gomme) cambiano l'ordine di arrivo e quindi i punti.
- **Gara interrotta** (tuo ritiro): valgono le tabelle ridotte del regolamento in base ai giri del leader (>75% pieni, 50-75% 19-14-12…, 25-50% 13-9-8…, sotto 25% 6-4-3-2-1, meno di 2 giri nessun round); tu prendi 0 punti. Abbandonare dal menu pausa non registra nulla.
- **Schede**: PILOTI e COSTRUTTORI (posizione, vittorie, podi, gare, ritiri, punti e distacco dal leader) e GARE (griglia dei piazzamenti round per round, con podi evidenziati e ritiri in rosso, più l'elenco dei round con vincitore e tuo risultato). Spareggio come in F1: più vittorie, poi più secondi posti e così via.
- Ogni scuderia ha una sola vettura in griglia, quindi il pilota IA è identificato da numero e scuderia; il giocatore è «TU» e i punti costruttori vanno alla scuderia scelta per la stagione.
- **Titolo mondiale**: dopo il 22° round la schermata finale mostra la classifica finale e, se sei primo, **CAMPIONE DEL MONDO!**; non si possono registrare altri round.
- **Nuova stagione** (con conferma) azzera classifica e scuderia: si sceglie di nuovo. Il pulsante «Azzera tutti i progressi» nelle impostazioni cancella anche il campionato.

## Strategia di gara: undercut, overcut e radio contestuale

L'ingegnere ragiona su dati veri della simulazione, mai a caso (`strat.js`):

- **Distacchi cronometrati**: ogni auto passa da 32 settori per giro e il distacco è la differenza dei tempi di passaggio (come il cronometraggio ufficiale), non una stima a vista.
- **Ritmo**: mediana degli ultimi giri puliti di ciascuna auto (niente SC, gialle, soste, primo giro), depurata dal grip delle gomme di quel giro. Il degrado usa lo stesso modello gomme del gioco, con il consumo osservato dell'auto e un fattore termico imparato in gara (le mescole dure in pista fredda). Errore medio sul giro previsto: ~0,15 s.
- **Perdita di una sosta**: misurata sulle soste vere (tempo dal settore prima dell'ingresso a quello dopo l'uscita, meno lo stesso tratto del giro precedente). Sotto SC/VSC si usa il risparmio calcolato dalla Direzione gara.
- **Undercut**: se fermi adesso e l'auto davanti resta fuori k giri, quanti secondi guadagni con gomme nuove contro le sue vecchie, meno il traffico al rientro; conviene se supera il distacco di almeno 0,8 s e non ti costa troppo sul totale gara. **Overcut**: dopo la sosta di un rivale, quanti giri puoi restare fuori con gomme che reggono per superarlo alla tua sosta. **Minaccia**: chi è dietro e può fare l'undercut su di te. **Copertura**: il rivale dietro ha fermato e adesso si esce ancora davanti. **Finestra di sosta**: i giri in cui il tempo totale è entro 0,7 s dall'ottimo, con quanto costa un giro in più.
- Affidabilità misurata su 51 soste simulate: con margine previsto ≥ 2,5 s l'auto è davvero davanti nell'83% dei casi, con margine ≤ 0 resta dietro nell'81%. Sono stime, non garanzie: la sosta ha variazioni di ±2 s.
- **Dove lo vedi**: chip nella scheda destra (UC / OC / ⚠ / BOX +n), riga nel menu gomme col rientro previsto (posizione, distacco, traffico, perdita) e messaggi radio.
- **IA**: usa la stessa analisi, ma anticipa la sosta solo dentro (o a un giro) la finestra ottimale, e copre un rivale che ha appena fermato.
- **Radio**: nuovi messaggi per distacco davanti/dietro, avversario in rimonta, recupero su chi ti precede, rivale ai box, undercut, overcut, minaccia, copertura e finestra box; usura e finestra box ora citano percentuali, giri rimasti e posizione di rientro. Niente ripetizioni: ogni messaggio ha più varianti, un tempo minimo, e non torna sullo stesso rivale prima di 4 giri; i distacchi si ripetono solo se cambiano di almeno 0,7 s. Sotto SC/VSC e all'ultimo giro tacciono.

## Radio del team

- **Ogni trasmissione** (consigli, conferme box, avvisi, forature, ritiro: nessuna eccezione) si apre con la clip di riferimento `assets/audio/radio_open_orig.wav`, poi parla la voce, poi si chiude il canale. La clip è l'estratto **identico, campione per campione**, dell'audio del video fornito (soffio di canale + tre beep, 0,71 s, stereo 44,1 kHz): nessun filtro, nessun guadagno, nessun suono sostitutivo. Si decodifica con WebAudio; se la decodifica non fosse ancora pronta parte lo stesso file da un elemento `<audio>`. Il soffio di fondo e i crepitii cominciano solo dopo la clip. Il pop-up compare nel momento in cui la voce parte. Se la voce del team è disattivata nelle impostazioni non c'è nessuna trasmissione (né clip né voce).
- **Voce udibile:** la sintesi vocale va "sbloccata" da un gesto dell'utente (iOS/Chrome): lo si fa a ogni tocco/tasto e nell'avvio gara; sull'iPhone l'audio è impostato su `playback` (suona anche con il tasto silenzioso). Se la voce non parte, un secondo tentativo e poi il solo suono radio: mai un avviso muto.
- **Priorità:** un messaggio più importante interrompe quello in corso, uno pari o minore aspetta il suo turno; non si sovrappongono mai. Motore abbassato mentre la radio parla.
- Limite del browser: la voce della sintesi vocale non si può filtrare (compressione, banda stretta, distorsione), quindi l'effetto radio è costruito attorno alla voce (apertura, soffio, crepitii, beep di chiusura).
- **Voce registrata (EN-GB, filtro radio):** la voce dell'ingegnere è un pacchetto pre-registrato, `assets/audio/radio_en.json` + `radio_en.wav`: voce neurale **Kokoro 82M** (`bm_george`, inglese britannico, licenza Apache 2.0) con il filtro radio applicato in fase di generazione (banda 330–3300 Hz, compressione, saturazione, codec 8 kHz). Ogni messaggio è una sequenza di **frasi intere**, registrate con tutti i valori che possono contenere ("Tyres at sixty-two percent.", "Ferrari is in the pits, fitting soft tyres.", "Gap point seven seconds."): dentro una frase la voce non è mai tagliata, le giunture cadono solo fra frasi, dove c'è una pausa naturale. La voce è sempre in inglese (come nelle vere radio di F1), mentre i pop-up restano nella lingua dell'interfaccia; i testi parlati sono una versione radiofonica più sintetica di quelli dei pop-up. Il pacchetto è un normale WAV IMA ADPCM 8 kHz con tutte le frasi in fila, decodificato a mano in `radio.js` (`Pack`): non dipende dai codec del telefono. Se il pacchetto non si carica, o una frase contiene un valore fuori da quelli registrati (es. più di 20 giri, distacco oltre 30 s), quella frase passa alla sintesi vocale del browser come prima.
- **Rigenerare il pacchetto:** `tools/radio_voice/` (Python 3: `pip install kokoro-onnx scipy numpy`; modello `kokoro-v1.0.onnx` + `voices-v1.0.bin` dal repository kokoro-onnx, percorsi in `KOKORO_MODEL` / `KOKORO_VOICES`). `node extract_data.js` estrae i testi da `radio.js`; `voice_script.py` è il copione (gruppi di frasi, valori ammessi, sequenza di ogni messaggio); `python3 build_pack.py` registra tutte le frasi (circa 1.900, ~40 minuti su 2 core), applica `radiofx.py` e scrive i due file in `assets/audio/`. I valori ammessi in `voice_script.py` (`DOM`) devono coincidere con `CANON` in `radio.js`. Cambiando un testo o aggiungendo un messaggio va rigenerato il pacchetto, altrimenti quella frase usa la voce del browser.

## BOX: setup della monoposto

Sequenza obbligatoria: **PRE-GARA → BOX → MODIFICA SETUP → CONFERMA SETUP → RACE → GARA**.

1. Scegli la pista (tocca due volte la scheda, o `Invio`): si apre la **pre-gara** con circuito, giri, meteo (aria, asfalto, umidità, vento, cielo), l'auto e lo stato del setup.
2. **RACE è bloccato** finché il setup non è confermato: se lo tocchi ti porta al **BOX** (anche con `G`, o dalla scheda BOX del menu).
3. Nel BOX ci sono sei schede: **Aerodinamica · Sospensioni · Freni · Pneumatici · Power Unit/Elettronica · Carburante e Strategia** (37 parametri). Ogni riga mostra valore attuale, valore **consigliato** (e il segno giallo sullo slider), limiti, e toccandola la spiegazione dell'effetto. Pulsanti: **Ripristina** (ultimo salvato), **Consigliato**, **Salva**, **CONFERMA SETUP** (dopo la conferma torni alla pre-gara con RACE acceso).
4. A destra: **giro stimato** (gomme nuove) con la differenza dal consigliato, divisa in **curve / rettilinei / frenata / trazione**, gli indicatori (sotto/sovrasterzo, stabilità, aderenza, velocità sul dritto, gestione gomme, raffreddamento), le **temperature medie previste di ogni gomma** con la finestra della mescola, gli **avvisi** (altezza troppo bassa, bias fuori misura, power unit o freni che scaldano, gomme fuori finestra, energia, carburante) e il riepilogo delle modifiche.
5. Il setup vale **per una gara**: dopo la partenza il gioco non lo cambia mai da solo, ma per la gara successiva va riconfermato (i valori scelti restano salvati per pista). Ogni modifica toglie la conferma.

**Gli effetti sono veri** (non cosmetici) e stanno nella fisica, solo per la tua auto; tutte le altre usano il setup neutro:

- *Ala posteriore/anteriore, bilanciamento, altezza da terra, rake, X-mode*: carico (∝ v²) = più aderenza in curva e stabilità e frenata più forte, ma più resistenza = meno velocità massima; altezza troppo bassa: il fondo tocca su cordoli e dossi (scintille, perdita di carico, instabilità).
- *Camber, convergenza, pressioni (una per gomma)*: aderenza dell'impronta, **temperatura di ogni gomma** (che muove aderenza, graining e degrado termico in `tyres.js`) e usura; toe eccessivo = più resistenza, usura e nervosismo.
- *Molle, barre, ammortizzatori*: piattaforma, risposta, cordoli, rollio e bilanciamento.
- *Brake bias, BBW, raffreddamento freni*: spazio di frenata, **bloccaggi veri** (anteriore o posteriore: perdi frenata/sterzo, macchia sulla gomma, radio) e fading.
- *Mappa ERS, erogazione, recupero, differenziale, freno motore, raffreddamento PU*: dove arriva la spinta, quanta batteria usi, trazione e pattinamento; la **temperatura della power unit** sale con carico e caldo e oltre ~112 °C riduce la potenza.
- *Mescola, carburante, soste*: passo iniziale e degrado (la Soft parte forte ma si consuma), peso, mescole della sosta preselezionate al BOX.

Il **setup consigliato** è calcolato dal circuito e dal meteo (non è una tabella): `setup.js` contiene un simulatore di giro a segmenti con le stesse relazioni della fisica di gioco e un ottimizzatore che minimizza tempo + usura + instabilità + bloccaggi + raffreddamento + energia. Per questo **Monza** (ala bassa, poco carico) e **Monaco/Ungheria/Baku** (molto carico) hanno consigli molto diversi. Le temperature di base delle gomme di ogni pista sono misurate nel gioco (tabella `TIDW` per il modello NEW, `TID` per il vecchio). Con meteo diverso (asfalto +/− °C) tutto si sposta; la pioggia non è simulata (il modello ha già `wet`, ma il gioco è sempre su asciutto).

A fine gara il pulsante **Telemetria** mostra un record per giro: tempo, tre settori, velocità massima, mescola, temperatura e usura di ogni gomma, carburante, batteria, temperatura PU, bloccaggi, con il confronto col giro precedente e il riepilogo del setup usato.

> Modello semplificato ma coerente: le grandezze sono in unità di gioco, non fisica reale. Tutte le costanti di calibrazione sono in cima a `setup.js` (`K`).

## Scuderie e vetture

Nella **Home** la giostra 3D mostra le monoposto. Sono tutte disponibili fin dall'inizio: nel campionato ne scegli una per stagione, in Prova libera le cambi quando vuoi. Le auto hanno tre statistiche (**velocità**, **accelerazione**, **tenuta**) bilanciate: scegli quella adatta alla pista. Setup, impostazioni, scuderia di Prova libera e record restano nel browser (`localStorage`).

<p align="center"><img src="screenshots/cars.png" alt="Le monoposto" width="760"></p>

## Sterzo a slider

Le frecce non ci sono più: si guida con uno **slider orizzontale**. Il pallino al centro vuol dire ruote dritte; più lo sposti a destra o a sinistra più sterzi, in modo proporzionale. Lo slider ha un tragitto di circa 0,3 s da un lato all'altro e, quando lo lasci, **torna al centro da solo come un volante vero**: in circa 0,15 s ad alta velocità, 0,4 s a bassa.

Sul telefono lo slider è la zona in basso a sinistra (puoi anche toccare e trascinare in un punto qualsiasi: il pallino ti segue). La zona che registra il dito è più grande della barra disegnata: **un'altezza di slider sopra e una sotto** (più un po' ai lati), invisibile, così se il dito parte un po' troppo in alto o in basso lo slider lo prende lo stesso e da lì conta solo il movimento orizzontale (`.touch .pad.left::before` in `style.css`). Da tastiera `←` `→` / `A` `D` muovono lo stesso slider con la stessa inerzia; un gamepad usa lo stick analogico.

L'angolo massimo delle ruote anteriori dipende dalla velocità (slider a fondo corsa = angolo massimo di quella velocità):

| Velocità | 25 km/h | 40 | 60 | 100 | 150 | 200 | 300 |
|---|---|---|---|---|---|---|---|
| Angolo massimo | 22° | 17° | 14° | 9° | 5° | 3° | 1,4° |

Le piste sono ora in scala reale, quindi non serve più nessuna correzione geometrica: sotto i 25 km/h l'auto sterza fino a 22° (raggio minimo ≈ 8,4 m, come con la cremagliera speciale che le F1 usano al tornante di Monaco), così il tornante più stretto del calendario si percorre senza uscire di strada.

## Fisica realistica

Accelerazione, frenata e tenuta in curva seguono tabelle di dati reali (`phys.js`), non costanti arcade:

- **Accelerazione:** 0-100 km/h in circa 2,6 s, 0-200 in 4,5 s, 0-300 in 8,4 s, velocità massima intorno ai 350 km/h. Spinta forte fino ai 200 km/h, poi cala in modo netto.
- **Frenata:** picco circa 5 g alle alte velocità (circa 3 g di media), 300→100 km/h in 2-2,5 s, 318→140 km/h in circa 1,85 s su circa 100 m; sotto i 100 km/h circa 2,2 g.
- **Tenuta in curva:** il limite laterale sale con la velocità grazie all'aerodinamica: circa 2 g a 60 km/h, 3,5 g a 100, 4,5 g a 150 e 5 g da 200 km/h in su. L'angolo di sterzo massimo e il limite di aderenza sono collegati: se entri troppo forte non basta sterzare di più, **devi frenare**.
- Gomme, setup del garage (ali, assetto, motore) e superficie (erba, sabbia) modificano questi valori. Le IA seguono le stesse regole: calcolano la velocità massima di ogni curva con la stessa tabella e frenano all'ultimo, allargando la traiettoria nelle curve strette.
- Con questa fisica i giri sono più lunghi di prima (circa 1,5 volte) e il carico sulle gomme è più realistico.

## HUD, comandi e carattere

- **Carattere unico**: tutto il gioco (HUD, cronometro, classifica, gomme, pulsanti, menu, impostazioni, popup, caricamento) usa Formula1 Display (Regular e Bold in `assets/fonts/`). Nessun altro font; i simboli che il carattere non ha (spunte, stelle, frecce, emoji) sono disegnati in CSS/SVG. Il file Bold fornito ha i glifi `:` e `;` che si vedono come `.` e `,`: per questi due caratteri si usa la versione Regular (`unicode-range`) e nel canvas i due punti sono disegnati a mano.
- **Colonna in basso** (tra i pad touch; in verticale sopra i pad): al centro la **barra delle luci giri** attaccata sopra la **barra dei comandi** BOX · OT · RIS/STD/SPI; a sinistra del blocco la **velocità**, a destra la **marcia**; sotto, separata e a filo del bordo inferiore (sopra l'area di sicurezza dell'iPhone), la fascia **CARB · BAT · FRENI · ALA** con barre di livello. La scala si adatta a larghezza e altezza disponibili (in `game.js`, `bottomLayout`, il fattore `u * 0.90`); in qualifica resta il riquadro unico del tachimetro.
- **TS (Time Slower)**: il pulsante a destra della marcia porta *tutto* il tempo di gioco a **×0.2** (auto, IA, gomme, carburante, box, cronometro, Safety Car): si attiva e si disattiva con un tocco (o con `T`), si accende di ciano e compare un leggero alone sui bordi dello schermo. Il passaggio è morbido (circa 0,3 s). Il cronometro del giro scorre in tempo di gioco, quindi i tempi non cambiano; la radio e i messaggi restano a tempo reale. In pausa si torna a tempo reale e alla ripresa TS riparte; si spegne da solo a fine gara, al ritiro e al ritorno al menu (ogni gara parte a velocità normale). Il fattore è `TS_K` in `game.js`; il pulsante è `#tsBtn` (posizione in `bottomLayout`).
- **Mappa e opzioni**: il pulsante pausa/opzioni non c'è più nell'HUD. Toccando la minimappa (o con P/Esc) si apre una sola schermata con la mappa grande e il pannello opzioni (riprendi, sterzo, abbandona).
- **Cronometro in alto a sinistra**; in alto al centro compaiono solo avvisi temporanei (BOX, scelta mescola, radio) che spariscono da soli e non si sovrappongono.
- **Gomme in alto a destra**: quattro riquadri con temperatura grande (colore = fascia termica, barra = usura), riga **GRIP** con numero grande e barra, giri residui e stato box; accanto (o sopra) la minimappa, più grande.

## Le 24 piste

<p align="center"><img src="screenshots/tracks.jpg" alt="Le 24 piste" width="760"></p>

Australia, Cina, Giappone (con il ponte d'incrocio), Bahrain, Arabia Saudita, Miami, Canada, Monaco, Spagna Barcellona, Austria, Gran Bretagna, Belgio, Ungheria, Olanda, Italia, Spagna Madrid, Azerbaijan, Singapore, Stati Uniti, Messico, Brasile, Las Vegas, Qatar, Abu Dhabi.

Ogni pista ha il suo carattere: circuiti cittadini stretti con edifici e muri (Monaco, Baku, Singapore, Las Vegas, Jeddah, Miami, Madrid), circuiti veloci con erba e vie di fuga larghe, sabbia (Bahrain, Qatar) e dune (Zandvoort). Bahrain e Arabia Saudita sono segnate "GARA CANCELLATA" come nel calendario 2026, ma si possono giocare lo stesso.

> **Piste a scala vera (da v8).** Il gioco ora usa 1 unità = 0,161 m su tutto: le auto sono lunghe 5,5 m (34 u), le piste hanno la lunghezza ufficiale presa da [alvolante.it](https://www.alvolante.it/formula1/circuito) (km, curve, giri, distanza di gara, record sul giro) e la larghezza tipica del circuito (9,5 m a Monaco … 15 m a Shanghai/Bahrain; il sito non la pubblica, i valori sono quelli di FIA/regolamento: minimo 12 m, con eccezioni cittadine). Le forme vengono da tracce GPS open-data (bacinger/f1-circuits), levigate (σ = 7 m), riportate alla lunghezza ufficiale e campionate ogni 5 m; lo script è `tools/tracks/build_tracks.py` (`--emit` rigenera `tracks.js`). I muri sono dove sono disegnati (distanza dal bordo variabile: a metà strada dove due tratti corrono vicini) e non ci sono muri invisibili; dove la pista si incrocia davvero (**Suzuka**) c'è un **cavalcavia** vero: l'auto sotto passa sotto l'impalcato, quella sopra passa sopra, senza urti. Dove i dati danno un tornante più stretto di quanto l'auto possa girare, il tracciato resta com'è e l'IA prende la traiettoria esterna. Note: il sito riporta la lunghezza di Shanghai come 5.541 m, ma 56 giri = 305,066 km danno 5.448 m (refuso: uso la geometria, 5.451 m); il record di **Madring** (1:35.587, Russell 2026) manca su alvolante.it e viene da formula1.com.

> Le piante **non sono mappe ufficiali**: sono tracce open-data adattate al gioco; la posizione esatta del traguardo e alcuni dettagli (larghezza, vie di fuga) sono approssimati. Se un circuito ti sembra sbagliato, `build_tracks.py` ha una tabella `WIDTH` e `START_SHIFT` per correggerlo.

## Cosa c'è dentro

- Piste, cordoli rosso/bianchi, vie di fuga, barriere, tribune, edifici, laghetti, palme e alberi: tutto disegnato da codice, **nessuna immagine o suono esterno**.
- 10 avversari con IA che seguono una traiettoria, frenano in base alla curvatura e si scansano tra loro (con un leggero effetto "elastico" per tenere la gara aperta). Ogni pista è stata provata con una gara completa di sole auto del computer.
- Fisica realistica a tabelle (accelerazione, frenata, angolo di sterzo e forza laterale in funzione della velocità), con derapata, erba, cordoli, collisioni tra auto e con le barriere.
- HUD con tempo sul giro, classifica con distacchi, minimappa, banner del giro veloce, avviso di contromano.
- Suono con WebAudio: motori a campioni reali per fornitore (con le auto vicine più flebili), più motore sintetico di riserva, stridio gomme, semaforo.
- Interfaccia e radio **solo in inglese**. Installabile come app (PWA: `manifest.webmanifest`, `sw.js`, `pwa.js`), funziona offline dopo il primo avvio; in Impostazioni c'è **Backup / ripristino** dei dati salvati.
- **Ruote che girano:** le ruote anteriori sono disegnate a parte (`drawFrontWheels` in `game.js`; l'immagine dell'auto viene copiata senza di esse) e sterzano con il volante, con la fascia del compound sopra.
- **Strisce di gomma:** frenate forti, bloccaggi e curve al limite lasciano segni neri sull'asfalto (`skidStep` / `drawSkids` in `game.js`); restano per tutta la sessione, qualifica compresa, e si sommano dove passano molte auto.

## Pubblicarlo su GitHub

```bash
cd apex-rush
git init -b main
git add .
git commit -m "Apex Rush"
git remote add origin https://github.com/TUO-UTENTE/apex-rush.git
git push -u origin main
```

Poi, per averlo giocabile con un link da condividere: **Settings → Pages → Build and deployment → Source: "Deploy from a branch" → Branch: `main` / `/ (root)` → Save**. Dopo un minuto il gioco è online.

## Struttura

```
index.html   struttura della pagina, menu a scorrimento e pulsanti touch
style.css    stile dell'interfaccia e delle schede
tracks.js    le 24 piste a scala vera (nome, circuito, km ufficiali, curve, giri, larghezza `w`, record `recT`, tracciato) — generato da tools/tracks/build_tracks.py
f1pace.js    fattori di passo per la difficoltà F1 PILOTS (uno per circuito), generati da tools/tracks/calibrate_f1.py
teams.js     le 11 scuderie inventate: nome, numeri (`num`, `num2`), colori e statistiche (la seconda auto di ogni scuderia è un clone creato in `game.js`: `ENTRIES`)
assets/cars/ le immagini PNG delle auto (sostituibili) e la guida in assets/cars/README.md
             (mistral_sf26.png: sagoma dall'alto della SF-26, forma comune di tutte le auto della giostra 3D della Home)
home3d.js    la giostra 3D di cubetti della Home (stessa forma SF-26 per tutte le auto, livrea di ogni scuderia in assets/cars/<key>_3d.png e <key>_side.png; prof 'classic' = vecchia forma; spin 'always' = gira sempre a 360°)
assets/audio/ la clip di apertura canale della radio (radio_open_orig.wav) e il pacchetto vocale (radio_en.json, radio_en.wav)
             assets/audio/engines/: i loop dei 5 motori (redbull, ferrari, mercedes, honda, audi .wav + engines.json); si rigenerano con tools/engine_audio/make_engines.py
crash.js     schianti: danni per zona, soglia di distruzione, disegno dell'auto rotta
engine.js    suono dei motori a campioni (uno per fornitore, auto vicine, Doppler)
sys.js       sistemi vettura: carburante, batteria, Overtake Mode, motore, freni, ala, temperatura power unit
phys.js      fisica dell'auto: tabelle di accelerazione, frenata e angolo di sterzo, limite laterale, slider
setup.js     modello del setup: parametri, effetti, simulatore di giro, setup consigliato, meteo, indicatori (nessuna grafica)
garage.js    interfaccia: pre-gara, garage a schede, conferma setup, setup del GP, LOAD SETUP / SAVE (5 slot)
saves.js     slot di salvataggio: carriera (10) e setup (5), schermata a slot, avvisi di sovrascrittura, nome del setup
strat.js     strategia: distacchi cronometrati, ritmo, undercut/overcut, finestra di sosta
champ.js     campionato: punti, classifiche piloti e costruttori, storico salvato
game.js      tutto il resto: costruzione pista, fisica, IA, disegno, audio
screenshots/ immagini per questo README
```

## Personalizzare

- **Aggiungere o cambiare una pista:** in `tracks.js` ogni voce di `window.APEX_TRACKS` ha `gp`, `circuit`, `city`, `first`, `km`, `cancelled`, `geom` (`"wide"` o `"tight"`: larghezza di vie di fuga e muri), `ground` (`"grass"`, `"sand"`, `"dunes"`, `"city"`) e `pts`, la lista piatta `x0,y0,x1,y1,…` del circuito chiuso (unità di gioco, 6,207 unità per metro; il primo punto è il traguardo e la direzione di marcia è l'ordine dei punti). Il resto (cordoli, barriere, decorazioni, minimappa e scheda del menu) si genera da solo. Tieni le curve più larghe di circa 50 unità e i tratti vicini ad almeno 200 unità l'uno dall'altro.
- Fisica: in `phys.js` le tabelle `ACC` (accelerazione netta in g per km/h), `BRK` (frenata) e `ANG` (angolo di sterzo massimo per velocità) definiscono il comportamento dell'auto. In cima a `game.js`: `VMAX` e `diffCfg` (velocità delle IA per i tre livelli).
- **Immagini delle auto:** ogni auto è un file PNG in `assets/cars/<key>.png` (muso a destra, sfondo trasparente, rapporto 19:11, consigliato 152×88). Sostituisci il file con una tua immagine e ricarica la pagina: formato e dettagli in [assets/cars/README.md](assets/cars/README.md). Se un file manca, l'auto viene disegnata da codice.
- **Nomi e scuderie:** in `teams.js` ogni voce di `window.APEX_TEAMS` definisce nome (`name`), nome breve (`short`), numero (`num`), colori, statistiche da 1 a 10 (`spd`, `acc`, `grip`). Le auto in griglia sono tante quante le voci: per aggiungerne una copia una voce e aggiungi il suo PNG. Gli effetti delle statistiche sono in `carStats` (`game.js`).

## Note

Progetto fatto per divertimento, **non affiliato né approvato da Formula 1, FIA, team o piloti**. "Formula 1" e "F1" sono marchi dei rispettivi proprietari. Auto, scuderie, numeri e grafica sono inventati; le piste sono ricostruzioni approssimate dei tracciati reali.

Licenza: [MIT](LICENSE).

---

## English summary

**Apex Rush** is a top-down mini F1 racing game for the browser (phone and desktop). No dependencies: `index.html`, `style.css`, `tracks.js`, `teams.js`, `game.js` and the car PNGs in `assets/cars/`.

- **Play:** open `index.html`, or enable GitHub Pages (*Settings → Pages → Deploy from a branch → `main` / root*).
- **24 circuits** of the 2026 calendar. Swipe through the menu carousel (track name on top, track map below), tap a card to start the race.
- **Controls:** arrows / WASD to drive, `P` pause, `M` mute (the audio switch lives in Settings, in the main menu); on touch screens use the on-screen steering slider (auto-throttle by default). Gamepads work too.
- **Pit stop:** the BOX button only appears when the race engineer advises a stop (worn or damaged tyres, low grip, two-compound rule); `B` also toggles it on the keyboard. All race buttons share the same dark glass style as the HUD panels.
- **BOX & set-up:** before every race you pass through a pre-race screen and the BOX (aero, suspension, brakes, tyres, power unit/electronics, fuel & strategy); RACE stays locked until the set-up is confirmed. Every parameter has a real effect in the physics (downforce vs drag, tyre temperature/wear, brake lock-ups, power-unit heat, ERS…) and the recommended set-up is computed from circuit and weather, so Monza and Monaco differ. Lap-by-lap telemetry after the race. See the Italian section above.
- **Cars & modes:** 11 pixel-art cars from invented teams (number, team name and three stats each), all always available — there are no coins or shop. The menu has four sections: HOME, F1 CHAMPIONSHIP (pick a team once per season, race the 22-round calendar one round at a time, points, standings and a world title at the end), PROVA LIBERA (free practice: a no-consequence practice race or an unlimited free-lap session with any team and circuit) and BOX (set-up). Championship and free practice are fully independent: results, points and team never mix. Defaults: half race, Extreme difficulty (a new, much harder level), auto-throttle off.
- **Steering response (Settings → CONTROLS):** PROGRESSIVE (default) applies an exponential curve to the slider and the gamepad stick, like the wheel of an F1 car: a small movement turns the wheels very little (stable on the straights), a large movement turns them fully (about 6 % of lock at 25 % of the slider travel, 18 % at 50 %, 43 % at 75 %, 100 % at the end). The curve strength is adjustable (0–100, default 60); LINEAR keeps the previous response. The knob stays under your finger. Keyboard steering is unchanged.
- **Steering:** a horizontal slider replaces the arrow buttons (centre = straight, offset = steering angle, it springs back to centre like a wheel). The maximum front-wheel angle shrinks with speed (22° under 25 km/h, 17° at 40 km/h … 1.4° at 300 km/h), and acceleration, braking and cornering grip follow real-data tables in `phys.js` (0–100 km/h ≈ 2.6 s, top speed ≈ 350 km/h, ≈ 5 g peak braking, 5 g lateral above 200 km/h).
- **Engine sounds:** every team has the engine of its supplier (real samples from onboard laps): Red Bull Ford (Red Bull, RB Racing), Ferrari (Ferrari, Haas, Cadillac), Mercedes (Mercedes, McLaren, Williams, Alpine), Audi (Audi), Honda (Aston Martin). The sound follows the car's rpm through the 8 gears (pitch climbs, drops at each shift, brief torque cut), and lifting off makes it softer and darker. Besides your own engine you hear the 4 nearest cars, fainter with distance, panned left/right and with Doppler; each one with its own team's engine. Loops live in `assets/audio/engines/` (rebuilt by `tools/engine_audio/make_engines.py`), the player is `engine.js`; until the samples load the old synthesised engine plays.
- **Crashes:** the car has 8 damage zones (nose, front-left/right, left/right side, rear-left/right, rear). A hit damages the zone that touched the wall or car, in proportion to the impact energy (the speed *into* the obstacle squared, not the total speed). At 72 km/h perpendicular to the wall or more (≈ Grosjean 2020: 192 km/h at about 22°) the car is destroyed: it slides to a stop, parts and wheels fly off, then the same retirement cinematic as a tyre failure plays and the race is over. Smaller hits leave visible damage (missing bodywork, torn carbon, smoke) and cost top speed, steering or pull the car to the damaged side. All thresholds are in `Crash.CFG` (`crash.js`).
- **Race length:** 5 laps (sprint, tyre wear off, confirmation shown first), half race or full race with the real lap count of each circuit (e.g. Monaco 78, Madrid 56 = 306.544 km). Tyre life follows the length: full = standard, half = halved, 5 laps = no degradation.
- **Qualifying:** every race starts with a flying-lap session (1 / 2 / 3 attempts by race length, compound choice, live delta to pole, track limits delete the lap); the AI cars run the same physics alone and the grid follows the times. **Championship:** points (25-18-15… GP, 8-7-6… for the 5-lap race), drivers' and constructors' standings and a round-by-round grid, saved in `localStorage`.
- 22-car grid (11 teams × 2 cars; the menu still lists 11), tyre skid marks on the asphalt, installable PWA (English only), four difficulty levels (NORMAL, EXTREME, BRO?, F1 PILOTS), city / sand / dunes / grass settings, AI opponents, synthesized sound, lap timer, timing tower, minimap, best lap saved per track in `localStorage`.
- **Main menu & saves:** the game opens on a main menu over a live background race (22 AI cars, camera director, never tied to any save): PLAY, LOAD GAME, NEW GAME, SETTINGS. 10 independent career slots (load from any, save into any; occupied slots always show the mandatory overwrite warning, cancel changes nothing), 5 permanent named set-up slots in the BOX (LOAD SETUP / SAVE) and a separate one-tap SAVE SETUP FOR THIS GP; three separate storage systems that never mix. Settings: AUDIO (master, engine, music, radio) and GAME PHYSICS (camera shake, kerb vibration, collision feedback, tyre temperature effect, global switch), all persisted.
- **Tyre heat & weather:** tyre temperatures come from a two-node physical model (West & Limebeer 2020) driven by the game's own forces (load transfer, braking/traction, cornering, slides, kerbs, grass); the old model is one tap away (Settings → Tyre heat model, NEW / OLD). Every race gets its own weather — air, track temperature, wind and sky built from the 2026 race medians of that circuit — so a cold night race in Las Vegas never looks like Barcelona in summer. Races stay dry (rain is not simulated). Temperatures are model estimates, not real measurements. Per-tyre heating constants follow the circuit's direction: on the 8 anticlockwise circuits the left/right constants are mirrored, so the outside (right-hand) tyres run hotter there, as on real anticlockwise tracks.
- Tracks are drawn at true scale (1 unit = 0.161 m; cars are 5.5 m long) from open-data GPS traces rescaled to the official lap lengths published on alvolante.it; they are not official maps. **F1 PILOTS** difficulty: no rubber-banding, and each circuit's pace is calibrated so the leading AI's best lap matches the official lap record. Cars and drivers are fictional. Not affiliated with Formula 1 or the FIA. To add a track, edit `tracks.js`. Car images are plain PNG files in `assets/cars/` (nose facing right, transparent background, 19:11 ratio, 152×88 recommended) and team names/numbers live in `teams.js`: swap the files or edit the names to customize.

Released under the MIT license.
