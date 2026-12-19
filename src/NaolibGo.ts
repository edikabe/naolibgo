// Variables used by Scriptable.
// These must be at the very top of the file. Do not edit.
// icon-color: green; icon-glyph: sf:bus.fill;
/*
MIT License

Copyright (c) 2026 Edikabe

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in
all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
THE SOFTWARE.
*/
// Le paramètre du widget identifie son profil ; un toucher le transmet à Scriptable.
const parametre = String(
  (config.runsInWidget ? args.widgetParameter : args.queryParameters?.profil) ||
    "",
).trim();

type Arret = { name: string; slug: string };
type Trajet = Arret & {
  line: string;
  lines?: string[];
  dest: string;
  alias?: string;
  sens?: string;
};
type Passage = {
  line: string;
  destination: string;
  minutes: number;
  time: string;
  realtime?: boolean;
  canceled?: boolean;
};
type LigneTracker = {
  id: number;
  number: string;
  type?: string | null;
  archivedAt?: string | null;
};

// Ajouter |menu au paramètre permet de rouvrir les réglages même en suivi direct.
const forcerMenu = config.runsInWidget && /\|menu$/i.test(parametre);
const profil = forcerMenu ? parametre.slice(0, -5).trim() : parametre;
if (!profil || profil.toLowerCase() === "|menu") {
  const w = new ListWidget();
  w.addText("Paramètre requis");
  w.addText("Dans les réglages du widget, saisissez un nom de profil.");
  w.refreshAfterDate = new Date(Date.now() + 60000);
  Script.setWidget(w);
  if (!config.runsInWidget) await w.presentSmall();
} else {
  const cleToucher = `monbus.toucher.v1.${encodeURIComponent(profil)}`;
  const direct =
    Keychain.contains(cleToucher) && Keychain.get(cleToucher) === "suivi";
  const key = `monbus.nantes.v1.${encodeURIComponent(profil)}`;
  let selection: Trajet | undefined = Keychain.contains(key)
    ? JSON.parse(Keychain.get(key))
    : undefined;
  const base = "https://nantes-mobilite.fr/";

  function normal(s: unknown) {
    return String(s)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function routes(html: string): Arret[][] {
    return (html.match(/<ul class="ln-stops">[\s\S]*?<\/ul>/g) || [])
      .map((block) => {
        const stops = [];
        const re = /<a class="ln-st" href="\/([^"]+)">([^<]+)<\/a>/g;
        let m;
        const clean = block.replace(/<small[^>]*>.*?<\/small>/g, "");
        while ((m = re.exec(clean)))
          stops.push({
            slug: m[1],
            name: m[2]
              .trim()
              .replace(/&#039;|&apos;/g, "'")
              .replace(/&amp;/g, "&"),
          });
        return stops;
      })
      .filter((r) => r.length > 1);
  }

  async function choix(title: string, options: string[]) {
    const a = new Alert();
    a.title = title;
    options.forEach((x) => {
      a.addAction(x);
    });
    a.addCancelAction("Annuler");
    return await a.presentSheet();
  }

  async function modifier() {
    const catalogue = new Request(
      "https://bus-tracker.fr/api/networks/26?withDetails=true",
    );
    catalogue.timeoutInterval = 10;
    const data: { lines: LigneTracker[] } = await catalogue.loadJSON();
    const categories = [
      { key: "tram", label: "Tram" },
      { key: "bus", label: "Bus et navettes" },
      { key: "navibus", label: "Navibus" },
    ] as const;
    type Categorie = (typeof categories)[number]["key"];
    const categorieLigne = (ligne: LigneTracker): Categorie =>
      ligne.type === "TRAMWAY"
        ? "tram"
        : ligne.type === "FERRY"
          ? "navibus"
          : "bus";
    const groupes = new Map<
      string,
      { label: string; lignes: LigneTracker[] }
    >();
    for (const ligne of data.lines) {
      if (ligne.archivedAt || /^[123]B$/i.test(ligne.number)) continue;
      const categorie = categorieLigne(ligne);
      const base = ligne.number.replace(/B$/i, "");
      const baseExiste = data.lines.some(
        (candidate) =>
          !candidate.archivedAt &&
          candidate.number === base &&
          categorieLigne(candidate) === categorie,
      );
      const label = baseExiste ? base : ligne.number;
      const key = `${categorie}:${baseExiste ? base : ligne.number}`;
      const groupe = groupes.get(key) ?? { label, lignes: [] };
      groupe.lignes.push(ligne);
      groupes.set(key, groupe);
    }
    const choixCategorie = await choix(
      "Choisir une catégorie",
      categories.map(({ label }) => label),
    );
    if (choixCategorie < 0) return;
    const categorieChoisie = categories[choixCategorie].key;
    // shortcut: les nouvelles lignes suivent par ordre alpha, à intégrer à cet ordre de référence.
    const ordreBus = [
      "4",
      "5",
      "C1",
      "C2",
      "C3",
      "C4",
      "C6",
      "C7",
      "C8",
      "C9",
      "C20",
      "Navette Aéroport",
      "10",
      "11",
      "12",
      "23",
      "26",
      "27",
      "28",
      "30",
      "33",
      "36",
      "38",
      "40",
      "42",
      "47",
      "50",
      "59",
      "60",
      "66",
      "67",
      "69",
      "71",
      "75",
      "77",
      "78",
      "79",
      "80",
      "81",
      "85",
      "86",
      "87",
      "88",
      "89",
      "91",
      "95",
      "96",
      "97",
      "98",
      "101",
      "102",
      "107",
      "109",
      "111",
      "112",
      "117",
      "118",
      "119",
      "122",
      "127",
      "129",
      "131",
      "137",
      "139",
      "142",
      "147",
      "149",
      "152",
      "157",
      "159",
      "162",
      "169",
      "172",
      "179",
      "189",
      "192",
      "CNO",
      "E1",
      "E4",
      "E5",
      "E8",
      "LCE",
      "TE1",
      "TE2",
      "TE3",
      "NC",
      "NN",
      "NO",
      "NS",
    ];
    const lignes = [...groupes.values()]
      .filter((groupe) => categorieLigne(groupe.lignes[0]) === categorieChoisie)
      .sort((a, b) => {
        if (categorieChoisie === "bus") {
          const index = (line: string) => ordreBus.indexOf(line);
          const rangA = index(a.label);
          const rangB = index(b.label);
          if (rangA >= 0 || rangB >= 0)
            return (
              (rangA < 0 ? Infinity : rangA) - (rangB < 0 ? Infinity : rangB)
            );
        }
        return a.label.localeCompare(b.label, "fr", { numeric: true });
      });
    const lineIndex = await choix(
      `Choisir une ligne · ${categories[choixCategorie].label}`,
      lignes.map(
        ({ label }) => label + (label === selection?.line ? " ✓" : ""),
      ),
    );
    if (lineIndex < 0) return;
    const line = lignes[lineIndex].label;
    const variantes = lignes[lineIndex].lignes.map(({ number }) => number);
    let listes = (
      await Promise.all(
        variantes.map(async (variante) => {
          const req = new Request(`${base}ligne-${variante.toLowerCase()}`);
          req.timeoutInterval = 12;
          return routes(await req.loadString()).map((list) => ({
            list,
            variante,
          }));
        }),
      )
    ).flat();
    if (normal(line) === "1") {
      const beaujoire = listes.find(
        ({ list }) => normal(list.at(-1)?.name) === "beaujoire",
      );
      const babiniere = listes.find(
        ({ list }) => normal(list.at(-1)?.name) === "babiniere",
      );
      const jonction = beaujoire?.list.findIndex(
        (stop) => normal(stop.name) === "halucherebatignolles",
      );
      if (beaujoire && babiniere && jonction !== undefined && jonction >= 0) {
        listes = [
          ...listes.filter((route) => route !== babiniere),
          {
            ...babiniere,
            list: [
              ...beaujoire.list.slice(0, jonction + 1),
              ...babiniere.list.slice(0, -1),
              babiniere.list[babiniere.list.length - 1],
            ],
          },
        ];
      }
    }
    if (!listes.length)
      throw Error(`Liste des arrêts introuvable pour ${line}`);
    const directions = [...new Set(listes.map(({ list }) => list.at(-1)?.name))]
      .filter((direction): direction is string => Boolean(direction))
      .sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
    const direction = directions[await choix("Destination", directions)];
    if (!direction) return;
    const arrets = new Map<string, { stop: Arret; variantes: Set<string> }>();
    for (const { list, variante } of listes) {
      if (list.at(-1)?.name !== direction) continue;
      for (const stop of list.slice(0, -1)) {
        const entree = arrets.get(stop.slug) ?? { stop, variantes: new Set() };
        entree.variantes.add(variante);
        arrets.set(stop.slug, entree);
      }
    }
    const options = [...arrets.values()];
    const choisi =
      options[
        await choix(
          "Mon arrêt",
          options.map(({ stop }) => stop.name),
        )
      ];
    if (!choisi) return;
    const trajet = {
      line,
      lines: [...choisi.variantes],
      name: choisi.stop.name,
      slug: choisi.stop.slug,
      dest: direction,
    };
    Keychain.set(key, JSON.stringify(trajet));
    selection = trajet;
  }
  const cleFond = `monbus.fond.v1.${encodeURIComponent(profil)}`;
  const themes = [
    ["🌲 Forêt · par défaut", "#103D32", "#B6FFBE", "#C4DFCE", "#FFD08A"],
    ["🌙 Bleu nuit", "#102338", "#75ECCA", "#ABC3DA", "#FFCF85"],
    ["🍇 Prune", "#41224F", "#FFC0EC", "#DFC6EA", "#FFD18B"],
    ["🌊 Océan", "#093D68", "#87EDFF", "#C0DCF5", "#FFDC96"],
    ["🍒 Cerise", "#641F38", "#FFC6CD", "#FAD1DD", "#FFE098"],
    ["🍑 Pêche", "#FFE0C8", "#822C15", "#693C2B", "#712508"],
    ["☁️ Brume", "#EEF3FA", "#005A73", "#465873", "#853600"],
    ["⚫ Noir", "#000000", "#75ECCA", "#C4CBD3", "#FFCF85"],
  ];
  let fond = Keychain.contains(cleFond) ? Keychain.get(cleFond) : themes[0][1];

  function palette(hex: string) {
    const rgb = (hex.slice(1).match(/../g) ?? [])
      .map((c) => parseInt(c, 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    const texte = luminance > 0.179 ? "#000000" : "#FFFFFF";
    const theme = themes.find((t) => t[1] === hex);
    return theme ? [texte, ...theme.slice(2)] : [texte, texte, texte, texte];
  }

  async function changerFond() {
    const noms = themes.map((t) => t[0] + (fond === t[1] ? " ✓" : ""));
    const i = await choix(
      "Couleur du fond",
      noms.concat(["Couleur personnalisée…"]),
    );
    if (i < 0) return;
    let valeur;
    if (i < themes.length) valeur = themes[i][1];
    else {
      const a = new Alert();
      a.title = "Couleur personnalisée";
      a.message = "Code hexadécimal à six chiffres, par exemple #A877B2.";
      a.addTextField("#A877B2", fond);
      a.addAction("Appliquer");
      a.addCancelAction("Annuler");
      if ((await a.presentAlert()) < 0) return;
      valeur = `#${a.textFieldValue(0).trim().replace(/^#/, "").toUpperCase()}`;
      if (!/^#[0-9A-F]{6}$/.test(valeur))
        throw Error("Code invalide. Exemple accepté : #A877B2.");
    }
    Keychain.set(cleFond, valeur);
    fond = valeur;
  }

  function nomCourt(trajet: Trajet) {
    const lettres = Array.from(trajet.name);
    return (
      trajet.alias ||
      (lettres.length <= 8
        ? trajet.name
        : `${lettres.slice(0, 7).join("").trim()}…`)
    );
  }

  function sensCourt(trajet: Trajet) {
    return trajet.sens || Array.from(trajet.dest).slice(0, 4).join("").trim();
  }

  async function renommer(trajet: Trajet) {
    const a = new Alert();
    a.title = "Libellés du widget rond";
    a.message =
      trajet.name +
      " → " +
      trajet.dest +
      "\nArrêt (8 caractères), puis direction (4). Laisse vide pour le choix automatique.";
    a.addTextField(`Arrêt · ${nomCourt(trajet)}`, trajet.alias || "");
    a.addTextField(`Sens · ${sensCourt(trajet)}`, trajet.sens || "");
    a.addAction("Enregistrer");
    a.addCancelAction("Annuler");
    if ((await a.presentAlert()) < 0) return;
    const alias = a.textFieldValue(0).trim();
    if (Array.from(alias).length > 8)
      throw Error("Choisis un nom de 8 caractères maximum.");
    const sens = a.textFieldValue(1).trim();
    if (Array.from(sens).length > 4)
      throw Error("La direction doit tenir en 4 caractères.");
    Keychain.set(key, JSON.stringify({ ...trajet, alias, sens }));
    trajet.sens = sens;
    trajet.alias = alias;
  }
  // Bus Tracker utilise les identifiants de son propre catalogue Naolib.

  async function lienSuivi(t: Trajet) {
    const reseau = new Request(
      "https://bus-tracker.fr/api/networks/26?withDetails=true",
    );
    reseau.timeoutInterval = 10;
    const data: { lines: LigneTracker[] } = await reseau.loadJSON();
    const ligne = data.lines.find(
      (l) => !l.archivedAt && normal(l.number) === normal(t.line),
    );
    if (!ligne || !Number.isInteger(ligne.id))
      throw Error(`La ligne ${t.line} est introuvable sur Bus Tracker.`);
    const url = `https://bus-tracker.fr/?network-id=26&line-id=${ligne.id}`;
    // La carte accepte longitude, latitude, zoom. La ligne reste accessible sans coordonnées.
    try {
      const page = new Request(base + encodeURIComponent(t.slug));
      page.timeoutInterval = 5;
      const html = await page.loadString();
      const m = html.match(
        /"latitude"\s*:\s*(-?[\d.]+)\s*,\s*"longitude"\s*:\s*(-?[\d.]+)/,
      );
      if (m && Math.abs(+m[1]) <= 90 && Math.abs(+m[2]) <= 180)
        return `${url}#${m[2]},${m[1]},14`;
    } catch (e) {
      console.log(String(e));
    }
    return url;
  }
  let afficher = true;
  if (!config.runsInWidget) {
    const raccourci = args.queryParameters?.action;
    const trajet = selection;
    const actions = {
      horaires: "Voir les horaires",
      suivi: "Suivre la ligne en direct",
      trafic: "En savoir plus · info trafic",
      arret: "Changer mon arrêt",
      couleur: "Changer la couleur",
      toucher: "Toucher du petit widget et de l’écran verrouillé",
      libelles: "Renommer l’arrêt et le sens",
    };
    const action = !trajet
      ? "arret"
      : raccourci === "suivi" || raccourci === "horaires"
        ? raccourci
        : Object.keys(actions)[
            await choix(
              `${profil}\n${trajet.line} · ${trajet.name} → ${trajet.dest}`,
              Object.values(actions),
            )
          ];
    afficher = !!action && action !== "suivi";
    try {
      if (action === "suivi" && trajet) Safari.open(await lienSuivi(trajet));
      else if (action === "trafic" && trajet)
        Safari.open(
          "https://nantes-mobilite.fr/info-trafic?ligne=" +
            encodeURIComponent(trajet.line),
        );
      else if (action === "arret") await modifier();
      else if (action === "couleur") await changerFond();
      else if (action === "libelles" && trajet) await renommer(trajet);
      else if (action === "toucher") {
        const option = await choix(
          "Pour retrouver ce menu, ajoute |menu à la fin du paramètre du widget.",
          [
            `Ouvrir le menu${!direct ? " ✓" : ""}`,
            `Ouvrir Bus Tracker${direct ? " ✓" : ""}`,
          ],
        );
        if (option >= 0)
          Keychain.set(cleToucher, option === 1 ? "suivi" : "menu");
        afficher = false;
      }
    } catch (e) {
      const a = new Alert();
      const erreurs: Record<string, string> = {
        suivi: "Suivi indisponible",
        trafic: "Action indisponible",
        arret: "Trajet inchangé",
        couleur: "Couleur inchangée",
        toucher: "Action inchangée",
        libelles: "Nom inchangé",
      };
      a.title = erreurs[action];
      a.message = String(e);
      a.addAction("OK");
      await a.presentAlert();
      afficher = true;
    }
  }
  if (afficher) {
    const [texte, accent, secondaire, alerte] = palette(fond);
    const w = new ListWidget();
    const format = config.widgetFamily || "small";
    const verrou = format.startsWith("accessory");
    const moyen = format === "medium";
    const grand = format === "large" || format === "extraLarge";
    if (!verrou) w.backgroundColor = new Color(fond);
    const marge = verrou ? 0 : grand ? 20 : moyen ? 13 : 14;
    w.setPadding(marge, marge, marge, marge);
    const url = URLScheme.forRunningScript();
    const menu =
      url +
      (url.includes("?") ? "&" : "?") +
      "profil=" +
      encodeURIComponent(profil);
    const suivi = `${menu}&action=suivi`;
    const horaires = `${menu}&action=horaires`;
    const trajet = selection;
    w.url =
      (moyen || grand) && trajet
        ? horaires
        : direct && trajet && !forcerMenu
          ? suivi
          : menu;
    function rangee() {
      const rang = w.addStack();
      rang.layoutHorizontally();
      rang.centerAlignContent();
      return rang;
    }
    function ligne(
      s: string,
      font: Font,
      color = texte,
      parent: ListWidget | WidgetStack = w,
    ) {
      const l = parent.addText(s);
      l.font = font;
      if (!verrou) l.textColor = new Color(color);
      if (format === "accessoryCircular") l.centerAlignText();
      l.lineLimit = 1;
      l.minimumScaleFactor = 0.65;
    }
    function boutons(rang: WidgetStack) {
      function bouton(libelle: string, lien: string, couleur: string) {
        const zone = rang.addStack();
        zone.url = lien;
        zone.backgroundColor = new Color(couleur, 0.14);
        zone.cornerRadius = 11;
        const marge = grand ? 12 : 8;
        zone.setPadding(marge, 10, marge, 10);
        if (grand) zone.addSpacer();
        ligne(libelle, Font.boldSystemFont(grand ? 14 : 13), couleur, zone);
        if (grand) zone.addSpacer();
      }
      bouton(grand ? "Suivi direct ↗" : "Suivi ↗", suivi, accent);
      rang.addSpacer(8);
      bouton("Réglages", menu, texte);
    }
    function pied(s: string, color = texte) {
      w.addSpacer();
      if (grand) {
        boutons(rangee());
        w.addSpacer(10);
      }
      const rang = rangee();
      ligne(s, Font.systemFont(12), color, rang);
      if (moyen) {
        rang.addSpacer();
        boutons(rang);
      }
      if (
        "addRefreshButton" in rang &&
        typeof rang.addRefreshButton === "function"
      ) {
        rang.addSpacer();
        rang.addRefreshButton("↻");
      }
    }
    if (!trajet) {
      if (format === "accessoryCircular")
        ligne("Régler", Font.boldSystemFont(11));
      else if (verrou) ligne(`Configurer ${profil}`, Font.boldSystemFont(12));
      else {
        ligne(profil, Font.boldSystemFont(18), accent);
        w.addSpacer();
        ligne("Toucher pour", Font.systemFont(14));
        ligne("choisir le trajet", Font.systemFont(14));
      }
    } else {
      let incident = false;
      try {
        const r = new Request("https://nantes-mobilite.fr/api_map_alerts.php");
        r.timeoutInterval = 8;
        const data: { alerts?: { lines?: string[]; ended?: boolean }[] } =
          await r.loadJSON();
        incident =
          Array.isArray(data.alerts) &&
          data.alerts.some(
            (a) =>
              !a.ended &&
              Array.isArray(a.lines) &&
              a.lines.some((l) =>
                (trajet.lines ?? [trajet.line]).some(
                  (line) => normal(l) === normal(line),
                ),
              ),
          );
      } catch (e) {
        console.log(String(e));
      }
      const titre = `${verrou && incident ? "⚠️ " : ""}${trajet.line} → ${trajet.dest}`;
      const verrouille = (
        bus: Passage[],
        heure: string | null,
        message: string,
      ) => {
        const premier = bus.length
          ? bus[0].time + (bus[0].realtime ? "" : "*")
          : message;
        if (format === "accessoryInline") {
          ligne(`${titre} · ${premier}`, Font.boldSystemFont(12));
        } else if (format === "accessoryCircular") {
          w.addSpacer();
          ligne(nomCourt(trajet), Font.boldSystemFont(10));
          ligne(
            `${(incident ? "⚠️ " : "") + trajet.line}→${sensCourt(trajet)}`,
            Font.boldSystemFont(10),
          );
          ligne(bus.length ? premier : "—", Font.boldSystemFont(13));
          w.addSpacer();
        } else {
          ligne(titre, Font.boldSystemFont(13));
          ligne(
            bus.length
              ? bus.map((p) => p.time + (p.realtime ? "" : "*")).join(" · ")
              : message,
            Font.boldSystemFont(15),
          );
          ligne(
            trajet.name + (heure ? ` · MAJ ${heure}` : ""),
            Font.boldSystemFont(10),
          );
        }
      };
      if (!verrou) {
        const entete = rangee();
        ligne(
          titre,
          Font.boldSystemFont(grand ? 20 : moyen ? 16 : 14),
          accent,
          entete,
        );
        if (incident) {
          entete.addSpacer();
          const symbole = SFSymbol.named("exclamationmark.triangle.fill");
          const icone = entete.addImage(symbole.image);
          icone.imageSize = new Size(15, 15);
          icone.tintColor = new Color(alerte);
        }
        w.addSpacer(2);
        ligne(trajet.name, Font.systemFont(grand ? 17 : 14));
        w.addSpacer();
      }
      try {
        const r = new Request(
          "https://nantes-mobilite.fr/api_map_next.php?slug=" +
            encodeURIComponent(trajet.slug),
        );
        r.timeoutInterval = 10;
        r.headers = { Accept: "application/json" };
        const d: { available: boolean; updated: string; next: Passage[] } =
          await r.loadJSON();
        if (!d.available || !Array.isArray(d.next))
          throw Error("Flux indisponible");
        const age = Date.now() - Date.parse(d.updated);
        if (!Number.isFinite(age) || age > 600000)
          throw Error("Données trop anciennes");
        const bus = d.next
          .filter(
            (p) =>
              (trajet.lines ?? [trajet.line]).some(
                (line) => normal(p.line) === normal(line),
              ) &&
              p.destination
                .split(/\s*[/|]\s*/)
                .some(
                  (destination) => normal(destination) === normal(trajet.dest),
                ) &&
              !p.canceled &&
              p.minutes >= 0 &&
              (p.minutes + 1) * 60000 >= age &&
              p.time,
          )
          .sort((a, b) => a.minutes - b.minutes)
          .slice(
            0,
            format === "accessoryCircular" || format === "accessoryInline"
              ? 1
              : 3,
          );
        const horaire = (p: Passage) => p.time + (p.realtime ? "" : "*");
        const heure = d.updated.slice(11, 16);
        if (verrou) verrouille(bus, heure, "Aucun passage");
        else {
          if (!bus.length) {
            ligne("Aucun passage annoncé", Font.systemFont(grand ? 18 : 13));
          } else if (grand) {
            bus.forEach((passage, i) => {
              if (i) w.addSpacer(6);
              const rang = rangee();
              ligne(
                horaire(passage),
                i ? Font.systemFont(21) : Font.boldSystemFont(48),
                texte,
                rang,
              );
              rang.addSpacer();
              ligne(
                passage.realtime ? "Temps réel" : "Prévu",
                Font.systemFont(14),
                passage.realtime ? secondaire : alerte,
                rang,
              );
            });
          } else {
            const rang = moyen ? rangee() : w;
            ligne(
              horaire(bus[0]),
              Font.boldSystemFont(moyen ? 34 : 32),
              texte,
              rang,
            );
            if (bus.length > 1) {
              if (moyen) rang.addSpacer();
              ligne(
                `Puis ${bus.slice(1).map(horaire).join(" · ")}`,
                Font.systemFont(moyen ? 16 : 14),
                texte,
                rang,
              );
            }
          }
          const prevu = !grand && bus.some((p) => !p.realtime);
          pied(
            `${prevu ? "* Prévu · " : ""}MAJ ${heure}`,
            prevu ? alerte : secondaire,
          );
        }
      } catch (e) {
        console.log(String(e));
        if (verrou) verrouille([], null, "Indisponible");
        else {
          const t = w.addText(String(e instanceof Error ? e.message || e : e));
          t.font = Font.systemFont(12);
          t.textColor = new Color(alerte);
          t.lineLimit = 2;
          pied(
            w.url === suivi
              ? "Toucher pour le suivi"
              : "Toucher pour réessayer",
          );
        }
      }
    }
    w.refreshAfterDate = new Date(Date.now() + 60000);
    Script.setWidget(w);
    if (!config.runsInWidget) await w.presentSmall();
  }
}
Script.complete();
