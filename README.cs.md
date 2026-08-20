# 🍲 Open Kitchen

Vlastní kuchařka pro domácí server. Piš a upravuj recepty, najdi jídlo podle toho,
co máš zrovna v lednici, vař krok za krokem s časovači a přenášej recepty po
jednom souboru.

Běží jako jeden Docker kontejner na čemkoli – včetně **ZimaOS / CasaOS**, kam se
dá nainstalovat přímo z `docker-compose.yml`.

*English: [README.md](README.md)*

---

![Recepty](docs/screenshot-recipes.png)

## Co umí

| | |
|---|---|
| **Psát recepty** | Ingredience s množstvím, jednotkami, skupinami a příznakem „volitelné“; kroky s časovači; fotky, štítky, hodnocení, poznámky, odkaz na zdroj. |
| **Vařit je** | Režim vaření přes celou obrazovku: jeden krok po druhém, velké písmo, odpočet s cinknutím, odškrtávací seznam ingrediencí a displej, který nezhasne. |
| **Hledat podle ingrediencí** | Napiš, co máš doma. Recepty se seřadí podle toho, kolik z nich už zvládneš uvařit, a ukáže se, co ti chybí. Sůl, pepř, voda a olej se počítají automaticky. |
| **Stahovat a nahrávat po jednom** | Každý recept se exportuje jako soubor [schema.org/Recipe](https://schema.org/Recipe). Nahraj ho zpátky, nebo vlož odkaz na recept a data se z něj vytáhnou sama. |
| **Dvojjazyčně** | Česky a anglicky, podle prohlížeče a přepínatelné v hlavičce. |
| **Tvoje data** | Jeden SQLite soubor na jednom svazku. Žádné účty, žádný cloud, žádná telemetrie. Licence MIT. |

## Rychlý start

```bash
git clone https://github.com/jirkacepelka/openkitchen.git
cd openkitchen
docker compose up -d --build
```

Otevři <http://localhost:8080>. Při prvním spuštění se založí tři ukázkové recepty
(`OK_SEED=0` je vypne).

### ZimaOS / CasaOS

1. V ZimaOS otevři **Apps → Install a customized app → Import**.
2. Vlož obsah souboru [`docker-compose.yml`](docker-compose.yml) – je v něm i blok
   `x-casaos` s ikonou, portem, kategorií a popisem.
3. Nainstaluj a otevři Open Kitchen z plochy.

Všechno se ukládá do `/data`. Když chceš mít recepty vedle ostatních dat na disku
ZimaOS, přesměruj svazek:

```yaml
volumes:
  - /DATA/AppData/open-kitchen:/data
```

### Obyčejný Docker

```bash
docker build -t open-kitchen .
docker run -d --name open-kitchen -p 8080:8080 \
  -v open-kitchen-data:/data \
  -e PUID=1000 -e PGID=1000 \
  open-kitchen
```

Hotový image `ghcr.io/jirkacepelka/openkitchen` vznikne, až se pushne tag `v*`
a proběhne release workflow. Do té doby si ho postav lokálně, jak je výše
(`docker compose up -d --build` dělá totéž).

## Nastavení

Všechno se nastavuje proměnnými prostředí a všechno má funkční výchozí hodnotu.

| Proměnná | Výchozí | Význam |
|---|---|---|
| `OK_PORT` | `8080` | HTTP port uvnitř kontejneru. |
| `OK_HOST` | `0.0.0.0` | Adresa, na které server poslouchá. |
| `OK_DATA_DIR` | `/data` | Databáze a nahrané fotky. |
| `OK_SEED` | `1` | `0` přeskočí ukázkové recepty v prázdné databázi. |
| `OK_ALLOW_URL_IMPORT` | `1` | `0` zakáže import receptů z webových adres. |
| `OK_MAX_IMAGE_BYTES` | `8388608` | Limit velikosti nahrané fotky. |
| `OK_MAX_IMPORT_BYTES` | `2097152` | Limit velikosti nahraného receptu. |
| `PUID` / `PGID` | `1000` | Vlastník souborů na svazku; aplikace se hned po startu vzdá roota. |

**Aplikace nemá přihlašování.** Je stavěná pro domácí síť. Pokud ji vystavíš na
internet, dej před ni reverzní proxy, která řeší autentizaci.

## Formát receptů

Export je čisté [schema.org/Recipe](https://schema.org/Recipe) JSON-LD, takže
soubory přečte i Mealie, Tandoor, Paprika a většina receptových webů. Co ve
schema.org nemá kolonku – časovače u kroků, skupiny ingrediencí, příznak
„volitelné“ – jede v rozšíření `x-openKitchen`, kterého si ostatní aplikace
nevšímají.

Import zvládne:

- export z Open Kitchen,
- jakýkoli schema.org Recipe JSON (včetně obalu `@graph`),
- uloženou stránku `.html` s JSON-LD nebo mikrodaty,
- odkaz na recept, který se stáhne a rozebere na serveru.

Požadavky do privátních rozsahů sítě se odmítají, aby se přes import nedala
oťukávat domácí síť.

## HTTP API

Všechno, co dělá webové rozhraní, je malé JSON API, na které si můžeš napsat
skript.

| Metoda | Cesta | K čemu |
|---|---|---|
| `GET` | `/api/recipes?q=&tag=&sort=&favorite=&limit=&offset=` | Seznam a hledání. |
| `POST` | `/api/recipes` | Vytvoření. |
| `GET` `PUT` `DELETE` | `/api/recipes/:id` | Čtení, přepsání, smazání. |
| `POST` | `/api/recipes/:id/cooked` | Započítání uvaření. |
| `GET` | `/api/recipes/:id/download` | Stažení jednoho receptu jako JSON-LD. |
| `POST` | `/api/import/file` | Nahrání jednoho souboru (`save=true` rovnou uloží). |
| `POST` | `/api/import/url` | Import jednoho receptu z URL. |
| `POST` | `/api/search/pantry` | Seřazení receptů podle toho, co máš doma. |
| `POST` | `/api/parse/ingredients` | Rozdělení vložených řádků na ingredience. |
| `POST` | `/api/images` | Nahrání fotky. |
| `GET` | `/api/tags`, `/api/ingredients`, `/api/stats`, `/api/health` | Metadata. |

Příklad – co dneska uvařím?

```bash
curl -s localhost:8080/api/search/pantry \
  -H 'content-type: application/json' \
  -d '{"ingredients":["vejce","mléko","mouka"],"maxMissing":2}'
```

## Vývoj

```bash
npm install
npm run dev        # API na :8080, Vite na :5173
npm test           # testy parseru a formátu
npm run typecheck
npm run build
```

- `server/` – API na Expressu a better-sqlite3 (TypeScript, ESM).
- `web/` – jednostránková aplikace v Reactu a Vite, jeden ručně psaný stylesheet.
- Data jsou lokálně v `data/`, v kontejneru v `/data`.

Porovnávání ingrediencí si poradí s diakritikou i s češtinským skloňováním, takže
`cesnek` najde `česneku` a `mrkve` najde `mrkev` – viz `server/src/lib/text.ts`
a jeho testy.

## Licence

MIT – viz [LICENSE](LICENSE).
