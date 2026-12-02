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
    const FACTEUR_PRIX = 1.15;
    const ABSENCE_MAX_S = 8 * 3600;   // gains hors ligne plafonnés à 8 h

    let etat = null, cle = '', ouvert = false, minuteur = null, derniereSauvegarde = 0, tick = 0;
    let lignesUp = {};
    let lignesPal = [];
    let palierIdx = 0;           // nombre de paliers déjà atteints (pour détecter un franchissement)
    let dernierClassement = 0, accumTirage = 0;
    const el = {};
    // Paliers = styles de bulle à débloquer (définis dans script.js : BULLES)
    function paliers() { return (typeof BULLES !== 'undefined') ? BULLES.filter(b => b.seuil > 0) : []; }

    function pseudo() {
        try { return (typeof currentUsername !== 'undefined' && currentUsername) ? String(currentUsername) : 'invite'; }
        catch (e) { return 'invite'; }
    }
    function etatVide() { return { lignes: 0, total: 0, clics: 0, achats: {}, t: Date.now(), epoch: 0 }; }

    // Nettoie une sauvegarde brute (appareil ou cloud)
    function normaliser(e) {
        const v = etatVide();
        if (e && typeof e === 'object') {
            v.lignes = Number.isFinite(e.lignes) ? Math.max(0, e.lignes) : 0;
            v.total = Number.isFinite(e.total) ? Math.max(0, e.total) : v.lignes;
            v.clics = Number.isFinite(e.clics) ? Math.max(0, e.clics) : 0;
            v.t = Number.isFinite(e.t) ? e.t : Date.now();
            v.epoch = Number.isFinite(e.epoch) ? e.epoch : 0;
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
        if (typeof publierScoreClicker === 'function') publierScoreClicker(etat.total);
    }

    function nb(id) { return etat.achats[id] || 0; }
    function prix(a) { return Math.ceil(a.base * Math.pow(FACTEUR_PRIX, nb(a.id))); }
    function parClic() { return 1 + AMELIORATIONS.reduce((s, a) => s + (a.type === 'clic' ? a.val * nb(a.id) : 0), 0); }
    function parSeconde() { return AMELIORATIONS.reduce((s, a) => s + (a.type === 'auto' ? a.val * nb(a.id) : 0), 0); }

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
        el.next = document.getElementById('ckNext');
        el.barre = document.getElementById('ckBarFill');
        el.paliers = document.getElementById('ckPaliers');
        el.board = document.getElementById('ckBoard');
        el.badgeInfo = document.getElementById('ckBadgeInfo');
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
        el.paliers.innerHTML = '';
        lignesPal = paliers().map(b => {
            const d = document.createElement('div');
            d.className = 'ck-pal';
            d.innerHTML = '<span class="ck-pal-ic"></span><span class="ck-pal-nom"></span><span class="ck-pal-seuil"></span>';
            d.querySelector('.ck-pal-nom').textContent = b.nom;
            d.querySelector('.ck-pal-seuil').textContent = fmt(b.seuil);
            el.paliers.appendChild(d);
            return d;
        });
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

    function afficher() {
        el.score.textContent = fmt(etat.lignes);
        const pc = parClic(), ps = parSeconde();
        el.rates.textContent = fmt(pc) + ' / clic · ' + fmt(ps) + ' / s';
        AMELIORATIONS.forEach(a => {
            const b = lignesUp[a.id];
            const p = prix(a);
            b.querySelector('.ck-up-n').textContent = nb(a.id) ? '×' + nb(a.id) : '';
            b.querySelector('.ck-up-prix').textContent = fmt(p);
            b.disabled = etat.lignes < p;
        });
        el.stats.textContent = fmt(etat.total) + ' lignes écrites · ' + fmt(etat.clics) + ' clics';

        // Paliers : styles de bulle à débloquer
        const P = paliers();
        let atteints = 0;
        P.forEach((b, i) => {
            const ok = etat.total >= b.seuil;
            if (ok) atteints++;
            if (lignesPal[i]) {
                lignesPal[i].classList.toggle('ok', ok);
                lignesPal[i].querySelector('.ck-pal-ic').textContent = ok ? '✓' : '○';
            }
        });
        const suivant = P[atteints];
        if (suivant) {
            const prec = atteints ? P[atteints - 1].seuil : 0;
            el.next.textContent = 'Prochain palier : style « ' + suivant.nom + ' » à ' + fmt(suivant.seuil) + ' lignes';
            el.barre.style.width = Math.max(0, Math.min(100, (etat.total - prec) / (suivant.seuil - prec) * 100)) + '%';
        } else if (P.length) {
            el.next.textContent = 'Tous les styles de bulle sont débloqués !';
            el.barre.style.width = '100%';
        }
        if (Date.now() - dernierClassement > 1000) dessinerClassement();
        if (atteints > palierIdx && typeof verifierPaliersBulles === 'function') verifierPaliersBulles(etat.total);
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
        const liste = (typeof classementClicker === 'function') ? classementClicker(etat ? etat.total : 0) : [];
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
        const b = tirerBadge();
        if (!b) return;
        Promise.resolve(obtenirBadge(b)).then(nouveau => {
            if (nouveau !== false || !etat) return;
            const bonus = RARETES[b.rarete].bonus * Math.max(1, parClic());
            etat.lignes += bonus; etat.total += bonus;
            afficherNotification('Doublon ' + b.emoji + ' ' + b.nom + ' : +' + fmt(bonus) + ' lignes');
            afficher();
        });
    }

    function clic(ev) {
        const gain = parClic();
        etat.lignes += gain; etat.total += gain; etat.clics++;
        tirageBadge();
        // petit « +N » qui s'envole depuis le point cliqué
        if (el.zone.querySelectorAll('.ck-float').length < 12) {
            const f = document.createElement('span');
            f.className = 'ck-float';
            f.textContent = '+' + fmt(gain);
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
        if (maintenant - derniereSauvegarde > 5000) { synchroDepuisCloud(); sauvegarder(); }
    }

    function ouvrir() {
        if (!el.modal) construire();
        etat = charger();
        // gains pendant l'absence
        const absence = Math.min(ABSENCE_MAX_S, Math.max(0, (Date.now() - etat.t) / 1000));
        const gainAbsence = absence * parSeconde();
        if (absence > 10 && gainAbsence >= 1) {
            etat.lignes += gainAbsence; etat.total += gainAbsence;
            el.info.textContent = '+' + fmt(gainAbsence) + ' lignes écrites pendant ton absence';
            el.info.hidden = false;
        } else el.info.hidden = true;
        resetConfirme(false);
        palierIdx = 0;   // force une vérification des paliers déjà atteints
        ouvert = true;
        el.modal.style.display = 'flex';
        tick = Date.now();
        derniereSauvegarde = Date.now();
        afficher();
        if (typeof publierSauvegardeClicker === 'function') publierSauvegardeClicker(etat, { force: true });
        if (typeof publierScoreClicker === 'function') publierScoreClicker(etat.total, { force: true });
        clearInterval(minuteur);
        minuteur = setInterval(boucle, 100);
        el.tap.focus({ preventScroll: true });
    }
    function fermer() {
        if (!ouvert) return;
        ouvert = false;
        clearInterval(minuteur); minuteur = null;
        sauvegarder(true);
        if (typeof publierScoreClicker === 'function') publierScoreClicker(etat.total, { force: true });
        el.modal.style.display = 'none';
    }

    let delaiReset = null;
    function resetConfirme(actif) {
        clearTimeout(delaiReset);
        el.reset.dataset.sur = actif ? '1' : '';
        el.reset.textContent = actif ? 'Confirmer la remise à zéro ?' : 'Remettre à zéro';
        if (actif) delaiReset = setTimeout(() => resetConfirme(false), 3000);
    }

    function init() {
        const btn = document.getElementById('clickerBtn');
        const modal = document.getElementById('clickerModal');
        if (!btn || !modal) return;
        construire();
        btn.addEventListener('click', ouvrir);
        document.getElementById('clickerCloseBtn').addEventListener('click', fermer);
        modal.addEventListener('mousedown', (e) => { if (e.target === modal) fermer(); });
        el.tap.addEventListener('click', clic);
        el.reset.addEventListener('click', () => {
            if (el.reset.dataset.sur) { etat = etatVide(); etat.epoch = Date.now(); sauvegarder(true); if (typeof publierScoreClicker === 'function') publierScoreClicker(0, { force: true, exact: true }); el.info.hidden = true; resetConfirme(false); afficher(); }
            else resetConfirme(true);
        });
        document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ouvert) { e.stopImmediatePropagation(); fermer(); } }, true);
        window.addEventListener('beforeunload', () => { if (ouvert) sauvegarder(true); });
        // sur téléphone, « beforeunload » est peu fiable : on pousse la progression dès que la page passe en arrière-plan
        document.addEventListener('visibilitychange', () => {
            if (!ouvert) return;
            if (document.hidden) sauvegarder(true); else synchroDepuisCloud();
        });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
