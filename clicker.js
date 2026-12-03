// ---------- CodeCORE Clicker ----------
// Mini-jeu ouvert depuis le bouton « Clicker » de la barre de navigation.
// La progression est sauvegardée sur l'appareil ET sur le compte (Firestore) : on la retrouve sur tous les appareils.
(function () {
    'use strict';

    const AMELIORATIONS = [
        { id: 'clavier',   nom: 'Clavier mécanique',  desc: '+1 ligne par clic',  base: 50,       type: 'clic', val: 1 },
        { id: 'ecran',     nom: 'Double écran',       desc: '+5 lignes par clic', base: 600,      type: 'clic', val: 5 },
        { id: 'ide',       nom: 'IDE premium',        desc: '+25 lignes par clic', base: 8000,    type: 'clic', val: 25 },
        { id: 'stagiaire', nom: 'Stagiaire',          desc: '+1 ligne / seconde',  base: 15,      type: 'auto', val: 1 },
        { id: 'junior',    nom: 'Dev junior',         desc: '+5 lignes / seconde', base: 100,     type: 'auto', val: 5 },
        { id: 'senior',    nom: 'Dev senior',         desc: '+25 lignes / seconde', base: 1100,   type: 'auto', val: 25 },
        { id: 'serveur',   nom: 'Serveur dédié',      desc: '+120 lignes / seconde', base: 12000, type: 'auto', val: 120 },
        { id: 'ia',        nom: 'Assistant IA',       desc: '+700 lignes / seconde', base: 130000, type: 'auto', val: 700 },
        { id: 'quantique', nom: 'Ordinateur quantique', desc: '+4 000 lignes / seconde', base: 1400000, type: 'auto', val: 4000 }
    ];
    // ----- Prestige + arbre de compétences -----
    // Au-delà de SEUIL_PRESTIGE lignes écrites dans la partie, on peut tout remettre à zéro (prestige)
    // contre des points de compétence, à dépenser dans l'arbre pour des bonus permanents.
    const SEUIL_PRESTIGE = 100000000;
    const BRANCHES = [
        { id: 'noyau', nom: 'Racine' },
        { id: 'clic', nom: 'Branche Clic' },
        { id: 'prod', nom: 'Branche Production' },
        { id: 'chance', nom: 'Branche Chance' }
    ];
    const COMPETENCES = [
        { id: 'noyau',      branche: 'noyau',  ic: '◈', nom: 'Noyau',                desc: '+10 % de toutes les lignes (clic et production)', max: 3, couts: [1, 2, 3],       requiert: null },
        { id: 'doigts',     branche: 'clic',   ic: '⌨', nom: 'Doigts agiles',        desc: '+25 % de lignes par clic',                       max: 5, couts: [1, 1, 2, 2, 3], requiert: 'noyau' },
        { id: 'combo',      branche: 'clic',   ic: '⚡', nom: 'Frappe critique',      desc: '+4 % de chance qu’un clic rapporte ×5',          max: 5, couts: [1, 2, 2, 3, 4], requiert: 'doigts' },
        { id: 'macro',      branche: 'clic',   ic: '⟳', nom: 'Macro',                desc: 'Chaque clic ajoute +2 % de ta production / s',   max: 5, couts: [2, 2, 3, 3, 4], requiert: 'combo' },
        { id: 'cafeine',    branche: 'prod',   ic: '☕', nom: 'Caféine',              desc: '+25 % de production / s',                        max: 5, couts: [1, 1, 2, 2, 3], requiert: 'noyau' },
        { id: 'remise',     branche: 'prod',   ic: '％', nom: 'Remise fournisseur',   desc: '−3 % sur le prix des améliorations',             max: 5, couts: [1, 2, 2, 3, 3], requiert: 'cafeine' },
        { id: 'veille',     branche: 'prod',   ic: '☾', nom: 'Mode veille',          desc: '+2 h de gains hors ligne',                       max: 4, couts: [1, 1, 2, 2],    requiert: 'cafeine' },
        { id: 'datacenter', branche: 'prod',   ic: '▦', nom: 'Datacenter',           desc: '+50 % de production / s',                        max: 3, couts: [3, 4, 5],       requiert: 'remise' },
        { id: 'trefle',     branche: 'chance', ic: '♣', nom: 'Trèfle',               desc: '+20 % de chance de drop de badge',               max: 5, couts: [1, 1, 2, 2, 3], requiert: 'noyau' },
        { id: 'recyclage',  branche: 'chance', ic: '♻', nom: 'Recyclage',            desc: 'Doublons de badge : +50 % de lignes',            max: 4, couts: [1, 2, 2, 3],    requiert: 'trefle' },
        { id: 'capital',    branche: 'chance', ic: '＄', nom: 'Capital de départ',    desc: '+250 k lignes au début de chaque prestige',      max: 5, couts: [1, 2, 2, 3, 3], requiert: 'trefle' },
        { id: 'sagesse',    branche: 'chance', ic: '✦', nom: 'Sagesse',              desc: '+10 % de points gagnés au prestige',             max: 5, couts: [2, 3, 3, 4, 5], requiert: 'recyclage' }
    ];
    function compParId(id) { return COMPETENCES.find(c => c.id === id) || null; }
    const FACTEUR_PRIX = 1.15;
    const ABSENCE_MAX_S = 8 * 3600;   // gains hors ligne plafonnés à 8 h (+ compétence « Mode veille »)

    let etat = null, cle = '', ouvert = false, minuteur = null, derniereSauvegarde = 0, tick = 0;
    let lignesUp = {};
    let lignesSk = {}, signatureArbre = '', delaiPrestige = null, delaiRespec = null;
    let palierIdx = 0;           // nombre de paliers déjà atteints (pour détecter un franchissement)
    let dernierClassement = 0, accumTirage = 0;
    const el = {};
    // Paliers = styles de bulle à débloquer (définis dans script.js : BULLES)
    function paliers() { return (typeof BULLES !== 'undefined') ? BULLES.filter(b => b.seuil > 0) : []; }

    function pseudo() {
        try { return (typeof currentUsername !== 'undefined' && currentUsername) ? String(currentUsername) : 'invite'; }
        catch (e) { return 'invite'; }
    }
    function etatVide() { return { lignes: 0, total: 0, clics: 0, achats: {}, t: Date.now(), epoch: 0, cumul: 0, points: 0, gagnes: 0, prestiges: 0, comp: {} }; }

    // Nettoie une sauvegarde brute (appareil ou cloud)
    function normaliser(e) {
        const v = etatVide();
        if (e && typeof e === 'object') {
            v.lignes = Number.isFinite(e.lignes) ? Math.max(0, e.lignes) : 0;
            v.total = Number.isFinite(e.total) ? Math.max(0, e.total) : v.lignes;
            v.clics = Number.isFinite(e.clics) ? Math.max(0, e.clics) : 0;
            v.t = Number.isFinite(e.t) ? e.t : Date.now();
            v.epoch = Number.isFinite(e.epoch) ? e.epoch : 0;
            v.cumul = Number.isFinite(e.cumul) ? Math.max(0, e.cumul) : 0;
            v.points = Number.isFinite(e.points) ? Math.max(0, Math.floor(e.points)) : 0;
            v.gagnes = Number.isFinite(e.gagnes) ? Math.max(0, Math.floor(e.gagnes)) : 0;
            v.prestiges = Number.isFinite(e.prestiges) ? Math.max(0, Math.floor(e.prestiges)) : 0;
            COMPETENCES.forEach(k => {
                const n = e.comp && Number.isFinite(e.comp[k.id]) ? Math.min(k.max, Math.max(0, Math.floor(e.comp[k.id]))) : 0;
                if (n) v.comp[k.id] = n;
            });
            AMELIORATIONS.forEach(a => {
                const n = e.achats && Number.isFinite(e.achats[a.id]) ? Math.max(0, Math.floor(e.achats[a.id])) : 0;
                if (n) v.achats[a.id] = n;
            });
        }
        return v;
    }
    // Appareil + compte : on garde la meilleure des deux
    function charger() {
        cle = 'codecore_clicker_' + pseudo();
        let e = null;
        try { e = JSON.parse(localStorage.getItem(cle) || 'null'); } catch (err) { e = null; }
        const cloud = (typeof sauvegardeClickerCloud === 'function') ? sauvegardeClickerCloud() : null;
        const b = (typeof meilleureSauvegarde === 'function') ? meilleureSauvegarde(e, cloud) : e;
        return normaliser(b);
    }
    // Si une autre session a fait mieux pendant que le Clicker est ouvert, on la reprend
    function synchroDepuisCloud() {
        if (!etat || typeof sauvegardeClickerCloud !== 'function') return;
        const cloud = sauvegardeClickerCloud();
        if (cloud && meilleureSauvegarde(etat, cloud) === cloud) {
            etat = normaliser(cloud);
            el.info.textContent = 'Progression synchronisée depuis un autre appareil';
            el.info.hidden = false;
            afficher();
        }
    }
    function sauvegarder(force) {
        if (!etat) return;
        etat.t = Date.now();
        try { localStorage.setItem(cle, JSON.stringify(etat)); } catch (e) { /* stockage indisponible */ }
        derniereSauvegarde = Date.now();
        if (typeof publierSauvegardeClicker === 'function') publierSauvegardeClicker(etat, { force: !!force });   // compte : limité à 1 envoi / 30 s
        if (typeof publierScoreClicker === 'function') publierScoreClicker(cumulTotal());
    }

    function nb(id) { return etat.achats[id] || 0; }
    function nc(id) { return (etat.comp && etat.comp[id]) || 0; }
    function cumulTotal() { return (etat.cumul || 0) + etat.total; }   // total de toutes les parties (classement)
    function multGlobal() { return 1 + 0.10 * nc('noyau'); }
    function prix(a) { return Math.ceil(a.base * Math.pow(FACTEUR_PRIX, nb(a.id)) * (1 - 0.03 * nc('remise'))); }
    // Boost d'événement lancé par Dev (×1 s'il n'y en a pas)
    function multEvt() { try { return typeof multiplicateurEvenements === 'function' ? multiplicateurEvenements() : 1; } catch (e) { return 1; } }
    function parSecondeBrute() {
        const base = AMELIORATIONS.reduce((s, a) => s + (a.type === 'auto' ? a.val * nb(a.id) : 0), 0);
        return base * (1 + 0.25 * nc('cafeine')) * (1 + 0.5 * nc('datacenter')) * multGlobal();
    }
    function parSeconde() { return parSecondeBrute() * multEvt(); }
    function parClic() {
        const base = 1 + AMELIORATIONS.reduce((s, a) => s + (a.type === 'clic' ? a.val * nb(a.id) : 0), 0);
        return (base * (1 + 0.25 * nc('doigts')) * multGlobal() + 0.02 * nc('macro') * parSecondeBrute()) * multEvt();
    }
    function absenceMax() { return ABSENCE_MAX_S + 7200 * nc('veille'); }
    function gainPrestige() {
        if (!etat || etat.total < SEUIL_PRESTIGE) return 0;
        return Math.floor(2 * Math.sqrt(etat.total / SEUIL_PRESTIGE) * (1 + 0.1 * nc('sagesse')));
    }

    const UNITES = [[1e15, 'Bd'], [1e12, 'Bn'], [1e9, 'Md'], [1e6, 'M'], [1e3, 'k']];
    function fmt(n) {
        n = Math.max(0, n);
        if (n < 10000) return Math.floor(n).toLocaleString('fr-FR');
        for (const [seuil, u] of UNITES) {
            if (n >= seuil) return (Math.floor(n / seuil * 100) / 100).toLocaleString('fr-FR', { maximumFractionDigits: 2 }) + ' ' + u;
        }
        return Math.floor(n).toLocaleString('fr-FR');
    }

    function construire() {
        el.modal = document.getElementById('clickerModal');
        el.score = document.getElementById('ckScore');
        el.rates = document.getElementById('ckRates');
        el.tap = document.getElementById('ckTap');
        el.zone = document.getElementById('ckTapZone');
        el.liste = document.getElementById('ckUpgrades');
        el.info = document.getElementById('ckInfo');
        el.stats = document.getElementById('ckStats');
        el.reset = document.getElementById('ckReset');
        el.board = document.getElementById('ckBoard');
        el.badgeInfo = document.getElementById('ckBadgeInfo');
        el.prestigeInfo = document.getElementById('ckPrestigeInfo');
        el.prestigeBtn = document.getElementById('ckPrestigeBtn');
        el.skillOpen = document.getElementById('ckSkillOpen');
        el.skillSub = document.getElementById('ckSkillSub');
        el.skillPts = document.getElementById('ckSkillPts');
        el.skModal = document.getElementById('skillModal');
        el.skVp = document.getElementById('skViewport');
        el.skWorld = document.getElementById('skWorld');
        el.skDetail = document.getElementById('skDetail');
        el.skPts = document.getElementById('skPts');
        el.respec = document.getElementById('ckRespec');
        el.badgeRates = document.getElementById('ckBadgeRates');
        if (el.badgeRates && typeof RARETES !== 'undefined') {
            el.badgeRates.innerHTML = '';
            ORDRE_RARETES.forEach(k => {
                const d = document.createElement('span');
                d.className = 'ck-pal rar-' + k;
                d.textContent = RARETES[k].nom + ' · ' + tauxTexte(k);
                el.badgeRates.appendChild(d);
            });
        }
        construireArbre();
        el.liste.innerHTML = '';
        AMELIORATIONS.forEach(a => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'ck-up';
            b.innerHTML = '<span class="ck-up-main"><b class="ck-up-nom"></b><span class="ck-up-desc"></span></span>'
                        + '<span class="ck-up-side"><span class="ck-up-n"></span><span class="ck-up-prix"></span></span>';
            b.querySelector('.ck-up-nom').textContent = a.nom;
            b.querySelector('.ck-up-desc').textContent = a.desc;
            b.addEventListener('click', () => acheter(a));
            el.liste.appendChild(b);
            lignesUp[a.id] = b;
        });
    }

    // ----- Arbre de compétences : interface en carte (glisser pour se déplacer, molette / pincement pour zoomer) -----
    const COULEURS_BR = { noyau: '#e5e7eb', clic: '#3b82f6', prod: '#22c55e', chance: '#f59e0b' };
    const DIRS = { clic: [0, -1], prod: [0.866, 0.5], chance: [-0.866, 0.5] };
    const PAS = 175, ECART = 85;
    // [rang = distance à la racine, décalage latéral] de chaque compétence dans sa branche
    const PLACE = {
        doigts: [1, 0], combo: [2, 0], macro: [3, 0],
        cafeine: [1, 0], remise: [2, 1], veille: [2, -1], datacenter: [3, 1],
        trefle: [1, 0], recyclage: [2, 1], capital: [2, -1], sagesse: [3, 1]
    };
    // [valeur par niveau, unité, signe]
    const EFFETS = {
        noyau: [10, ' %', '+'], doigts: [25, ' %', '+'], combo: [4, ' %', '+'], macro: [2, ' %', '+'],
        cafeine: [25, ' %', '+'], remise: [3, ' %', '−'], veille: [2, ' h', '+'], datacenter: [50, ' %', '+'],
        trefle: [20, ' %', '+'], recyclage: [50, ' %', '+'], capital: [250, ' k lignes', '+'], sagesse: [10, ' %', '+']
    };
    const NS = 'http://www.w3.org/2000/svg';
    let skOuvert = false, skSel = null, skVue = { x: 0, y: 0, s: 1 }, skNoeuds = {}, skLiens = [], skPos = {};

    function effTxt(k, n) { const e = EFFETS[k.id]; return e ? e[2] + (e[0] * n).toLocaleString('fr-FR') + e[1] : ''; }
    function positionComp(k) {
        if (k.branche === 'noyau') return [0, 0];
        const d = DIRS[k.branche] || [0, -1], p = PLACE[k.id] || [1, 0];
        return [Math.round(d[0] * PAS * p[0] + (-d[1]) * ECART * p[1]), Math.round(d[1] * PAS * p[0] + d[0] * ECART * p[1])];
    }
    function construireArbre() {
        if (!el.skWorld) return;
        const monde = el.skWorld;
        monde.innerHTML = '';
        skNoeuds = {}; skLiens = []; skPos = {};
        COMPETENCES.forEach(k => { skPos[k.id] = positionComp(k); });
        const svg = document.createElementNS(NS, 'svg');
        svg.setAttribute('class', 'sk-links');
        [PAS, PAS * 2, PAS * 3].forEach(r => {
            const c = document.createElementNS(NS, 'circle');
            c.setAttribute('class', 'sk-ring'); c.setAttribute('r', r);
            svg.appendChild(c);
        });
        COMPETENCES.forEach(k => {
            if (!k.requiert) return;
            const a = skPos[k.requiert], b = skPos[k.id];
            const l = document.createElementNS(NS, 'line');
            l.setAttribute('class', 'sk-link');
            l.setAttribute('x1', a[0]); l.setAttribute('y1', a[1]); l.setAttribute('x2', b[0]); l.setAttribute('y2', b[1]);
            l.style.setProperty('--bc', COULEURS_BR[k.branche]);
            svg.appendChild(l);
            skLiens.push({ k, el: l });
        });
        monde.appendChild(svg);
        BRANCHES.forEach(br => {
            if (br.id === 'noyau') return;
            const d = DIRS[br.id];
            const z = document.createElement('div');
            z.className = 'sk-zone'; z.textContent = br.nom.replace('Branche ', '');
            z.style.left = Math.round(d[0] * PAS * 3.75) + 'px'; z.style.top = Math.round(d[1] * PAS * 3.75) + 'px';
            z.style.setProperty('--bc', COULEURS_BR[br.id]);
            monde.appendChild(z);
        });
        COMPETENCES.forEach(k => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'sk-node' + (k.branche === 'noyau' ? ' racine' : '');
            b.style.left = skPos[k.id][0] + 'px'; b.style.top = skPos[k.id][1] + 'px';
            b.style.setProperty('--bc', COULEURS_BR[k.branche]);
            b.setAttribute('aria-label', k.nom);
            b.innerHTML = '<span class="sk-node-in"></span><span class="sk-node-lvl"></span><span class="sk-node-lbl"></span>';
            b.querySelector('.sk-node-in').textContent = k.ic;
            b.querySelector('.sk-node-lbl').textContent = k.nom;
            b.dataset.id = k.id;
            // le clavier (Entrée / Espace) sélectionne ; le pointeur est géré par la carte
            b.addEventListener('click', (e) => { if (e.detail === 0) selectionnerComp(k.id); });
            monde.appendChild(b);
            skNoeuds[k.id] = b;
        });
    }
    function appliquerVue() {
        el.skWorld.style.transform = 'translate(' + skVue.x + 'px,' + skVue.y + 'px) scale(' + skVue.s + ')';
    }
    function ajusterVue() {
        const r = el.skVp.getBoundingClientRect();
        if (!r.width || !r.height) return;
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        COMPETENCES.forEach(k => { const p = skPos[k.id]; x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
        const bw = (x1 - x0) + 260, bh = (y1 - y0) + 260;
        const s = Math.max(0.3, Math.min(1.1, r.width / bw, r.height / bh));
        skVue.s = s;
        skVue.x = r.width / 2 - ((x0 + x1) / 2) * s;
        skVue.y = r.height / 2 - ((y0 + y1) / 2) * s;
        appliquerVue();
    }
    function zoomerEn(cx, cy, facteur) {
        const r = el.skVp.getBoundingClientRect();
        const px = cx - r.left, py = cy - r.top;
        const ns = Math.max(0.3, Math.min(2.2, skVue.s * facteur));
        const k = ns / skVue.s;
        skVue.x = px - (px - skVue.x) * k;
        skVue.y = py - (py - skVue.y) * k;
        skVue.s = ns;
        appliquerVue();
    }
    function brancherCarte() {
        const vp = el.skVp;
        const ptrs = new Map();
        let departX = 0, departY = 0, bouge = false, noeudDessous = null, dist0 = 0, s0 = 1;
        vp.addEventListener('pointerdown', (e) => {
            if (e.target.closest('.sk-tools')) return;
            ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
            try { vp.setPointerCapture(e.pointerId); } catch (err) { /* ignoré */ }
            if (ptrs.size === 1) { departX = e.clientX; departY = e.clientY; bouge = false; noeudDessous = e.target.closest('.sk-node'); }
            else { bouge = true; noeudDessous = null; const [a, b] = [...ptrs.values()]; dist0 = Math.hypot(a.x - b.x, a.y - b.y) || 1; s0 = skVue.s; }
        });
        vp.addEventListener('pointermove', (e) => {
            const p = ptrs.get(e.pointerId);
            if (!p) return;
            const dx = e.clientX - p.x, dy = e.clientY - p.y;
            p.x = e.clientX; p.y = e.clientY;
            if (ptrs.size >= 2) {
                const [a, b] = [...ptrs.values()];
                const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
                zoomerEn((a.x + b.x) / 2, (a.y + b.y) / 2, (s0 * d / dist0) / skVue.s);
                return;
            }
            if (!bouge && Math.hypot(e.clientX - departX, e.clientY - departY) < 6) return;
            bouge = true; vp.classList.add('drag');
            skVue.x += dx; skVue.y += dy;
            appliquerVue();
        });
        const fin = (e) => {
            if (!ptrs.has(e.pointerId)) return;
            ptrs.delete(e.pointerId);
            if (!ptrs.size) {
                vp.classList.remove('drag');
                if (!bouge && noeudDessous && e.type === 'pointerup') selectionnerComp(noeudDessous.dataset.id);
                noeudDessous = null;
            }
        };
        vp.addEventListener('pointerup', fin);
        vp.addEventListener('pointercancel', fin);
        vp.addEventListener('wheel', (e) => { e.preventDefault(); zoomerEn(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
        const centre = () => { const r = vp.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
        document.getElementById('skZoomIn').addEventListener('click', () => { const c = centre(); zoomerEn(c[0], c[1], 1.25); });
        document.getElementById('skZoomOut').addEventListener('click', () => { const c = centre(); zoomerEn(c[0], c[1], 0.8); });
        document.getElementById('skFit').addEventListener('click', ajusterVue);
        window.addEventListener('resize', () => { if (skOuvert) ajusterVue(); });
    }
    function selectionnerComp(id) {
        skSel = id;
        Object.keys(skNoeuds).forEach(i => skNoeuds[i].classList.toggle('sel', i === id));
        majDetail();
    }
    function etatComp(k) {
        const lvl = nc(k.id), maxed = lvl >= k.max;
        const parent = k.requiert ? compParId(k.requiert) : null;
        const debloque = !parent || nc(parent.id) > 0;
        const cout = maxed ? 0 : k.couts[lvl];
        return { lvl, maxed, parent, debloque, cout, achetable: !maxed && debloque && etat.points >= cout };
    }
    function majDetail() {
        const box = el.skDetail;
        if (!box) return;
        const k = skSel ? compParId(skSel) : null;
        if (!k) {
            box.innerHTML = '<div class="sk-detail-vide">Touche une compétence pour voir ses détails.<br>Glisse pour te déplacer, molette ou pincement pour zoomer. Les cercles qui brillent sont achetables.</div>';
            return;
        }
        const s = etatComp(k);
        box.style.setProperty('--bc', COULEURS_BR[k.branche]);
        const br = BRANCHES.find(b => b.id === k.branche);
        let eff = 'Actuel : <em>' + (s.lvl ? effTxt(k, s.lvl) : 'aucun') + '</em>';
        eff += s.maxed ? ' · niveau maximum' : ' · niveau suivant : <em>' + effTxt(k, s.lvl + 1) + '</em>';
        let pips = '';
        for (let i = 0; i < k.max; i++) pips += '<i class="' + (i < s.lvl ? 'on' : '') + '"></i>';
        let bouton, desactive = true;
        if (s.maxed) bouton = 'Niveau maximum';
        else if (!s.debloque) bouton = '🔒 Requiert : ' + s.parent.nom;
        else if (etat.points < s.cout) bouton = 'Il manque ' + (s.cout - etat.points) + ' pt' + (s.cout - etat.points > 1 ? 's' : '');
        else { bouton = 'Améliorer · ' + s.cout + ' pt' + (s.cout > 1 ? 's' : ''); desactive = false; }
        box.innerHTML = '<div class="sk-d-ic"></div><div class="sk-d-main"><div class="sk-d-top"><b></b><span class="sk-d-tag"></span></div>'
            + '<div class="sk-d-desc"></div><div class="sk-d-eff">' + eff + '</div><div class="sk-d-pips">' + pips + '</div></div>'
            + '<button type="button" class="sk-buy"></button>';
        box.querySelector('.sk-d-ic').textContent = k.ic;
        box.querySelector('.sk-d-top b').textContent = k.nom + ' · ' + s.lvl + ' / ' + k.max;
        box.querySelector('.sk-d-tag').textContent = br ? br.nom : '';
        box.querySelector('.sk-d-desc').textContent = k.desc;
        const buy = box.querySelector('.sk-buy');
        buy.textContent = bouton; buy.disabled = desactive;
        buy.addEventListener('click', () => acheterCompetence(k));
    }
    function maj(node, txt) { if (node && node.textContent !== txt) node.textContent = txt; }
    function majNoeuds() {
        COMPETENCES.forEach(k => {
            const b = skNoeuds[k.id]; if (!b) return;
            const s = etatComp(k);
            b.style.setProperty('--p', Math.round(s.lvl / k.max * 100));
            maj(b.querySelector('.sk-node-lvl'), s.lvl + '/' + k.max);
            b.classList.toggle('ok', s.lvl > 0);
            b.classList.toggle('maxed', s.maxed);
            b.classList.toggle('verrou', !s.debloque);
            b.classList.toggle('dispo', s.achetable);
        });
        skLiens.forEach(l => {
            const parentOk = nc(l.k.requiert) > 0;
            l.el.classList.toggle('on', parentOk);
            l.el.classList.toggle('flow', parentOk && nc(l.k.id) > 0);
        });
        if (el.skPts) {
            maj(el.skPts.querySelector('b'), String(etat.points));
            maj(el.skPts.querySelector('span'), etat.points > 1 ? 'points' : 'point');
            el.skPts.classList.toggle('dispo', etat.points > 0);
        }
        majDetail();
    }
    function afficherArbre() {
        if (!el.skillOpen) return;
        // résumé + bouton de prestige (dépendent du total, mis à jour en continu)
        const g = gainPrestige();
        const resume = etat.points + ' point' + (etat.points > 1 ? 's' : '') + ' de compétence · ' + etat.prestiges + ' prestige' + (etat.prestiges > 1 ? 's' : '');
        const cond = g > 0
            ? 'Prestige disponible : +' + g + ' point' + (g > 1 ? 's' : '') + ' de compétence. Tout est remis à zéro, sauf l’arbre.'
            : 'Prestige dès ' + fmt(SEUIL_PRESTIGE) + ' lignes écrites dans cette partie (encore ' + fmt(SEUIL_PRESTIGE - etat.total) + '). Gain : 2 × √(lignes ÷ 100 M).';
        maj(el.prestigeInfo, resume + '\n' + cond);
        const confirme = !!el.prestigeBtn.dataset.sur;
        maj(el.prestigeBtn, g <= 0 ? 'Prestige verrouillé' : (confirme ? 'Confirmer le prestige ?' : 'Prestige (+' + g + ' pt' + (g > 1 ? 's' : '') + ')'));
        el.prestigeBtn.disabled = g <= 0;
        if (g <= 0 && confirme) el.prestigeBtn.dataset.sur = '';
        const niveaux = COMPETENCES.reduce((s, k) => s + nc(k.id), 0), total = COMPETENCES.reduce((s, k) => s + k.max, 0);
        maj(el.skillSub, niveaux + ' / ' + total + ' niveaux · carte à explorer, zoom et déplacement');
        maj(el.skillPts, etat.points + ' pt' + (etat.points > 1 ? 's' : ''));
        el.skillPts.classList.toggle('dispo', etat.points > 0);
        // nœuds : seulement quand les points ou les niveaux changent
        const sig = etat.points + '|' + JSON.stringify(etat.comp);
        if (sig === signatureArbre) return;
        signatureArbre = sig;
        if (skOuvert) majNoeuds();
    }
    function acheterCompetence(k) {
        const lvl = nc(k.id);
        if (lvl >= k.max) return;
        const parent = k.requiert ? compParId(k.requiert) : null;
        if (parent && nc(parent.id) <= 0) return;
        const cout = k.couts[lvl];
        if (etat.points < cout) return;
        etat.points -= cout;
        etat.comp[k.id] = lvl + 1;
        afficher();
        sauvegarder(true);
        const n = skNoeuds[k.id];
        if (n) { n.classList.remove('achat'); void n.offsetWidth; n.classList.add('achat'); setTimeout(() => n.classList.remove('achat'), 800); }
    }
    // Réservé aux admins : se donner des points de compétence (stockés dans la sauvegarde, donc synchronisés sur le compte)
    function peutSeDonnerDesPoints() { try { return typeof estAdmin === 'function' && estAdmin(); } catch (e) { return false; } }
    function donnerPoints() {
        if (!etat || !peutSeDonnerDesPoints()) return;
        const champ = document.getElementById('skAdminN');
        const q = Math.floor(Number(champ.value));
        if (!Number.isFinite(q) || q < 1) { champ.focus(); return; }
        const n = Math.min(q, 1000000);
        champ.value = n;
        etat.points += n;
        signatureArbre = '';
        afficher();
        majNoeuds();
        sauvegarder(true);
        if (typeof afficherNotification === 'function') afficherNotification('+' + n + ' point' + (n > 1 ? 's' : '') + ' de compétence (admin)');
    }
    function ouvrirArbre() {
        if (!etat || !el.skModal) return;
        skOuvert = true;
        const adm = document.getElementById('skAdmin');
        if (adm) adm.hidden = !peutSeDonnerDesPoints();
        el.skModal.style.display = 'flex';
        signatureArbre = '';
        requestAnimationFrame(() => { ajusterVue(); majNoeuds(); });
    }
    function fermerArbre() {
        if (!skOuvert) return;
        skOuvert = false;
        el.skModal.style.display = 'none';
    }
    function reattribuer() {
        let rendu = 0;
        COMPETENCES.forEach(k => { for (let i = 0; i < nc(k.id); i++) rendu += k.couts[i]; });
        etat.points += rendu; etat.comp = {};
        signatureArbre = '';
        afficher();
        sauvegarder(true);
    }
    function faireUnPrestige() {
        const g = gainPrestige();
        if (g <= 0) return;
        etat.cumul = (etat.cumul || 0) + etat.total;
        etat.points += g; etat.gagnes += g; etat.prestiges++;
        etat.lignes = 250000 * nc('capital');
        etat.total = 0; etat.achats = {};
        etat.epoch = Date.now();            // les autres appareils reprennent cette nouvelle partie
        signatureArbre = '';
        el.info.textContent = 'Prestige n° ' + etat.prestiges + ' : +' + g + ' point' + (g > 1 ? 's' : '') + ' de compétence';
        el.info.hidden = false;
        afficher();
        sauvegarder(true);
        if (typeof celebrerDeblocage === 'function') {
            celebrerDeblocage({ kicker: 'Prestige !', emoji: '🌟', nom: '+' + g + ' point' + (g > 1 ? 's' : '') + ' de compétence', sous: 'Prestige n° ' + etat.prestiges + ' · dépense-les dans l’arbre', rarete: 'legendaire' });
        }
    }

    function afficher() {
        el.score.textContent = fmt(etat.lignes);
        const pc = parClic(), ps = parSeconde();
        const me = multEvt();
        el.rates.textContent = fmt(pc) + ' / clic · ' + fmt(ps) + ' / s' + (me > 1 ? ' · boost ×' + me : '');
        AMELIORATIONS.forEach(a => {
            const b = lignesUp[a.id];
            const p = prix(a);
            b.querySelector('.ck-up-n').textContent = nb(a.id) ? '×' + nb(a.id) : '';
            b.querySelector('.ck-up-prix').textContent = fmt(p);
            b.disabled = etat.lignes < p;
        });
        el.stats.textContent = fmt(etat.total) + ' lignes écrites' + (etat.cumul ? ' (' + fmt(cumulTotal()) + ' au total)' : '') + ' · ' + fmt(etat.clics) + ' clics';
        afficherArbre();

        // Les paliers de styles de bulle ne sont plus affichés, mais continuent de se débloquer
        const atteints = paliers().filter(b => cumulTotal() >= b.seuil).length;
        if (Date.now() - dernierClassement > 1000) dessinerClassement();
        if (atteints > palierIdx && typeof verifierPaliersBulles === 'function') verifierPaliersBulles(cumulTotal());
        palierIdx = atteints;
    }

    // Classement : top 10 + ta place si tu n'y es pas
    const TOP = 10;
    function ligneRang(rang, e, moi) {
        const d = document.createElement('div');
        d.className = 'ck-rank' + (moi ? ' moi' : '') + (rang <= 3 ? ' top' + rang : '');
        const n = document.createElement('span'); n.className = 'ck-rank-n'; n.textContent = rang;
        const dot = document.createElement('span'); dot.className = 'ck-rank-dot'; dot.style.background = couleurDe(e.pseudo);
        const nom = document.createElement('span'); nom.className = 'ck-rank-nom';
        nom.textContent = nomDe(e.pseudo) + (moi ? ' (toi)' : '');
        const sc = document.createElement('span'); sc.className = 'ck-rank-score'; sc.textContent = fmt(e.total);
        d.append(n, dot, nom, sc);
        return d;
    }
    function couleurDe(p) { try { return couleurUser(p); } catch (e) { return '#888'; } }
    function nomDe(p) { try { return nomAffiche(p); } catch (e) { return p; } }
    function dessinerBadgeInfo() {
        if (!el.badgeInfo || typeof badgesObtenus !== 'function') return;
        el.badgeInfo.textContent = badgesObtenus(pseudo()).length + ' / ' + BADGES.length + ' badges obtenus · un tirage à chaque clic et chaque seconde de production · un doublon rapporte des lignes';
    }
    function dessinerClassement() {
        dernierClassement = Date.now();
        dessinerBadgeInfo();
        if (!el.board) return;
        const liste = (typeof classementClicker === 'function') ? classementClicker(etat ? cumulTotal() : 0) : [];
        el.board.innerHTML = '';
        if (!liste.length) {
            const v = document.createElement('div');
            v.className = 'ck-board-vide';
            v.textContent = "Personne n'est encore classé. Écris tes premières lignes !";
            el.board.appendChild(v);
            return;
        }
        const me = pseudo();
        liste.slice(0, TOP).forEach((e, i) => el.board.appendChild(ligneRang(i + 1, e, e.pseudo === me)));
        const idx = liste.findIndex(e => e.pseudo === me);
        if (idx >= TOP) {
            const sep = document.createElement('div');
            sep.className = 'ck-rank-sep'; sep.textContent = '⋯';
            el.board.appendChild(sep);
            el.board.appendChild(ligneRang(idx + 1, liste[idx], true));
        }
    }
    // le script principal peut demander un rafraîchissement quand les scores des autres changent
    if (typeof redessinerClassementClicker !== 'undefined') {
        redessinerClassementClicker = () => { if (ouvert) dessinerClassement(); };
    }

    // Tirage de badge : très rare. Un doublon se transforme en lignes de code.
    function tirageBadge() {
        if (typeof tirerBadge !== 'function') return;
        const b = tirerBadge(1 + 0.2 * nc('trefle'));
        if (!b) return;
        Promise.resolve(obtenirBadge(b)).then(nouveau => {
            if (nouveau !== false || !etat) return;
            const bonus = RARETES[b.rarete].bonus * Math.max(1, parClic()) * (1 + 0.5 * nc('recyclage'));
            etat.lignes += bonus; etat.total += bonus;
            afficherNotification('Doublon ' + b.emoji + ' ' + b.nom + ' : +' + fmt(bonus) + ' lignes');
            afficher();
        });
    }

    function clic(ev) {
        let gain = parClic();
        const critique = Math.random() < 0.04 * nc('combo');
        if (critique) gain *= 5;
        etat.lignes += gain; etat.total += gain; etat.clics++;
        tirageBadge();
        el.score.classList.add('bump');                    // petit rebond du score
        el.tap.classList.remove('ping'); void el.tap.offsetWidth; el.tap.classList.add('ping');   // onde autour du bouton
        // petit « +N » qui s'envole depuis le point cliqué
        if (el.zone.querySelectorAll('.ck-float').length < 12) {
            const f = document.createElement('span');
            f.className = 'ck-float';
            f.textContent = '+' + fmt(gain) + (critique ? ' !' : '');
            const r = el.zone.getBoundingClientRect();
            const x = ev && ev.clientX ? ev.clientX - r.left : r.width / 2;
            const y = ev && ev.clientY ? ev.clientY - r.top : r.height / 2;
            f.style.left = (x + (Math.random() * 30 - 15)) + 'px';
            f.style.top = y + 'px';
            el.zone.appendChild(f);
            setTimeout(() => f.remove(), 800);
        }
        afficher();
    }

    function acheter(a) {
        const p = prix(a);
        if (etat.lignes < p) return;
        etat.lignes -= p;
        etat.achats[a.id] = nb(a.id) + 1;
        afficher();
        sauvegarder();
    }

    function boucle() {
        const maintenant = Date.now();
        const dt = Math.min(1, (maintenant - tick) / 1000);
        tick = maintenant;
        const g = parSeconde() * dt;
        if (g > 0) {
            etat.lignes += g; etat.total += g;
            accumTirage += dt;                                   // un tirage par seconde de production
            while (accumTirage >= 1) { accumTirage -= 1; tirageBadge(); }
        } else accumTirage = 0;
        afficher();
        if (maintenant - dernierTempsEvt > 1000) majTempsEvenements();
        if (maintenant - derniereSauvegarde > 5000) { synchroDepuisCloud(); sauvegarder(); }
    }

    // ----- Événements (cadeaux de lignes + boosts lancés par Dev) -----
    // Les données vivent dans script.js (evenementsClickerActifs, recevoirEvenementClicker…) ; ici, l'affichage.
    let sigEvt = '', sigDev = '', dernierTempsEvt = 0;
    const enRecuperation = new Set();
    function estDev() { try { return typeof estSuperAdmin === 'function' && estSuperAdmin(); } catch (e) { return false; } }
    function tempsRestant(fin) {
        const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
        if (s < 60) return s + ' s';
        const m = Math.floor(s / 60);
        if (m < 60) return m + ' min ' + String(s % 60).padStart(2, '0') + ' s';
        const h = Math.floor(m / 60);
        if (h < 48) return h + ' h ' + String(m % 60).padStart(2, '0');
        return Math.floor(h / 24) + ' j ' + (h % 24) + ' h';
    }
    function dessinerEvenements() {
        if (!el.events || typeof evenementsClickerActifs !== 'function') return;
        const liste = evenementsClickerActifs();
        const sig = liste.map(e => e.id + (evenementDejaRecu(e.id) ? 'r' : '') + (enRecuperation.has(e.id) ? 'c' : '')).join('|');
        if (sig !== sigEvt) {
            sigEvt = sig;
            el.events.innerHTML = '';
            liste.forEach(e => {
                const recu = evenementDejaRecu(e.id);
                const cadeau = e.lignes > 0;
                const carte = document.createElement('div');
                carte.className = 'ck-evt' + (cadeau ? '' : ' boost') + (cadeau && recu && e.mult <= 1 ? ' recu' : '');
                const ic = document.createElement('div'); ic.className = 'ck-evt-ic'; ic.textContent = cadeau ? (recu ? '✅' : '🎁') : '⚡';
                const main = document.createElement('div'); main.className = 'ck-evt-main';
                const t = document.createElement('div'); t.className = 'ck-evt-titre'; t.textContent = e.titre;
                const d = document.createElement('div'); d.className = 'ck-evt-desc';
                d.textContent = decrireEvenement(e) + (e.cibles.length ? ' · rien que pour toi' : '');
                const tps = document.createElement('div'); tps.className = 'ck-evt-temps'; tps.dataset.fin = finLocaleEvenement(e);
                tps.textContent = 'Se termine dans ' + tempsRestant(finLocaleEvenement(e));
                main.append(t, d, tps);
                carte.append(ic, main);
                if (cadeau) {
                    const b = document.createElement('button');
                    b.type = 'button'; b.className = 'ck-evt-btn';
                    b.disabled = recu || enRecuperation.has(e.id);
                    b.textContent = recu ? 'Récupéré' : enRecuperation.has(e.id) ? '…' : 'Récupérer +' + fmt(e.lignes);
                    b.addEventListener('click', () => recupererCadeau(e));
                    carte.appendChild(b);
                } else {
                    const x = document.createElement('span'); x.className = 'ck-evt-x'; x.textContent = '×' + e.mult;
                    carte.appendChild(x);
                }
                el.events.appendChild(carte);
            });
        }
        el.events.hidden = !liste.length;
        majTempsEvenements();
        dessinerDev();
    }
    function majTempsEvenements() {
        dernierTempsEvt = Date.now();
        let fini = false;
        document.querySelectorAll('#clickerModal [data-fin]').forEach(n => {
            const fin = Number(n.dataset.fin);
            if (fin <= Date.now()) fini = true;
            n.textContent = (n.dataset.prefixe || 'Se termine dans ') + tempsRestant(fin);
        });
        if (fini) { sigEvt = ''; sigDev = ''; setTimeout(dessinerEvenements, 0); }
    }
    async function recupererCadeau(e) {
        if (!etat || enRecuperation.has(e.id)) return;
        enRecuperation.add(e.id); sigEvt = ''; dessinerEvenements();
        let r;
        try { r = await recevoirEvenementClicker(e.id); } catch (err) { console.error(err); r = { erreur: err && err.message }; }
        enRecuperation.delete(e.id);
        const n = r && r.lignes || 0;
        if (n > 0 && etat) {
            etat.lignes += n; etat.total += n;
            afficher();
            sauvegarder(true);
            if (typeof celebrerDeblocage === 'function') {
                celebrerDeblocage({ kicker: 'Cadeau d’événement', emoji: '🎁', nom: '+' + fmt(n) + ' lignes de code', sous: e.titre, rarete: 'legendaire' });
            }
        } else if (r && r.erreur) afficherNotification('Cadeau indisponible : ' + r.erreur);
        else afficherNotification('Ce cadeau a déjà été récupéré');
        sigEvt = ''; dessinerEvenements();
    }

    // Panneau Dev : création + liste des événements en cours
    // Accepte « 250000 », « 250 000 », « 250k », « 1,5M », « 2 Md », « 3Bn »…
    function lireMontant(txt) {
        const m = /^\s*([\d\s.,]+)\s*(k|m|md|b|bn|t|bd)?\s*$/i.exec(String(txt || ''));
        if (!m) return NaN;
        const v = Number(m[1].replace(/\s/g, '').replace(',', '.'));
        const u = { k: 1e3, m: 1e6, md: 1e9, b: 1e9, bn: 1e12, t: 1e12, bd: 1e15 }[(m[2] || '').toLowerCase()] || 1;
        return Number.isFinite(v) ? Math.floor(v * u) : NaN;
    }
    function lireFormulaireDev() {
        const txt = el.devLignes.value.trim();
        const lignes = txt ? lireMontant(txt) : 0;
        const mult = Number(el.devMult.value) || 1;
        const connus = typeof usersMap !== 'undefined' ? usersMap : {};
        const cibles = modeCible === 'choix' ? Array.from(ciblesChoisies).filter(p => connus[p]) : [];
        return {
            titre: el.devTitre.value.trim() || 'Événement',
            lignes, mult, cibles,
            duree: Number(el.devDuree.value) || 3600000,
            lignesOk: Number.isFinite(lignes) && lignes >= 0 && lignes <= 1e15,
            cibleOk: modeCible === 'tous' || cibles.length > 0
        };
    }
    function majApercuDev() {
        if (!el.devApercu) return;
        const f = lireFormulaireDev();
        el.devLignes.classList.toggle('invalide', !f.lignesOk);

        let txt;
        if (!f.lignesOk) txt = 'Montant invalide (ex. 250k, 1,5M, 2Md)';
        else if (!f.cibleOk) txt = 'Choisis au moins une personne';
        else if (f.lignes <= 0 && f.mult <= 1) txt = 'Choisis des lignes à offrir et/ou un boost';
        else {
            const quoi = [];
            if (f.lignes > 0) quoi.push('+' + fmt(f.lignes) + ' lignes');
            if (f.mult > 1) quoi.push('boost ×' + f.mult);
            txt = quoi.join(' + ') + ' pour ' + nomsCibles(f.cibles) + ', pendant ' + el.devDuree.options[el.devDuree.selectedIndex].text;
        }
        el.devApercu.textContent = txt;
        el.devGo.disabled = !f.lignesOk || !f.cibleOk || (f.lignes <= 0 && f.mult <= 1);
    }
    function dessinerDev() {
        if (!el.dev) return;
        const dev = estDev();
        el.dev.hidden = !dev;
        if (!dev) return;
        const liste = typeof evenementsClickerTous === 'function' ? evenementsClickerTous() : [];
        const err = typeof evenementsErreur === 'string' ? evenementsErreur : '';
        const sig = liste.map(e => e.id + ':' + e.recus.join(',')).join('|') + '#' + err;
        if (sig === sigDev) return;
        sigDev = sig;
        el.devList.innerHTML = '';
        if (err) {
            const w = document.createElement('div'); w.className = 'ck-dev-item ck-dev-err';
            w.textContent = '⚠ Lecture des événements impossible : ' + err;
            el.devList.appendChild(w);
        }
        liste.forEach(e => {
            const it = document.createElement('div'); it.className = 'ck-dev-item';
            const txt = document.createElement('span');
            txt.className = 'ck-dev-item-txt';
            const l1 = document.createElement('b'); l1.textContent = e.titre;
            const l2 = document.createElement('em'); l2.textContent = decrireEvenement(e);
            txt.append(l1, l2);
            // Qui a récupéré le cadeau
            if (e.cibles.length) {
                const qui = document.createElement('span'); qui.className = 'ck-dev-qui';
                e.cibles.forEach(p => {
                    const c = document.createElement('i');
                    const ok = e.recus.includes(p);
                    c.className = ok ? 'ok' : '';
                    c.textContent = (ok ? '✓ ' : '') + p;
                    c.title = ok ? p + ' a récupéré son cadeau' : p + ' n’a pas encore récupéré';
                    qui.appendChild(c);
                });
                txt.appendChild(qui);
            } else if (e.lignes > 0) {
                const qui = document.createElement('span'); qui.className = 'ck-dev-qui';
                const c = document.createElement('i'); c.className = e.recus.length ? 'ok' : '';
                c.textContent = e.recus.length ? 'récupéré par ' + e.recus.length + ' personne' + (e.recus.length > 1 ? 's' : '') : 'personne n’a encore récupéré';
                c.title = e.recus.join(', ');
                qui.appendChild(c);
                txt.appendChild(qui);
            }
            const tps = document.createElement('small'); tps.dataset.fin = finLocaleEvenement(e); tps.dataset.prefixe = 'encore ';
            tps.textContent = 'encore ' + tempsRestant(finLocaleEvenement(e));
            const stop = document.createElement('button'); stop.type = 'button'; stop.className = 'ck-reset'; stop.textContent = 'Terminer';
            stop.addEventListener('click', async () => {
                if (!stop.dataset.sur) {
                    stop.dataset.sur = '1'; stop.textContent = 'Confirmer ?';
                    setTimeout(() => { stop.dataset.sur = ''; stop.textContent = 'Terminer'; }, 3000);
                    return;
                }
                stop.disabled = true;
                try { await terminerEvenementClicker(e.id); afficherNotification('Événement « ' + e.titre + ' » terminé'); }
                catch (err) { console.error(err); afficherNotification('Action impossible : ' + messageErreurFirebase(err)); stop.disabled = false; }
            });
            const droite = document.createElement('div'); droite.style.cssText = 'display:flex;align-items:center;gap:8px;flex:none';
            droite.append(tps, stop);
            it.append(txt, droite);
            el.devList.appendChild(it);
        });
    }
    // ----- Sélecteur de destinataires -----
    let modeCible = 'tous';
    const ciblesChoisies = new Set();
    function nomAffiche(p) { const u = usersMap[p]; return (u && u.surnom) || p; }
    function enLigne(p) { try { return typeof estEnLigne === 'function' && estEnLigne(usersMap[p]); } catch (e) { return false; } }
    function nomsCibles(liste) {
        if (!liste.length) return 'tout le monde';
        const noms = liste.map(nomAffiche);
        if (noms.length <= 3) return noms.join(', ');
        return noms.slice(0, 2).join(', ') + ' et ' + (noms.length - 2) + ' autres';
    }
    function pastilleJoueur(p) {
        const a = document.createElement('span'); a.className = 'ck-cible-av';
        const u = usersMap[p] || {};
        a.style.background = u.color || '#444';
        a.style.color = typeof couleurTexte === 'function' ? couleurTexte(u.color || '#444') : '#fff';
        a.textContent = (nomAffiche(p)[0] || '?').toUpperCase();
        if (enLigne(p)) a.classList.add('on');
        return a;
    }
    function choisirModeCible(mode) {
        modeCible = mode;
        el.cibleModes.forEach(b => { const on = b.dataset.mode === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
        el.ciblePick.hidden = mode !== 'choix';
        if (mode === 'choix') { dessinerCibles(); el.cibleSearch.focus({ preventScroll: true }); }
        majApercuDev();
    }
    function basculerCible(p) {
        if (ciblesChoisies.has(p)) ciblesChoisies.delete(p); else ciblesChoisies.add(p);
        dessinerCibles(); majApercuDev();
    }
    function dessinerCibles() {
        if (!el.cibleList || typeof usersMap === 'undefined') return;
        Array.from(ciblesChoisies).forEach(p => { if (!usersMap[p]) ciblesChoisies.delete(p); });   // compte supprimé
        // Puces des personnes choisies
        el.cibleChips.innerHTML = '';
        if (!ciblesChoisies.size) {
            const v = document.createElement('small'); v.textContent = 'Personne pour l’instant : coche des joueurs ci-dessous';
            el.cibleChips.appendChild(v);
        }
        Array.from(ciblesChoisies).sort((a, b) => a.localeCompare(b)).forEach(p => {
            const c = document.createElement('button'); c.type = 'button'; c.className = 'ck-cible-chip';
            c.title = 'Retirer ' + p; c.setAttribute('aria-label', 'Retirer ' + p);
            const n = document.createElement('span'); n.textContent = nomAffiche(p);
            const x = document.createElement('b'); x.textContent = '×';
            c.append(pastilleJoueur(p), n, x);
            c.addEventListener('click', () => basculerCible(p));
            el.cibleChips.appendChild(c);
        });
        // Liste filtrée : connectés d'abord, puis ordre alphabétique
        const q = el.cibleSearch.value.trim().toLowerCase();
        const joueurs = Object.keys(usersMap)
            .filter(p => !q || p.toLowerCase().includes(q) || nomAffiche(p).toLowerCase().includes(q))
            .sort((a, b) => (enLigne(b) - enLigne(a)) || a.localeCompare(b));
        el.cibleList.innerHTML = '';
        if (!joueurs.length) {
            const v = document.createElement('div'); v.className = 'ck-cible-vide'; v.textContent = 'Aucun joueur ne correspond';
            el.cibleList.appendChild(v);
        }
        joueurs.forEach(p => {
            const on = ciblesChoisies.has(p);
            const r = document.createElement('button'); r.type = 'button'; r.className = 'ck-cible-row' + (on ? ' on' : '');
            r.setAttribute('role', 'option'); r.setAttribute('aria-selected', on ? 'true' : 'false');
            const nom = document.createElement('span'); nom.className = 'ck-cible-nom';
            nom.textContent = nomAffiche(p);
            if (nomAffiche(p) !== p) { const vrai = document.createElement('small'); vrai.textContent = p; nom.appendChild(vrai); }
            const etatTxt = document.createElement('small'); etatTxt.className = 'ck-cible-etat'; etatTxt.textContent = enLigne(p) ? 'en ligne' : '';
            const coche = document.createElement('span'); coche.className = 'ck-cible-check'; coche.textContent = on ? '✓' : '';
            r.append(pastilleJoueur(p), nom, etatTxt, coche);
            r.addEventListener('click', () => basculerCible(p));
            el.cibleList.appendChild(r);
        });
    }
    async function lancerEvenement() {
        if (!estDev()) return;
        const f = lireFormulaireDev();
        if (!f.lignesOk || !f.cibleOk || (f.lignes <= 0 && f.mult <= 1)) { majApercuDev(); return; }
        el.devGo.disabled = true; el.devGo.textContent = 'Lancement…';
        try {
            await creerEvenementClicker(f);
            afficherNotification('Événement « ' + f.titre + ' » lancé pour ' + nomsCibles(f.cibles));
            el.devTitre.value = ''; el.devLignes.value = ''; el.devMult.value = '1';
            ciblesChoisies.clear(); el.cibleSearch.value = ''; choisirModeCible('tous');
        } catch (err) {
            console.error('Erreur de création d’événement :', err);
            afficherNotification('Impossible de lancer l’événement : ' + messageErreurFirebase(err));
        }
        el.devGo.textContent = 'Lancer l’événement';
        majApercuDev();
    }
    function brancherEvenements() {
        el.events = document.getElementById('ckEvents');
        el.dev = document.getElementById('ckDev');
        el.devTitre = document.getElementById('ckDevTitre');
        el.devLignes = document.getElementById('ckDevLignes');
        el.devMult = document.getElementById('ckDevMult');
        el.devDuree = document.getElementById('ckDevDuree');
        el.cibleModes = Array.from(document.querySelectorAll('#ckDev .ck-cible-mode button'));
        el.ciblePick = document.getElementById('ckCiblePick');
        el.cibleChips = document.getElementById('ckCibleChips');
        el.cibleSearch = document.getElementById('ckCibleSearch');
        el.cibleList = document.getElementById('ckCibleList');
        el.devApercu = document.getElementById('ckDevApercu');
        el.devGo = document.getElementById('ckDevLancer');
        el.devList = document.getElementById('ckDevList');
        if (!el.dev) return;
        [el.devTitre, el.devLignes].forEach(i => i.addEventListener('input', majApercuDev));
        el.cibleModes.forEach(b => b.addEventListener('click', () => choisirModeCible(b.dataset.mode)));
        el.cibleSearch.addEventListener('input', dessinerCibles);
        el.cibleSearch.addEventListener('keydown', (e) => {
            if (e.key !== 'Enter') return;
            e.preventDefault();
            const premier = el.cibleList.querySelector('.ck-cible-row');   // Entrée : coche le premier résultat
            if (premier) { premier.click(); el.cibleSearch.value = ''; dessinerCibles(); }
        });
        document.querySelector('#ckDev .ck-cible-tools').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-act]');
            if (!b) return;
            if (b.dataset.act === 'none') ciblesChoisies.clear();
            else Object.keys(usersMap).filter(enLigne).forEach(p => ciblesChoisies.add(p));
            dessinerCibles(); majApercuDev();
        });
        [el.devMult, el.devDuree].forEach(i => i.addEventListener('change', majApercuDev));
        el.devLignes.addEventListener('keydown', (e) => { if (e.key === 'Enter') lancerEvenement(); });
        el.devGo.addEventListener('click', lancerEvenement);
        document.getElementById('ckDevQuick').addEventListener('click', (e) => {
            const b = e.target.closest('button[data-v]');
            if (!b) return;
            el.devLignes.value = b.textContent.replace(/\s/g, '');
            majApercuDev();
        });
        if (typeof redessinerEvenementsClicker !== 'undefined') {
            redessinerEvenementsClicker = () => { if (ouvert) { sigEvt = ''; sigDev = ''; dessinerEvenements(); afficher(); if (modeCible === 'choix' && document.activeElement !== el.cibleSearch) dessinerCibles(); } };
        }
    }

    function ouvrir() {
        if (!el.modal) construire();
        etat = charger();
        // gains pendant l'absence
        const absence = Math.min(absenceMax(), Math.max(0, (Date.now() - etat.t) / 1000));
        const gainAbsence = absence * parSecondeBrute();   // le boost d'événement ne compte pas hors ligne
        if (absence > 10 && gainAbsence >= 1) {
            etat.lignes += gainAbsence; etat.total += gainAbsence;
            el.info.textContent = '+' + fmt(gainAbsence) + ' lignes écrites pendant ton absence';
            el.info.hidden = false;
        } else el.info.hidden = true;
        resetConfirme(false);
        palierIdx = 0;   // force une vérification des paliers déjà atteints
        ouvert = true;
        el.modal.style.display = 'flex';
        if (modeCible === 'choix') dessinerCibles();
        sigEvt = ''; sigDev = '';
        dessinerEvenements();
        majApercuDev();
        tick = Date.now();
        derniereSauvegarde = Date.now();
        afficher();
        if (typeof publierSauvegardeClicker === 'function') publierSauvegardeClicker(etat, { force: true });
        if (typeof publierScoreClicker === 'function') publierScoreClicker(cumulTotal(), { force: true });
        clearInterval(minuteur);
        minuteur = setInterval(boucle, 100);
        el.tap.focus({ preventScroll: true });
    }
    function fermer() {
        if (!ouvert) return;
        ouvert = false;
        clearInterval(minuteur); minuteur = null;
        sauvegarder(true);
        if (typeof publierScoreClicker === 'function') publierScoreClicker(cumulTotal(), { force: true });
        fermerArbre();
        el.modal.style.display = 'none';
    }

    let delaiReset = null;
    function resetConfirme(actif) {
        clearTimeout(delaiReset);
        el.reset.dataset.sur = actif ? '1' : '';
        el.reset.textContent = actif ? 'Confirmer ? Tout sera effacé (arbre compris)' : 'Tout effacer';
        if (actif) delaiReset = setTimeout(() => resetConfirme(false), 3000);
    }

    function init() {
        const btn = document.getElementById('clickerBtn');
        const modal = document.getElementById('clickerModal');
        if (!btn || !modal) return;
        construire();
        brancherEvenements();
        btn.addEventListener('click', ouvrir);
        document.getElementById('clickerCloseBtn').addEventListener('click', fermer);
        modal.addEventListener('mousedown', (e) => { if (e.target === modal) fermer(); });
        el.tap.addEventListener('click', clic);
        el.score.addEventListener('animationend', () => el.score.classList.remove('bump'));
        el.tap.addEventListener('animationend', (e) => { if (e.animationName === 'ck-ping') el.tap.classList.remove('ping'); });
        el.skillOpen.addEventListener('click', ouvrirArbre);
        document.getElementById('skCloseBtn').addEventListener('click', fermerArbre);
        el.skModal.addEventListener('mousedown', (e) => { if (e.target === el.skModal) fermerArbre(); });
        brancherCarte();
        document.getElementById('skAdminBtn').addEventListener('click', donnerPoints);
        document.getElementById('skAdminN').addEventListener('keydown', (e) => { if (e.key === 'Enter') donnerPoints(); });
        el.prestigeBtn.addEventListener('click', () => {
            if (el.prestigeBtn.dataset.sur) { el.prestigeBtn.dataset.sur = ''; clearTimeout(delaiPrestige); faireUnPrestige(); return; }
            if (gainPrestige() <= 0) return;
            el.prestigeBtn.dataset.sur = '1';
            afficherArbre();
            clearTimeout(delaiPrestige);
            delaiPrestige = setTimeout(() => { el.prestigeBtn.dataset.sur = ''; if (etat) afficherArbre(); }, 4000);
        });
        el.respec.addEventListener('click', () => {
            if (el.respec.dataset.sur) { el.respec.dataset.sur = ''; el.respec.textContent = 'Réattribuer mes points'; clearTimeout(delaiRespec); reattribuer(); return; }
            el.respec.dataset.sur = '1'; el.respec.textContent = 'Confirmer la réattribution ?';
            clearTimeout(delaiRespec);
            delaiRespec = setTimeout(() => { el.respec.dataset.sur = ''; el.respec.textContent = 'Réattribuer mes points'; }, 3000);
        });
        el.reset.addEventListener('click', () => {
            if (el.reset.dataset.sur) { etat = etatVide(); etat.epoch = Date.now(); signatureArbre = ''; sauvegarder(true); if (typeof publierScoreClicker === 'function') publierScoreClicker(0, { force: true, exact: true }); el.info.hidden = true; resetConfirme(false); afficher(); }
            else resetConfirme(true);
        });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && skOuvert) { e.stopImmediatePropagation(); fermerArbre(); } else if (e.key === 'Escape' && ouvert) { e.stopImmediatePropagation(); fermer(); } }, true);
        window.addEventListener('beforeunload', () => { if (ouvert) sauvegarder(true); });
        // sur téléphone, « beforeunload » est peu fiable : on pousse la progression dès que la page passe en arrière-plan
        document.addEventListener('visibilitychange', () => {
            if (!ouvert) return;
            if (document.hidden) sauvegarder(true); else synchroDepuisCloud();
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
