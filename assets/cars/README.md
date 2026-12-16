# Immagini delle auto

Ogni auto del gioco è un **file PNG** in questa cartella. Per cambiare l'aspetto di un'auto basta sostituire il suo file con un'immagine tua.

## Come funziona

- Il file di ogni scuderia si chiama come la sua `key` in `teams.js`: per esempio `aurora.png` per la voce `key: 'aurora'`.
  In alternativa puoi indicare un percorso qualsiasi con il campo `img` della voce (`img: 'assets/cars/mia-auto.png'`).
- Se il file manca o non si carica, il gioco ripiega su un'auto pixel art disegnata da codice, quindi non si rompe mai nulla.
- Dopo aver cambiato un file ricarica la pagina (se non vedi la novità, svuota la cache con `Ctrl+Shift+R`).

## Formato dell'immagine

- **PNG con sfondo trasparente**, vista dall'alto.
- **Muso verso destra**, auto centrata nell'immagine. Dentro l'immagine ci devono essere anche le ruote: il gioco non ne aggiunge altre.
- **Rapporto 19:11** (larghezza : altezza). La misura consigliata è **152 × 88 px**; va bene anche più grande (per esempio 304 × 176), basta che il rapporto resti lo stesso. L'immagine viene scalata sull'auto del gioco, lunga 38 unità e larga 22.
- Immagini piccole (fino a 200 px di larghezza) vengono mostrate nel BOX con i pixel netti; quelle più grandi con scalatura morbida.
- `_template.png` è una guida trasparente da usare come sfondo nel tuo programma di grafica (indica il centro e il verso del muso).

## Nomi, numeri e colori

Tutto il resto sta in `teams.js`, una voce per scuderia:

| campo | a cosa serve |
|---|---|
| `name` | nome completo (classifica finale e BOX) |
| `short` | nome breve (classifica durante la gara) |
| `num` | numero dell'auto (classifiche e sopra l'auto in gara) |
| `body`, `accent` | colori della scuderia: strisce nelle classifiche, banda delle schede del BOX e auto disegnata da codice |
| `spd`, `acc`, `grip` | statistiche da 1 a 10 |

Per **aggiungere un'auto**: copia una voce di `teams.js`, dagli una `key` nuova e metti `assets/cars/<key>.png`. In griglia ci sono tante auto quante sono le voci.

## Forma delle auto nella giostra 3D (Home)

- `mistral_sf26.png` (220 × 82 px, muso a destra) è la vista dall'alto della SF-26 usata **solo** dalla giostra 3D della Home; in gara le auto continuano a usare i loro `<key>.png`.
- **Tutte** le auto della giostra hanno la forma di questa sagoma (sagoma + altezze ricavate dalle viste laterali: cofano motore alto, muso lungo e basso, halo, ali, ruote). La Ferrari ha la sua livrea come le altre.
- Le altre scuderie hanno la loro livrea in due immagini:
  - `<key>_3d.png` (220 × 82 px, muso a destra): la livrea vista dall'alto, campo `show` di `teams.js`;
  - `<key>_side.png` (110 × 48 px **esatti**, un pixel = un cubetto): le prime 24 righe sono il fianco destro, le altre 24 il sinistro (muso sempre a destra nell'immagine, quindi sul fianco sinistro le scritte sono specchiate). Pixel trasparente = vale il colore visto dall'alto. Campo `side3d`.
- Se queste immagini mancano, la livrea è generata da codice con `body`, `accent`, `helmet` e `pattern` (`stripe`, `stripe2`, `sides`, `bands`, `split`, `checker`, `chevron`, `chevron2`, `nose`, `wing`).
- In `teams.js` la Ferrari ha `show: 'assets/cars/mistral_3d.png'` e `side3d: 'assets/cars/mistral_side.png'`, `prof: 'sf26'` e `spin: 'always'` (gira sempre a 360°). Metti `prof: 'classic'` a una scuderia per tornare alla vecchia forma generica ricavata dal suo `<key>.png`.

## Safety Car

`safetycar.png` (190 × 86 px, muso a destra, sfondo trasparente) è lo sprite della Safety Car, disegnato alla stessa scala delle monoposto (0,326 unità per pixel). È una GT nera con marcature rosse, **senza loghi o marchi reali**. Le luci ambra (barra sul tetto, striscia LED sull'alettone) sono disegnate da codice sopra lo sprite e lampeggiano: i pixel sono in `game.js` (`SC_IMG`, funzione `drawRCWorld`). Si rigenera con `python3 tools/make_safetycar.py`; per sostituirlo basta un PNG con lo stesso orientamento. Se il file manca, il gioco disegna una SC semplice da codice.
