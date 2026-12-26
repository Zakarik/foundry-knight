import { listEffects, getAllEffects } from "../../../helpers/common.mjs";
import { fields } from "../../../utils/field-builder.mjs";
import ArmureCapaciteListe from "./armure-capacite-liste.mjs";
import ArmureSpecialListe from "./armure-special-liste.mjs";

export class ArmureEvolutionDataModel extends ArmureSpecialListe(
  ArmureCapaciteListe(foundry.abstract.DataModel),
) {
  static get baseDefinition() {
    const listeCapacity = {};
    const listeSpecial = {};

    // ["schema", {...}, opts?] -> {...} ; objet plat -> lui-même
    const unwrap = (def) => (Array.isArray(def) ? def[1] : def);

    for (const group of this.capaciteGroups) {
      const blocks = unwrap(group);

      for (const [key, def] of Object.entries(blocks ?? {})) {
        const evolutions = unwrap(def)?.evolutions;
        if (!evolutions) continue; // pas d'évolutions pour cette capacité

        if (key in listeCapacity) throw new Error(`Évolution en double : ${key}`);

        const inner = unwrap(evolutions);
        if (key === "personnalise") listeCapacity[key] = ["tObj", ["schema", inner]];
        else listeCapacity[key] = ["schema", inner, { nullable: true, initial: null }];
      }
    }

    for (const group of this.specialGroups) {
      const blocks = unwrap(group);

      for (const [key, def] of Object.entries(blocks ?? {})) {
        const evolutions = unwrap(def)?.evolutions;
        if (!evolutions) continue; // pas d'évolutions pour cette capacité

        if (key in listeSpecial) throw new Error(`Évolution en double : ${key}`);

        const inner = unwrap(evolutions);
        if (key === "personnalise") listeSpecial[key] = ["tObj", ["schema", inner]];
        else listeSpecial[key] = ["schema", inner, { nullable: true, initial: null }];
      }
    }

    return {
      paliers: ["num", { initial: 0 }],
      liste: [
        "tObj",
        [
          "schema",
          {
            capacites: ["schema", listeCapacity],
            data: [
              "schema",
              {
                armure: ["num", { initial: 0, nullable: false, integer: true }],
                champDeForce: ["num", { initial: 0, nullable: false, integer: true }],
                energie: ["num", { initial: 0, nullable: false, integer: true }],
              },
            ],
            description: ["html", { initial: "" }],
            special: ["schema", listeSpecial],
            value: ["num", { initial: 0, nullable: false, integer: true }],
          },
        ],
      ],
      special: ["obj", {}],
    };
  }

  static defineSchema() {
    return fields(this.baseDefinition);
  }

  static migrateData(source) {
    const F = foundry.data.fields;
    const selected = source.liste;
    let order = 0;

    for (const c in selected) {
      const block = selected[c];
      if (!block) continue;

      switch (c) {
        case "falcon":
          const info = block?.informations;

          if (info?.constructor === F.StringField) {
            // ignore les HTMLField
            block.informations = new F.HTMLField({ ...info.options });
          }
          break;
      }
    }

    return super.migrateData(source);
  }

  get actor() {
    return this?.parent?.actor ?? undefined;
  }

  get armor() {
    return this?.parent ?? undefined;
  }

  get morph() {
    return this.selected.morph;
  }

  get type() {
    return this.selected.type;
  }

  get capaciteUltime() {
    let result = undefined;

    if (this.actor) {
      const ultime = this.actor.items.find((itm) => itm.type === "capaciteultime");

      if (ultime) result = ultime;
    }

    return result;
  }

  get listSelected() {
    const selected = [];

    for (const c in this.selected) {
      if (c === "personnalise") continue;

      if (this.selected[c]) selected.push(c);
    }

    return selected;
  }

  /*#prepareLabels() {
    const capacites = this.selected;
    const bases = this.base;
    const allLabels = getAllEffects();
    const ghost = capacites?.ghost ?? undefined;

    if (capacites?.companions) {
      const lionWpn = capacites.companions.lion.armes.contact.coups;

      Object.defineProperty(lionWpn.effets, "liste", {
        value: listEffects(lionWpn.effets, allLabels),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }

    if (ghost) {
      let interruption = "";

      if (ghost.interruption.actif)
        interruption = game.i18n.localize("KNIGHT.ITEMS.ARMURE.CAPACITES.GHOST.Interruption");
      else interruption = game.i18n.localize("KNIGHT.ITEMS.ARMURE.CAPACITES.GHOST.NoInterruption");

      Object.defineProperty(ghost.interruption, "label", {
        value: interruption,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }

    if (bases?.falcon) {
      Object.defineProperty(bases.falcon, "informations", {
        value: game.i18n.localize("KNIGHT.ITEMS:ARMURE.CAPACITES.FALCON.INFORMATIONS.Details"),
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  }*/

  #prepareListe() {
    const exclusions = this.listSelected;
    const liste = this.listCapaciteCategory
      .map((path) => foundry.utils.getProperty(this, path))
      .filter(Boolean)
      .flatMap((data) => Object.entries(data.toObject?.() ?? data))
      .filter(([key]) => !exclusions.includes(key))
      .filter(([key], i, arr) => arr.findIndex(([k]) => k === key) === i) // dédoublonnage
      .map(([key]) => ({ key, label: game.i18n.localize(CONFIG.KNIGHT.capacites[key] ?? key) }))
      .sort((a, b) => a.label.localeCompare(b.label, game.i18n.lang, { sensitivity: "base" }));

    foundry.utils.setProperty(this, "liste", liste);
  }

  prepareData() {
    this.#prepareListe();

    /*if (this.morph) {
      const choisi = this?.morph?.choisi ?? {};
      const active = this?.morph?.active ?? {};

      const nbreChoisi = Object.keys(choisi).filter(
        (key) =>
          key !== "polymorphieLame" &&
          key !== "polymorphieGriffe" &&
          key !== "polymorphieCanon" &&
          key !== "polymorphieLame2" &&
          key !== "polymorphieGriffe2" &&
          key !== "polymorphieCanon2" &&
          key !== "fait" &&
          this.morph.choisi[key],
      ).length;
      const nbrePolymorphieGuerre = Object.keys(active).filter(
        (key) =>
          (key === "polymorphieLame" ||
            key === "polymorphieGriffe" ||
            key === "polymorphieCanon" ||
            key === "polymorphieLame2" ||
            key === "polymorphieGriffe2" ||
            key === "polymorphieCanon2") &&
          this.morph.active[key],
      ).length;

      Object.defineProperty(this.selected.morph.polymorphie, "max", {
        value: nbrePolymorphieGuerre === 2 ? true : false,
        writable: true,
        enumerable: true,
        configurable: true,
      });

      if (this.selected.morph.choisi) {
        Object.defineProperty(this.selected.morph.choisi, "fait", {
          value: nbreChoisi === this.morph.capacites ? true : false,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
    }

    if (this.type && this.actor && this.capaciteUltime) {
      const ultime = this.capaciteUltime;
      const hasPassive = ultime.system?.passives?.capacites?.actif ?? false;
      const hasUltimeType = hasPassive
        ? (ultime.system?.passives?.capacites?.type?.actif ?? false)
        : false;

      if (hasUltimeType) {
        Object.defineProperty(this.selected.type, "legend", {
          value: true,
          writable: true,
          enumerable: true,
          configurable: true,
        });
      }
    }

    for (let c in this.selected) {
      this.#prepareCapacity(c, this.selected[c]);
    }

    this.#prepareLabels();*/
  }

  #prepareCapacity = (capacity, data) => {
    const handlers = this.#handleCapacity();
    const handler = handlers[capacity];

    if (handler) handler.call(this, data);
  };

  #handleCapacity = () => {
    return {
      companions: (data) => this.companions(data),
      illumination: (data) => this.illumination(data),
      type: (data) => this.type(data),
      vision: (data) => this.vision(data),
      warlord: (data) => this.warlord(data),
    };
  };

  illumination(data) {
    const illumination = data;
    const max = illumination.nbreCapacitesSelected;
    const selectionne = illumination?.selectionne ?? 0;
    let choixFaits = false;

    if (selectionne >= max) choixFaits = true;
    else choixFaits = false;

    Object.defineProperty(illumination, "choixFaits", {
      value: choixFaits,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }

  companions(data) {
    const actor = this.actor;
    const armure = this.armor;
    const companions = data;

    if (!actor || !armure) return;

    const energieDisponible = armure.energieDisponiblePar10;

    Object.defineProperty(companions, "energieDisponible", {
      value: energieDisponible,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }

  type(data) {
    const type = data;
    const max = type.nbreType;
    const selectionne = type?.selectionne ?? 0;
    let choixFaits = false;

    if (selectionne >= max) choixFaits = true;
    else choixFaits = false;

    Object.defineProperty(type, "choixFaits", {
      value: choixFaits,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }

  vision(data) {
    const actor = this.actor;

    if (!actor) return;

    const aPE = actor.system?.equipements?.armure?.capacites?.vision?.energie ?? 0;
    const cPEMin = data?.energie?.min ?? 0;
    const cPEMax = data?.energie?.max ?? 0;

    if (aPE < cPEMin) {
      Object.defineProperty(actor.system.equipements.armure.capacites.vision, "energie", {
        value: cPEMin,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else if (aPE > cPEMax) {
      Object.defineProperty(actor.system.equipements.armure.capacites.vision, "energie", {
        value: cPEMax,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    }
  }

  warlord(data) {
    const impulsions = data.impulsions;
    const max = impulsions.selection;
    const selectionne = impulsions?.selectionne ?? 0;
    let choisi = false;

    if (selectionne >= max) choisi = true;
    else choisi = false;

    Object.defineProperty(impulsions, "choisi", {
      value: choisi,
      writable: true,
      enumerable: true,
      configurable: true,
    });
  }
}
