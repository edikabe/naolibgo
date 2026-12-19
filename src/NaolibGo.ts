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
type LigneTracker = { id: number; number: string; archivedAt?: string | null };

// Ajouter |menu au paramètre permet de rouvrir les réglages même en suivi direct.
const forcerMenu = config.runsInWidget && /\|menu$/i.test(parametre);
const profil = forcerMenu ? parametre.slice(0, -5).trim() : parametre;
if (!profil || profil.toLowerCase() === "|menu") {
  const w = new ListWidget();
  w.addText("Paramètre requis");
  w.addText("Dans les réglages du widget, saisissez un nom de profil.");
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
    const a = new Alert();
    a.title = "Choisir une ligne";
    a.addTextField("Numéro de ligne", selection?.line ?? "");
    a.addAction("Continuer");
    a.addCancelAction("Annuler");
    if ((await a.presentAlert()) < 0) return;
    const line = a.textFieldValue(0).trim().toUpperCase();
    if (!/^[A-Z0-9]+$/.test(line)) throw Error("Numéro de ligne invalide");
    const req = new Request(`${base}ligne-${line.toLowerCase()}`);
    req.timeoutInterval = 12;
    const lists = routes(await req.loadString());
    if (!lists.length) throw Error(`Liste des arrêts introuvable pour ${line}`);
    const list =
      lists[
        await choix(
          `Direction ${line}`,
          lists.map((r) => r[r.length - 1].name),
        )
      ];
    if (!list) return;
    const stops = list.slice(0, -1);
    const stop =
      stops[
        await choix(
          "Arrêt de départ",
          stops.map((s) => s.name),
        )
      ];
    if (!stop) return;
    const trajet = {
      line,
      name: stop.name,
      slug: stop.slug,
      dest: list[list.length - 1].name,
    };
    Keychain.set(key, JSON.stringify(trajet));
    selection = trajet;
  }
  const cleFond = `monbus.fond.v1.${encodeURIComponent(profil)}`;
  const themes = [
    ["🌙 Bleu nuit · par défaut", "#102338", "#75ECCA", "#ABC3DA", "#FFCF85"],
    ["🌲 Forêt", "#103D32", "#9CF7C0", "#B9DECD", "#FFD08A"],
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
    const action = !trajet
      ? 2
      : raccourci === "suivi"
        ? 1
        : raccourci === "horaires"
          ? 0
          : await choix(
              profil +
                "\n" +
                trajet.line +
                " · " +
                trajet.name +
                " → " +
                trajet.dest,
              [
                "Voir les horaires",
                "Suivre la ligne en direct",
                "Changer de trajet",
                "Changer la couleur",
                "Abréger l’arrêt et le sens",
                "Toucher du petit widget et de l’écran verrouillé",
                "En savoir plus · info trafic",
              ],
            );
    afficher = action >= 0 && action !== 1;
    try {
      if (action === 1 && trajet) Safari.open(await lienSuivi(trajet));
      else if (action === 2) await modifier();
      else if (action === 3) await changerFond();
      else if (action === 4 && trajet) await renommer(trajet);
      else if (action === 6 && trajet)
        Safari.open(
          "https://nantes-mobilite.fr/info-trafic?ligne=" +
            encodeURIComponent(trajet.line),
        );
      else if (action === 5) {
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
      a.title = [
        "",
        "Suivi indisponible",
        "Trajet inchangé",
        "Couleur inchangée",
        "Nom inchangé",
        "Action inchangée",
        "Action indisponible",
      ][action];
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
    const compact = format === "small";
    if (!verrou) w.backgroundColor = new Color(fond);
    const marge = verrou ? 0 : compact ? 10 : 13;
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
    const large = !compact && !verrou && !!trajet;
    w.url = large ? horaires : direct && trajet && !forcerMenu ? suivi : menu;
    let contenu: ListWidget | WidgetStack = w;
    if (large) {
      const rang = w.addStack();
      rang.layoutHorizontally();
      rang.centerAlignContent();
      contenu = rang.addStack();
      contenu.layoutVertically();
      contenu.url = horaires;
      rang.addSpacer();
      const boutons = rang.addStack();
      boutons.layoutVertically();
      function bouton(libelle: string, lien: string, couleur: string) {
        const zone = boutons.addStack();
        zone.url = lien;
        zone.backgroundColor = new Color(couleur, 0.14);
        zone.cornerRadius = 11;
        zone.setPadding(12, 10, 12, 10);
        const label = zone.addText(libelle);
        label.font = Font.boldSystemFont(13);
        label.textColor = new Color(couleur);
        label.lineLimit = 1;
        label.minimumScaleFactor = 0.8;
      }
      bouton("Suivi direct ↗", suivi, accent);
      boutons.addSpacer(8);
      bouton("⚙ Réglages", menu, texte);
    }
    function ligne(s: string, size: number, color = texte) {
      const l = contenu.addText(s);
      l.font = Font.boldSystemFont(size);
      if (!verrou) l.textColor = new Color(color);
      if (format === "accessoryCircular") l.centerAlignText();
      l.lineLimit = 1;
      l.minimumScaleFactor = 0.65;
    }
    if (!trajet) {
      if (format === "accessoryCircular") ligne("Régler", 11);
      else if (verrou) ligne(`Configurer ${profil}`, 12);
      else {
        ligne(profil, 18, accent);
        contenu.addSpacer();
        ligne("Toucher pour", 14);
        ligne("choisir le trajet", 14);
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
              a.lines.some((l) => normal(l) === normal(trajet.line)),
          );
      } catch (e) {
        console.log(String(e));
      }
      const titre = `${(incident ? "⚠️ " : "") + trajet.line} → ${trajet.dest}`;
      const verrouille = (
        bus: Passage[],
        heure: string | null,
        message: string,
      ) => {
        const premier = bus.length
          ? bus[0].time + (bus[0].realtime ? "" : "*")
          : message;
        if (format === "accessoryInline") {
          ligne(`${titre} · ${premier}`, 12);
        } else if (format === "accessoryCircular") {
          contenu.addSpacer();
          ligne(nomCourt(trajet), 10);
          ligne(
            `${(incident ? "⚠️ " : "") + trajet.line}→${sensCourt(trajet)}`,
            10,
          );
          ligne(bus.length ? premier : "—", 13);
          contenu.addSpacer();
        } else {
          ligne(titre, 13);
          ligne(
            bus.length
              ? bus.map((p) => p.time + (p.realtime ? "" : "*")).join(" · ")
              : message,
            15,
          );
          ligne(trajet.name + (heure ? ` · MAJ ${heure}` : ""), 10);
        }
      };
      if (!verrou) {
        ligne(titre, compact ? 14 : 15, accent);
        contenu.addSpacer(2);
        ligne(trajet.name, compact ? 12 : 13);
        contenu.addSpacer();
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
              normal(p.line) === normal(trajet.line) &&
              normal(p.destination) === normal(trajet.dest) &&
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
          if (bus.length) {
            ligne(horaire(bus[0]), compact ? 29 : 34);
            if (bus.length > 1)
              ligne(
                (compact ? "" : "Puis ") +
                  bus.slice(1).map(horaire).join(" · "),
                13,
              );
          } else ligne("Aucun passage annoncé", 13);
          contenu.addSpacer();
          const prevu = bus.some((p) => !p.realtime);
          ligne(
            `${prevu ? "* Prévu · " : ""}MAJ ${heure}`,
            11,
            prevu ? alerte : secondaire,
          );
        }
      } catch (e) {
        console.log(String(e));
        if (verrou) verrouille([], null, "Indisponible");
        else {
          const t = contenu.addText(
            String(e instanceof Error ? e.message || e : e),
          );
          t.font = Font.systemFont(12);
          t.textColor = new Color(alerte);
          t.lineLimit = 2;
          contenu.addSpacer();
          ligne(
            !large && w.url === suivi
              ? "Toucher pour le suivi"
              : "Toucher pour réessayer",
            11,
          );
        }
      }
    }
    w.refreshAfterDate = new Date(Date.now() + 300000);
    Script.setWidget(w);
    if (!config.runsInWidget) await w.presentSmall();
  }
}
Script.complete();
